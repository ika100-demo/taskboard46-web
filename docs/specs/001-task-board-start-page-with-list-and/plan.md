---
spec_id: 001-task-board-start-page-with-list-and
shape: web-nextjs
spec_hash: 7fa421baacfb
summary: Start page lists the Task API's tasks and creates new ones through a server action
tasks:
  - id: t1
    title: Add fixed UI texts and the title validation
    files: [lib/tasks/messages.ts, lib/tasks/validate.ts, tests/tasks-validate.test.ts]
    covers: [AC-001.4]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t2
    title: Add the server-side Task API client
    files: [lib/tasks/types.ts, lib/tasks/api.ts, tests/tasks-api.test.ts, docs/env-vars.md]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.5, AC-001.6, AC-001.7]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t3
    title: Add the createTaskAction server action
    files: [app/actions.ts, tests/actions.test.ts]
    covers: [AC-001.3, AC-001.4, AC-001.5, AC-001.7]
    parallel_safe: true
    depends_on: [t1, t2]
    done: true
  - id: t4
    title: Add the TaskList component
    files: [app/_components/task-list.tsx, tests/task-list.test.tsx]
    covers: [AC-001.1, AC-001.2, AC-001.6]
    parallel_safe: true
    depends_on: [t1, t2]
    done: true
  - id: t5
    title: Add the TaskBoard client component with the create form and wire the contract adapter
    files: [app/_components/task-board.tsx, app/globals.css, tests/task-board.test.tsx, tests/contract/adapter.ts]
    covers: [AC-001.3, AC-001.4, AC-001.5, AC-001.7]
    parallel_safe: true
    depends_on: [t3, t4]
    done: true
  - id: t6
    title: Replace the start page with the task board
    files: [app/page.tsx, app/loading.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.6]
    parallel_safe: true
    depends_on: [t2, t5]
    done: true
---

# Plan — 001 Task board start page with list and create form

Levels: t1, t2 → t3, t4 → t5 → t6. Contract, module interfaces and the rendered DOM are in [design.md](design.md); the screen and its states in [ux.md](ux.md).

## t1 — Add fixed UI texts and the title validation

**Files:** lib/tasks/messages.ts, lib/tasks/validate.ts, tests/tasks-validate.test.ts
**Covers:** AC-001.4
**Goal:** one source for the six fixed texts and one pure `validateTitle` used by the browser, the server action and the contract adapter.

**Implementation notes:**
- Constants exactly as in design.md "Module interfaces"; no other module writes these strings.
- `validateTitle(title: unknown): string | null`: non-string (including `undefined`) or trimmed length 0 or > 200 returns `TITLE_INVALID`, else `null`. Length counts UTF-16 code units of `title.trim()` (matches the provider's string length for the contract's ASCII boundary values).
- Unit tests: `""`, `"   "`, `undefined`, `"x"`, 200 × `x`, 201 × `x`, 200 × `x` padded with spaces (valid).

**Done when:** the unit tests pass and `devbox run typecheck` is clean.

## t2 — Add the server-side Task API client

**Files:** lib/tasks/types.ts, lib/tasks/api.ts, tests/tasks-api.test.ts, docs/env-vars.md
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.5, AC-001.6, AC-001.7
**Goal:** `listTasks()` and `createTask()` that turn every Task API answer into the results of design.md's mapping table.

**Implementation notes:**
- Read `process.env.TASKBOARD46_API_URL` per call; strip one trailing `/`; unset or empty -> failure result and a logger `error` with `error: "not_configured"`.
- `fetch(url, { cache: "no-store", signal: AbortSignal.timeout(API_TIMEOUT_MS) })`; POST adds `method`, `Content-Type: application/json` and the JSON body with `title.trim()` and `due_date`. No retry.
- Shape guards (`isTask`, `isTaskArray`) without a schema library; parse JSON in a `try`, any throw -> `invalid_body`.
- Map `TimeoutError`/`AbortError` to `error: "timeout"`, other fetch rejections to `error: "unreachable"`.
- 422 -> `invalid-title` only when some `detail[i].loc` is an array whose last element is `"title"`; every other 422 -> `failed`.
- Log via `@/lib/logger` `warn("task api call failed", { call, status | error })`; never the title or due date.
- Add `TASKBOARD46_API_URL` to `docs/env-vars.md` (new "Task API" section, row from design.md "Configuration").
- Unit tests stub `fetch` with `vi.stubGlobal` and set the env with `vi.stubEnv`: each row of the mapping table, a timeout rejection, a refused connection, env unset, and an assertion that no log line contains the title.

**Done when:** the unit tests pass; the API-level parts of AC-001.6 and AC-001.7 are exercised here.

## t3 — Add the createTaskAction server action

**Files:** app/actions.ts, tests/actions.test.ts
**Covers:** AC-001.3, AC-001.4, AC-001.5, AC-001.7
**Goal:** the `"use server"` entry the form calls; it re-checks the title and delegates to `createTask`.

**Implementation notes:**
- `export async function createTaskAction(input: CreateTaskInput): Promise<CreateTaskResult>`.
- `validateTitle(input?.title)` non-null -> return `{ kind: "invalid-title" }` without calling `createTask`.
- Normalise `due_date`: non-string or `""` -> `null`; otherwise pass through (the date input yields `YYYY-MM-DD`).
- Wrap in `try`; any unexpected throw -> `{ kind: "failed" }` (an action that throws would surface the route error boundary instead of the fixed text).
- Unit tests mock `@/lib/tasks/api`: invalid title sends nothing; `""` due date becomes `null`; each result passes through.

