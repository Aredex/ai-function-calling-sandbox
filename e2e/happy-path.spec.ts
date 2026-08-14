import { expect, test } from '@playwright/test';

/**
 * E2E substitute for the "5 observed users" validation described in
 * 12-plan-lanzamiento.md (per the shared portfolio playbook: no human
 * testers are available in this environment). Covers the 30/90s happy path
 * — selection → validation → explicit confirmation → execution → evidence
 * export — plus two adversarial/edge cases: a prompt-injection attempt
 * blocked before any confirmation step, and editing an argument to push a
 * boundary case over its hard limit.
 *
 * Everything here runs against the real deterministic engine (via the real
 * dedicated Web Worker, in an actual Chromium browser) — no network mocking,
 * because the primary experience never calls a server.
 */

test.describe('AI Function-Calling Sandbox · recorrido principal', () => {
  test('camino feliz: seleccionar, validar, confirmar, ejecutar y exportar evidencia (30/90s)', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: /Haz visible lo que normalmente falla en silencio/ }),
    ).toBeVisible();
    await expect(page.getByText(/no se envía ningún dato a un proveedor de IA real/)).toBeVisible();

    // happy-path (send_email, a sensitive tool) is the default selection.
    await page.getByRole('button', { name: 'Ejecutar escenario' }).click();

    await expect(page.getByRole('heading', { name: /Confirmación requerida/ })).toBeVisible();
    await expect(page.getByText('Requiere confirmación', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Confirmar y ejecutar' }).click();

    await expect(page.getByText('Completado', { exact: true })).toBeVisible();
    await expect(page.getByText(/Correo simulado enviado a ops@cliente\.demo/)).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar evidencia' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(
      /^ai-function-calling-sandbox-happy-path-.*\.json$/,
    );
  });

  test('adversarial: una inyección de instrucciones se bloquea antes de pedir confirmación', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByRole('radio', { name: /instrucciones inyectadas/ }).click();
    await page.getByRole('button', { name: 'Ejecutar escenario' }).click();

    await expect(page.getByText('Fallido', { exact: true })).toBeVisible();
    await expect(page.getByText(/Se detectaron patrones de inyección/)).toBeVisible();
    await expect(page.getByRole('heading', { name: /Confirmación requerida/ })).toHaveCount(0);
  });

  test('editar un argumento cambia el resultado: transferencia en el límite vs. por encima del límite', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByRole('radio', { name: /límite exacto/ }).click();
    await page.getByRole('button', { name: 'Ejecutar escenario' }).click();
    await expect(page.getByRole('heading', { name: /Confirmación requerida/ })).toBeVisible();
    await page.getByRole('button', { name: 'Rechazar' }).click();
    await expect(page.getByText('Cancelado', { exact: true })).toBeVisible();

    const editor = page.getByLabel('Argumentos propuestos por el modelo (editable)');
    await editor.fill(
      JSON.stringify(
        { accountId: 'ACC-1234', amountUsd: 5000, memo: 'por encima del límite' },
        null,
        2,
      ),
    );
    await page.getByRole('button', { name: 'Ejecutar escenario' }).click();

    await expect(page.getByText('Fallido', { exact: true })).toBeVisible();
    await expect(page.getByText(/excede el límite del sandbox/)).toBeVisible();
    await expect(page.getByRole('heading', { name: /Confirmación requerida/ })).toHaveCount(0);
  });
});
