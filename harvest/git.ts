import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

export type GitRunner = (args: string[], cwd?: string) => Promise<string>;

export const runGit: GitRunner = async (args, cwd) => {
  const { stdout } = await exec('git', args, { cwd, maxBuffer: 256 * 1024 * 1024 });
  return stdout;
};
