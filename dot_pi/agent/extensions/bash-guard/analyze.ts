// Pure command analysis for bash-guard (no Pi imports, so it is unit-testable).
//
// Three tiers:
//   allow  - run silently (the vast majority of commands)
//   prompt - ask the user; the dialog defaults to Abort
//   block  - never run; no override
//
// What deserves a prompt:
//   1. Remote mutations that other people can see (AWS, GitHub, Jira/Confluence, Snowflake,
//      HTTP writes, deploys, publishes). Each remote CLI has an allowlist of read verbs;
//      anything else asks.
//   2. Local changes that cannot be undone: destructive git, recursive deletes, deletes outside
//      a git repo, `chezmoi apply`, sudo.
//   3. Writes to sensitive files (credentials, shell rc files, launch agents, /etc, .git).
//      Writes anywhere else run silently.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import shellQuote from "shell-quote";

export type Tier = "allow" | "prompt" | "block";
export type Finding = { tier: Tier; reason: string; remote?: boolean };
export type Verdict = { tier: Tier; reasons: string[]; remote: string[] };

export type PathContext = {
	/** Absolute cwd the command starts in (updated as `cd` is tracked). */
	cwd: string;
	/** Git work-tree root containing cwd, or null when cwd is not in a repo. */
	root: string | null;
	home: string;
	scratch: string[];
	/** Extra paths that must never be deleted (e.g. the session repo after a `cd`). */
	pinned?: string[];
};

type OpToken = { op: string; pattern?: string };
type Token = string | OpToken | { comment: string };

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
const isUnresolved = (raw: string) => raw.includes(VAR) || raw.includes("`") || raw.startsWith("$");
const show = (raw: string) => raw.replaceAll(VAR, "$");

/** Absolute path for a word, or null when it contains an unexpanded variable. */
function resolve(raw: string, cwd: string, ctx: PathContext): string | null {
	if (isUnresolved(raw)) return null;
	if (raw === "~" || raw.startsWith("~/")) return ctx.home + raw.slice(1);
	if (raw.startsWith("~")) return "/"; // ~otheruser: treat as outside everything we know
	return path.resolve(cwd, raw);
}

