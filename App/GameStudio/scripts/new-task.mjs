import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const value = (name, fallback = '') => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] ?? fallback : fallback;
};

const id = value('id');
const title = value('title');
const type = value('type', 'feature');
const priority = value('priority', 'P2');
const owner = value('owner', 'pm-mobile');
if (!/^TSK-[0-9]{4,}$/.test(id) || !title) {
  console.error('Usage: npm run task:new -- --id TSK-0001 --title "Title" [--type feature] [--priority P1] [--owner agent-id]');
  process.exit(1);
}

const now = new Date().toISOString();
const task = {
  id,
  title,
  type,
  priority,
  status: 'Backlog',
  owner,
  reviewer: 'tech-lead',
  qaLane: 'qa-manager',
  createdAt: now,
  updatedAt: now,
  dependencies: [],
  acceptanceCriteria: [],
  verification: [],
  changedFiles: [],
  blockers: [],
  reports: []
};

const jsonPath = path.join(root, 'tasks', `${id}.json`);
const markdownPath = path.join(root, 'tasks', `${id}.md`);
if (fs.existsSync(jsonPath) || fs.existsSync(markdownPath)) {
  console.error(`Task already exists: ${id}`);
  process.exit(1);
}

fs.writeFileSync(jsonPath, `${JSON.stringify(task, null, 2)}\n`);
const markdown = [
  `# ${id}: ${title}`,
  '',
  '## Outcome',
  '',
  title,
  '',
  '## Ownership',
  '',
  `- Owner: ${owner}`,
  '- Reviewer: tech-lead',
  '- QA: qa-manager',
  '',
  '## Acceptance criteria',
  '',
  '- [ ] Define before implementation',
  '',
  '## Verification commands',
  '',
  'Add commands before moving to QA.',
  '',
  '## Status',
  '',
  'Backlog',
  ''
].join('\n');
fs.writeFileSync(markdownPath, markdown);
console.log(`Created ${jsonPath}`);
console.log(`Created ${markdownPath}`);
