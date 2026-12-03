# Reporting Protocol

## Progress update

Use this compact format at a meaningful milestone:

```text
TASK: TSK-xxxx
STATUS: In Progress | Review | QA | Rework | Blocked | Done
OWNER: agent-id
CHANGED: files or modules
VERIFIED: commands and short results
NEXT: one concrete next action
BLOCKER: none, or exact error and dependency
```

## Final implementation report

The owner must include:

- Scope completed and scope intentionally not touched.
- Changed files.
- Commands run and exit/result.
- Runtime URL/device/environment when relevant.
- Known limitations and risks.
- Suggested handoff to reviewer and QA.

## Final QA report

QA must include:

- Environment and artifact identity.
- Test matrix.
- PASS items with evidence.
- BLOCK items with severity and reproduction steps.
- Whether the failure is code, data, environment, or missing credential.
- Explicit verdict: `PASS`, `PASS WITH WAIVER`, or `BLOCK`.
