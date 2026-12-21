// spec: specs/001-task-board/spec.md
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { TaskStore } from '../../../entities/task/state/task-store';
import { TaskBoard } from './task-board';

describe('TaskBoard', () => {
  let fixture: ComponentFixture<TaskBoard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TaskBoard] }).compileComponents();
    TestBed.inject(TaskStore).reset();
    fixture = TestBed.createComponent(TaskBoard);
    fixture.detectChanges();
  });

  function render(): HTMLElement {
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  /**
   * Приложение zoneless: после клика DOM обновляется не сразу, поэтому
   * каждое взаимодействие заканчивается явным перерисовыванием.
   */
  function act(): HTMLElement {
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('AC-1: shows three columns and three initial tasks', () => {
    const el = render();
    const columns = el.querySelectorAll('.column');
    expect(columns.length).toBe(3);

    const tasks = el.querySelectorAll('.task');
    expect(tasks.length).toBe(3);
  });

  it('AC-2: adds a new task and clears the input', () => {
    const el = render();
    const input = el.querySelector('#new-task') as HTMLInputElement;
    const submitBtn = el.querySelector('button[type="submit"]') as HTMLButtonElement;

    input.value = 'New Task';
    input.dispatchEvent(new Event('input'));
    act();
    submitBtn.click();
    const afterAdd = act();

    const tasks = afterAdd.querySelectorAll('.task');
    expect(tasks.length).toBe(4);
    expect(input.value).toBe('');
    const titles = [...afterAdd.querySelectorAll('.task__title')].map((node) => node.textContent);
    expect(titles).toContain('New Task');
  });

  it('AC-3: does not add a task if input is only spaces', () => {
    const el = render();
    const input = el.querySelector('#new-task') as HTMLInputElement;
    const submitBtn = el.querySelector('button[type="submit"]') as HTMLButtonElement;

    input.value = '   ';
    input.dispatchEvent(new Event('input'));
    act();
    submitBtn.click();
    const afterSubmit = act();

    const tasks = afterSubmit.querySelectorAll('.task');
    expect(tasks.length).toBe(3);
  });

  it('AC-4: advances task to "doing" and "done", and hides "Далее" button at "done"', () => {
    const el = render();
    // Find a task in "todo"
    const todoColumn = el.querySelector('.column[data-status="todo"]');
    const task = todoColumn?.querySelector('.task');
    expect(task).not.toBeNull();

    const advanceBtn = task?.querySelector('button.btn--small') as HTMLButtonElement | null;
    expect(advanceBtn).not.toBeNull();

    advanceBtn?.click();
    const afterAdvance = act();

    // Should be in "doing" column now
    const doingColumn = afterAdvance.querySelector('.column[data-status="doing"]');
    expect(doingColumn?.querySelector('.task')).not.toBeNull();

    // Advance again to "done"
    const taskInDoing = doingColumn?.querySelector('.task');
    const advanceBtn2 = taskInDoing?.querySelector('button.btn--small') as HTMLButtonElement | null;
    advanceBtn2?.click();
    const afterSecondAdvance = act();

    // Should be in "done" column
    const doneColumn = afterSecondAdvance.querySelector('.column[data-status="done"]');
    expect(doneColumn?.querySelector('.task')).not.toBeNull();

    // "Далее" button should be gone
    expect(doneColumn?.querySelector('button.btn--small')).toBeNull();
  });

  it('AC-5: removes a specific task', () => {
    const el = render();
    const tasks = el.querySelectorAll('.task');
    const removeBtn = tasks[0].querySelector('.btn--danger') as HTMLButtonElement;

    removeBtn.click();

    const tasksAfter = act().querySelectorAll('.task');
    expect(tasksAfter.length).toBe(2);
  });

  it('AC-6: resets tasks to seeded state', () => {
    const el = render();
    const input = el.querySelector('#new-task') as HTMLInputElement;
    const submitBtn = el.querySelector('button[type="submit"]') as HTMLButtonElement;

    input.value = 'New Task';
    input.dispatchEvent(new Event('input'));
    act();
    submitBtn.click();

    expect(act().querySelectorAll('.task').length).toBe(4);

    const resetBtn = act().querySelector('button.btn--ghost') as HTMLButtonElement | null;
    resetBtn?.click();

    expect(act().querySelectorAll('.task').length).toBe(3);
  });

  it('AC-7: has label for input and aria-labels for buttons', () => {
    const el = render();
    const label = el.querySelector('label[for="new-task"]');
    expect(label).not.toBeNull();

    const tasks = el.querySelectorAll('.task');
    tasks.forEach((task) => {
      const advanceBtn = task.querySelector('button.btn--small');
      if (advanceBtn) {
        expect(advanceBtn.getAttribute('aria-label')).not.toBeNull();
      }
      const removeBtn = task.querySelector('button.btn--danger');
      if (removeBtn) {
        expect(removeBtn.getAttribute('aria-label')).not.toBeNull();
      }
    });
  });
});
