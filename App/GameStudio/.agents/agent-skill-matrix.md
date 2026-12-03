# GameStudio Agent–Skill Matrix

| Role | Primary skills | Secondary skills | Default next handoff |
|---|---|---|---|
| pm-mobile | task-decomposition, rework-loop | handoff-packaging | tech-lead or owner |
| product-game-design | acceptance-design | economy-safety, handoff-packaging | tech-lead |
| tech-lead | contract-review, integration-review | rework-loop | qa-manager or owner |
| ui-ux | visual-device-qa | mobile-implementation | qa-visual-device |
| mobile-frontend | mobile-implementation | authenticated-e2e | tech-lead |
| game-logic | gameplay-implementation | authenticated-e2e | tech-lead |
| backend-api | api-contract-review | authenticated-e2e, security-review | tech-lead |
| db-data | migration-verification | authenticated-e2e, security-review | tech-lead |
| auth-security | security-review | api-contract-review | qa-manager |
| qa-manager | authenticated-e2e, qa-verdict | visual-device-qa, api-data-qa | release-engineer or rework |
| qa-functional | authenticated-e2e | qa-verdict | qa-manager |
| qa-visual-device | visual-device-qa | qa-verdict | qa-manager |
| qa-api-data | api-data-qa | qa-verdict | qa-manager |
| release-engineer | release-audit | migration-verification | control-tower |

## Routing rules

- A worker owns implementation evidence; QA owns the verdict.
- Tech Lead reviews contracts before QA consumes a new integration candidate.
- Release Engineer audits the exact artifact QA tested, never a nearby export.
- Product decisions are required when an acceptance rule conflicts with a security or persistence boundary.
