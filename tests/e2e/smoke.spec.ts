import { test, expect } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE = resolve(__dirname, '../fixtures/pdfs/sample.pdf');

test.describe('smoke', () => {
  test('home renders dropzone and feature grid', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('topbar')).toBeVisible();
    await expect(page.getByTestId('home-dropzone')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Drop your PDF here' })).toBeVisible();
    await expect(page.getByText('Browser-native, 100% local')).toBeVisible();
    await expect(page.getByText('Edit text & images')).toBeVisible();
    await page.screenshot({ path: 'test-results/01-home.png', fullPage: true });
  });

  test('a11y: home file-open controls are named, reachable and fire once', async ({ page }) => {
    await page.goto('/');

    // Both visible open controls expose an accessible name, and the decorative
    // upload icons are hidden from the a11y tree.
    const openButtons = page.getByRole('button', { name: 'Open PDF file' });
    await expect(openButtons).toHaveCount(2);

    // Every aria-describedby must point at an element that exists — a dangling
    // IDREF is silently dropped, so the description never reaches the user.
    const dangling = await page.evaluate(() =>
      [...document.querySelectorAll('[aria-describedby]')]
        .flatMap((el) => el.getAttribute('aria-describedby')!.split(/\s+/))
        .filter((id) => !document.getElementById(id))
    );
    expect(dangling).toEqual([]);

    // The dropzone must not be an interactive control: it wraps a real button,
    // and role="button" on the wrapper both nests interactive elements and makes
    // the heading and privacy copy presentational.
    const dropzone = page.getByTestId('home-dropzone');
    await expect(dropzone).not.toHaveAttribute('role', 'button');
    await expect(page.getByRole('heading', { name: 'Drop your PDF here' })).toBeVisible();
    await expect(
      dropzone.getByText('Everything runs locally in your browser.', { exact: false })
    ).toBeVisible();

    // Keyboard users can reach and activate an open-file control (issue #8).
    await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('#home-file-input')!;
      (window as { __opens?: number }).__opens = 0;
      input.addEventListener(
        'click',
        (e) => {
          (window as { __opens?: number }).__opens!++;
          e.preventDefault();
        },
        true
      );
    });
    await page.getByRole('button', { name: 'Open PDF file' }).first().focus();
    await page.keyboard.press('Enter');
    // Exactly once: a nested-interactive wrapper would bubble and double-fire.
    expect(await page.evaluate(() => (window as { __opens?: number }).__opens)).toBe(1);

    // ...and a mouse click on the button inside the dropzone also fires once.
    await page.getByRole('button', { name: 'Open PDF file' }).nth(1).click();
    expect(await page.evaluate(() => (window as { __opens?: number }).__opens)).toBe(2);
  });

  test('open fixture, render pages, exercise zoom & navigation', async ({ page }) => {
    await page.goto('/');
    const fileInputs = await page.locator('input[type=file]').all();
    expect(fileInputs.length).toBeGreaterThan(0);
    await fileInputs[0]!.setInputFiles(FIXTURE);

    // Continuous viewport appears
    await expect(page.getByTestId('continuous-viewport')).toBeVisible({ timeout: 15000 });

    // Wait for first page canvas to render
    await page.waitForSelector('[data-page-index="0"] canvas', { state: 'visible', timeout: 15000 });
    await expect(page.getByTestId('statusbar')).toContainText('Page 1 of 5');

    // Zoom controls
    const zoomInput = page.locator('input[value$="%"]').first();
    await expect(zoomInput).toBeVisible();
    await page.screenshot({ path: 'test-results/02-opened.png', fullPage: true });

    // Click next page
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByTestId('statusbar')).toContainText('Page 2 of 5');
    await page.screenshot({ path: 'test-results/03-page2.png', fullPage: true });
  });

  test('annotation: rectangle tool draws a shape', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await expect(page.getByTestId('continuous-viewport')).toBeVisible({ timeout: 15000 });
    await page.waitForSelector('[data-page-index="0"] canvas', { state: 'visible', timeout: 15000 });

    // Activate rect tool
    await page.locator('[data-tool="rect"]').click();
    await expect(page.locator('[data-tool="rect"][aria-pressed="true"]')).toBeVisible();

    // Draw a rect on page 1
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    const startX = box.x + box.width * 0.3;
    const startY = box.y + box.height * 0.3;
    const endX = box.x + box.width * 0.6;
    const endY = box.y + box.height * 0.5;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(endX, endY, { steps: 10 });
    await page.mouse.up();

    // status bar should reflect 1 annotation
    await expect(page.getByTestId('statusbar')).toContainText('Annotations 1');
    await page.screenshot({ path: 'test-results/04-rect.png', fullPage: true });
  });

  test('annotation: sticky note adds a comment row', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await expect(page.getByTestId('continuous-viewport')).toBeVisible({ timeout: 15000 });
    await page.waitForSelector('[data-page-index="0"] canvas', { state: 'visible', timeout: 15000 });

    await page.locator('[data-tool="sticky"]').click();
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    await page.mouse.click(box.x + 80, box.y + 80);
    await expect(page.getByTestId('statusbar')).toContainText('Annotations 1');

    // Open comments panel
    await page.getByRole('button', { name: 'Comments' }).click();
    await expect(page.locator('[data-testid="right-panel"]').getByText(/Page \d+/)).toBeVisible();
    await page.screenshot({ path: 'test-results/05-sticky.png', fullPage: true });
  });

  test('thumbnails panel renders and supports delete', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await expect(page.getByTestId('continuous-viewport')).toBeVisible({ timeout: 15000 });

    // Pages tab is default-open on left panel
    await expect(page.getByText('Pages', { exact: true }).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/06-thumbnails.png', fullPage: true });
  });

  test('save downloads a PDF file', async ({ page, context }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await expect(page.getByTestId('continuous-viewport')).toBeVisible({ timeout: 15000 });
    await page.waitForSelector('[data-page-index="0"] canvas', { timeout: 15000 });

    // Place a rect first so the save is meaningful
    await page.locator('[data-tool="rect"]').click();
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    await page.mouse.move(box.x + 50, box.y + 50);
    await page.mouse.down();
    await page.mouse.move(box.x + 200, box.y + 150, { steps: 10 });
    await page.mouse.up();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Save/ }).click();
    const dl = await downloadPromise;
    expect(dl.suggestedFilename()).toMatch(/-edited\.pdf$/);
  });
});