function locate(raw: string, cwd: string, ctx: PathContext): Loc {
	const p = resolve(raw, cwd, ctx);
	if (p === null) return "unknown";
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

// Files whose modification can lock you out, leak credentials or change every future shell.
const SENSITIVE_HOME = [
	".ssh", ".aws", ".gnupg", ".kube", ".docker", ".config/gh", ".netrc", ".npmrc", ".pypirc", ".gitconfig",
	".zshrc", ".zshenv", ".zprofile", ".zlogin", ".bashrc", ".bash_profile", ".profile",
	"Library/LaunchAgents", ".pi/agent/auth.json",
];
const SENSITIVE_SYSTEM = ["/etc", "/private/etc", "/usr", "/bin", "/sbin", "/System", "/Library", "/var", "/private/var", "/opt"];

/** Why writing to this path is sensitive, or null when it is fine. */
function sensitive(p: string, ctx: PathContext): string | null {
	if (DEV_SINKS.has(p) || ctx.scratch.some((s) => within(p, s))) return null;
	if (p.startsWith("/dev/")) return "a device";
	for (const r of [ctx.root, ...(ctx.pinned ?? [])]) if (r && within(p, path.join(r, ".git"))) return "git internals (.git)";
	if (ctx.root && within(p, ctx.root)) return null;
	for (const s of SENSITIVE_HOME) if (within(p, path.join(ctx.home, s))) return `a sensitive file (~/${s})`;
	if (within(p, ctx.home)) return null;
	for (const s of SENSITIVE_SYSTEM) if (within(p, s)) return `a system path (${s})`;
	return null;
}

// ---------------------------------------------------------------- parsing

/**
 * Drop comments and heredoc bodies (data, not commands), and turn newlines into `;`
 * (shell-quote ignores them). Comments must go before parsing: shell-quote's comment token
 * runs to the end of the *whole* input, which would hide every later line.
 */
export function normalize(command: string): string {
	const out: string[] = [];
	let quote: "'" | '"' | null = null;
	let until: string[] = [];
	for (const line of command.split("\n")) {
		if (until.length) {
			if (line.replace(/^\t+/, "") === until[0]) until = until.slice(1);
			continue;
		}
		let kept = "";
		for (let i = 0; i < line.length; i++) {
			const ch = line[i];
			if (quote) {
				kept += ch;
				if (ch === "\\" && quote === '"' && i + 1 < line.length) kept += line[++i];
				else if (ch === quote) quote = null;
				continue;
			}
			if (ch === "\\" && i + 1 < line.length) {
				kept += ch + line[++i];
				continue;
			}
			if (ch === "'" || ch === '"') quote = ch;
			else if (ch === "#" && (i === 0 || /[\s;&|()]/.test(line[i - 1]))) break;
			kept += ch;
		}
		out.push(kept);
		if (!quote) for (const m of kept.matchAll(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/g)) until.push(m[2]);
	}
	return out.join("\n").replace(/\\\n/g, " ").replace(/\n/g, " ; ");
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
		if (typeof t === "string") {
			cur.words.push(t);
			continue;
		}
		if (!isOp(t)) continue; // stray comment token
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

// Hard-block patterns for subagent (headless) mode. Criteria: unrecoverable by default AND
// unlikely to be intentional in an automated context. Fewer false positives over broad coverage —
// the interactive prompt handles the rest for main sessions. Patterns run on the normalized command
// (comments and heredoc bodies dropped); `rm` and power commands must sit in command position, so
// paths like /tmp/rm-x or `grep shutdown` don't match.
export const HEADLESS_BLOCKED: Array<{ pattern: RegExp; reason: string }> = [
	// Recursive deletion
	{ pattern: /(?:^\s*|[;&|(`]\s*|\b(?:sudo|xargs|exec|time|nohup)\s+(?:-\S+\s+)*)rm\b[^;&|\n]*\s-(?:[a-zA-Z]*[rR][a-zA-Z]*\b|-recursive\b)/, reason: "recursive delete (rm -r / -rf / -Rf)" },
	// Privilege escalation
	{ pattern: /\bsudo\b/, reason: "elevated privileges (sudo)" },
	// Remote code execution via pipe-to-shell
	{ pattern: /\b(curl|wget)\b[^#\n]*\|\s*(ba?sh|zsh|fish|dash|sh)\b/, reason: "pipe to shell (remote code execution)" },
	// Disk / filesystem destruction
	{ pattern: /\bmkfs/, reason: "filesystem formatting (mkfs)" },
	{ pattern: /\bnewfs_\w+/, reason: "filesystem formatting (newfs_*)" },
	{ pattern: /\bwipefs\b/, reason: "disk signature wipe" },
	{ pattern: /\bdiskutil\s+(erase|zeroDisk|secureErase|reformat)/i, reason: "destructive disk operation (diskutil)" },
	{ pattern: /\bdd\b[^#\n]*\bof=\/dev\//, reason: "raw disk write (dd of=/dev/...)" },
	{ pattern: /\b(parted|fdisk|gdisk|sgdisk)\b/, reason: "partition table management" },
	{ pattern: /\bcryptsetup\b/, reason: "disk encryption management" },
	{ pattern: /\bzpool\b/, reason: "ZFS pool management" },
	// System power
	{ pattern: /(?:^\s*|[;&|(`]\s*|\b(?:sudo|xargs|exec|time|nohup)\s+(?:-\S+\s+)*)(shutdown|reboot|halt|poweroff)\b/, reason: "system power operation" },
	// Infrastructure teardown
	{ pattern: /\bterraform\s+destroy\b/, reason: "infrastructure teardown (terraform destroy)" },
	{ pattern: /\bkubectl\s+delete\b/, reason: "Kubernetes resource deletion" },
	{ pattern: /\baws\s+s3\s+rm\b[^#\n]*--recursive/, reason: "bulk S3 deletion (aws s3 rm --recursive)" },
	// Destructive git operations
	{ pattern: /\bgit\s+commit\b/, reason: "git commit (commits are main-session operations)" },
	{ pattern: /\bgit\s+pull\b/, reason: "git pull (pulls are main-session operations)" },
	{ pattern: /\bgit\s+push\b/, reason: "git push (pushes are main-session operations)" },
	{ pattern: /\bgit\s+reset\b[^#\n]*--hard\b/, reason: "discard all uncommitted changes (git reset --hard)" },
	{ pattern: /\bgit\s+clean\b[^#\n]*-[a-zA-Z]*f/, reason: "delete untracked files (git clean -f)" },
	{ pattern: /\bgit\s+reflog\s+expire\b/, reason: "expire reflog (removes recovery history)" },
	{ pattern: /\bgit\s+gc\b[^#\n]*--prune\b/, reason: "prune unreachable objects (git gc --prune)" },
];

/** Reason a subagent may not run this command, or null. */
export function headlessBlock(command: string): string | null {
	// Blank out quoted strings (data, e.g. grep patterns) but keep `sh -c '…'` payloads, which run.
	const cmd = normalize(command).replace(/(-c\s+)?(['"])((?:\\.|(?!\2).)*)\2/g, (_m, c, _q, body) =>
		c ? `; ${body} ;` : "''",
	);
	return HEADLESS_BLOCKED.find(({ pattern }) => pattern.test(cmd))?.reason ?? null;
}

// ---------------------------------------------------------------- analysis

export function analyze(command: string, ctx: PathContext): Verdict {
	const findings: Finding[] = [];
	try {
		walk(command, ctx.cwd, ctx, findings, 0);
	} catch (err) {
		findings.push({ tier: "prompt", reason: `bash-guard could not analyze this command (${(err as Error).message})` });
	}
	let tier: Tier = "allow";
	for (const f of findings) if (RANK[f.tier] > RANK[tier]) tier = f.tier;
	const reasons = [...new Set(findings.filter((f) => f.tier === tier).map((f) => f.reason))];
	const remote = [...new Set(findings.filter((f) => f.remote).map((f) => f.reason))];
	return { tier, reasons, remote };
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
			c = { ...c, cwd, root: gitRoot(cwd), pinned: [...(c.pinned ?? []), ...(c.root ? [c.root] : [])] };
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
		} else if ((cmd === "aws-vault" && w[1] === "exec") || (cmd === "op" && w[1] === "run")) {
			// `aws-vault exec profile -- cmd`, `op run -- cmd`
			const dd = w.indexOf("--");
			if (dd === -1) break;
			w = w.slice(dd + 1);
		} else if (WRAPPERS.has(cmd)) w = w.slice(1);
		else break;
	}
	return w;
}

const shortHas = (args: string[], ch: string) => args.some((a) => /^-[A-Za-z]+$/.test(a) && a.includes(ch));
function operands(args: string[]): string[] {
	const i = args.indexOf("--");
	const before = (i === -1 ? args : args.slice(0, i)).filter((a) => !a.startsWith("-") || a === "-");
	return i === -1 ? before : [...before, ...args.slice(i + 1)];
}

/** Non-flag words, skipping the values of options listed in `valueOpts`. */
function positionals(args: string[], valueOpts: Set<string> = new Set()): string[] {
	const out: string[] = [];
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		if (a === "--") {
			out.push(...args.slice(i + 1));
			break;
		}
		if (a.startsWith("-") && a !== "-") {
			if (!a.includes("=") && valueOpts.has(a)) i++;
			continue;
		}
		out.push(a);
	}
	return out;
}

/** Value of `-x v`, `--long v`, `--long=v` or `-xv` (for single-letter short names). */
function optValue(args: string[], names: string[]): string | undefined {
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		for (const n of names) {
			if (a === n) return args[i + 1];
			if (n.startsWith("--") && a.startsWith(n + "=")) return a.slice(n.length + 1);
			if (/^-[A-Za-z]$/.test(n) && a.startsWith(n) && a.length > 2 && !a.startsWith("--")) return a.slice(2);
		}
	}
	return undefined;
}

function write(target: string, cwd: string, ctx: PathContext, out: Finding[], how: string): void {
	const p = resolve(target, cwd, ctx);
	if (p === null) return; // unresolved $VAR: writes are not destructive enough to ask about
	const why = sensitive(p, ctx);
	if (why) out.push({ tier: "prompt", reason: `${how} writes to ${why}: ${show(target)}` });
}

function remove(target: string, recursive: boolean, cwd: string, ctx: PathContext, out: Finding[], how: string): void {
	const loc = locate(target, cwd, ctx);
	const shown = show(target);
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

/** File operands of `sed -i` / `perl -i` (the script is not a file). */
function inPlaceFiles(cmd: string, args: string[]): string[] {
	const files: string[] = [];
	let script = cmd === "perl"; // perl takes its script via -e
	let scriptSeen = false;
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		if (a === "") continue; // BSD `sed -i ''`
		if (cmd !== "perl" && (a === "-e" || a === "--expression" || a === "-f" || a === "--file")) {
			script = true;
			i++;
			continue;
		}
		if (cmd === "perl" && /^-[A-Za-z]*e$/.test(a)) {
			i++;
			continue;
		}
		if (a.startsWith("-")) continue;
		if (!script && !scriptSeen) {
			scriptSeen = true;
			continue;
		}
		files.push(a);
	}
	return files;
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

	if (remoteCheck(cmd, args, cwd, out)) return;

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
		case "mv": {
			const ops = operands(args);
			const t = args.indexOf("-t");
			const dest = t !== -1 ? args[t + 1] : ops[ops.length - 1];
			const sources = t !== -1 ? ops.filter((o) => o !== dest) : ops.slice(0, -1);
			for (const s of sources) {
				if (locate(s, cwd, ctx) === "protected") block(`mv moves a protected path: ${show(s)}`);
				else write(s, cwd, ctx, out, "mv");
			}
			if (dest !== undefined) write(dest, cwd, ctx, out, "mv");
			return;
		}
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
			for (const t of operands(args)) write(t, cwd, ctx, out, cmd);
			return;
		case "sed":
		case "gsed":
		case "perl":
			if (args.some((a) => /^-[A-Za-z]*i/.test(a) || a.startsWith("--in-place"))) {
				for (const f of inPlaceFiles(cmd === "gsed" ? "sed" : cmd, args)) write(f, cwd, ctx, out, `${cmd} -i`);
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
		case "systemctl":
			if (["stop", "disable", "mask", "kill"].includes(sub ?? "")) prompt(`systemctl ${sub} (service disruption)`);
			return;
		case "launchctl":
			if (["unload", "bootout", "remove", "disable"].includes(sub ?? "")) prompt(`launchctl ${sub} (service disruption)`);
			return;
		case "chezmoi":
			if (["apply", "update", "destroy", "purge", "init"].includes(sub ?? "") && !args.includes("--dry-run") && !args.includes("-n")) {
				prompt(`chezmoi ${sub} (overwrites files in your home directory)`);
			}
			return;
		default:
			if (cmd.startsWith("mkfs") || cmd.startsWith("newfs")) block(`${cmd} (filesystem formatting)`);
			return;
	}
}

// ---------------------------------------------------------------- remote mutations

/**
 * Commands that change something other people can see. Returns true when `cmd` is a remote CLI
 * (so local file rules are skipped), pushing a finding only when the call is not a read.
 */
function remoteCheck(cmd: string, args: string[], cwd: string, out: Finding[]): boolean {
	const ask = (what: string) => void out.push({ tier: "prompt", reason: `remote change: ${what}`, remote: true });
	const stop = (what: string) => void out.push({ tier: "block", reason: what, remote: true });
	switch (cmd) {
		case "aws":
			aws(args, ask, stop);
			return true;
		case "gh":
			gh(args, ask);
			return true;
		case "twg":
			twg(args, ask);
			return true;
		case "snow":
			snow(args, cwd, ask);
			return true;
		case "curl":
		case "wget":
		case "http":
		case "https":
		case "xh":
			httpClient(cmd, args, ask);
			return false; // still check `curl -o` / `wget -O` targets
		case "kubectl": {
			const [verb, next] = positionals(args, KUBE_VALUE_OPTS);
			if (verb === "delete") stop("kubectl delete (resource deletion)");
			else if (verb === "rollout" && ["status", "history"].includes(next ?? "")) return true;
			else if (verb && !KUBE_READ.has(verb)) ask(`kubectl ${verb}`);
			return true;
		}
		case "helm": {
			const [verb] = positionals(args, new Set(["-n", "--namespace", "--kube-context", "--kubeconfig"]));
			if (verb && !HELM_READ.has(verb)) ask(`helm ${verb}`);
			return true;
		}
		case "terraform":
		case "tofu": {
			const [verb, next] = positionals(args);
			if (verb === "destroy" || (verb === "apply" && args.includes("-destroy"))) stop(`${cmd} destroy (infrastructure teardown)`);
			else if (["apply", "import", "taint", "untaint", "force-unlock"].includes(verb ?? "")) ask(`${cmd} ${verb}`);
			else if (verb === "state" && ["rm", "mv", "push", "replace-provider"].includes(next ?? "")) ask(`${cmd} state ${next}`);
			else if (verb === "workspace" && next === "delete") ask(`${cmd} workspace delete`);
			return true;
		}
		case "pulumi":
		case "cdk":
		case "sam":
		case "serverless":
		case "sls": {
			const [verb, next] = positionals(args);
			if (["destroy", "remove"].includes(verb ?? "") || (cmd === "sam" && verb === "delete")) stop(`${cmd} ${verb} (infrastructure teardown)`);
			else if (["deploy", "up", "update", "bootstrap", "import", "refresh", "cancel", "sync"].includes(verb ?? "")) ask(`${cmd} ${verb}`);
			else if (cmd === "pulumi" && verb === "stack" && next === "rm") ask("pulumi stack rm");
			return true;
		}
		case "docker":
		case "podman": {
			const [verb, next] = positionals(args);
			if (verb === "push" || (verb === "image" && next === "push") || args.includes("--push")) ask(`${cmd} push (publishes an image)`);
			return false;
		}
		case "npm":
		case "pnpm":
		case "yarn":
		case "bun":
		case "cargo":
		case "poetry":
		case "uv":
		case "gem":
		case "twine":
		case "flit": {
			const verb = positionals(args)[0] ?? "";
			const publish = ["publish", "unpublish", "deprecate", "yank", "push", "upload"];
			if (publish.includes(verb) || (cmd !== "uv" && verb === "dist-tag" && args.includes("add"))) ask(`${cmd} ${verb} (publishes a package)`);
			return false;
		}
		case "gcloud":
		case "az": {
			const pos = positionals(args);
			if (["auth", "config", "login", "logout", "account", "version", "help"].includes(pos[0] ?? "")) return true;
			const verb = pos.find((p) => CLOUD_WRITE.test(p));
			if (verb) ask(`${cmd} … ${verb}`);
			return true;
		}
		default:
			return false;
	}
}

const AWS_VALUE_OPTS = new Set([
	"--profile", "--region", "--output", "--query", "--endpoint-url", "--color", "--ca-bundle",
	"--cli-read-timeout", "--cli-connect-timeout", "--cli-binary-format",
]);
const AWS_S3_VALUE_OPTS = new Set([...AWS_VALUE_OPTS, "--exclude", "--include", "--acl", "--storage-class", "--sse", "--content-type", "--cache-control", "--expires", "--grants", "--metadata"]);
const AWS_READ = /^(describe-|list-|get-|head-|lookup-|search-|scan$|query$|batch-get-|filter-|validate-|estimate-|simulate-|wait$|help$|tail$|start-query$|stop-query$|select-object-content$|decode-)/;

function aws(args: string[], ask: (w: string) => void, stop: (w: string) => void): void {
	const [service, op] = positionals(args, AWS_VALUE_OPTS);
	if (!service || !op || ["sts", "sso", "help"].includes(service)) return;
	if (service === "s3") {
		const pos = positionals(args, AWS_S3_VALUE_OPTS).slice(2);
		if (op === "rb" || (op === "rm" && args.includes("--recursive"))) return stop("aws s3 bulk deletion");
		if (op === "ls" || op === "presign") return;
		if (["cp", "sync"].includes(op)) {
			if (pos[pos.length - 1]?.startsWith("s3://")) ask(`aws s3 ${op} uploads to ${pos[pos.length - 1]}`);
			return;
		}
		return ask(`aws s3 ${op}`);
	}
	if (service === "configure" && ["list", "get", "list-profiles", "export-credentials"].includes(op)) return;
	if (!AWS_READ.test(op)) ask(`aws ${service} ${op}`);
}

const GH_READ: Record<string, string[] | "*"> = {
	pr: ["view", "list", "diff", "checks", "status", "checkout"],
	issue: ["view", "list", "status"],
	run: ["view", "list", "watch", "download"],
	repo: ["view", "list", "clone"],
	release: ["view", "list", "download"],
	workflow: ["view", "list"],
	gist: ["view", "list", "clone"],
	label: ["list"],
	secret: ["list"],
	variable: ["list", "get"],
	cache: ["list"],
	ruleset: ["list", "view", "check"],
	project: ["view", "list", "field-list", "item-list"],
	codespace: ["list", "view", "logs"],
	org: ["list"],
	search: "*", status: "*", browse: "*", auth: "*", config: "*", extension: "*", alias: "*", completion: "*", help: "*",
};

function gh(args: string[], ask: (w: string) => void): void {
	const pos = positionals(args, new Set(["-R", "--repo", "--hostname"]));
	const [group, verb] = pos;
	if (!group) return;
	if (group === "api") {
		const endpoint = pos[1] ?? "";
		if (endpoint === "graphql") {
			if (args.some((a) => /\bmutation\b/.test(a))) ask("gh api graphql mutation");
			return;
		}
		const fields = args.some((a) => /^(-f|-F|--field|--raw-field|--input)(=|$)/.test(a) || /^-[fF].+/.test(a));
		const method = (optValue(args, ["-X", "--method"]) ?? (fields ? "POST" : "GET")).toUpperCase();
		if (!["GET", "HEAD"].includes(method)) ask(`gh api ${method} ${endpoint}`);
		return;
	}
	const read = GH_READ[group];
	if (read === "*") return;
	if (read && verb && read.includes(verb)) return;
	if (read && !verb) return; // `gh pr` alone prints help
	ask(`gh ${group}${verb ? " " + verb : ""}`);
}

// twg (Atlassian CLI). Read leaves come from `twg help-map` (unstarred); writes are starred there.
const TWG_VALUE_OPTS = new Set([
	"-u", "--user", "-s", "--site", "-p", "--profile", "-o", "--output", "--api-version", "--timeout-ms",
	"--agent-fields", "--select", "--output-shape", "--output-file", "--mode",
]);
const TWG_READ = new Set([
	"get", "list", "query", "search", "view", "describe", "help", "help-map", "versions", "diff", "history", "download",
	"export", "export-status", "body-formats", "analytics", "bulk-get", "similar", "thumbnail", "changed", "deleted",
	"check", "pending", "enabled", "list-apps", "list-available-statuses", "get-public-link", "resolve-status",
	"org-tree", "workitem-tree", "work-tree", "search-code", "doctor", "version", "whoami", "status",
]);
const TWG_LOCAL = new Set(["auth", "login", "logout", "upgrade", "setup", "feedback", "help", "help-map", "config", "doctor", "skills", "default-site"]);
const TWG_WRITE = new Set([
	"accept", "ack", "acknowledge", "add", "add-favourite", "add-label", "add-member", "approve", "archive", "assign", "attach",
	"bulk-edit", "bulk-transition", "cancel", "cancel-delete", "change-owner", "clear", "clone", "close", "comment", "complete",
	"convert", "copy", "create", "create-bulk", "decline", "delete", "delete-draft", "disable", "disable-public-link", "edit",
	"enable", "enable-public-link", "escalate", "join", "link", "mark-complete", "merge", "move", "publish", "purge", "quarantine",
	"recover", "reject", "remove", "remove-favourite", "remove-label", "remove-member", "remove-request-changes", "rename",
	"reopen", "replace", "reply", "request", "request-changes", "rerun-failed", "reset", "reset-columns", "resolve", "restore",
	"rotate-key", "set", "set-owner", "share", "snooze", "star", "submit", "transition", "trash", "trigger", "unacknowledge",
	"unapprove", "unarchive", "unlink", "unshare", "unstar", "untrash", "unwatch", "update", "upload", "watch", "send", "post",
]);

function twg(args: string[], ask: (w: string) => void): void {
	// Command path = leading lowercase words after global options (ids, keys and quoted text end it).
	const cmdPath: string[] = [];
	for (let i = 0; i < args.length && cmdPath.length < 6; i++) {
		const a = args[i];
		if (a.startsWith("-")) {
			if (cmdPath.length) break;
			if (!a.includes("=") && TWG_VALUE_OPTS.has(a)) i++;
			else if (a === "--output-summary" && /^(none|stats|auto|inline)$/.test(args[i + 1] ?? "")) i++;
			continue;
		}
		if (!/^[a-z][a-z0-9-]*$/.test(a)) break;
		cmdPath.push(a);
	}
	if (!cmdPath.length || TWG_LOCAL.has(cmdPath[0])) return;
	if (cmdPath.length === 1 && cmdPath[0] === "resolve") return; // `twg resolve` (references → ARIs)
	const leaf = cmdPath[cmdPath.length - 1];
	if (TWG_READ.has(leaf)) return;
	if (TWG_WRITE.has(leaf) || cmdPath.some((w) => TWG_WRITE.has(w))) ask(`twg ${cmdPath.join(" ")}`);
}

const SQL_READ = /^(select|show|describe|desc|explain|list|ls|use|set|unset|get)\b/i;
const SQL_WRITE_ANYWHERE = /\b(insert|update|delete|merge|truncate|drop|create|alter|grant|revoke|copy|put|remove|undrop|call|execute)\b/i;

/** Null when every statement only reads, else a short description of the first writing statement. */
export function sqlWrite(sql: string): string | null {
	const clean = sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ").replace(/'(?:[^']|'')*'/g, "''");
	for (const raw of clean.split(";")) {
		const stmt = raw.trim().replace(/^\(+\s*/, "");
		if (!stmt) continue;
		if (/^alter\s+session\b/i.test(stmt)) continue;
		if (SQL_READ.test(stmt)) continue;
		if (/^with\b/i.test(stmt) && !SQL_WRITE_ANYWHERE.test(stmt)) continue;
		return stmt.split(/\s+/).slice(0, 2).join(" ").toUpperCase();
	}
	return null;
}

function snow(args: string[], cwd: string, ask: (w: string) => void): void {
	const [group, verb] = positionals(args, new Set(["-c", "--connection", "--role", "--database", "--warehouse", "--schema", "--format", "-q", "--query", "-f", "--filename"]));
	if (!group || ["connection", "helpers", "init"].includes(group)) return;
	if (group === "object" && ["list", "describe"].includes(verb ?? "")) return;
	if (group === "stage" && ["list-files", "list"].includes(verb ?? "")) return;
	if (group !== "sql") return ask(`snow ${group}${verb ? " " + verb : ""}`);
	if (args.includes("--help") || args.includes("-h")) return;
	const query = optValue(args, ["-q", "--query"]);
	const file = optValue(args, ["-f", "--filename"]);
	let sql = query ?? "";
	if (file !== undefined) {
		try {
			sql += ";" + readFileSync(path.resolve(cwd, file), "utf8");
		} catch {
			return ask(`snow sql -f ${file} (could not read the file to check it)`);
		}
	}
	if (query === undefined && file === undefined) return ask("snow sql from stdin (SQL not visible)");
	if (sql.includes(VAR)) return ask("snow sql with shell variables (SQL not fully visible)");
	const w = sqlWrite(sql);
	if (w) ask(`snow sql ${w}`);
}

const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\]|host\.docker\.internal|[\w.-]+\.localhost)$/i;

function httpClient(cmd: string, args: string[], ask: (w: string) => void): void {
	let method: string | undefined;
	let urls: string[];
	if (cmd === "curl") {
		method = optValue(args, ["-X", "--request"])?.toUpperCase();
		const data = args.some((a) => /^(-d|--data|--data-\w+|--json|-F|--form|--form-string|-T|--upload-file)(=|$)/.test(a) || /^-[dFT].+/.test(a));
		method ??= data ? (args.some((a) => a === "-T" || a.startsWith("--upload-file")) ? "PUT" : "POST") : "GET";
		urls = args.filter((a) => /^https?:\/\//.test(a) || /^[\w.-]+(:\d+)?\//.test(a));
		const u = optValue(args, ["--url"]);
		if (u) urls.push(u);
	} else if (cmd === "wget") {
		method = optValue(args, ["--method"])?.toUpperCase() ?? (args.some((a) => /^--(post|body)-(data|file)/.test(a)) ? "POST" : "GET");
		urls = args.filter((a) => /^https?:\/\//.test(a));
	} else {
		// httpie / xh: `http [METHOD] URL [items]`; data items (a=b, a:=b, a@file) imply POST.
		const pos = args.filter((a) => !a.startsWith("-"));
		const explicit = /^(GET|HEAD|OPTIONS|POST|PUT|PATCH|DELETE)$/i.test(pos[0] ?? "") ? pos.shift()!.toUpperCase() : undefined;
		const url = pos.shift() ?? "";
		urls = [url];
		method = explicit ?? (pos.some((p) => /^[^=:@]+(:=|=|@)/.test(p)) ? "POST" : "GET");
	}
	if (["GET", "HEAD", "OPTIONS"].includes(method)) return;
	const hosts = urls.map((u) => {
		try {
			return new URL(/^\w+:\/\//.test(u) ? u : "http://" + u).hostname;
		} catch {
			return u;
		}
	});
	if (hosts.length && hosts.every((h) => LOCAL_HOST.test(h) || LOCAL_HOST.test(`[${h}]`) || h === "::1")) return;
	ask(`${cmd} ${method} ${hosts.join(", ") || "(unknown host)"}`);
}

const KUBE_VALUE_OPTS = new Set(["-n", "--namespace", "--context", "--cluster", "--kubeconfig", "--user", "-s", "--server"]);
const KUBE_READ = new Set([
	"get", "describe", "logs", "top", "explain", "api-resources", "api-versions", "version", "cluster-info", "diff", "wait",
	"events", "port-forward", "auth", "config", "completion", "plugin", "help", "proxy", "kustomize",
]);
const HELM_READ = new Set([
	"list", "ls", "status", "get", "history", "show", "inspect", "template", "lint", "search", "repo", "version", "env",
	"dependency", "dep", "package", "pull", "fetch", "verify", "plugin", "completion", "help", "create", "diff",
]);
const CLOUD_WRITE = /^(create|delete|update|deploy|patch|set|add|remove|start|stop|restart|resize|import|apply|submit|run|reset|enable|disable|purge|rollback|cancel|upload|publish|invoke|execute|attach|detach|move|rename|assign|grant|revoke)(-|$)/;

// ---------------------------------------------------------------- git

function git(rawArgs: string[], cwd: string, ctx: PathContext, out: Finding[]): void {
	let args = [...rawArgs];
	// Skip global options: -C dir, -c k=v, --git-dir=..., etc.
	while (args[0]?.startsWith("-")) args = args.slice(["-C", "-c", "--git-dir", "--work-tree", "--namespace"].includes(args[0]) ? 2 : 1);
	const [sub, ...a] = args;
	const prompt = (reason: string): void => void out.push({ tier: "prompt", reason });
	const block = (reason: string): void => void out.push({ tier: "block", reason });

	switch (sub) {
		case "push":
			if (a.some((x) => /^--force|^--mirror$|^--delete$|^--prune$/.test(x)) || shortHas(a, "f") || shortHas(a, "d")) {
				out.push({ tier: "prompt", reason: "git push --force/--delete (rewrites or deletes remote history)", remote: true });
			} else if (operands(a).some((x) => x.startsWith("+") || x.startsWith(":"))) {
				out.push({ tier: "prompt", reason: "git push +refspec/:refspec (force or delete remote ref)", remote: true });
			}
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
