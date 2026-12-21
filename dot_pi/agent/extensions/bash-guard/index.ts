// From amosblomqvist/pi-config (https://github.com/amosblomqvist/pi-config), heavily modified.
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { DynamicBorder, isToolCallEventType } from "@earendil-works/pi-coding-agent";
import type { SelectItem } from "@earendil-works/pi-tui";
import { Container, SelectList, Text } from "@earendil-works/pi-tui";
import { analyze, headlessBlock, makeContext, type Verdict } from "./analyze.ts";

async function promptRunOrAbort(ctx: ExtensionContext, command: string, verdict: Verdict): Promise<"run" | "abort"> {
	if (!ctx.hasUI) return "abort";

	// Title states why; extra reasons (if any) are listed above the command.
	const [first, ...rest] = verdict.reasons;
	const title = `bash-guard: ${first ?? "confirm risky command"}`;
	const more = rest.length ? `Also:\n${rest.map((r) => `• ${r}`).join("\n")}\n\n` : "";
	const body = `${more}Command:\n${command}`;

	// Abort is first so a reflexive Enter cancels; running needs a deliberate ↓ + Enter.
	const items: SelectItem[] = [
		{ value: "abort", label: "Abort", description: "Block this command (default)" },
		{ value: "run", label: "Run", description: "Execute the command" },
	];

	const choice = await ctx.ui.custom<"run" | "abort">((tui, theme, _kb, done) => {
		const container = new Container();
		container.addChild(new DynamicBorder((s: string) => theme.fg("warning", s)));
		container.addChild(new Text(theme.fg("warning", theme.bold(title)), 1, 0));
		container.addChild(new Text(body, 1, 0));

		const list = new SelectList(items, items.length, {
			selectedPrefix: (t) => theme.fg("accent", t),
			selectedText: (t) => theme.fg("accent", t),
			description: (t) => theme.fg("muted", t),
			scrollInfo: (t) => theme.fg("dim", t),
			noMatch: (t) => theme.fg("warning", t),
		});

		list.onSelect = (item) => done(item.value as "run" | "abort");
		list.onCancel = () => done("abort");
		container.addChild(list);

		container.addChild(new DynamicBorder((s: string) => theme.fg("warning", s)));

		return {
			render: (w) => container.render(w),
			invalidate: () => container.invalidate(),
			handleInput: (data) => {
				list.handleInput(data);
				tui.requestRender();
			},
		};
	}, {
		overlay: true,
		// Report pi as blocked (OSC 7501) so Herdr shows that this session needs the user.
		blocked: { kind: "permission", message: title },
	});

	return choice ?? "abort";
}

// pi-herdr-agents sets PI_SUBAGENT_ID and PI_SUBAGENT_NAME in every spawned subagent
// process; neither is set in the main session. Behaviour branches on this: interactive prompting
// in the main session, headless hard-block for catastrophic operations in subagents (where there
// is no user to answer a prompt).
const _isSubagent = Boolean(process.env.PI_SUBAGENT_ID || process.env.PI_SUBAGENT_NAME);

// Which roles a subagent role may launch with the `subagent` tool (pi-herdr-agents only has an
// all-or-nothing `spawning` switch). Roles not listed here keep the package's own rules.
const ALLOWED_CHILD_AGENTS: Record<string, string[]> = {
	worker: ["scout", "researcher"],
	deep: ["scout", "researcher"],
};

export default function (pi: ExtensionAPI) {
	if (_isSubagent) {
		const role = process.env.PI_SUBAGENT_AGENT ?? "";
		const allowedChildren = ALLOWED_CHILD_AGENTS[role];
		if (allowedChildren) {
			pi.on("tool_call", async (event) => {
				if (event.toolName !== "subagent") return;
				const agent = typeof event.input.agent === "string" ? event.input.agent.trim() : "";
				if (allowedChildren.includes(agent)) return;
				return {
					block: true,
					reason:
						`Blocked by bash-guard: the ${role} agent may only launch ${allowedChildren.join(" or ")} ` +
						`(set the \`agent\` field), not ${agent ? `"${agent}"` : "an unnamed agent"}.`,
				};
			});
		}

		// Subagent mode: hard-block catastrophic operations and remote changes, no prompting.
		pi.on("tool_call", async (event, ctx) => {
			if (!isToolCallEventType("bash", event)) return;
			const command = event.input.command;
			const remote = analyze(command, makeContext(ctx.cwd)).remote;
			if (remote.length) {
				return {
					block: true,
					reason:
						`Blocked by bash-guard: ${remote.join("; ")}. ` +
						"Subagents may not change remote systems other people can see. " +
						"Report the exact command to the parent agent so the user can approve it.",
				};
			}
			const reason = headlessBlock(command);
			if (reason) {
				return {
					block: true,
					reason:
						`Blocked by bash-guard: ${reason}. ` +
						"This is a non-interactive subagent session — catastrophic operations are not permitted. " +
						"Propose a safer alternative or ask the parent agent to confirm with the user.",
				};
			}
		});
		return;
	}

	// Main session mode: three tiers (allow silently / prompt with Abort default / hard-block).
	pi.registerFlag("bash-guard-auto-allow", {
		description: "If set, bash-guard runs prompt-tier commands when no UI is available (non-interactive modes). Hard blocks still apply.",
		type: "boolean",
		default: false,
	});

	// Avoid annoying retry loops: if the exact command was aborted recently, auto-block it.
	const recentlyAborted = new Map<string, number>();
	const ABORT_REMEMBER_MS = 60_000;

	pi.on("tool_call", async (event, ctx) => {
		if (!isToolCallEventType("bash", event)) return;

		const command = event.input.command;
		const verdict = analyze(command, makeContext(ctx.cwd));
		if (verdict.tier === "allow") return;

		if (verdict.tier === "block") {
			return {
				block: true,
				reason:
					`Blocked by bash-guard: ${verdict.reasons.join("; ")}. ` +
					"This is hard-blocked and cannot be approved from the agent. " +
					"Propose a safer alternative, or ask the user to run it themselves with `!`.",
			};
		}

		const now = Date.now();
		const lastAbort = recentlyAborted.get(command);
		if (lastAbort && now - lastAbort < ABORT_REMEMBER_MS) {
			return {
				block: true,
				reason:
					"Blocked by bash-guard: command was already aborted recently. Ask the user for a safer alternative; do not retry the same command.",
			};
		}

		if (!ctx.hasUI && pi.getFlag("--bash-guard-auto-allow")) return;

		const choice = await promptRunOrAbort(ctx, command, verdict);
		if (choice === "run") return;

		recentlyAborted.set(command, now);
		return {
			block: true,
			reason:
				"Blocked by user via bash-guard (risky command). Ask the user for confirmation or propose a non-destructive alternative.",
		};
	});
}
