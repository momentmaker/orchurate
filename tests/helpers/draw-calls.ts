import { expect, type Page } from '@playwright/test';

export const PHONE_DRAW_CALL_BUDGET = 40;
const SETTLE_MS = 2_500;
const SAMPLE_MS = 4_000;

export async function peakDrawCallsAt(page: Page, station: number): Promise<number> {
  await page.evaluate((s) => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: s, instant: true } })), station);
  await expect(page.locator('body')).toHaveAttribute('data-station', String(station), { timeout: 10_000 });
  await page.waitForTimeout(SETTLE_MS);
  return page.evaluate(async (ms) => {
    const read = (): number => Number(document.body.dataset.drawCalls ?? 0);
    let peak = read();
    const observer = new MutationObserver(() => {
      peak = Math.max(peak, read());
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-draw-calls'] });
    await new Promise((resolve) => setTimeout(resolve, ms));
    observer.disconnect();
    return peak;
  }, SAMPLE_MS);
}

export async function peakDrawCallsAlongWalk(page: Page): Promise<Map<number, number>> {
  const stations = await page.locator('#trail button[data-station]').evaluateAll((buttons) => buttons.map((b) => Number((b as HTMLElement).dataset.station)));
  const peaks = new Map<number, number>();
  for (const station of stations) peaks.set(station, await peakDrawCallsAt(page, station));
  return peaks;
}
