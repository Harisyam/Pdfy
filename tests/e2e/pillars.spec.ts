import { test, expect } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE = resolve(__dirname, '../fixtures/pdfs/sample.pdf');

test.describe('pillar coverage', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await expect(page.getByTestId('continuous-viewport')).toBeVisible({ timeout: 15000 });
    await page.waitForSelector('[data-page-index="0"] canvas', { state: 'visible', timeout: 15000 });
  });

  test('viewport: zoom in via keyboard', async ({ page }) => {
    const beforeStatus = await page.getByTestId('statusbar').textContent();
    await page.keyboard.press('Meta+=');
    await expect(page.getByTestId('statusbar')).not.toHaveText(beforeStatus ?? '');
  });

  test('viewport: navigate by Page Down', async ({ page }) => {
    await page.locator('body').click();
    await page.keyboard.press('PageDown');
    await expect(page.getByTestId('statusbar')).toContainText('Page 2 of 5');
  });

  // Regression: these keys scroll the viewport natively as well as driving
  // goToPage. Without preventDefault the native scroll stacked on top of the
  // jump, so one PageDown advanced two pages by a zoom-dependent amount — which
  // made the test above pass or fail depending on which test ran before it.
  test('viewport: each Page Down advances exactly one page', async ({ page }) => {
    await page.locator('body').click();
    for (const expected of [2, 3, 4, 5]) {
      await page.keyboard.press('PageDown');
      await expect(page.getByTestId('statusbar')).toContainText(`Page ${expected} of 5`);
    }
  });

  test('viewport: Page Up steps back one page at a time', async ({ page }) => {
    await page.locator('body').click();
    await page.keyboard.press('End');
    await expect(page.getByTestId('statusbar')).toContainText('Page 5 of 5');
    for (const expected of [4, 3, 2, 1]) {
      await page.keyboard.press('PageUp');
      await expect(page.getByTestId('statusbar')).toContainText(`Page ${expected} of 5`);
    }
  });

  test('viewport: Home and End jump to the first and last page', async ({ page }) => {
    await page.locator('body').click();
    await page.keyboard.press('End');
    await expect(page.getByTestId('statusbar')).toContainText('Page 5 of 5');
    await page.keyboard.press('Home');
    await expect(page.getByTestId('statusbar')).toContainText('Page 1 of 5');
  });

  test('viewport: navigation clamps at both ends', async ({ page }) => {
    await page.locator('body').click();
    await page.keyboard.press('PageUp');
    await expect(page.getByTestId('statusbar')).toContainText('Page 1 of 5');
    await page.keyboard.press('End');
    await page.keyboard.press('PageDown');
    await expect(page.getByTestId('statusbar')).toContainText('Page 5 of 5');
  });

  test('pillar 3: highlight tool then ink tool toggles', async ({ page }) => {
    await page.locator('[data-tool="highlight"]').click();
    await expect(page.locator('[data-tool="highlight"][aria-pressed="true"]')).toBeVisible();
    await page.locator('[data-tool="ink"]').click();
    await expect(page.locator('[data-tool="ink"][aria-pressed="true"]')).toBeVisible();
  });

  test('pillar 3: ellipse annotation persists in store', async ({ page }) => {
    await page.locator('[data-tool="ellipse"]').click();
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.35);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByTestId('statusbar')).toContainText('Annotations 1');
  });

  test('pillar 3: stamps panel renders stamp buttons', async ({ page }) => {
    await page.getByRole('button', { name: 'Stamps' }).click();
    await expect(page.locator('[data-testid="right-panel"]').getByText('APPROVED')).toBeVisible();
    await expect(page.locator('[data-testid="right-panel"]').getByText('CONFIDENTIAL')).toBeVisible();
  });

  test('pillar 4: forms panel surfaces detected fields', async ({ page }) => {
    await page.getByRole('button', { name: 'Forms' }).click();
    await expect(page.locator('[data-testid="right-panel"]').getByText(/full_name|agree/i).first()).toBeVisible();
  });

  test('pillar 5: pages panel opens with rotate buttons', async ({ page }) => {
    // Right-panel "Pages" tab (the second occurrence — left panel also has a "Pages" tab)
    await page.locator('[data-testid="right-panel"]').getByRole('button', { name: 'Pages' }).click();
    await expect(page.locator('[data-testid="right-panel"]').getByText('Rotate right')).toBeVisible();
    await expect(page.locator('[data-testid="right-panel"]').getByText('Split document')).toBeVisible();
  });

  test('pillar 6: redaction tool draws marker', async ({ page }) => {
    await page.locator('[data-tool="redact"]').click();
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    await page.mouse.move(box.x + 80, box.y + 80);
    await page.mouse.down();
    await page.mouse.move(box.x + 250, box.y + 110, { steps: 6 });
    await page.mouse.up();

    await page.locator('[data-testid="right-panel"]').getByRole('button', { name: 'Redact' }).click();
    await expect(page.locator('[data-testid="right-panel"]').getByText(/Page \d+ — \d+/).first()).toBeVisible();
  });

  test('pillar 8: production panel renders all sections', async ({ page }) => {
    await page.getByRole('button', { name: 'Production' }).click();
    const panel = page.locator('[data-testid="right-panel"]');
    await expect(panel.getByText('Add header')).toBeVisible();
    await expect(panel.getByText('Add watermark')).toBeVisible();
    await expect(panel.getByText('Bates numbering')).toBeVisible();
    await expect(panel.getByText('Convert to PDF/A')).toBeVisible();
    await expect(panel.getByText('Combine images')).toBeVisible();
  });

  test('pillar 8: watermark dialog opens', async ({ page }) => {
    await page.getByRole('button', { name: 'Production' }).click();
    await page.locator('[data-testid="right-panel"]').getByText('Add watermark').click();
    await expect(page.getByRole('heading', { name: 'Add watermark' })).toBeVisible();
    await expect(page.locator('input[value="DRAFT"]')).toBeVisible();
  });
});
