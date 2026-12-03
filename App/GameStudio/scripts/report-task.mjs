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
const status = value('status');
const summary = value('summary');
const evidence = value('evidence');
const blocker = value('blocker', 'none');
if (!/^TSK-[0-9]{4,}$/.test(id) || !status || !summary) {
  console.error('Usage: npm run report -- --id TSK-0001 --status "In Progress" --summary "..." [--evidence "command=result"] [--blocker "none"]');
  process.exit(1);
}

const jsonPath = path.join(root, 'tasks', `${id}.json`);
if (!fs.existsSync(jsonPath)) {
  console.error(`Task not found: ${id}`);
  process.exit(1);
}

const task = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const now = new Date().toISOString();
task.status = status;
task.updatedAt = now;
task.blockers = blocker === 'none' ? [] : [blocker];
task.reports = Array.isArray(task.reports) ? task.reports : [];

const reportName = `${id}-${now.slice(0, 10)}-${task.reports.length + 1}.md`;
const reportPath = path.join(root, 'reports', reportName);
const report = `# ${id} report\n\n- Created: ${now}\n- Status: ${status}\n- Summary: ${summary}\n- Blocker: ${blocker}\n\n## Evidence\n\n- ${evidence || 'Not supplied'}\n`;
fs.writeFileSync(reportPath, report);
task.reports.push(`reports/${reportName}`);
fs.writeFileSync(jsonPath, `${JSON.stringify(task, null, 2)}\n`);
console.log(`Updated ${jsonPath}`);
console.log(`Created ${reportPath}`);