**Done when:** the unit tests pass.

## t4 — Add the TaskList component

**Files:** app/_components/task-list.tsx, tests/task-list.test.tsx
**Covers:** AC-001.1, AC-001.2, AC-001.6
**Goal:** the "All tasks" body for each `ListTasksResult`.

**Implementation notes:**
- No `"use client"` and no hooks, so both the server page and `TaskBoard` can render it.
- `ok` with tasks: `<ul>` in the given order, one `<li>` per task (key `id`), title as text, then `due_date` verbatim or `NO_DUE_DATE`; reuse `.card`/`.card-title`/`.card-text` styles, no icons, no headings.
- `ok` with `[]`: `<p>{NO_TASKS}</p>`, no `<ul>`. `ok: false`: `<p role="alert">{LOAD_FAILED}</p>`, no `<ul>`.
- Unit tests: order kept, `null` due date text, empty, error, a title with `<b>` renders as text.

**Done when:** the unit tests pass.

## t5 — Add the TaskBoard client component with the create form and wire the contract adapter

**Files:** app/_components/task-board.tsx, app/globals.css, tests/task-board.test.tsx, tests/contract/adapter.ts
**Covers:** AC-001.3, AC-001.4, AC-001.5, AC-001.7
**Goal:** the "New task" and "All tasks" sections with the form behaviour of design.md and the states, focus and ARIA rules of ux.md.

**Implementation notes:**
- `"use client"`; `TaskBoard({ initial })`; state: `tasks` (seeded from `initial` when ok), `title`, `dueDate`, `fieldError`, `formError`, `status`; `useTransition` for pending.
- `onSubmit`: `preventDefault`, clear messages, `validateTitle(title)`; invalid -> field error + focus Title, no action call; valid -> `startTransition(async () => { const r = await createTaskAction({ title, due_date: dueDate || null }); ... })`.
- Outcomes and focus exactly as design.md "Form behaviour"; focus moves happen in an effect keyed on the outcome so they run after render; while pending the button reads `Adding…` and is disabled, focus returns to it when the request ends.
- DOM ids, roles and ARIA attributes exactly as design.md "Rendered page"; the field error glyph in its own `aria-hidden` span, the message in its own span.
- Renders `<TaskList result={...}>` inside the "All tasks" section; after a create on an ok board the list is `{ ok: true, tasks: [...tasks, task] }`.
- `app/globals.css`: add `.field`, `.field-label`, `.field-input`, `.field-error`, `.form-error`, `.form-status` using the existing tokens for both themes; no UI library.
- `tests/contract/adapter.ts`: `base` -> `{ title: "Buy milk", due_date: null }`; `validate` -> `validateTitle(body.title)` mapped to `{ title: msg }` or `{}`; `showResponse` stubs `fetch` with the given status/body and `TASKBOARD46_API_URL`, renders `<TaskBoard initial={{ ok: true, tasks: [] }} />`, types a valid title, submits, waits for the outcome, returns `{ fields: { title: <message span text> } when shown, form: <#task-form-error text> when shown }`.
- Unit tests mock `@/app/actions` for each outcome, including values kept on `invalid-title`/`failed` and the status line.

**Done when:** the unit tests and `tests/contract.test.ts` pass, plus the acceptance tests for AC-001.3, AC-001.4, AC-001.5 and AC-001.7 that render `TaskBoard`.

## t6 — Replace the start page with the task board

**Files:** app/page.tsx, app/loading.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.6
**Goal:** `/` loads the tasks on the server on every request and renders the board; the template content goes.

**Implementation notes:**
- `app/page.tsx`: `export const dynamic = "force-dynamic"`; `async` default export: `const initial = await listTasks()`; `<main id="main-content"><h1 className="hero-title">Tasks</h1><TaskBoard initial={initial} /></main>`. Remove the hero, feature grid and get-started sections and their imports (`FeatureCard`, `icons` stay in the repo, unused here).
- `app/loading.tsx`: same `main`/`h1`, then the "All tasks" heading and `Loading tasks…`.
- `tests/page.test.tsx`: rewrite the template tests for the new page (`render(await HomePage())` with `fetch` stubbed): main landmark id, single `h1` `Tasks`, `h2` order `New task`, `All tasks`; one loading test.
- `e2e/home.spec.ts`: replace the `taskboard46-web` heading check with `Tasks` and the removed `Check health` link check with the header's `Health` link; keep 404 and phone-width tests. The local e2e run has no Task API, so assert only what renders with the load error.
- `e2e/smoke.spec.ts`: keep the root check; add a read-only `@smoke` test that the "All tasks" region shows a list or `No tasks yet` and not the load error, and a `@smoke @writes` test that creates `smoke-<uuid>` via the form (open with `gotoHydrated`) and sees it in the list.

**Done when:** the unit tests pass, `devbox run test` meets the coverage gate, `devbox run e2e` passes, and the acceptance tests for AC-001.1, AC-001.2 and AC-001.6 that render the page pass.
