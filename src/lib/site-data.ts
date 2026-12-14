import { existsSync, readFileSync } from 'node:fs';
import type { Overview } from './types';

export function loadOverview(path = 'public/data/overview.json'): Overview {
  if (!existsSync(path)) throw new Error(`Missing ${path}. Run "npm run harvest" before building.`);
  return JSON.parse(readFileSync(path, 'utf8')) as Overview;
}
