/**
 * Terminal title: name each Pi terminal after what it is working on.
 *
 * Pi's own title is "π - <folder>" (or "π - <session name> - <folder>" once named), which is
 * the same for every Pi in a repo. This sets "π - <session name>" or, for an unnamed session,
 * "π - <first prompt, shortened>", so Herdr's sidebar and tab bar can tell sessions apart.
 */

import path from "node:path";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const MAX = 48;

function shorten(text: string): string {
	const flat = text.replace(/\s+/g, " ").trim();
	if (flat.length <= MAX) return flat;
	const cut = flat.slice(0, MAX);
	const space = cut.lastIndexOf(" ");
	return `${(space > MAX / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:!?-]+$/, "")}…`;
}

// A prompt worth naming a session after: not a command, shell escape or skill invocation.
function telling(text: string | undefined): string | undefined {
	const flat = text?.trim();
	if (!flat || /^[/!]/.test(flat)) return undefined;
	return shorten(flat);
}

function textOf(content: unknown): string | undefined {
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return undefined;
	return content
		.filter((part) => part && typeof part === "object" && (part as { type?: string }).type === "text")
		.map((part) => (part as { text: string }).text)
		.join(" ");
}

// The first user prompt on the current branch, for resumed or forked sessions.
function firstPrompt(ctx: ExtensionContext): string | undefined {
	for (const entry of ctx.sessionManager.getBranch() as Array<{ type: string; message?: { role?: string; content?: unknown } }>) {
		if (entry.type !== "message" || entry.message?.role !== "user") continue;
		const label = telling(textOf(entry.message.content));
		if (label) return label;
	}
	return undefined;
}

export default function (pi: ExtensionAPI) {
	let prompt: string | undefined;

	function apply(ctx: ExtensionContext) {
		if (!ctx.hasUI) return;
		const label = pi.getSessionName() || prompt;
		ctx.ui.setTitle(label ? `π - ${label}` : `π - ${path.basename(ctx.cwd)}`);
	}

	pi.on("session_start", async (_event, ctx) => {
		prompt = firstPrompt(ctx);
		apply(ctx);
	});

	pi.on("input", async (event, ctx) => {
		if (!prompt) {
			prompt = telling(event.text);
			if (prompt) apply(ctx);
		}
		return { action: "continue" };
	});

	// Pi rewrites the title itself on /name; set ours after it.
	pi.on("session_info_changed", async (_event, ctx) => {
		setTimeout(() => {
			try {
				apply(ctx);
			} catch {
				// The session was replaced or reloaded meanwhile; its own session_start sets the title.
			}
		}, 0);
	});
}
