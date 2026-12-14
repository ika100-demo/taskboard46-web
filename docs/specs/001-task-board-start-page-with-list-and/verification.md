# Verification — 001 Task board start page with list and create form

**Result:** pass
**Commit:** 3705ed6 · **Base:** 02ba090 · **Trace:** 7/7 criteria named by tests

| Criterion | Verdict | Tests | Implementation | Notes |
|---|---|---|---|---|
| AC-001.1 | met | `tests/tasks-api.test.ts` "AC-001.1 returns the tasks in API order from a 200 array"; `tests/tasks-list.test.tsx` "AC-001.1 lists every task in API order…", "AC-001.1 renders a task title as text" | `lib/tasks/api.ts:67-84`, `app/_components/task-list.tsx:13-21`, `app/page.tsx:7-11` | asserts order of 3 items, title, verbatim `YYYY-MM-DD`, `No due date` for `null` |
| AC-001.2 | met | `tests/tasks-api.test.ts` "AC-001.2 returns ok with no tasks for []"; `tests/tasks-list.test.tsx` "AC-001.2 shows No tasks yet and no list" | `app/_components/task-list.tsx:10-12` | asserts the text and that no `list` role exists |
| AC-001.3 | met | `tests/tasks-api.test.ts` "AC-001.3 posts the trimmed title and due_date as JSON…", "AC-001.3 sends due_date null…", "AC-001.3 turns an empty due_date into null…"; `tests/tasks-create.test.tsx` "AC-001.3 sends the trimmed title and due date, appends…", "AC-001.3 sends due_date null when no date is picked…" | `lib/tasks/api.ts:87-113`, `app/actions.ts:7-15`, `app/_components/task-board.tsx:55-62` | asserts the POST URL, method, JSON body, the appended `<li>` in the list, both fields cleared, status `Task added.` |
| AC-001.4 | met | `tests/tasks-create.test.tsx` "AC-001.4 rejects a title that is %s…" (empty, whitespace, 201), "AC-001.4 accepts titles of exactly 1 and 200…"; `tests/tasks-validate.test.ts` (7 cases); `tests/tasks-api.test.ts` "AC-001.4 rejects an invalid title… without calling the API" | `lib/tasks/validate.ts:4-8`, `app/_components/task-board.tsx:50-54,99-104`, `app/actions.ts:9` | asserts the message inside `#task-title-error`, `aria-describedby`, both values kept, action not called; the "exactly 1" boundary is asserted in `tasks-validate.test.ts`, not in the test whose name mentions it |
| AC-001.5 | met | `tests/tasks-api.test.ts` "AC-001.5 maps a 422 whose detail loc ends in title to invalid-title"; `tests/tasks-create.test.tsx` "AC-001.5 shows the title error and keeps values…" | `lib/tasks/api.ts:27-33,104-105`, `app/_components/task-board.tsx:63-65` | also exercised end to end through `fetch` by `tests/contract.test.ts` via `tests/contract/adapter.ts` |
| AC-001.6 | met | `tests/tasks-api.test.ts` "AC-001.6 fails when the API cannot be reached", "…5 second timeout signal and fails on timeout", "AC-001.6 fails on %s" (500, 204, non-array, wrong item, non-JSON), "…TASKBOARD46_API_URL is unset"; `tests/tasks-list.test.tsx` "AC-001.6 shows the load error and no list…" | `lib/tasks/api.ts:43-57,67-83`, `app/_components/task-list.tsx:7-9` | asserts `AbortSignal.timeout(5000)`, `cache: "no-store"`, the exact text in `role="alert"`, no list |
| AC-001.7 | met | `tests/tasks-api.test.ts` "AC-001.7 maps a 422 naming only another field to failed", "…unreachable and timeout to failed", "AC-001.7 maps %s to failed" (503, 400, 200, non-JSON 201, wrong-shape 201), "AC-001.7 never throws when the API is down"; `tests/tasks-create.test.tsx` "AC-001.7 shows the save error and keeps values…" | `lib/tasks/api.ts:94-112`, `app/actions.ts:8-15`, `app/_components/task-board.tsx:66-69,122-126` | asserts the exact text, both values kept, list unchanged |

## Non-goals

The spec lists no non-goals. The root layout (skip link, `SiteHeader`, `SiteFooter`, `HydrationMarker`) is unchanged; only the template content of `app/page.tsx` was replaced, as `ux.md` S1 asks. No `NEXT_PUBLIC_*` variable was added; the browser never calls the Task API. ✔

## Deviations from the plan

- `tests/actions.test.ts` (t3) and `tests/task-list.test.tsx` (t4) were not created; their cases are covered by the `createTaskAction` block in `tests/tasks-api.test.ts` and by `tests/tasks-list.test.tsx`. Acceptable.
- `tests/tasks-list.test.tsx` and `tests/tasks-create.test.tsx` are in no task's `files`: they are the red-first acceptance tests. Acceptable.
- `contract/001-persistent-tasks-in-postgres-and-task.json` and `docs/backlog.md` are in no task's `files`: both are written by tooling (`/component:spec --from-plan`, `cplat spec index`). Acceptable; the backlog row still says `approved` while the spec says `building` (generated, refreshed by `cplat spec index`).
- `app/loading.tsx` adds the "All tasks" `h2` that the plan (t6) asks for and design.md does not list. Acceptable.
- Every task has `done: true`. The contract (design.md answer mapping, module interfaces, rendered DOM, logging without title) matches the code. All screens and states of `ux.md` (list loading/empty/success/error; form idle/loading/success/invalid/failed; focus rules) are built and tested in `tests/task-board.test.tsx` and `tests/page.test.tsx`.

## Contract

Matches `design.md` and the copy in `contract/`; `tests/contract.test.ts` is wired through `tests/contract/adapter.ts` (`validateTitle` and the rendered `TaskBoard` with `fetch` stubbed). ✔

## Mutation check (report only)

Skipped: no mutation check for shape web-nextjs yet.
