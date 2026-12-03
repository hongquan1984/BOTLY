# GameStudio

GameStudio is the operating system for the mobile-app team working on the source workspace at:

`D:\botly\App`

Primary mobile app:

`D:\botly\App\healthclues-mobile`

This folder contains the studio's role briefs, task packets, reports, acceptance gates, and small Node utilities. It does not replace the application source and it does not pretend to spawn agents by itself. The Codex Control Tower uses these files when creating or steering PM, implementation, QA, and release threads.

## Studio shape

- `Control Tower`: final coordination, prioritization, and truth check.
- `PM Mobile`: decomposes work, assigns owners, tracks dependencies, and drives rework.
- `Tech Lead`: architecture and integration review.
- `Product/Game Design`: user flows, game rules, content, and acceptance criteria.
- `UI/UX`: interaction and visual system.
- `Mobile Frontend`: React Native/Expo screens and navigation.
- `Game Logic`: state machine, scenes, clues, puzzles, and progression.
- `Backend/API`: routes, contracts, errors, and runtime behavior.
- `DB/Data`: schema, migration, seed, persistence, and cross-device correctness.
- `Auth/Security`: session boundaries, secrets, abuse cases, and release security.
- `QA`: functional, visual/device, API/data, and release/security verification.
- `Release`: build, export, artifact, deployment, rollback, and publish readiness.

## Quick start

This control plane uses only Node built-ins.

```powershell
npm run validate
npm run task:new -- --id TSK-0001 --title "Example task" --type feature --priority P1 --owner pm-mobile
npm run report -- --id TSK-0001 --status In Review --summary "Handoff prepared" --evidence "npm run validate"
```

PowerShell may require quoting values that contain spaces.

## Task rule

Every task has one accountable owner, one reviewer, one QA lane, explicit dependencies, and a definition of done. Parallel work is allowed only when agents do not compete for the same mutable files or runtime resources.

## Release rule

No mobile release is approved when any P0/P1 issue remains open, authenticated runtime is unverified, data persistence is only local, a build/export is unproven, or the QA Manager has not issued `PASS`.

## External references used for this design

- OpenAI multi-agent guidance: delegate bounded independent work, keep shared writes coordinated.
- Codex guidance: durable repository instructions belong in `AGENTS.md` and long-running work needs explicit outcome, constraints, and verification.
- Expo Workflows: keep build, test, artifact, and release automation in a repeatable workflow.
- React Native testing guidance: combine fast tests with E2E coverage for vital flows such as authentication and core gameplay.
