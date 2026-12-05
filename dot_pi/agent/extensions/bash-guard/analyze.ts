// Pure command analysis for bash-guard (no Pi imports, so it is unit-testable).
//
// Three tiers:
//   allow  - run silently (the vast majority of commands)
//   prompt - ask the user; the dialog defaults to Abort
//   block  - never run; no override
//
// Risk depends on *where* a command acts: deleting or writing inside the current
// git repo (recoverable) or in temp dirs is fine; touching paths outside the
// project, home, root or .git is not.
import { execFileSync } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import shellQuote from "shell-quote";

export type Tier = "allow" | "prompt" | "block";
export type Finding = { tier: Tier; reason: string };
export type Verdict = { tier: Tier; reasons: string[] };

export type PathContext = {
	/** Absolute cwd the command starts in. */
	cwd: string;
	/** Git work-tree root containing cwd, or null when cwd is not in a repo. */
	root: string | null;
	home: string;
	scratch: string[];
	/** Extra paths that must never be deleted (e.g. the session repo after a `cd`). */
	pinned?: string[];
};

type OpToken = { op: string; pattern?: string };
type Token = string | OpToken;

const VAR = "\u0000$"; // marker for unexpanded $VAR / $( in parsed words
const RANK: Record<Tier, number> = { allow: 0, prompt: 1, block: 2 };
const SHELLS = new Set(["sh", "bash", "zsh", "fish", "dash", "ksh"]);
const WRAPPERS = new Set(["nohup", "time", "command", "exec", "builtin", "caffeinate"]);
const SEPARATORS = new Set(["&&", "||", ";", "&", "|", "|&", ";;", "(", ")"]);
const REDIRECTS = new Set([">", ">>", ">|", "&>", "&>>"]);
const DEV_SINKS = new Set(["/dev/null", "/dev/stdout", "/dev/stderr", "/dev/tty"]);

const rootCache = new Map<string, string | null>();

export function gitRoot(cwd: string): string | null {
	if (rootCache.has(cwd)) return rootCache.get(cwd)!;
	let root: string | null = null;
	try {
		root = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd, stdio: ["ignore", "pipe", "ignore"], timeout: 2000 })
			.toString()
			.trim() || null;
	} catch {
		root = null;
	}
	rootCache.set(cwd, root);
	return root;
}

export function makeContext(cwd: string): PathContext {
	const scratch = ["/tmp", "/private/tmp", "/var/folders", "/private/var/folders", tmpdir()];
	return { cwd, root: gitRoot(cwd), home: homedir(), scratch };
}

// ---------------------------------------------------------------- paths

type Loc = "repo" | "cwd" | "scratch" | "outside" | "protected" | "unknown";

const within = (p: string, dir: string) => p === dir || p.startsWith(dir.endsWith("/") ? dir : dir + "/");

function locate(raw: string, cwd: string, ctx: PathContext): Loc {
	if (raw.includes(VAR) || raw.includes("`") || raw.startsWith("$")) return "unknown";
	let p = raw;
	if (p === "~" || p.startsWith("~/")) p = ctx.home + p.slice(1);
	else if (p.startsWith("~")) return "outside"; // ~otheruser
	p = path.resolve(cwd, p);
	if (DEV_SINKS.has(p)) return "scratch";
	if (p.startsWith("/dev/")) return "protected";

	// Deleting/moving these (or anything that contains them) is catastrophic.
	const vital = [ctx.home, ctx.root, ...(ctx.pinned ?? [])].filter((x): x is string => Boolean(x));
	if (p === "/" || vital.some((v) => within(v, p))) return "protected";
	if (ctx.root && within(p, path.join(ctx.root, ".git"))) return "protected";

	if (ctx.scratch.some((s) => within(p, s))) return "scratch";
	if (ctx.root) return within(p, ctx.root) ? "repo" : "outside";
	return within(p, ctx.cwd) ? "cwd" : "outside";
}

// ---------------------------------------------------------------- parsing

/** Drop heredoc bodies (data, not commands) and turn newlines into `;` (shell-quote ignores them). */
export function normalize(command: string): string {
	const lines = command.split("\n");
	const kept: string[] = [];
	let until: string[] = [];
	for (const line of lines) {
		if (until.length) {
			if (line.replace(/^\t+/, "") === until[0]) until = until.slice(1);
			continue;
		}
		kept.push(line);
		for (const m of line.matchAll(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/g)) until.push(m[2]);
	}
	return kept.join("\n").replace(/\\\n/g, " ").replace(/\n/g, " ; ");
}

