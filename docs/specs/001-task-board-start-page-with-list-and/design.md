# Design — 001 Task board start page with list and create form

## Decisions

- **The Next.js server is the only caller of the Task API.** `app/page.tsx` (async Server Component) calls `GET /tasks`; the create form calls a Server Action (`app/actions.ts`) that calls `POST /tasks`. The browser never sees `TASKBOARD46_API_URL` and no `NEXT_PUBLIC_*` variable is added (spec "Notes for this repo").
- **One small API client module, `lib/tasks/api.ts`, owns every outbound call.** It applies the 5 s timeout (`AbortSignal.timeout(5000)`), `cache: "no-store"`, no retry, validates the response shape and maps each answer to a discriminated result. Callers never see `fetch`, status codes or exceptions, so each failure becomes the fixed text of AC-001.6 / AC-001.7 in exactly one place.
- **The new task appears by appending the 201 body to client state, not by a second `GET /tasks`.** `TaskBoard` (client component) holds the list in state seeded from the server render; on `created` it appends the returned task. One API call per create, no `revalidatePath`, and the behaviour is testable in Vitest without an RSC runtime (AC-001.3). A reload re-reads the API because the page is `force-dynamic`.
- **When the initial load failed, a successful create keeps the load error visible** and only shows the `Task added.` status: the board has no trustworthy list to append to. The spec does not cover this combination; a reload shows the full list.
- **The title check is one pure function, `validateTitle`, used by the browser before sending and by the Server Action again before calling the API** (AC-001.4). The action's own check guards against a direct action call; the browser check is what keeps "no `POST /tasks`" true for the person. The contract adapter calls the same function.
- **Controlled inputs, not an uncontrolled form with `action={...}`.** React 19 resets an uncontrolled form after a form action, which would drop the entered values that AC-001.4/5/7 require to stay. The form uses `onSubmit` + `useTransition` and calls the action with a plain object.
- **`/api/ready` stays independent of the Task API.** A Task API outage is handled in place with the fixed texts (AC-001.6); taking the web pods out of the Service would replace those texts with a connection error.
- **`TASKBOARD46_API_URL` has no default.** When it is unset every call fails (logged once per call as `error`, shown as the fixed failure texts), so a missing gitops wiring is visible instead of silently calling a guessed host.
- No ADR: every choice here is local to this feature.

## Modules

| Module | Responsibility | New / changed |
|---|---|---|
| `lib/tasks/messages.ts` | the four fixed UI texts as constants | new |
| `lib/tasks/validate.ts` | `validateTitle` (trimmed length 1..200) | new |
| `lib/tasks/types.ts` | `Task`, `ListTasksResult`, `CreateTaskInput`, `CreateTaskResult` | new |
| `lib/tasks/api.ts` | server-only client for `GET /tasks` and `POST /tasks` (timeout, shape checks, logging) | new |
| `app/actions.ts` | `"use server"` `createTaskAction` | new |
| `app/_components/task-list.tsx` | renders the list / `No tasks yet` / load error | new |
| `app/_components/task-board.tsx` | `"use client"`: create form + list state | new |
| `app/page.tsx` | async start page: loads tasks, renders `TaskBoard` | changed (template content removed) |
| `app/loading.tsx` | route loading UI `Loading tasks…` | new |
| `app/globals.css` | form field, field error and form message styles | changed |
| `tests/contract/adapter.ts` | wires the consumer contract check to `validateTitle` and `TaskBoard` | changed |
| `docs/env-vars.md` | documents `TASKBOARD46_API_URL` | changed |

## Contract

### Outbound: Task API (binding, from the system plan; unchanged here)

`GET {TASKBOARD46_API_URL}/tasks` and `POST {TASKBOARD46_API_URL}/tasks` with `Content-Type: application/json`, body `{"title": <trimmed title>, "due_date": "YYYY-MM-DD" | null}`. The web UI always sends `due_date` (`null` when the date input is empty). Timeout 5 s, no retry, `cache: "no-store"`.

Answer mapping in `lib/tasks/api.ts`:

| Call | Answer | Result |
|---|---|---|
| `GET /tasks` | 200 and body is an array whose every item is `{id: string, title: string, due_date: string \| null}` | `{ ok: true, tasks }` in API order (AC-001.1, AC-001.2) |
| `GET /tasks` | anything else: other status, non-JSON, not an array, an item of the wrong shape, network error, timeout, env unset | `{ ok: false }` (AC-001.6) |
| `POST /tasks` | 201 and body is a task object | `{ kind: "created", task }` (AC-001.3) |
| `POST /tasks` | 422 and `body.detail` is an array with at least one entry whose `loc` is an array whose last element is `"title"` | `{ kind: "invalid-title" }` (AC-001.5) |
| `POST /tasks` | anything else (422 naming only other fields, 503, other 4xx/5xx, non-JSON, wrong shape, network error, timeout, env unset) | `{ kind: "failed" }` (AC-001.7) |

