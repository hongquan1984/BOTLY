# Task Packets

Create one JSON and one Markdown packet per task. Use IDs such as `TSK-0001`.

```powershell
npm run task:new -- --id TSK-0001 --title "Add detective case" --type feature --priority P1 --owner game-logic
```

The JSON packet is used by scripts; the Markdown packet is for humans and agents. Keep both synchronized through `npm run report` or a deliberate review.

Do not put secrets or access tokens in task packets.