function parse(command: string, home: string): Token[] | null {
	try {
		return shellQuote.parse(normalize(command), (key: string) => (key === "HOME" ? home : VAR + key)) as Token[];
	} catch {
		return null;
	}
}

const isOp = (t: Token): t is OpToken => typeof t === "object" && t !== null && "op" in t;

type Segment = { words: string[]; globs: Set<string>; writes: string[]; pipedFrom: string[] | null };

/** Split tokens into simple commands, collecting redirect targets and pipe sources. */
function segments(tokens: Token[]): Segment[] {
	const out: Segment[] = [];
	let cur: Segment = { words: [], globs: new Set(), writes: [], pipedFrom: null };
	let pipeline: string[] = [];
	const flush = (nextPiped: boolean) => {
		if (cur.words.length || cur.writes.length) out.push(cur);
		if (cur.words[0]) pipeline.push(cur.words[0]);
		const from = nextPiped ? [...pipeline] : null;
		if (!nextPiped) pipeline = [];
		cur = { words: [], globs: new Set(), writes: [], pipedFrom: from };
	};

	for (let i = 0; i < tokens.length; i++) {
		const t = tokens[i];
		if (!isOp(t)) {
			cur.words.push(t);
			continue;
		}
		if (t.op === "glob") {
			cur.words.push(t.pattern ?? "*");
			cur.globs.add(t.pattern ?? "*");
			continue;
		}
		if (REDIRECTS.has(t.op) || t.op === ">&") {
			// `2>file`: shell-quote emits "2" as a separate word before the operator.
			const prev = cur.words[cur.words.length - 1];
			if (prev && /^\d+$/.test(prev)) cur.words.pop();
			const next = tokens[i + 1];
			if (typeof next === "string") {
				i++;
				if (!(t.op === ">&" && /^\d+$|^-$/.test(next))) cur.writes.push(next);
			}
			continue;
		}
		if (t.op === "<" || t.op === "<<" || t.op === "<<<" || t.op === "<&") {
			if (typeof tokens[i + 1] === "string") i++;
			continue;
		}
		if (SEPARATORS.has(t.op)) {
			flush(t.op === "|" || t.op === "|&");
			continue;
		}
	}
	flush(false);
	return out;
}

// ---------------------------------------------------------------- analysis

export function analyze(command: string, ctx: PathContext): Verdict {
	const findings: Finding[] = [];
	walk(command, ctx.cwd, ctx, findings, 0);
	let tier: Tier = "allow";
	for (const f of findings) if (RANK[f.tier] > RANK[tier]) tier = f.tier;
	const reasons = [...new Set(findings.filter((f) => f.tier === tier).map((f) => f.reason))];
	return { tier, reasons };
}

function walk(command: string, startCwd: string, ctx: PathContext, out: Finding[], depth: number): void {
	if (depth > 4) return;
	const tokens = parse(command, ctx.home);
	if (!tokens) {
		out.push({ tier: "prompt", reason: "could not parse shell command" });
		return;
	}
	let cwd = startCwd;
	let c = ctx;
	for (const seg of segments(tokens)) {
		ctx = c;
		for (const w of seg.writes) write(w, cwd, ctx, out, "redirect >");
		const words = unwrap(seg.words, out);
		if (!words.length) continue;
		const [cmd, ...args] = words;

		if (cmd === "cd") {
			const dest = args[0];
			if (!dest || dest === "~") cwd = ctx.home;
			else if (!dest.includes(VAR) && dest !== "-") cwd = path.resolve(cwd, dest.replace(/^~(?=\/)/, ctx.home));
			// A different git repo is just as recoverable as the session's own.
			c = { ...c, root: gitRoot(cwd), pinned: [...(c.pinned ?? []), ...(c.root ? [c.root] : [])] };
			continue;
		}
		command1(cmd, args, seg, cwd, ctx, out, depth);
	}
}

/** Strip env assignments and harmless wrappers; note sudo. */
function unwrap(words: string[], out: Finding[]): string[] {
	let w = [...words];
	for (let guard = 0; guard < 10 && w.length; guard++) {
		const cmd = path.basename(w[0]);
		if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0])) w = w.slice(1);
		else if (cmd === "sudo" || cmd === "doas") {
			out.push({ tier: "prompt", reason: `${cmd} (elevated privileges)` });
			w = w.slice(1);
			while (w[0]?.startsWith("-")) w = w.slice(w[0] === "-u" || w[0] === "-g" ? 2 : 1);
		} else if (cmd === "env") {
			w = w.slice(1);
			while (w[0] && (w[0].startsWith("-") || /^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0]))) w = w.slice(1);
		} else if (cmd === "timeout" || cmd === "nice") {
			w = w.slice(1);
			while (w[0]?.startsWith("-")) w = w.slice(1);
			if (cmd === "timeout") w = w.slice(1); // duration
		} else if (WRAPPERS.has(cmd)) w = w.slice(1);
		else break;
	}
	return w;
}