Logging (through `@/lib/logger`, never the title or due date): on every non-success result one `warn` line `msg: "task api call failed"` with `call: "GET /tasks" | "POST /tasks"` and either `status: <number>` or `error: "timeout" | "unreachable" | "invalid_body" | "not_configured"`. A missing `TASKBOARD46_API_URL` logs at `error`.

### Module interfaces (testers mock at these seams)

```ts
// lib/tasks/messages.ts
export const TITLE_INVALID = "Title must be 1 to 200 characters";
export const SAVE_FAILED   = "The task could not be saved. Please try again.";
export const LOAD_FAILED   = "Tasks could not be loaded. Please try again later.";
export const NO_TASKS      = "No tasks yet";
export const NO_DUE_DATE   = "No due date";
export const TASK_ADDED    = "Task added.";

// lib/tasks/validate.ts
/** Returns TITLE_INVALID when `title` is not a string or its trimmed length is outside 1..200, else null. */
export function validateTitle(title: unknown): string | null;

// lib/tasks/types.ts
export type Task = { id: string; title: string; due_date: string | null };
export type ListTasksResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateTaskInput = { title: string; due_date: string | null };
export type CreateTaskResult =
  | { kind: "created"; task: Task }
  | { kind: "invalid-title" }
  | { kind: "failed" };

// lib/tasks/api.ts  (reads process.env.TASKBOARD46_API_URL at call time; trailing "/" tolerated)
export const API_TIMEOUT_MS = 5000;
export function listTasks(): Promise<ListTasksResult>;
export function createTask(input: CreateTaskInput): Promise<CreateTaskResult>; // sends title trimmed

// app/actions.ts  ("use server")
/** validateTitle first (invalid -> { kind: "invalid-title" } without calling the API); "" due_date -> null. Never throws. */
export async function createTaskAction(input: CreateTaskInput): Promise<CreateTaskResult>;

// app/_components/task-list.tsx
export function TaskList(props: { result: ListTasksResult }): JSX.Element;

// app/_components/task-board.tsx  ("use client")
export function TaskBoard(props: { initial: ListTasksResult }): JSX.Element;

// app/page.tsx
export const dynamic = "force-dynamic";
export default async function HomePage(): Promise<JSX.Element>; // await listTasks(), render <TaskBoard initial=...>
```

### Rendered page (binding for acceptance tests; from ux.md S1)

- `<main id="main-content">` with one `<h1>` `Tasks`; sections labelled by `h2` `New task` and `h2` `All tasks` (`aria-labelledby`), so `getByRole("region", { name })` finds them.
- Title: `<label for="task-title">Title</label>` + `<input type="text" id="task-title" name="title">`, no `required`, no `maxLength`.
- Due date: `<label for="task-due-date">Due date (optional)</label>` + `<input type="date" id="task-due-date" name="due_date">`.
- Submit: `<button type="submit">` named `Add task`; while the action runs it reads `Adding…` and is `disabled`.
- Field error: `<p id="task-title-error">` rendered only when shown; its text content is exactly `Title must be 1 to 200 characters` apart from a leading `aria-hidden` glyph in its own `<span aria-hidden="true">`; the message text sits in a `<span>` of its own. While shown, the title input has `aria-invalid="true"` and `aria-describedby="task-title-error"`; otherwise neither attribute.
- Form error: `<p id="task-form-error" role="alert">` rendered only when shown, text exactly `The task could not be saved. Please try again.`
- Status: `<p role="status">` always present; text `Task added.` after a 201, empty otherwise.
- List (inside `All tasks`): `<ul>` with one `<li>` per task in API order, containing the title as text and then the `due_date` string as sent, or `No due date`. Empty: `<p>No tasks yet</p>` and no `<ul>`. Load error: `<p role="alert">Tasks could not be loaded. Please try again later.</p>` and no `<ul>`.
- Loading (`app/loading.tsx`): `<main id="main-content">`, `<h1>Tasks</h1>` and the text `Loading tasks…`.

Form behaviour: submit clears earlier messages, runs `validateTitle` on the raw title; invalid shows the field error, focuses Title, calls nothing. Valid calls `createTaskAction({ title, due_date: dueDate || null })`. `created` appends the task (when the initial load was ok), clears both fields, focuses Title, sets the status. `invalid-title` shows the field error and focuses Title. `failed` shows the form error and focuses `Add task`. Values stay on every outcome but `created`.

### Configuration

| Variable | Default | Description |
|---|---|---|
| `TASKBOARD46_API_URL` | _(unset: every Task API call fails and is logged)_ | Base URL of the Task API, server-side only; in the cluster `http://taskboard46-api` (wired by the system's gitops repo). |

## Data

None: the web UI stores nothing; the Task API is the source of truth.
