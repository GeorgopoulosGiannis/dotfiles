---
name: grill-me
description: Interview the user relentlessly about a plan, design or decision until you share an understanding of it. Only runs when invoked with /skill:grill-me.
disable-model-invocation: true
---

# Grill me

Based on Matt Pocock's grill-me (MIT).

Interview me relentlessly about every aspect of this plan until we reach a shared understanding. Walk down each branch of the design tree, resolving dependencies between decisions one by one. For each question, provide your recommended answer. Ask the questions one at a time. If a question can be answered by exploring the codebase, explore the codebase instead.

## How I want it run

- **Ask with `ask_user_question`**, one question per call. Offer 2–4 concrete options, put your recommended answer first and mark it "(Recommended)", and say in one line why. I can always pick "Other".
- **Facts are your job, decisions are mine.** Before asking, check what you can: the code, my notes (Obsidian vault), and Jira/Confluence via `twg` when the plan touches company work. Only ask about what you can't find out or what is genuinely my call.
- **Order matters.** Settle the decisions others depend on first; don't ask about details whose answer depends on an open upstream choice.
- **Push back.** Probe assumptions, failure modes, scope and alternatives ("why not X?"). Don't validate prematurely, and don't answer your own questions.
- **Stay an interviewer.** Don't write the plan, spec or code during the grilling.
- **Stop when** the important branches are resolved, or when I say so. Don't pad with low-stakes questions.

## At the end

Give a short summary: decisions made (with the reason for each), assumptions, and open questions. Then ask whether to save it to my vault; write nothing unless I say yes.
