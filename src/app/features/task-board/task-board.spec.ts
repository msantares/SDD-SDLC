// spec: 001
import { TestBed } from '@angular/core/testing';

import { TaskBoard } from './task-board';

describe('TaskBoard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TaskBoard] }).compileComponents();
  });

  function render(): HTMLElement {
    const fixture = TestBed.createComponent(TaskBoard);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('AC-3: keeps the state unchanged when the title is only whitespace', () => {
    const fixture = TestBed.createComponent(TaskBoard);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector<HTMLInputElement>('#new-task');
    const form = element.querySelector<HTMLFormElement>('form');
    const before = element.querySelectorAll('.task').length;

    input!.value = '   ';
    input!.dispatchEvent(new Event('input'));
    form!.dispatchEvent(new Event('submit'));

    expect(element.querySelectorAll('.task').length).toBe(before);
  });

  it('AC-7: labels the input and gives delete buttons an aria-label', () => {
    const element = render();

    expect(element.querySelector('label[for="new-task"]')).not.toBeNull();
    const deleteButtons = [...element.querySelectorAll<HTMLButtonElement>('.btn--danger')];
    expect(deleteButtons.length).toBeGreaterThan(0);
    for (const button of deleteButtons) {
      expect(button.getAttribute('aria-label')).toMatch(/^Удалить задачу: .+/);
    }
  });
});
