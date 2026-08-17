import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

const MOBILE_VIEWPORT = { width: 390, height: 844 };

async function expectNoSeriousOrCriticalAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const blockingViolations = results.violations.filter(
    ({ impact }) => impact === 'serious' || impact === 'critical',
  );

  expect(blockingViolations, JSON.stringify(blockingViolations, null, 2)).toEqual([]);
}

async function expectNoDocumentOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      })),
    )
    .toEqual({ clientWidth: MOBILE_VIEWPORT.width, scrollWidth: MOBILE_VIEWPORT.width });
}

async function tabTo(page: Page, target: Locator) {
  for (let tabCount = 0; tabCount < 20; tabCount += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((element) => element === document.activeElement)) return;
  }

  throw new Error('The target was not reachable in the expected keyboard tab order.');
}

test.describe('AI Function-Calling Sandbox · accesibilidad móvil', () => {
  test.use({ viewport: MOBILE_VIEWPORT });

  test('initial, permission gate and completed states remain accessible through a keyboard journey', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSeriousOrCriticalAxeViolations(page);
    await expectNoDocumentOverflow(page);

    const executeButton = page.getByRole('button', { name: 'Ejecutar escenario' });
    await tabTo(page, executeButton);
    await expect(executeButton).toBeFocused();
    await page.keyboard.press('Enter');

    const permissionHeading = page.getByRole('heading', { name: /Confirmación requerida/ });
    await expect(permissionHeading).toBeVisible();
    await expect(permissionHeading).toBeFocused();
    await expectNoSeriousOrCriticalAxeViolations(page);
    await expectNoDocumentOverflow(page);

    await page.keyboard.press('Tab');
    const argumentsReview = page.getByLabel('Argumentos de la tool para revisar');
    await expect(argumentsReview).toBeFocused();

    await page.keyboard.press('Tab');
    const confirmButton = page.getByRole('button', { name: 'Confirmar y ejecutar' });
    await expect(confirmButton).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByText('Completado', { exact: true })).toBeVisible();
    await expectNoSeriousOrCriticalAxeViolations(page);
    await expectNoDocumentOverflow(page);
  });
});
