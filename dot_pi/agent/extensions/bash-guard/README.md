# bash-guard (pi extension)

Intercepts agent-issued `bash` tool calls and applies different protection depending on whether
the session is interactive (main session) or non-interactive (spawned subagent).

## Modes

Behaviour is determined at registration time by the `PI_SUBAGENT_ID` / `PI_SUBAGENT_NAME`
environment variables, which pi-herdr-agents sets in every spawned subagent process
(and which are absent in the main session).

### Main session — three tiers

Prompts only help when they are rare, so most commands run silently. Risk depends on
*what* a command does and *where*: changes inside the current git repo are recoverable, and
temp dirs (`/tmp`, `$TMPDIR`, `/var/folders`) are scratch space. Paths outside the project, `~`,
`/`, the repo root itself and `.git` are not. The logic lives in [`analyze.ts`](analyze.ts) and is
covered by [`analyze.test.ts`](analyze.test.ts).

| Tier | Examples |
|---|---|
| **Run silently** | pipes, redirects into the repo or `/dev/null`, all read-only git, `git add/commit/pull/fetch`, plain `git push`, `rm file` inside the repo, anything in temp dirs, `sed -i`/`mv`/`cp` inside the repo, plain `kill` |
| **Ask, with Abort as the default** | `git push --force`/`--delete`/`+ref`, `git reset --hard`, `git clean -f`, `git checkout -- …`, `git restore`, `git branch -D`, `git stash drop/clear`, `rm -r` inside the repo, `find -delete` inside the repo, any delete in a folder that is not a git repo, writes/moves/`sed -i` outside the project, `sudo`, `kill -9`, `xargs rm`, unresolvable `$VAR` delete targets, `cmd \| sh`, `chezmoi apply/update`, cloud `delete`, `systemctl/launchctl stop` |
| **Hard-block (no override)** | `rm -r`/`find -delete` outside the project, deleting `~`, `/`, the repo root or `.git`, `curl\|sh`, `dd of=/dev/…`, `mkfs`/`newfs`, `diskutil erase…`, partition tools, `shutdown`/`reboot`, `terraform destroy`, `kubectl delete`, `aws s3 rm --recursive`, `git reflog expire`, `git gc --prune` |

Details:

- `bash -c '…'`, `sh -c`, `eval`, `sudo`, `env`, `xargs`, `nohup`, `timeout` are unwrapped and the
  inner command is analyzed. `cd` within a command is tracked (a `cd` into another git repo makes
  that repo the "project"; the session repo root stays protected).
- Heredoc bodies are treated as data, not commands. Newlines separate commands.
- In the dialog, **Abort is selected by default**: a reflexive Enter cancels; running requires ↓ then Enter.
- If aborted, the model gets a clear reason, and the exact command is auto-blocked for 60 s to
  prevent retry loops.
- For hard-blocked commands, the agent is told to propose an alternative or ask you to run it with `!`.

There is no on/off toggle anymore: the silent tier is meant to cover normal work.

### Subagent (`PI_SUBAGENT_ID` or `PI_SUBAGENT_NAME` set) — headless hard-block

Spawned subagents run unattended in their own pane, so prompting is not useful. Instead,
a focused set of catastrophic/unrecoverable operations is hard-blocked with no user interaction:

| Pattern | Reason |
|---|---|
| `rm -r` / `-rf` / `-Rf` | Recursive deletion |
| `sudo` | Elevated privileges |
| `curl\|sh`, `wget\|sh` | Pipe to shell (remote code execution) |
| `mkfs*`, `newfs_*` | Filesystem formatting |
| `wipefs` | Disk signature wipe |
| `diskutil erase/zeroDisk/secureErase/reformat` | Destructive disk operation |
| `dd of=/dev/…` | Raw disk write |
| `parted`, `fdisk`, `gdisk`, `sgdisk` | Partition table management |
| `cryptsetup` | Disk encryption management |
| `zpool` | ZFS pool management |
| `shutdown`, `reboot`, `halt`, `poweroff` | System power operation |
| `terraform destroy` | Infrastructure teardown |
| `kubectl delete` | Kubernetes resource deletion |
| `aws s3 rm --recursive` | Bulk S3 deletion |
| `git commit` | Main-session operation |
| `git pull` | Main-session operation |
| `git push` | Main-session operation |
| `git reset --hard` | Discard all uncommitted changes |
| `git clean -f` | Delete untracked files |
| `git reflog expire` | Remove recovery history |
| `git gc --prune` | Prune unreachable objects |

All other commands (including routine git operations) pass through unaffected.

bash-guard also limits which roles a subagent may launch, keyed on `PI_SUBAGENT_AGENT`
(`ALLOWED_CHILD_AGENTS` in [`index.ts`](index.ts)): `worker` and `deep` may only launch `scout` or
`researcher`, and must name the role in the `agent` field. pi-herdr-agents only offers an
all-or-nothing `spawning` switch per role.

## Install

Auto-discovered from `~/.pi/agent/extensions/bash-guard/`. Run `/reload` in pi.

## Limits

- Scope: `bash` tool calls only (`write`/`edit` and user `!` commands are not intercepted).
- It is a seatbelt, not a sandbox: code run by interpreters (`python -c`, `node -e`, scripts,
  `make`) is not inspected, and `rm file` inside the repo deletes untracked files silently.
- `--bash-guard-auto-allow`: main-session flag that runs prompt-tier commands when there is no UI
  (e.g. running pi non-interactively). Hard blocks still apply. No effect in subagent sessions.