const flagsOf = (args: string[]) => args.filter((a) => a.startsWith("-") && a !== "-" && a !== "--");
const shortHas = (args: string[], ch: string) => args.some((a) => /^-[A-Za-z]+$/.test(a) && a.includes(ch));
function operands(args: string[]): string[] {
	const i = args.indexOf("--");
	const before = (i === -1 ? args : args.slice(0, i)).filter((a) => !a.startsWith("-") || a === "-");
	return i === -1 ? before : [...before, ...args.slice(i + 1)];
}

function write(target: string, cwd: string, ctx: PathContext, out: Finding[], how: string): void {
	const loc = locate(target, cwd, ctx);
	if (loc === "repo" || loc === "cwd" || loc === "scratch") return;
	out.push({ tier: "prompt", reason: `${how} writes outside the project: ${target.replaceAll(VAR, "$")}` });
}

function remove(target: string, recursive: boolean, cwd: string, ctx: PathContext, out: Finding[], how: string): void {
	const loc = locate(target, cwd, ctx);
	const shown = target.replaceAll(VAR, "$");
	switch (loc) {
		case "scratch":
			return;
		case "repo":
			if (recursive) out.push({ tier: "prompt", reason: `${how} recursive delete inside the repo: ${shown}` });
			return;
		case "cwd":
			out.push({ tier: "prompt", reason: `${how} delete in a folder that is not a git repo (not recoverable): ${shown}` });
			return;
		case "unknown":
			out.push({ tier: "prompt", reason: `${how} delete of a path that cannot be resolved: ${shown}` });
			return;
		case "outside":
			out.push(
				recursive
					? { tier: "block", reason: `${how} recursive delete outside the project: ${shown}` }
					: { tier: "prompt", reason: `${how} delete outside the project: ${shown}` },
			);
			return;
		case "protected":
			out.push({ tier: "block", reason: `${how} deletes a protected path (/, ~, repo root, .git or /dev): ${shown}` });
			return;
	}
}

