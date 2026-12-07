# Pi coding agent

Managed on `dev` machines: `~/.pi/agent/settings.json` (only the keys set in `modify_settings.json`), `keybindings.json`, global `AGENTS.md` instructions, local extensions, skills and subagent definitions. Credentials, sessions, caches, installed packages and browser profiles are excluded by `.chezmoiignore` and `.gitignore`.

| Extension | What it does |
|-----------|--------------|
| `ask-user-question` | Lets the agent ask you a question: free text, single or multi-select, with an "other" option |
| `bash-guard` | Runs routine `bash` calls silently, asks (Abort by default) for risky ones, hard-blocks catastrophic ones |
| `browser` | Playwright Chromium tools for debugging live web apps (off by default, `/browser on`) |
| `custom-header` | Startup header with a binary-π logo |
| `web-fetch` | URL → readable markdown (HTML, PDF, text); public URLs fall back to Jina Reader |
| `web-search` | **Mine.** Web search via Tavily, with bounded output and offline tests |

| Skill | What it does |
|-------|--------------|
| `analyze-sessions` | Cost, prompt-pattern and transcript search over past Pi sessions |
| `brief` | **Mine.** Interviews you into a brief for a long unattended task, then hands research to the `deep` subagent and code to Claude Code on the web |
| `pdf-reader` | Text extraction, search and page rendering for PDFs (PyMuPDF) |
| `web-debug` | Playbook for verifying frontend behaviour by driving the live page |
| `youtube-transcript` | Video title and captions as JSON (yt-dlp) |

Packages: [pi-herdr-agents](https://github.com/giuseppecrj/pi-herdr-agents) (async subagents in Herdr panes or Herdr Core terminals; the Herdr app is installed by the macOS package script on Apple Silicon, so run Pi inside it; the [herdr-nvim](https://github.com/ChmaraX/herdr-nvim) mod is installed by `run_after_26-herdr-nvim.sh` at a pinned version once Herdr is open, and `~/.config/herdr-nvim/config.toml` turns off Herdr's Neovim file tree so `<leader>e` stays on neo-tree) with `scout`, `researcher`, `worker` and `deep` (long unattended research, reports to Obsidian) definitions in `dot_pi/agent/agents`, and [pi-obsidian](https://www.npmjs.com/package/pi-obsidian). See [`dot_pi/agent/extensions/README.md`](../dot_pi/agent/extensions/README.md) for details.

Pi itself is installed separately. After the first apply on a new machine, install the extensions' dependencies (review the manifests first):

```sh
cd ~/.pi/agent/extensions
npm ci --ignore-scripts
for d in bash-guard browser web-fetch; do npm --prefix "$d" ci --ignore-scripts; done
npm run typecheck && npm test
```

Then log in to your provider inside Pi (`/login`). For web search, set `TAVILY_API_KEY` or create `~/.pi/agent/extensions/web-search/auth.json` locally (`chmod 600`); never commit keys.
