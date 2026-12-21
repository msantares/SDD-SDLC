# Angular Development Rules

## Versions and Stack

- **Angular**: 22.3
- **TypeScript**: 6.0
- **Architecture**: Zoneless, OnPush, Signals
- **Testing**: Vitest (Unit), Playwright (E2E)
- **Linting & Formatting**: ESLint, Prettier

## Component Development Rules

- **Standalone Components**: Only standalone components are allowed. Do not use `NgModule`.
- **Change Detection**: `OnPush` is the default. Do not explicitly specify `changeDetection`.
- **Host Bindings**: Use the `host` object in the component decorator instead of `@HostBinding` or `@HostListener`.
- **Selectors**:
  - Prefix: `app-`
  - Elements: kebab-case
  - Attributes: camelCase
- **Naming Conventions**:
  - Files: `task-board.ts`, `task-board.html`, `task-board.css`
  - Class: `TaskBoard`
- **Imports**: Only include necessary imports in the component.
- **Project Structure** (feature-sliced / DDD-lite, границы импортов заданы в `eslint.config.mjs`):
  - App shell: `apps/web/src/app/` (`app.ts`, `app.config.ts`, `app.routes.ts`)
  - Features: `apps/web/src/app/features/<name>/ui/` (компоненты, шаблоны, стили, тесты)
  - Entities: `apps/web/src/app/entities/<entity>/{model,state}/` (модели и стор)
  - Shared: `apps/web/src/app/shared/` (переиспользуемое без доменной логики)
- **Paths**: Template and style paths must be relative to the component file.

## Template Rules

- **Control Flow**: Use the new built-in control flow: `@if`, `@for`, `@switch`, `@empty`.
- **Prohibitions**: Do not use `*ngIf` or `*ngFor`.
- **Styling**: Do not use `ngClass` or `ngStyle`. Use standard `class`, `style`, `[class.x]`, or `[style.x]` instead.
- **State Management**: Templates should only read state; mutations are strictly prohibited within the template.
- **Accessibility**:
  - Labels are mandatory for all input fields.
  - Use `aria-label` for buttons without visible text.
  - Ensure visible focus for all interactive elements.
