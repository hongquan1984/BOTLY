---
name: acceptance-design
description: Turn a product decision into observable, testable acceptance criteria without weakening safety or persistence boundaries.
---

## Procedure

1. Read the affected user flow, business rules, current implementation and open QA findings.
2. State the player-visible behavior, saved state, reward/economy effect and recovery behavior.
3. Define what is server-authoritative versus client presentation-only.
4. Write positive, negative, replay, concurrent and cross-session acceptance cases.
5. Name the owner, reviewer, QA evidence and explicit out-of-scope behavior.

## Block conditions

Block a decision that requires client-authoritative rewards, fake consent/auth, fabricated legacy data or an acceptance claim that cannot be observed in the intended runtime.

## Handoff output

Decision ID, changed acceptance text, cases, non-goals, security/persistence boundary, and the next implementation owner.
