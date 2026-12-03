---
name: task-decomposition
description: Convert a product outcome into bounded owner tasks with dependencies and gates.
---

## Procedure

1. Read the task packet, role registry, current board and relevant product specs.
2. Name the affected user flow, business rule, use case, UI, schema/security boundary and acceptance case.
3. Split work by disjoint write scope; serialize shared contracts, migrations and release runtime.
4. Assign owner, reviewer, QA lane, commands, evidence and rollback notes.
5. Mark unknowns as blockers or decisions; never hide them in prose.

## Required output

Task packet plus a handoff containing scope, dependencies, acceptance criteria, verification commands and one concrete next action.

## Pass/block rules

PASS means every task has an owner and gate. BLOCK means an external decision, credential, device or environment is missing.