function command1(
	rawCmd: string,
	args: string[],
	seg: Segment,
	cwd: string,
	ctx: PathContext,
	out: Finding[],
	depth: number,
): void {
	const cmd = path.basename(rawCmd);
	const block = (reason: string): void => void out.push({ tier: "block", reason });
	const prompt = (reason: string): void => void out.push({ tier: "prompt", reason });
	const sub = args[0];

	// Nested shells: analyze the inner script.
	if (SHELLS.has(cmd)) {
		const c = args.indexOf("-c");
		if (c !== -1 && args[c + 1] !== undefined) return walk(args[c + 1], cwd, ctx, out, depth + 1);
		if (seg.pipedFrom && operands(args).length === 0) {
			if (seg.pipedFrom.some((p) => ["curl", "wget"].includes(path.basename(p)))) block("download piped into a shell (remote code execution)");
			else prompt(`output piped into ${cmd} (runs generated code)`);
		}
		return;
	}
	if (cmd === "eval") return walk(args.join(" "), cwd, ctx, out, depth + 1);
	if (cmd === "xargs") {
		let i = 0;
		while (i < args.length && args[i].startsWith("-")) i += /^-(I|n|P|L|d|E|s)$/.test(args[i]) ? 2 : 1;
		const inner = args.slice(i);
		if (!inner.length) return;
		const name = path.basename(inner[0]);
		if (name === "rm" || name === "unlink") {
			const recursive = shortHas(inner, "r") || shortHas(inner, "R") || inner.includes("--recursive");
			const targets = operands(inner.slice(1));
			// Inputs come from stdin: assume the worst about where they point.
			if (recursive) prompt("xargs rm -r (recursive delete of piped-in paths)");
			else prompt("xargs rm (delete of piped-in paths)");
			for (const t of targets) remove(t, recursive, cwd, ctx, out, "xargs rm");
			return;
		}
		return command1(inner[0], inner.slice(1), { ...seg, pipedFrom: null }, cwd, ctx, out, depth);
	}

	switch (cmd) {
		case "rm":
		case "unlink": {
			const recursive = shortHas(args, "r") || shortHas(args, "R") || args.includes("--recursive");
			for (const t of operands(args)) remove(t, recursive, cwd, ctx, out, cmd);
			return;
		}
		case "find": {
			const execIdx = args.findIndex((a) => a === "-exec" || a === "-execdir" || a === "-ok");
			const execRm = execIdx !== -1 && ["rm", "unlink", "rmdir"].includes(path.basename(args[execIdx + 1] ?? ""));
			if (!args.includes("-delete") && !execRm) return;
			const firstExpr = args.findIndex((a) => a.startsWith("-") || a === "(" || a === "!");
			const roots = (firstExpr === -1 ? args : args.slice(0, firstExpr)).filter(Boolean);
			for (const r of roots.length ? roots : ["."]) {
				// find deletes matches *under* its roots, so searching the repo root itself is an in-repo delete.
				const inRepoRoot = ctx.root !== null && path.resolve(cwd, r) === ctx.root;
				remove(inRepoRoot ? path.join(ctx.root!, "*") : r, true, cwd, ctx, out, "find -delete/-exec rm");
			}
			return;
		}
		case "mv":
			for (const t of operands(args)) {
				const loc = locate(t, cwd, ctx);
				if (loc === "protected") block(`mv moves a protected path: ${t}`);
				else write(t, cwd, ctx, out, "mv");
			}
			return;
		case "cp":
		case "ln":
		case "install":
		case "rsync": {
			const ops = operands(args);
			const t = args.indexOf("-t");
			const dest = t !== -1 ? args[t + 1] : ops[ops.length - 1];
			if (ops.length >= 2 || t !== -1) write(dest, cwd, ctx, out, cmd);
			if (cmd === "rsync" && args.some((a) => a.startsWith("--delete"))) {
				remove(dest, true, cwd, ctx, out, "rsync --delete");
			}
			return;
		}
		case "tee":
		case "truncate":
		case "touch":
			if (cmd === "touch") return;
			for (const t of operands(args)) write(t, cwd, ctx, out, cmd);
			return;
		case "sed":
		case "perl":
		case "gsed":
			if (args.some((a) => /^-[A-Za-z]*i/.test(a) || a.startsWith("--in-place"))) {
				// Script args resolve inside cwd and are harmless; file args outside get flagged.
				for (const t of operands(args)) if (t.startsWith("/") || t.startsWith("~") || t.startsWith("..")) write(t, cwd, ctx, out, `${cmd} -i`);
			}
			return;
		case "chmod":
		case "chown":
		case "chgrp":
			for (const t of operands(args).slice(1)) {
				if (locate(t, cwd, ctx) === "protected" && (shortHas(args, "R") || args.includes("--recursive"))) block(`${cmd} -R on a protected path: ${t}`);
				else write(t, cwd, ctx, out, cmd);
			}
			return;
		case "dd":
			for (const a of args) {
				if (!a.startsWith("of=")) continue;
				const target = a.slice(3);
				if (target.startsWith("/dev/") && !DEV_SINKS.has(target)) block(`dd writes to a device: ${target}`);
				else write(target, cwd, ctx, out, "dd");
			}
			return;
		case "curl": {
			const o = args.findIndex((a) => a === "-o" || a === "--output");
			if (o !== -1 && args[o + 1]) write(args[o + 1], cwd, ctx, out, "curl -o");
			return;
		}
		case "wget": {
			const o = args.findIndex((a) => a === "-O" || a === "--output-document");
			if (o !== -1 && args[o + 1] && args[o + 1] !== "-") write(args[o + 1], cwd, ctx, out, "wget -O");
			return;
		}
		case "git":
			return git(args, cwd, ctx, out);
		case "kill":
		case "pkill":
		case "killall":
			if (args.some((a) => a === "-9" || a === "-KILL" || a === "-SIGKILL") || (args.includes("-s") && /KILL|^9$/.test(args[args.indexOf("-s") + 1] ?? ""))) {
				prompt(`${cmd} -9 (force kill, no cleanup)`);
			}
			return;
		case "shutdown":
		case "reboot":
		case "halt":
		case "poweroff":
			return block(`${cmd} (system power operation)`);
		case "wipefs":
		case "parted":
		case "fdisk":
		case "gdisk":
		case "sgdisk":
		case "cryptsetup":
		case "pvcreate":
		case "vgcreate":
		case "lvcreate":
		case "pvremove":
		case "vgremove":
		case "lvremove":
		case "gpt":
		case "asr":
			return block(`${cmd} (disk/partition management)`);
		case "diskutil": {
			const destructive = /^(erase|zeroDisk|secureErase|reformat|partitionDisk|randomDisk|apfs)/i;
			if (args.some((a) => destructive.test(a))) return block("diskutil erase/partition (destructive disk operation)");
			if (!["list", "info", "activity"].includes(sub ?? "")) prompt(`diskutil ${sub ?? ""} (disk management)`);
			return;
		}
		case "zpool":
		case "zfs":
			if (["destroy", "create", "labelclear", "rollback"].includes(sub ?? "")) block(`${cmd} ${sub} (ZFS destructive operation)`);
			return;
		case "terraform":
		case "tofu":
			if (sub === "destroy" || (sub === "apply" && args.includes("-destroy"))) block(`${cmd} destroy (infrastructure teardown)`);
			return;
		case "kubectl":
			if (sub === "delete") block("kubectl delete (resource deletion)");
			return;
		case "aws":
			if (sub === "s3" && (args[1] === "rb" || (args[1] === "rm" && args.includes("--recursive")))) block("aws s3 bulk deletion");
			else if (args.some((a) => /^(delete|terminate|remove)-/.test(a)) || (sub === "s3" && args[1] === "rm")) prompt("aws delete operation");
			return;
		case "gcloud":
		case "az":
		case "gh":
			if (args.includes("delete")) prompt(`${cmd} delete (resource deletion)`);
			return;
		case "systemctl":
			if (["stop", "disable", "mask", "kill"].includes(sub ?? "")) prompt(`systemctl ${sub} (service disruption)`);
			return;
		case "launchctl":
			if (["unload", "bootout", "remove", "disable"].includes(sub ?? "")) prompt(`launchctl ${sub} (service disruption)`);
			return;
		case "chezmoi":
			if (["apply", "update", "destroy", "purge", "init"].includes(sub ?? "") && !args.includes("--dry-run") && !args.includes("-n")) {
				prompt(`chezmoi ${sub} (writes to files in your home directory)`);
			}
			return;
		default:
			if (cmd.startsWith("mkfs") || cmd.startsWith("newfs")) block(`${cmd} (filesystem formatting)`);
			return;
	}
}

