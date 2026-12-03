# Studio Organization

## Recommended hierarchy

```text
Control Tower (Codex)
└── PM Mobile / Producer
    ├── Product & Game Design
    ├── Tech Lead / Architect
    │   ├── UI/UX
    │   ├── Mobile Frontend
    │   ├── Game Logic
    │   ├── Backend/API
    │   ├── DB/Data
    │   └── Auth/Security
    ├── QA Manager (independent veto)
    │   ├── Functional QA
    │   ├── Visual/Device QA
    │   └── API/Data QA
    └── Release Engineer
```

## Why one PM

One mobile product needs one accountable coordinator. Multiple PMs may work on separate products, but multiple PMs owning the same backlog create conflicting priorities, duplicate assignments, and unclear escalation.

## Why QA is independent

The implementation agent is rewarded for changing code; QA is responsible for finding reasons not to release. Keeping the lanes separate makes a failed gate visible instead of turning it into a vague “almost done”.

## Parallelism rule

Parallelize discovery, test preparation, UI exploration, schema review, and independent implementation. Serialize work that edits the same files, migrations, shared API contracts, or deployment runtime.
