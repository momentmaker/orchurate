import { appendFile, readFile } from 'node:fs/promises';
import { GUESTBOOK, guestbookEnabled } from '../src/config/guestbook';
import { runGit } from './git';
import { harvestAll } from './harvest';
import { checkLinks } from './links';
import { renderSummary, writeOutputs } from './output';
import { parseProjects, ProjectListError } from './projects';

const OUT_DIR = 'public/data';

async function main(): Promise<void> {
  const entries = parseProjects(await readFile('projects.yaml', 'utf8'));
  const { overview, details, warnings } = await harvestAll(entries, {
    git: runGit,
    fetchFn: fetch,
    token: process.env.GITHUB_TOKEN,
    repoUrl: (repo) => `https://github.com/${repo}.git`,
    now: () => new Date(),
    guestbook: guestbookEnabled() ? { repo: GUESTBOOK.repo, discussionNumber: GUESTBOOK.discussionNumber as number } : null,
  });
  await writeOutputs(OUT_DIR, overview, details);
  const linkWarnings = await checkLinks(entries, fetch);
  const summary = renderSummary(overview, [...warnings, ...linkWarnings]);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
}

main().catch((err: unknown) => {
  console.error(err instanceof ProjectListError ? err.message : err);
  process.exit(1);
});
