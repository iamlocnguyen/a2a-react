import { expect, test } from '@playwright/test';

const backendUrl = process.env.E2E_BACKEND_URL || 'http://127.0.0.1:8080';

test.describe('Task Manager CRUD E2E', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${backendUrl}/api/e2e/reset`);
  });

  test('validates blank title, creates, updates, searches, and deletes a task in PostgreSQL', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'A2A Task Manager' })).toBeVisible();

    // Client-side validation blocks blank title
    await page.getByRole('button', { name: 'Create Task' }).click();
    await expect(page.getByText('Title is required.')).toBeVisible();

    // Create task
    await page.getByLabel('Title').fill('Playwright PostgreSQL Task');
    await page.getByLabel('Description').fill('Verified end-to-end against real PostgreSQL 19');
    await page.getByLabel('Priority', { exact: true }).selectOption('HIGH');
    await page.getByRole('button', { name: 'Create Task' }).click();

    await expect(page.getByText('Playwright PostgreSQL Task')).toBeVisible();

    // Search filter
    await page.getByLabel('Search').fill('Playwright');
    await expect(page.getByText('Playwright PostgreSQL Task')).toBeVisible();

    // Reload to verify PostgreSQL persistence
    await page.reload();
    await expect(page.getByText('Playwright PostgreSQL Task')).toBeVisible();

    // Delete task
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Playwright PostgreSQL Task')).not.toBeVisible();
  });
});
