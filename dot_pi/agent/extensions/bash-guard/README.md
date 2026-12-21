# bash-guard (pi extension)

Intercepts agent-issued `bash` tool calls and applies different protection depending on whether
the session is interactive (main session) or non-interactive (spawned subagent).

## Modes

Behaviour is determined at registration time by the `PI_SUBAGENT_ID` / `PI_SUBAGENT_NAME`
environment variables, which pi-herdr-agents sets in every spawned subagent process
(and which are absent in the main session).

### Main session — three tiers

Prompts only help when they are rare, so most commands run silently. A prompt is for one of
three things:

1. **Remote changes other people can see.** Each remote CLI has an allowlist of read verbs;
   anything else asks. Covers `aws` (also behind `aws-vault exec … --`), `gh` (including
   `gh api` methods and GraphQL mutations), `twg` (Jira, Confluence, artifacts…), `snow sql`
   (the SQL is classified, including `-f` files), `curl`/`wget`/`http` writes to hosts other than
   localhost, `kubectl`, `helm`, `terraform`, `pulumi`/`cdk`/`sam`/`serverless`, `docker push`,
   package publishing, and `gcloud`/`az`. Plain `git push` stays silent; force/delete pushes ask.
2. **Local changes that cannot be undone.** Changes inside a git repo are recoverable and temp
   dirs are scratch space; deletes elsewhere, destructive git, `chezmoi apply` and `sudo` ask.
3. **Writes to sensitive files**: `~/.ssh`, `~/.aws`, `~/.gnupg`, `~/.kube`, `~/.docker`,
   `~/.config/gh`, `~/.netrc`, `~/.npmrc`, `~/.pypirc`, `~/.gitconfig`, shell rc files,
   `~/Library/LaunchAgents`, Pi's `auth.json`, the repo's `.git`, devices and system paths.
   Writes anywhere else (including unresolved `$VAR` targets) run silently.

The logic lives in [`analyze.ts`](analyze.ts) and is covered by [`analyze.test.ts`](analyze.test.ts).

| Tier | Examples |
|---|---|
| **Run silently** | reads of any kind (`aws … describe-*`, `gh pr view`, `twg … get/query/search`, `snow sql -q "SELECT …"`, `curl` GET), pipes, redirects, `git add/commit/pull/push`, `rm file` inside the repo, anything in temp dirs, writes to non-sensitive paths, plain `kill` |
| **Ask, with Abort as the default** | remote changes (`gh pr create`, `twg confluence content update`, `aws ecs update-service`, `snow sql "DELETE …"`, `curl -X POST https://…`, `kubectl apply`, `terraform apply`, `npm publish`), `git push --force`/`--delete`, `git reset --hard`, `git clean -f`, `git checkout -- …`, `git restore`, `git branch -D`, `git stash drop/clear`, `rm -r` inside the repo, deletes outside a git repo or outside the project, writes to sensitive files, `sudo`, `kill -9`, `xargs rm`, unresolvable delete targets, `cmd \| sh`, `chezmoi apply/update`, `launchctl bootout` |
| **Hard-block (no override)** | `rm -r`/`find -delete` outside the project, deleting `~`, `/`, the repo root or `.git`, `curl\|sh`, `dd of=/dev/…`, `mkfs`/`newfs`, `diskutil erase…`, partition tools, `shutdown`/`reboot`, `terraform destroy`, `cdk/pulumi destroy`, `kubectl delete`, `aws s3 rm --recursive`/`rb`, `git reflog expire`, `git gc --prune` |

Details:

- `bash -c '…'`, `sh -c`, `eval`, `sudo`, `env`, `xargs`, `nohup`, `timeout`, `aws-vault exec --`
  and `op run --` are unwrapped and the inner command is analyzed. `cd` within a command is
  tracked (a `cd` into another git repo makes that repo the "project"; the session repo root
  stays protected).
- Comments and heredoc bodies are treated as data, not commands. Newlines separate commands.
- If the analyzer cannot parse or throws, it asks rather than running silently.
- The dialog title states the reason. **Abort is selected by default**: a reflexive Enter
  cancels; running requires ↓ then Enter.
- If aborted, the model gets a clear reason, and the exact command is auto-blocked for 60 s to
  prevent retry loops.
- For hard-blocked commands, the agent is told to propose an alternative or ask you to run it with `!`.

There is no on/off toggle: the silent tier is meant to cover normal work.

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

Remote changes (the same rules as the main session's remote tier) are also blocked, so a
subagent cannot edit Confluence, open PRs or write to AWS on its own. All other commands
(including routine git operations) pass through unaffected.

bash-guard also limits which roles a subagent may launch, keyed on `PI_SUBAGENT_AGENT`
(`ALLOWED_CHILD_AGENTS` in [`index.ts`](index.ts)): `worker` and `deep` may only launch `scout` or
`researcher`, and must name the role in the `agent` field. pi-herdr-agents only offers an
all-or-nothing `spawning` switch per role.

## Install

Auto-discovered from `~/.pi/agent/extensions/bash-guard/`. Run `/reload` in pi.

## Limits

- Scope: `bash` tool calls only (`write`/`edit` and user `!` commands are not intercepted).
- It is a seatbelt, not a sandbox: code run by interpreters (`python -c`, `node -e`, scripts,
  `make`, boto3) is not inspected, and `rm file` inside the repo deletes untracked files silently.
- Non-bash tools (MCP tools such as Datadog, `write`/`edit`) are not covered.
- `ssh host cmd`, `psql` and `mysql` are not inspected. Unknown `gh` extensions always ask.
- `--bash-guard-auto-allow`: main-session flag that runs prompt-tier commands when there is no UI
  (e.g. running pi non-interactively). Hard blocks still apply. No effect in subagent sessions.
