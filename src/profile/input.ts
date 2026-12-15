import type { CommitRecord, Overview, OverviewProject, ProjectDetail } from '../lib/types';

export interface ProfileInput {
  overview: Overview;
  details: ReadonlyMap<string, ProjectDetail>;
  date: Date;
  fontBase64: string;
}

export function commitsOf(input: ProfileInput, p: OverviewProject): CommitRecord[] {
  return input.details.get(p.entry.id)?.commits ?? p.commits;
}
