# Agent Registry

The Codex project should contain one persistent thread per role below. A task-specific subagent may be spawned for bounded work, but it must report back to the role owner and must not become an untracked project manager.

## Control and ownership

| Agent ID | Thread title | Owns | Must never do |
|---|---|---|---|
| pm-mobile | PM Mobile — GameStudio | backlog, decomposition, dependencies, rework | close a task without QA evidence |
| tech-lead | Tech Lead — GameStudio | architecture, contracts, integration review | silently rewrite another lane |
| qa-manager | QA Manager — GameStudio | test plan, verdict, release veto | approve on static evidence only |
| release-engineer | Release Engineer — GameStudio | build, artifact, publish gate | publish while QA is BLOCK |

## Build lanes

| Agent ID | Primary responsibility | Typical handoff |
|---|---|---|
| product-game-design | user flow, game rules, content | acceptance criteria |
| ui-ux | interaction and visual system | annotated UI acceptance |
| mobile-frontend | React Native/Expo implementation | screen and navigation evidence |
| game-logic | scenes, clues, puzzle state, progression | state-machine tests |
| backend-api | API routes, auth boundary, errors | API contract and runtime evidence |
| db-data | schema, migration, seed, persistence | migration and readback evidence |
| auth-security | session, token, secret, abuse controls | security review |

## Verification lanes

| Agent ID | Focus |
|---|---|
| qa-functional | critical user journeys and acceptance criteria |
| qa-visual-device | mobile portrait/landscape, touch, responsive layout |
| qa-api-data | authenticated API, DB round-trip, reload, cross-device |

## Agent brief contract

Every Codex thread created from this registry must receive:

1. Its role file from `agents/`.
2. The current task packet.
3. The applicable source path and write boundary.
4. Required tests and evidence format.
5. The escalation rule for blockers.

## Skill contract

Every task packet must also name its active skill(s) from `.agents/skills/`. The coordinator routes work using `.agents/agent-skill-matrix.md` and the applicable workflow in `.agents/workflows/`.

An agent may report `PASS` only when its assigned skill's evidence requirements are satisfied. A handoff must include the task ID, source/artifact identity, commands, results, known risks, blocker state, and the next authorized owner. A report without these fields is an update, not a handoff.

## Mandatory dispatch and wait rule

The coordinator must not fire-and-forget an assignment. Every dispatch is paired with an explicit wait/read cycle. After a worker completes, the coordinator reads the final report, updates the task state, and dispatches the next gate owner or rework owner. The loop ends only at `Done` or a recorded external `Blocked` state.
