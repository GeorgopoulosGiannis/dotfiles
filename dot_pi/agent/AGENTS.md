# Subagents

When the subagent tools are available (in the main session, load them with `tool_search`, query `subagent`):

- Delegate recon of unfamiliar code to a `scout` instead of grepping and reading many files yourself, and open-ended web research to a `researcher`. Read directly when you already know the few files you need.
- Run independent investigations in parallel, as separate `subagent` calls in one turn.
- Always launch a named role (`agent` field). Omit `model` and `thinking` so the role's own defaults apply.
- Give each subagent one bounded task with all the context it needs; it cannot see this conversation. Results arrive on their own, so do not poll.
