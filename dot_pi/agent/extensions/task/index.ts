/**
 * /task: start a scoped agent on one Obsidian task note.
 *
 * `/task` opens a picker of open task notes (Handoff tasks first); `/task <text>` autocompletes
 * by title. The chosen note is sent as a prompt that limits the agent to that note and its project.
 */

import fs from "node:fs";
import path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { AutocompleteItem } from "@earendil-works/pi-tui";

const VAULT = path.join(process.env.HOME ?? "", "Library/Mobile Documents/iCloud~md~obsidian/Documents/Vault");
const PRIORITY: Record<string, number> = { high: 0, normal: 1, medium: 1, low: 2, none: 3 };

interface Task {
	rel: string; // path relative to the vault
	title: string;
	project: string;
	priority: string;
	scheduled: string;
	handoff: boolean;
}

function field(fm: string, key: string): string {
	return fm.match(new RegExp(`^${key}:\\s*(.*)$`, "m"))?.[1]?.trim().replace(/^["']|["']$/g, "") ?? "";
}

function taskDirs(): string[] {
	const dirs = [path.join(VAULT, "inbox/tasks")];
	const projects = path.join(VAULT, "projects");
	for (const p of fs.existsSync(projects) ? fs.readdirSync(projects) : []) dirs.push(path.join(projects, p, "tasks"));
	return dirs.filter((d) => fs.existsSync(d));
}

function loadTasks(): Task[] {
	const tasks: Task[] = [];
	for (const dir of taskDirs()) {
		for (const file of fs.readdirSync(dir)) {
			if (!file.endsWith(".md")) continue;
			const full = path.join(dir, file);
			let text: string;
			try {
				text = fs.readFileSync(full, "utf8");
			} catch {
				continue; // iCloud placeholder or unreadable
			}
			const fm = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
			const status = field(fm, "status");
			if (["done", "cancelled", "archived"].includes(status)) continue;
			const rel = path.relative(VAULT, full);
			tasks.push({
				rel,
				title: file.replace(/\.md$/, ""),
				project: rel.startsWith("inbox/") ? "inbox" : rel.split(path.sep)[1],
				priority: field(fm, "priority") || "none",
				scheduled: field(fm, "scheduled"),
				handoff: /^## Handoff/m.test(text),
			});
		}
	}
	return tasks.sort(
		(a, b) =>
			Number(b.handoff) - Number(a.handoff) ||
			(PRIORITY[a.priority] ?? 3) - (PRIORITY[b.priority] ?? 3) ||
			(a.scheduled || "9999").localeCompare(b.scheduled || "9999"),
	);
}

function label(t: Task): string {
	return `${t.handoff ? "★ " : "  "}${t.title}  [${t.project}${t.scheduled ? ` · ${t.scheduled}` : ""}]`;
}

function prompt(t: Task): string {
	const full = path.join(VAULT, t.rel);
	return `Task note: ${full}

Scope rules:
- Read only this task note and the project note in its \`projects:\` field (under ${VAULT}). Skip any vault session-start routine.
- Open other vault files only if the Handoff links them. Work in the current directory for code.
- If the Handoff is missing or unclear, ask me before exploring.

Do the task until its "Done when" is met. Then set \`status: done\` in the task note and add one line under \`## Result\` (what changed, where, anything left open).`;
}

export default function (pi: ExtensionAPI) {
	pi.registerCommand("task", {
		description: "Work one vault task note with scoped context (no arg = picker)",
		getArgumentCompletions: (prefix: string): AutocompleteItem[] | null => {
			const q = prefix.toLowerCase().trim();
			const items = loadTasks()
				.filter((t) => !q || t.title.toLowerCase().includes(q) || t.project.toLowerCase().includes(q))
				.map((t) => ({ value: t.rel, label: label(t) }));
			return items.length > 0 ? items : null;
		},
		handler: async (args, ctx) => {
			const tasks = loadTasks();
			const arg = args.trim().replace(/^["']|["']$/g, "");
			let task: Task | undefined;
			if (arg) {
				const q = arg.toLowerCase();
				task = tasks.find((t) => t.rel === arg || path.join(VAULT, t.rel) === arg) ?? tasks.find((t) => t.title.toLowerCase().includes(q));
				if (!task) return ctx.ui.notify(`No open task matches "${arg}"`, "error");
			} else {
				if (tasks.length === 0) return ctx.ui.notify("No open task notes found", "warning");
				const labels = tasks.map(label);
				const choice = await ctx.ui.select("Task (★ = has Handoff)", labels);
				if (!choice) return;
				task = tasks[labels.indexOf(choice)];
			}
			if (!task.handoff) ctx.ui.notify("This task has no ## Handoff; the agent will ask for context.", "warning");
			pi.sendUserMessage(prompt(task), ctx.isIdle() ? undefined : { deliverAs: "followUp" });
		},
	});
}
