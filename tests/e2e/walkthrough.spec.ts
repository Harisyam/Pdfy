import { test, expect } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE = resolve(__dirname, '../fixtures/pdfs/sample.pdf');
const SCREENSHOTS = resolve(__dirname, '../../docs/screenshots');

test.describe.configure({ mode: 'default' });

test.describe('walkthrough', () => {
  let stepCounter = 0;
  const shot = async (page: any, name: string) => {
    const idx = String(++stepCounter).padStart(2, '0');
    await page.screenshot({ path: `${SCREENSHOTS}/${idx}-${name}.png`, fullPage: false });
  };

  test('01 — home dropzone', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('topbar')).toBeVisible();
    await expect(page.getByTestId('home-dropzone')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Drop your PDF here' })).toBeVisible();
    await shot(page, 'home');
  });

  test('02 — open sample PDF', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await expect(page.getByTestId('continuous-viewport')).toBeVisible({ timeout: 15000 });
    await page.waitForSelector('[data-page-index="0"] canvas', { state: 'visible', timeout: 15000 });
    await page.waitForTimeout(500);
    await shot(page, 'document-opened');
  });

  test('03 — zoom to 200%', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.waitForTimeout(400);
    const zoomInput = page.locator('input[value$="%"]').first();
    await zoomInput.fill('200%');
    await zoomInput.press('Enter');
    await page.waitForTimeout(700);
    await shot(page, 'zoom-200');
  });

  test('04 — fit to width', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('button[title="Fit width"]').click();
    await page.waitForTimeout(400);
    await shot(page, 'fit-width');
  });

  test('05 — outline panel (no bookmarks)', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-testid="left-panel"]').getByRole('button', { name: 'Bookmarks' }).click();
    await page.waitForTimeout(200);
    await shot(page, 'outline-empty-state');
  });

  test('06 — attachments panel', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-testid="left-panel"]').getByRole('button', { name: 'Attachments' }).click();
    await page.waitForTimeout(200);
    await shot(page, 'attachments-empty');
  });

  test('07 — layers panel', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-testid="left-panel"]').getByRole('button', { name: 'Layers' }).click();
    await page.waitForTimeout(200);
    await shot(page, 'layers-empty');
  });

  test('08 — thumbnails panel', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-testid="left-panel"]').getByRole('button', { name: 'Pages' }).click();
    await page.waitForTimeout(800);
    await shot(page, 'thumbnails');
  });

  test('09 — draw rectangle annotation', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-tool="rect"]').click();
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    await shot(page, 'rectangle-drawn');
  });

  test('10 — draw ellipse annotation', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-tool="ellipse"]').click();
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.35);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.55, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    await shot(page, 'ellipse-drawn');
  });

  test('11 — draw arrow + freehand ink', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;

    await page.locator('[data-tool="arrow"]').click();
    await page.mouse.move(box.x + 80, box.y + 250);
    await page.mouse.down();
    await page.mouse.move(box.x + 280, box.y + 200, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(150);

    await page.locator('[data-tool="ink"]').click();
    const startX = box.x + 100;
    const startY = box.y + 360;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    for (let i = 0; i < 30; i++) {
      const t = i / 30;
      const x = startX + t * 260;
      const y = startY + Math.sin(t * 6) * 20;
      await page.mouse.move(x, y);
    }
    await page.mouse.up();
    await page.waitForTimeout(150);
    await shot(page, 'arrow-and-ink');
  });

  test('12 — sticky note', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-tool="sticky"]').click();
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    await page.mouse.click(box.x + 480, box.y + 80);
    await page.waitForTimeout(200);
    await shot(page, 'sticky-note');
  });

  test('13 — APPROVED stamp', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.getByRole('button', { name: 'Stamps' }).click();
    await page.locator('[data-testid="right-panel"]').getByText('APPROVED').click();
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.6);
    await page.waitForTimeout(200);
    await shot(page, 'approved-stamp');
  });

  test('14 — comments panel with reply', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-tool="sticky"]').click();
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    await page.mouse.click(box.x + 100, box.y + 100);
    await page.waitForTimeout(150);

    await page.getByRole('button', { name: 'Comments' }).click();
    await page.locator('[data-testid="right-panel"]').locator('input[placeholder="Reply..."]').first().fill('Looks good to me');
    await page.locator('[data-testid="right-panel"]').locator('input[placeholder="Reply..."]').first().press('Enter');
    await page.waitForTimeout(150);
    await shot(page, 'comments-panel');
  });

  test('15 — properties panel', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.getByRole('button', { name: 'Properties' }).click();
    await shot(page, 'properties-panel');
  });

  test('16 — forms panel with detected fields', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.getByRole('button', { name: 'Forms' }).click();
    await page.waitForTimeout(400);
    await shot(page, 'forms-panel');
  });

  test('17 — pages panel operations', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-testid="right-panel"]').getByRole('button', { name: 'Pages' }).click();
    await page.waitForTimeout(200);
    await shot(page, 'pages-panel');
  });

  test('18 — redaction marker', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-tool="redact"]').click();
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;
    await page.mouse.move(box.x + 80, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + 380, box.y + 230, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    await page.locator('[data-testid="right-panel"]').getByRole('button', { name: 'Redact' }).click();
    await page.waitForTimeout(200);
    await shot(page, 'redaction');
  });

  test('19 — signature panel', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-testid="right-panel"]').getByRole('button', { name: 'Sign' }).click();
    await page.waitForTimeout(300);
    await shot(page, 'signature-panel');
  });

  test('20 — OCR panel', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.getByRole('button', { name: 'OCR & A11y' }).click();
    await page.waitForTimeout(300);
    await shot(page, 'ocr-panel');
  });

  test('21 — production panel', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.getByRole('button', { name: 'Production' }).click();
    await page.waitForTimeout(300);
    await shot(page, 'production-panel');
  });

  test('22 — watermark dialog', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.getByRole('button', { name: 'Production' }).click();
    await page.locator('[data-testid="right-panel"]').getByText('Add watermark').click();
    await page.waitForTimeout(300);
    await shot(page, 'watermark-dialog');
  });

  test('23 — Bates dialog', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.getByRole('button', { name: 'Production' }).click();
    await page.locator('[data-testid="right-panel"]').getByText('Bates numbering').click();
    await page.waitForTimeout(300);
    await shot(page, 'bates-dialog');
  });

  test('24 — PDF/A dialog', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.getByRole('button', { name: 'Production' }).click();
    await page.locator('[data-testid="right-panel"]').getByText('Convert to PDF/A').click();
    await page.waitForTimeout(300);
    await shot(page, 'pdfa-dialog');
  });

  test('25 — split document dialog', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('[data-testid="right-panel"]').getByRole('button', { name: 'Pages' }).click();
    await page.locator('[data-testid="right-panel"]').getByText('Split document').click();
    await page.waitForTimeout(300);
    await shot(page, 'split-dialog');
  });

  test('26 — page 3, two-up view', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('select[title="View mode"]').selectOption('twoUp');
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Next page' }).click();
    await page.getByRole('button', { name: 'Next page' }).click();
    await page.waitForTimeout(600);
    await shot(page, 'twoup-view');
  });

  test('27 — horizontal scroll mode', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');
    await page.locator('select[title="View mode"]').selectOption('continuousH');
    await page.waitForTimeout(500);
    await shot(page, 'horizontal-mode');
  });

  test('28 — overview with annotations + comments', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
    await page.waitForSelector('[data-page-index="0"] canvas');

    // Draw a few annotations
    const page1 = page.locator('[data-page-index="0"]').first();
    const box = (await page1.boundingBox())!;

    await page.locator('[data-tool="rect"]').click();
    await page.mouse.move(box.x + 60, box.y + 80);
    await page.mouse.down();
    await page.mouse.move(box.x + 280, box.y + 130, { steps: 6 });
    await page.mouse.up();

    await page.locator('[data-tool="sticky"]').click();
    await page.mouse.click(box.x + 350, box.y + 100);

    await page.locator('[data-tool="highlight"]').click();
    // Highlight needs quads which we don't generate from the click — skip for screenshot

    await page.getByRole('button', { name: 'Comments' }).click();
    await page.waitForTimeout(300);
    await shot(page, 'final-overview');
  });
});
