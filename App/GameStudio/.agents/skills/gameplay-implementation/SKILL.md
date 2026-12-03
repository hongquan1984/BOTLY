---
name: gameplay-implementation
description: Implement explicit gameplay state transitions, recovery and persistence handoffs.
---

## Procedure

1. Model states and allowed transitions before editing UI.
2. Keep clue, puzzle, conclusion, retry and reward state separate and explicit.
3. Preserve state across navigation, reload and API retry; do not use local-only state when persistence is required.
4. Add focused state/contract tests for success, failure, replay and recovery.
5. Hand off changed files, state table, commands and remaining runtime gaps.
