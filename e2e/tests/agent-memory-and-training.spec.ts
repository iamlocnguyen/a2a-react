import { expect, test } from '@playwright/test';

const backendUrl = process.env.E2E_BACKEND_URL || 'http://127.0.0.1:8080';

test.describe('Personal Agent Auto-Memory & Vertex SFT E2E', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${backendUrl}/api/e2e/reset`);
  });

  test('auto-extracts preference, recalls in new session, suppresses after delete, and exports Vertex SFT JSONL', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Personal Agent' }).click();
    await expect(page.getByRole('heading', { name: 'Personal Agent Chat' })).toBeVisible();

    // 1. Send message stating a durable preference -> AUTO memory saved & displayed
    await page.getByLabel('Agent message').fill('I prefer PostgreSQL 19 for testing.');
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(page.getByText('Stub reply: I prefer PostgreSQL 19 for testing.')).toBeVisible();
    await expect(page.getByText('User stated: I prefer PostgreSQL 19 for testing')).toBeVisible();
    await expect(page.getByText('AUTO', { exact: true })).toBeVisible();

    // 2. Curate session & export Vertex AI SFT JSONL
    await page.getByRole('button', { name: 'Approve Session' }).click();
    await expect(page.getByText(/Approved session/)).toBeVisible();

    await page.getByRole('button', { name: 'Preview Export' }).click();
    await expect(page.getByText(/Accepted: 1/)).toBeVisible();

    await page.getByRole('button', { name: 'Export JSONL' }).click();
    await expect(page.getByText('Exported 1 Vertex SFT example(s).')).toBeVisible();
    await expect(page.getByText(/"role":"user"/)).toBeVisible();

    // 3. Start New Chat -> recalls saved memory across sessions
    await page.getByRole('button', { name: 'New Chat' }).click();
    await page.getByLabel('Agent message').fill('Which PostgreSQL version do I prefer?');
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(page.getByText(/Stub reply with memory ->[\s\S]*PostgreSQL 19/)).toBeVisible();

    // 4. Delete memory -> suppression prevents re-learning exact statement
    const memorySection = page.locator('aside section').filter({ hasText: 'Personal Memory' });
    await memorySection.getByRole('button', { name: 'Delete' }).first().click();
    await expect(memorySection.getByText('User stated: I prefer PostgreSQL 19 for testing')).not.toBeVisible();

    await page.getByLabel('Agent message').fill('I prefer PostgreSQL 19 for testing.');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByText('Stub reply: I prefer PostgreSQL 19 for testing.')).toHaveCount(2);
    await expect(memorySection.getByText('User stated: I prefer PostgreSQL 19 for testing')).not.toBeVisible();
  });
});
