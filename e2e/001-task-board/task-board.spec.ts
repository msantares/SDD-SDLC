// spec: specs/001-task-board/spec.md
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

  test('AC-3: adds a task with only spaces (should not change state)', async ({ page }) => {
    const initialCount = await page.locator('.column[data-status="todo"] .task').count();
    await page.getByLabel('Новая задача').fill('   ');
    await page.getByRole('button', { name: 'Добавить' }).click();

    const finalCount = await page.locator('.column[data-status="todo"] .task').count();
    await expect(finalCount).toBe(initialCount);
  });

  test('AC-4: advance task', async ({ page }) => {
    const todoTask = page.locator('.column[data-status="todo"] .task').first();
    await expect(todoTask).toBeVisible();

    const advanceBtn = todoTask.locator('button:has-text("Далее")');
    await expect(advanceBtn).toBeVisible();
    await advanceBtn.click();

    // Должна переместиться в "doing"
    await expect(page.locator('.column[data-status="doing"]')).toContainText(
      'Описать спеку задачи',
    );

    // Повторное нажатие в "doing" -> "done"
    const doingTask = page.locator('.column[data-status="doing"] .task').first();
    await expect(doingTask).toBeVisible();
    await doingTask.locator('button:has-text("Далее")').click();
    await expect(page.locator('.column[data-status="done"]')).toContainText('Описать спеку задачи');

    // В "done" кнопки "Далее" быть не должно
    await expect(
      page.locator('.column[data-status="done"] button:has-text("Далее")'),
    ).not.toBeVisible();
  });

  test('AC-5: remove task', async ({ page }) => {
    const todoTask = page.locator('.column[data-status="todo"] .task').first();
    const deleteBtn = todoTask.locator('button:has-text("Удалить")');
    await expect(deleteBtn).toBeVisible();
    await deleteBtn.click();
    await expect(todoTask).not.toBeVisible();
  });

  test('AC-6: reset', async ({ page }) => {
    await page.getByRole('button', { name: 'Сбросить' }).click();
    await expect(page.locator('.column[data-status="todo"]')).toContainText('Описать спеку задачи');
  });

  test('AC-7: labels and aria-labels', async ({ page }) => {
    const input = page.getByLabel('Новая задача');
    await expect(input).toBeVisible();

    const deleteBtn = page.locator('button:has-text("Удалить")').first();
    await expect(deleteBtn).toHaveAttribute('aria-label', /Удалить задачу/);
  });
});
