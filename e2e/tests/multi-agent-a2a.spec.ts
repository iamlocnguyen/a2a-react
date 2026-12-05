import { expect, test } from '@playwright/test';

const backendUrl = process.env.E2E_BACKEND_URL || 'http://127.0.0.1:8080';

test.describe('Multi-Agent A2A Communication & Taint Isolation E2E', () => {
  let demoPeerUrl = '';

  test.beforeEach(async ({ request }) => {
    await request.post(`${backendUrl}/api/e2e/reset`);
    const infoRes = await request.get(`${backendUrl}/api/e2e/info`);
    const info = (await infoRes.json()) as { demoPeerUrl: string };
    demoPeerUrl = info.demoPeerUrl;
  });

  test('discovers demo peer, asks directly XSS-safely, delegates in chat with taint protection, and blocks SSRF', async ({
    page,
  }) => {
    let dialogTriggered = false;
    page.on('dialog', async (dialog) => {
      dialogTriggered = true;
      await dialog.dismiss();
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Personal Agent' }).click();

    // 1. Register Demo Weather Peer & discover card
    await page.getByLabel('Peer Name').fill('Demo Weather Peer');
    await page.getByLabel('Base URL').fill(demoPeerUrl);
    await page.getByRole('button', { name: 'Add Peer' }).click();

    await expect(page.getByText('Demo Weather Peer')).toBeVisible();
    await page.getByRole('button', { name: 'Discover Card' }).click();

    await expect(page.getByText('READY', { exact: true })).toBeVisible();
    await expect(page.getByText('A2A 1.0', { exact: true })).toBeVisible();
    await expect(page.getByText('Weather Forecast', { exact: true })).toBeVisible();

    // 2. Direct Ask Peer with XSS payload -> rendered safely in Untrusted peer output <pre>
    await page.getByRole('button', { name: 'Ask Peer' }).click();
    await page.getByLabel('Ask Demo Weather Peer').fill('Forecast [demo:xss]');
    await page.getByRole('button', { name: 'Send to Peer' }).click();

    await expect(page.getByText('Untrusted peer output')).toBeVisible();
    await expect(page.getByText('<img src=x onerror=alert(1)>Injected bidi')).toBeVisible();
    expect(dialogTriggered).toBe(false);

    // 3. Orchestrator delegates via a2a_ask_peer -> taints conversation & blocks memory_save + auto-extract + SFT curation
    await page.getByLabel('Agent message').fill('[e2e:peer-then-memory] I prefer typhoon tracking');
    await page.getByRole('button', { name: 'Send', exact: true }).click();

    await expect(page.getByText(/a2a_ask_peer\(.*\) → OK/)).toBeVisible();
    await expect(page.getByText(/memory_save\(.*\) → ERROR: TAINTED_RUN_WRITE_BLOCKED/)).toBeVisible();
    await expect(page.getByText('User stated: I prefer typhoon tracking')).not.toBeVisible();

    await page.getByRole('button', { name: 'Approve Session' }).click();
    await expect(page.getByText('Tainted conversations cannot be curated for training.')).toBeVisible();

    // 4. SSRF protection blocks metadata URL registration even in e2e mode
    await page.getByLabel('Peer Name').fill('SSRF Peer');
    await page.getByLabel('Base URL').fill('http://169.254.169.254');
    await page.getByRole('button', { name: 'Add Peer' }).click();

    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByText('SSRF Peer')).not.toBeVisible();
  });
});
