// spec: 001
import { expect, test } from '@playwright/test';

test.describe('Task board', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('AC-1: renders the three columns with seeded tasks', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Task board' })).toBeVisible();
    await expect(page.locator('.column')).toHaveCount(3);
    await expect(page.locator('.column[data-status="todo"]')).toContainText('Описать спеку задачи');
  });

  test('AC-2: adds a task to the "todo" column', async ({ page }) => {
    await page.getByLabel('Новая задача').fill('Проверить пайплайн');
    await page.getByRole('button', { name: 'Добавить' }).click();

    await expect(page.locator('.column[data-status="todo"]')).toContainText('Проверить пайплайн');
    await expect(page.getByLabel('Новая задача')).toHaveValue('');
  });

  test('AC-4: moves a task to the next column', async ({ page }) => {
    const task = page.locator('.task', { hasText: 'Описать спеку задачи' });
    await task.getByRole('button', { name: /^Перевести в следующий статус/ }).click();

    await expect(page.locator('.column[data-status="doing"]')).toContainText(
      'Описать спеку задачи',
    );
  });

  test('AC-5: removes a task', async ({ page }) => {
    const task = page.locator('.task', { hasText: 'Описать спеку задачи' });
    await task.getByRole('button', { name: 'Удалить задачу: Описать спеку задачи' }).click();

    await expect(page.locator('.column[data-status="todo"]')).not.toContainText(
      'Описать спеку задачи',
    );
  });

  test('AC-6: restores the seed after reset', async ({ page }) => {
    await page.getByRole('button', { name: 'Сбросить' }).click();

    await expect(page.locator('.column[data-status="todo"]')).toContainText('Описать спеку задачи');
    await expect(page.locator('.column')).toHaveCount(3);
  });
});
