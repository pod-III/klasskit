---
name: checkpoint
description: Summarize current chat progress into STATE.md so a fresh chat session can start cleanly
---

# Checkpoint Skill

When invoked or asked to checkpoint, concisely overwrite `STATE.md` in the project root so a new session can resume without re-reading chat history.

## Instructions

1. Review the current session's goal, completed work, modified/created files, and remaining tasks.
2. Overwrite `STATE.md` using these exact sections:
   - `## Current Goal` — 1–2 sentences describing the active objective.
   - `## Completed` — Concise bullet list of finished work and modified file paths.
   - `## In Progress` — Any half-finished work, blockers, or decisions made.
   - `## Next Steps` — Ordered, actionable next steps for the next session.
3. Keep `STATE.md` brief and scannable (under 40 lines). Do not paste raw logs or large code snippets.
