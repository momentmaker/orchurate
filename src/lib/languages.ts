const LANGUAGES: Record<string, string> = {
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  rs: 'Rust', py: 'Python', go: 'Go', swift: 'Swift', kt: 'Kotlin', rb: 'Ruby',
  html: 'HTML', css: 'CSS', scss: 'SCSS', astro: 'Astro', svelte: 'Svelte', vue: 'Vue',
  sh: 'Shell', bash: 'Shell', zsh: 'Shell', fish: 'Shell', lua: 'Lua', sql: 'SQL',
  c: 'C', h: 'C', cpp: 'C++', hpp: 'C++', java: 'Java', cs: 'C#', php: 'PHP', ex: 'Elixir', exs: 'Elixir',
};

export function languageOf(path: string): string | null {
  const base = path.split('/').pop() ?? '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return null;
  return LANGUAGES[base.slice(dot + 1).toLowerCase()] ?? null;
}

export function topLanguages(files: { path: string; lines: number }[], n = 3): string[] {
  const weights = new Map<string, number>();
  for (const file of files) {
    const language = languageOf(file.path);
    if (language) weights.set(language, (weights.get(language) ?? 0) + file.lines);
  }
  return [...weights.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([language]) => language);
}
