export const JS_BUDGET = 180 * 1024;
export const OVERVIEW_BUDGET = 300 * 1024;
export const DETAIL_BUDGET = 250 * 1024;
export const OG_BUDGET = 600 * 1024;
export const PROFILE_BANNER_BUDGET = 350 * 1024;
export const PROFILE_TILE_BUDGET = 150 * 1024;
export const PROFILE_RINGS_BUDGET = 60 * 1024;

function profileBudget(path: string): number {
  const name = path.slice(path.lastIndexOf('/') + 1);
  if (name.startsWith('banner-')) return PROFILE_BANNER_BUDGET;
  if (name.startsWith('rings-')) return PROFILE_RINGS_BUDGET;
  return PROFILE_TILE_BUDGET;
}

export interface SizedFile {
  path: string;
  gzBytes: number;
  bytes: number;
}

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

export function checkBudgets(files: SizedFile[]): string[] {
  const problems: string[] = [];
  const js = files.filter((f) => f.path.endsWith('.js')).reduce((n, f) => n + f.gzBytes, 0);
  if (js > JS_BUDGET) problems.push(`JavaScript is ${kb(js)} gzip, over the ${kb(JS_BUDGET)} budget`);
  for (const f of files.filter((x) => x.path.includes('/data/') && x.path.endsWith('.json'))) {
    const limit = f.path.endsWith('/overview.json') ? OVERVIEW_BUDGET : DETAIL_BUDGET;
    if (f.gzBytes > limit) problems.push(`${f.path} is ${kb(f.gzBytes)} gzip, over the ${kb(limit)} budget`);
  }
  for (const f of files.filter((x) => x.path.includes('/og/') && x.path.endsWith('.png'))) {
    if (f.bytes > OG_BUDGET) problems.push(`${f.path} is ${kb(f.bytes)}, over the ${kb(OG_BUDGET)} budget`);
  }
  for (const f of files.filter((x) => x.path.includes('/profile/') && x.path.endsWith('.svg'))) {
    const limit = profileBudget(f.path);
    if (f.bytes > limit) problems.push(`${f.path} is ${kb(f.bytes)}, over the ${kb(limit)} budget`);
  }
  return problems;
}
