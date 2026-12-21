# Pi extensions

Local extensions, auto-discovered from `~/.pi/agent/extensions/*/index.ts` (use `/reload` after
editing). Each lives in its own folder. For type-checking and tests, see [DEVELOPMENT.md](DEVELOPMENT.md).

`ask-user-question`, `bash-guard`, `browser` and `web-fetch` (and the skills in `../skills/` except `brief`) come from
[amosblomqvist/pi-config](https://github.com/amosblomqvist/pi-config) with small changes, and
`custom-header` started from it. `web-search` is my own.

| Extension | Description |
|---|---|
| [`ask-user-question`](ask-user-question/index.ts) | `ask_user_question` tool: the agent asks you a single question (free text, single- or multi-select, with an "other" option). |
| [`bash-guard`](bash-guard/README.md) | Sorts agent `bash` calls into run silently / confirm (Abort by default) / hard-block, based on what they do and where (inside the repo vs outside). Subagents use a fixed hard-block list. |
| [`browser`](browser/README.md) | Playwright-driven headless Chromium tools (`browser_*`) for debugging live web apps; off by default, enabled per session with `/browser on`. |
| [`custom-header`](custom-header/index.ts) | Startup header with a "binary π" logo; `/builtin-header` restores the default. |
| [`diagrams`](diagrams/README.md) | `diagram` tool: interactive Archify diagrams with an inline terminal preview and a live browser viewer; `/diagram auto\|always\|off`, `/diagrams`. |
| [`task`](task/index.ts) | `/task`: pick an open Obsidian task note (★ = has `## Handoff`) and start the agent scoped to just that note and its project. |
| [`terminal-title`](terminal-title/index.ts) | Terminal title `π - <session name or first prompt>` instead of `π - <folder>`, so Herdr's sidebar and tabs can tell Pi sessions in one repo apart. |
| [`web-fetch`](web-fetch/README.md) | `web_fetch` tool: URL → readable markdown (HTML, PDF, text), with a guarded Jina Reader fallback. |
| [`web-search`](web-search/README.md) | `web_search` tool backed by Tavily basic search (needs `TAVILY_API_KEY`). |

## Packages

Third-party Pi packages installed through the `packages` array of `settings.json` (managed by
[`modify_settings.json`](../modify_settings.json) in the dotfiles source):

- [`npm:pi-herdr-agents`](https://github.com/giuseppecrj/pi-herdr-agents) — async subagents in
  [Herdr](https://herdr.dev/) panes or Herdr Core terminals, with a live status widget, interrupt,
  cancel and resume. It ships no roles; the `scout`, `researcher` and `worker` agents in `../agents/`
  are based on the bundled agents of
  [amosblomqvist/pi-interactive-subagents](https://github.com/amosblomqvist/pi-interactive-subagents).
- [`npm:pi-obsidian`](https://www.npmjs.com/package/pi-obsidian) — read, write, search and visualize
  Obsidian vaults.

Machine-specific packages (work machines) are appended by `modify_settings.json` from a private fragment.
