import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parseProjects } from '../../harvest/projects';

const projects = parseProjects(readFileSync('projects.yaml', 'utf8'));

test.use({ javaScriptEnabled: false });

test('every project and its links are present without JavaScript', async ({ page }) => {
  // #when
  await page.goto('/');

  // #then
  for (const p of projects) {
    const card = page.locator(`#card-${p.id}`);
    await expect(card).toContainText(p.name);
    await expect(card).toContainText(p.tagline);
    if (p.url) {
      await expect(card.locator('a.visit')).toHaveAttribute('href', p.url);
    } else {
      await expect(card.locator('.soon')).toHaveText('Coming soon');
    }
    if (p.repo) {
      await expect(card.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', `https://github.com/${p.repo}`);
    }
  }
});

test('the side list offers a one-click Visit link for every project with a site', async ({ page }) => {
  // #when
  await page.goto('/');

  // #then
  for (const p of projects.filter((x) => x.url)) {
    await expect(page.locator(`#project-list li[data-project="${p.id}"] a.visit`)).toHaveAttribute('href', p.url!);
  }
});

test('the orchard stays hidden without JavaScript', async ({ page }) => {
  // #when
  await page.goto('/');

  // #then
  await expect(page.locator('#orchard-track')).toBeHidden();
  await expect(page.locator('#projects')).toBeVisible();
});