function git(rawArgs: string[], cwd: string, ctx: PathContext, out: Finding[]): void {
	let args = [...rawArgs];
	// Skip global options: -C dir, -c k=v, --git-dir=..., etc.
	while (args[0]?.startsWith("-")) args = args.slice(["-C", "-c", "--git-dir", "--work-tree", "--namespace"].includes(args[0]) ? 2 : 1);
	const [sub, ...a] = args;
	const prompt = (reason: string): void => void out.push({ tier: "prompt", reason });
	const block = (reason: string): void => void out.push({ tier: "block", reason });

	switch (sub) {
		case "push":
			if (a.some((x) => /^--force|^--mirror$|^--delete$|^--prune$/.test(x)) || shortHas(a, "f") || shortHas(a, "d")) prompt("git push --force/--delete (rewrites or deletes remote history)");
			else if (operands(a).some((x) => x.startsWith("+") || x.startsWith(":"))) prompt("git push +refspec/:refspec (force or delete remote ref)");
			return;
		case "reset":
			if (a.includes("--hard") || a.includes("--merge") || a.includes("--keep")) prompt("git reset --hard (discards uncommitted changes)");
			return;
		case "clean":
			if ((shortHas(a, "f") || a.includes("--force")) && !shortHas(a, "n") && !a.includes("--dry-run")) prompt("git clean -f (deletes untracked files, not recoverable)");
			return;
		case "checkout":
			if (a.includes("--") || a.includes(".") || a.includes("-f") || a.includes("--force")) prompt("git checkout -- / -f (discards uncommitted changes)");
			return;
		case "restore":
			if (!a.includes("--staged") || a.includes("--worktree") || a.includes("-W")) prompt("git restore (discards uncommitted changes)");
			return;
		case "stash":
			if (a[0] === "drop" || a[0] === "clear") prompt(`git stash ${a[0]} (deletes stashed work)`);
			return;
		case "branch":
			if (a.includes("-D") || (a.includes("--delete") && a.includes("--force")) || (shortHas(a, "d") && shortHas(a, "f"))) prompt("git branch -D (force-deletes a branch)");
			return;
		case "filter-branch":
		case "filter-repo":
			return prompt(`git ${sub} (rewrites history)`);
		case "update-ref":
			if (a.includes("-d")) prompt("git update-ref -d (deletes a ref)");
			return;
		case "reflog":
			if (a[0] === "expire" || a[0] === "delete") block(`git reflog ${a[0]} (removes recovery history)`);
			return;
		case "gc":
			if (a.some((x) => x.startsWith("--prune"))) block("git gc --prune (permanently deletes unreachable objects)");
			return;
		case "rm":
			if (shortHas(a, "r") && operands(a).some((t) => locate(t, cwd, ctx) === "protected")) block("git rm -r on a protected path");
			return;
		default:
			return;
	}
}
