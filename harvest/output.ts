import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Overview, ProjectDetail } from '../src/lib/types';

export async function writeOutputs(outDir: string, overview: Overview, details: ProjectDetail[]): Promise<string[]> {
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  const written: string[] = [];
  const put = async (name: string, data: unknown) => {
    const path = join(outDir, name);
    await writeFile(path, JSON.stringify(data));
    written.push(path);
  };
  await put('overview.json', overview);
  for (const detail of details) await put(`${detail.id}.json`, detail);
  return written;
}

export function renderSummary(overview: Overview, warnings: string[]): string {
  const rows = overview.projects.map((p) => `| ${p.entry.id} | ${p.status} | ${p.glyphs.chars.length} |`);
  const warningText = warnings.length ? warnings.map((w) => `- ${w}`).join('\n') : 'No warnings.';
  return [
    '## Orchard harvest',
    '',
    '| project | status | overview glyphs |',
    '|---|---|---|',
    ...rows,
    '',
    '### Warnings',
    '',
    warningText,
    '',
  ].join('\n');
}
