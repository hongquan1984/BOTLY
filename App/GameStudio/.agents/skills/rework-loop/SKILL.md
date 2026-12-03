---
name: rework-loop
description: Turn a failed gate into a bounded correction, retest and explicit state transition.
---

## Procedure

1. Copy the exact failed criterion and reproduction into the new task.
2. Assign one owner and disjoint write scope; preserve the original gate.
3. Require a changed-file list, commands, new artifact identity and remaining risks.
4. Send to Tech Lead, then QA, then Release when applicable.
5. Close only after the same failure is retested on the new candidate.

## Block conditions

Keep `Rework` or `Blocked` when the environment, device, decision or evidence is unavailable. Do not convert silence into DONE.
