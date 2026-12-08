#!/usr/bin/env node
// npm run content:check -- <folder> <export.orn.json>   (step 4a)
// Checks every *.json of the content chat's folder against the format and against the export, with the same planner the Studio importer uses,
// runs the folder's cases-*.json on the export, and writes <folder>/CHECK-REPORT.md. Nothing else is written; the export is only read.
// Exit 0 for a written report (problems are in it); 2 on usage; 1 when something cannot be read.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'tsx/esm/api';
import { reportText } from './content-report.mjs';

const [folder, exportFile, ...rest] = process.argv.slice(2);
if (folder === undefined || exportFile === undefined || rest.length > 0) {
  console.error('usage: npm run content:check -- <folder> <export.orn.json>');
  process.exit(2);
}
register({ tsconfig: join(fileURLToPath(new URL('..', import.meta.url)), 'tsconfig.json') });
const { checkFolder } = await import('./content-run.mjs');
try {
  const files = readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => ({ name, text: readFileSync(join(folder, name), 'utf8') }));
  const done = await checkFolder(files, readFileSync(exportFile));
  if (!done.ok) throw new Error(done.message);
  const report = reportText(done, { folder, exportFile });
  writeFileSync(join(folder, 'CHECK-REPORT.md'), report.text);
  console.log(report.summary.join('\n'));
  console.log(`written: ${join(folder, 'CHECK-REPORT.md')}`);
} catch (error) {
  console.error(`content:check: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
