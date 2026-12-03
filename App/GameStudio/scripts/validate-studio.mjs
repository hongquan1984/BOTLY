import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const requiredFiles = [
  'AGENTS.md',
  'README.md',
  'BOARD.md',
  'AGENT_REGISTRY.md',
  'package.json',
  'config/studio.json',
  'schemas/task.schema.json',
  'schemas/report.schema.json',
  'docs/WORKFLOW.md',
  'docs/DEFINITION_OF_DONE.md',
  'docs/REPORTING_PROTOCOL.md',
  'docs/RELEASE_GATES.md',
  'agents/PM_MOBILE.md',
  'agents/QA_MANAGER.md',
  'agents/RELEASE_ENGINEER.md',
  '.agents/agent-skill-matrix.md',
  '.agents/handoffs/handoff.schema.json',
  '.agents/workflows/feature-delivery.md',
  '.agents/workflows/rework.md',
  '.agents/workflows/qa-stabilization.md',
  '.agents/workflows/release.md',
  '.agents/skills/SKILL_INDEX.md',
  '.agents/skills/task-decomposition/SKILL.md',
  '.agents/skills/acceptance-design/SKILL.md',
  '.agents/skills/contract-review/SKILL.md',
  '.agents/skills/api-contract-review/SKILL.md',
  '.agents/skills/migration-verification/SKILL.md',
  '.agents/skills/gameplay-implementation/SKILL.md',
  '.agents/skills/authenticated-e2e/SKILL.md',
  '.agents/skills/visual-device-qa/SKILL.md',
  '.agents/skills/qa-verdict/SKILL.md',
  '.agents/skills/release-audit/SKILL.md',
  '.agents/skills/rework-loop/SKILL.md',
  '.agents/skills/cultural-localization/SKILL.md'
];

const errors = [];
for (const relative of requiredFiles) {
  if (!fs.existsSync(path.join(root, relative))) errors.push(`missing required file: ${relative}`);
}

function parseJson(relative) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
  } catch (error) {
    errors.push(`invalid JSON ${relative}: ${error.message}`);
    return null;
  }
}

const config = parseJson('config/studio.json');
const taskSchema = parseJson('schemas/task.schema.json');
const reportSchema = parseJson('schemas/report.schema.json');
const handoffSchema = parseJson('.agents/handoffs/handoff.schema.json');
if (config) {
  if (!Array.isArray(config.agents) || config.agents.length < 10) errors.push('studio config must define the full role registry');
  if (!Array.isArray(config.releaseGates) || config.releaseGates.length < 8) errors.push('studio config must define release gates');
}
if (!taskSchema?.required?.includes('acceptanceCriteria')) errors.push('task schema must require acceptanceCriteria');
if (!reportSchema?.required?.includes('status')) errors.push('report schema must require status');
if (!handoffSchema?.required?.includes('nextAction')) errors.push('handoff schema must require nextAction');

const tasksDir = path.join(root, 'tasks');
const taskFiles = fs.readdirSync(tasksDir).filter((name) => name.endsWith('.json'));
for (const file of taskFiles) {
  const relative = `tasks/${file}`;
  const task = parseJson(relative);
  if (!task) continue;
  for (const key of taskSchema.required ?? []) {
    if (task[key] === undefined || task[key] === null) errors.push(`${relative} missing ${key}`);
  }
  if (task.id && !/^TSK-[0-9]{4,}$/.test(task.id)) errors.push(`${relative} has invalid id ${task.id}`);
}

if (errors.length) {
  console.error('GameStudio validation FAILED');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log('GameStudio validation PASS');
console.log(`- root: ${root}`);
console.log(`- roles: ${config.agents.length}`);
console.log(`- release gates: ${config.releaseGates.length}`);
console.log(`- task packets: ${taskFiles.length}`);
