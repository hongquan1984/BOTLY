# Delivery Workflow

## 1. Intake

The Control Tower records the user outcome, product area, priority, deadline, and non-negotiable constraints. It does not jump directly to code.

## 2. PM planning

PM Mobile creates a task packet with owner, reviewer, QA lane, dependencies, file boundaries, acceptance criteria, test commands, and rollback notes.

## 3. Design and contract

Product/Game Design defines behavior. Tech Lead defines interfaces. DB/API contracts are agreed before independent clients are wired to them.

## 4. Parallel implementation

PM starts only non-conflicting lanes in parallel. Every worker writes a short progress update and keeps the task evidence current.

## 5. Integration review

Tech Lead checks contract compatibility, migration safety, scope, and cross-module behavior. Failed review returns the task to `Rework`.

## 6. Independent QA

QA runs the task's acceptance matrix. QA records expected/actual, severity, reproduction steps, environment, and evidence. A worker's “pass” is not a QA verdict.

## 7. Repair loop

PM creates follow-up work for every P0/P1 or release-blocking defect. The original task stays open until the new evidence satisfies the same gate.

## 8. Release gate

Release Engineer verifies a fresh build/export, artifact identity, environment configuration, rollback path, and the final QA Manager verdict. Control Tower makes the final publish decision.
