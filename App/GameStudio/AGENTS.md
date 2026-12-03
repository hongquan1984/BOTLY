# GameStudio Operating Rules

This folder is the control plane for the mobile-app studio that builds and verifies the source workspace at `D:\botly\App`.

## Mission

Deliver mobile-app work end to end through explicit ownership, evidence-based handoffs, independent QA, and a release gate. A fluent status message is never proof of completion.

## Source-of-truth order

1. The task packet in `tasks/`.
2. The role brief in `agents/`.
3. The assigned skill in `.agents/skills/`.
4. The handoff contract in `.agents/handoffs/`.
5. The product and repository documents in `D:\botly\App`.
6. The actual source, test, build, and runtime evidence.

## Mandatory agent behavior

- Read the task packet and applicable repository `AGENTS.md` before acting.
- Stay inside the assigned scope and write ownership map.
- Do not silently broaden the task or overwrite another agent's work.
- Do not report `DONE` without commands, results, changed files, and remaining risks.
- If blocked, report the exact failing command, error, attempted alternatives, and the next dependency.
- Never create fake credentials, demo sessions, mock data, or auth bypasses to make a test pass.
- Do not treat static typecheck or a contract mock as proof of authenticated runtime behavior.
- QA agents are read-only unless a task explicitly says otherwise.
- The PM may coordinate and integrate, but QA owns the release verdict.
- A role defines ownership; a skill defines the procedure. Every task must name at least one skill before work starts.
- Load skills just in time. Do not preload every role, policy, or historical report.
- Every handoff must use the fields in `.agents/handoffs/handoff.schema.json`; chat text alone is not a handoff.
- A completed worker report is not a completed task. The coordinator must wait for the next gate owner and record the transition.

## Required local verification

From this folder run:

```powershell
npm run validate
```

For the application, run only the commands required by the task packet and record them in the report.

## Completion rule

The only valid completion path is:

`In Progress -> Review -> QA -> Ready Release -> Done`

Any failed gate returns the task to `Rework`. A worker cannot close a task by itself.

## Control Tower execution loop

For every delegated task, the Control Tower must run this loop:

```text
Dispatch to the named role thread
  -> wait for completion or blocker
  -> read the latest report and changed evidence
  -> update task/board state
  -> dispatch the next reviewer, QA lane, release gate or rework owner
  -> wait again
```

- Sending a message is not monitoring and is not completion.
- `idle`, `completed`, `unread` or a new report must be checked explicitly after dispatch.
- A worker report must be converted into a structured handoff before the next role is activated.
- The Control Tower must not end the orchestration loop while an assigned thread is still active, unless an external blocker is recorded with its exact command/error and next dependency.
- A task is `Done` only after the final evidence is read, the applicable QA verdict is recorded, and the Control Tower accepts the handoff.

## Required control-plane files

- `.agents/agent-skill-matrix.md` maps roles to primary and secondary skills.
- `.agents/workflows/` defines the canonical order for feature, rework, QA and release work.
- `.agents/skills/<skill>/SKILL.md` defines inputs, procedure, evidence, PASS/BLOCK rules and handoff output.
- `.agents/handoffs/handoff.schema.json` defines the minimum structured handoff.

## Antigravity file bridge

Antigravity publishes execution state through `BOARD.md` and `reports/`. The
Control Tower can run `node scripts/control-tower-watch.mjs` from this folder
to append bridge events to `.tmp/control-tower-events.jsonl`. The watcher is an
evidence collector; it does not replace reading the latest report, validating
the QA verdict, or advancing the task gate.

## Mandatory Antigravity handoff

Chat text from Antigravity is not a handoff. After every meaningful worker
result, the coordinator must write or update
`.tmp/antigravity-handoff.json` using
`schemas/antigravity-handoff.schema.json`, and update the matching row and
operating note in `BOARD.md`. The handoff must include:

- `taskId`, the Antigravity `conversationId`, and the latest `cursor` when available;
- `status`, `updatedAt`, and a concise evidence-based `summary`;
- exact `reports`, `changedPaths`, and `commands`;
- `blocker` (null when none) and the authorized `nextOwner`.

The Control Tower reads this handoff after every wait cycle. A chat response
without this file update is treated as progress text only, not completion.
