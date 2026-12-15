import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { checkBudgets, type SizedFile } from './budgets';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const files: SizedFile[] = walk('dist')
  .map((p) => p.split('\\').join('/'))
  .filter(
    (p) =>
      p.endsWith('.js') ||
      (p.includes('/data/') && p.endsWith('.json')) ||
      (p.includes('/og/') && p.endsWith('.png')) ||
      (p.includes('/profile/') && p.endsWith('.svg')),
  )
  .map((path) => {
    const body = readFileSync(path);
    return { path, gzBytes: gzipSync(body).length, bytes: body.length };
  });

const problems = checkBudgets(files);
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Size budgets OK (${files.length} files checked).`);
