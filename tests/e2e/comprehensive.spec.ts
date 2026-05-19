import { test, expect } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE = resolve(__dirname, '../fixtures/pdfs/sample.pdf');

async function openFixture(page: any) {
  await page.goto('/');
  await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
  await expect(page.getByTestId('continuous-viewport')).toBeVisible({ timeout: 15000 });
  await page.waitForSelector('[data-page-index="0"] canvas', { timeout: 15000 });
  await page.waitForTimeout(300);
}

test.describe('comprehensive feature matrix', () => {
  test('every annotation tool commits via synthetic drag', async ({ page }) => {
    await openFixture(page);
    const result = await page.evaluate(async () => {
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const p = document.querySelector('[data-page-index="0"]') as HTMLElement;
      const r = p.getBoundingClientRect();
      const stage = p.querySelector('.konvajs-content') ?? p;
      const fire = (target: any, type: string, x: number, y: number) =>
        target.dispatchEvent(new MouseEvent(type, { clientX: r.x + x, clientY: r.y + y, bubbles: true, button: 0, buttons: type === 'mouseup' ? 0 : 1 }));
      const drag = async (x0: number, y0: number, x1: number, y1: number) => {
        fire(stage, 'mousedown', x0, y0); await sleep(40);
        for (let i = 1; i <= 6; i++) { fire(stage, 'mousemove', x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6); await sleep(20); }
        fire(stage, 'mouseup', x1, y1); await sleep(120);
      };
      const sel = async (t: string) => {
        (document.querySelector(`button[data-tool="${t}"]`) as HTMLElement).click();
        await sleep(150);
      };
      const cnt = () => +(document.querySelector('[data-testid=statusbar]')!.textContent!.match(/Annotations (\d+)/)?.[1] ?? 0);

      const out: Record<string, boolean> = {};
      const tools = ['rect', 'ellipse', 'line', 'arrow', 'highlight', 'underline', 'strikeout', 'squiggly', 'ink'];
      for (let i = 0; i < tools.length; i++) {
        await sel(tools[i]!);
        const b = cnt();
        const yy = 180 + i * 22;
        await drag(120, yy, 320, yy + 14);
        out[tools[i]!] = cnt() > b;
      }
      return out;
    });
    expect(result).toMatchObject({ rect: true, ellipse: true, line: true, arrow: true, highlight: true, underline: true, strikeout: true, squiggly: true, ink: true });
  });

  test('view modes all switchable', async ({ page }) => {
    await openFixture(page);
    const results = await page.evaluate(async () => {
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const sel = document.querySelector('select[title="View mode"]') as HTMLSelectElement;
      const out: Record<string, boolean> = {};
      for (const m of ['continuousV', 'continuousH', 'single', 'twoUp', 'cover']) {
        sel.value = m;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        await sleep(250);
        out[m] = document.querySelector('[data-testid=statusbar]')!.textContent!.includes(`Mode ${m}`);
      }
      return out;
    });
    expect(Object.values(results).every(Boolean)).toBe(true);
  });

  test('save → reopen surfaces native /Annot annotations as editable', async ({ page }) => {
    await openFixture(page);
    await page.locator('[data-tool="rect"]').click();
    const p1 = page.locator('[data-page-index="0"]').first();
    const box = (await p1.boundingBox())!;
    await page.mouse.move(box.x + 80, box.y + 80);
    await page.mouse.down();
    await page.mouse.move(box.x + 240, box.y + 140, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByTestId('statusbar')).toContainText('Annotations 1');

    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-testid=topbar] button:has-text("Save")').click();
    const dl = await downloadPromise;
    const path = await dl.path();
    // Reload and reopen the saved file
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(path!);
    await expect(page.getByTestId('continuous-viewport')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(2000);
    await expect(page.getByTestId('statusbar')).toContainText(/Annotations [1-9]/);
  });

  test('action wizard recipe runs all 3 steps', async ({ page }) => {
    await openFixture(page);
    await page.getByRole('button', { name: 'Production' }).click();
    await page.locator('[data-testid=right-panel] button:has-text("Action wizard")').click();
    const dlg = page.locator('[role=dialog]');
    await dlg.getByRole('button', { name: 'header', exact: true }).click();
    await dlg.getByRole('button', { name: 'watermark', exact: true }).click();
    await dlg.getByRole('button', { name: 'bates', exact: true }).click();
    await expect(dlg.locator('ol li')).toHaveCount(3);
    const downloadPromise = page.waitForEvent('download');
    await dlg.locator('button[class*="bg-accent"]:has-text("Run")').click();
    const dl = await downloadPromise;
    expect(dl.suggestedFilename()).toMatch(/recipe\.pdf$/);
  });

  test('compare documents renders a per-page diff table', async ({ page }) => {
    await openFixture(page);
    await page.getByRole('button', { name: 'Production' }).click();
    await page.locator('[data-testid=right-panel] >> text=Compare PDFs').click();
    await page.locator('[role=dialog] input[type=file]').setInputFiles(FIXTURE);
    await page.locator('button[class*="bg-accent"]:has-text("Compare")').click();
    await expect(page.locator('[role=dialog] table tbody tr')).toHaveCount(5);
  });
});
