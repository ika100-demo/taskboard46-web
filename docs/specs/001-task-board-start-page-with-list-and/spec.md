---
spec_id: 001-task-board-start-page-with-list-and
title: Task board start page with list and create form
status: done
priority: P1
shape: web-nextjs
parent: ika100-demo/taskboard46-gitops:001-persistent-tasks-in-postgres-and-task
---

# 001 — Task board start page with list and create form

## Problem

The Task API of taskboard46 keeps its tasks in memory: every restart or redeploy of the API loses all tasks, and two API instances would each see different tasks. The web UI exists but shows nothing yet, so people can reach tasks only by calling the API by hand. Now that the API can create and list tasks, keeping them in a database and giving people a page to see and create them turns the system into something usable.

## System context

Slice of the system plan `001-persistent-tasks-in-postgres-and-task` in `ika100-demo/taskboard46-gitops` for `taskboard46-web` (web-nextjs). The system criteria and the contract below are binding: every criterion of this spec implements one of them and names it: `(system AC-<NNN>.<n>)`.

### System criteria

- **AC-001.4** Given tasks exist, when a person opens the start page of the web UI, then it lists every task, oldest first, showing its title and its due date as `YYYY-MM-DD`, or the text `No due date` when it has none.
- **AC-001.5** Given no tasks exist, when a person opens the start page of the web UI, then it shows the text `No tasks yet` instead of a list.
- **AC-001.6** Given the start page of the web UI, when a person enters a title of 1 to 200 characters and, optionally, picks a due date and submits the form, then the new task appears in the list without reloading the page by hand, the form is cleared, and `GET /tasks` of the Task API returns the task with the same title and due date.
- **AC-001.7** Given the create form, when a person submits a title that is empty, only whitespace or longer than 200 characters, then the form shows `Title must be 1 to 200 characters` next to the title field, keeps the entered values, and no task is created.
- **AC-001.8** Given the Task API cannot be reached or answers with an error, when a person opens the start page, then it shows `Tasks could not be loaded. Please try again later.`; and when a person submits the create form, then it shows `The task could not be saved. Please try again.` and keeps the entered values.

### Contract

The Task API (`taskboard46-api`) is JSON over HTTP; in the cluster the web UI reaches it at `http://taskboard46-api` (env `TASKBOARD46_API_URL`). The format is the one of the API's spec `001-create-and-list-in-memory-tasks`, unchanged; new is only the 503 answer and the readiness behaviour.

**Task object:** `{"id": string, "title": string, "due_date": string | null}`; `id` is opaque and unique, `title` is the trimmed title (1 to 200 characters), `due_date` is a calendar date `YYYY-MM-DD` or `null`.

| Call | Request | Answers |
|---|---|---|
| `POST /tasks` | JSON `{"title": string, "due_date": "YYYY-MM-DD" \| null}` (`due_date` optional; other fields ignored) | 201 with the created task object; 422 on invalid input (see Errors); 503 when the database cannot be reached |
| `GET /tasks` | none | 200 with a JSON array of every task object, oldest first (by stored creation order), `[]` when there are none; 503 when the database cannot be reached |
| `GET /ready` | none | 200 `{"status": "ready"}` when the database answers; 503 when it does not (Kubernetes readiness probe) |
| `GET /health` | none | 200 always while the process runs (liveness; never depends on the database) |

**503 body:** `{"detail": "Task storage is unavailable. Please try again later."}` (`detail` is a string here, unlike the 422 list). No task is stored when 503 is answered.

**Web UI side:** the Next.js server makes both calls; the browser talks only to the web UI. After a 201 the web UI shows the list including the new task (from the 201 body or a fresh `GET /tasks`) without a manual reload. Events: none.

### Rules

```yaml
rules:
  - id: title-required
    endpoint: POST /tasks
    field: title
    kind: required
    value: true
    code: missing
    provider: taskboard46-api
    consumers: [taskboard46-web]
  - id: title-min
    endpoint: POST /tasks
    field: title
    kind: min_length
    value: 1
    code: string_too_short
    provider: taskboard46-api
    consumers: [taskboard46-web]
  - id: title-max
    endpoint: POST /tasks
    field: title
    kind: max_length
    value: 200
    code: string_too_long
    provider: taskboard46-api
    consumers: [taskboard46-web]
```

Lengths count after trimming surrounding whitespace: a title of only whitespace violates `title-min`. `due_date` must be a calendar date `YYYY-MM-DD` (422 naming `due_date` otherwise); the web UI sends it only from the browser's date input, so it checks no format of its own.

### Errors

`service-python` provider:

```yaml
errors:
  status: 422
  body: {list: detail, field: loc, rule: type, message: msg}
  unlisted: {message: "The task could not be saved. Please try again."}
  shown: {taskboard46-web: fixed}
```

The web UI shows the spec's fixed texts (A7): a 422 whose `detail` entry has a `loc` ending in `title` shows `Title must be 1 to 200 characters` at the title field. Every other answer the contract does not list for the call (a 422 naming another field, 503, any other 4xx or 5xx, a body that is not the expected JSON, no connection, a timeout) is treated as failure: on `POST /tasks` the form shows `The task could not be saved. Please try again.` and keeps the entered values; on `GET /tasks` the start page shows `Tasks could not be loaded. Please try again later.`. The web UI logs the status and the call, never the task title.

### Timeouts

- Web UI to `GET /tasks`: 5 seconds, no retry; a timeout or a refused connection (for example both API replicas not ready, so the Service has no endpoints) shows `Tasks could not be loaded. Please try again later.`.
- Web UI to `POST /tasks`: 5 seconds, no retry (a retry could create the task twice); a timeout shows `The task could not be saved. Please try again.` and keeps the values.
- API to Postgres: connect timeout 3 seconds, statement timeout 3 seconds; a failed or timed-out database call answers 503 within 6 seconds. Connections are taken from a pool that reconnects by itself, so the API recovers without a restart once the database is back.
- `GET /ready`: checks the database with a 1 second timeout and answers 503 when it fails; `GET /health` never touches the database, so an outage takes the pods out of the Service but never restarts them.

### Contract rules

Copy: `contract/001-persistent-tasks-in-postgres-and-task.json`, from plan `001-persistent-tasks-in-postgres-and-task` at `ika100-demo/taskboard46-gitops@68c80d8`. The repo's contract check reads it.

| Rule | Endpoint | Field | Kind | Value | Status | Code | Role |
|---|---|---|---|---|---|---|---|
| title-max | POST /tasks | title | max_length | 200 | 422 | string_too_long | consumer |
| title-min | POST /tasks | title | min_length | 1 | 422 | string_too_short | consumer |
| title-required | POST /tasks | title | required | True | 422 | missing | consumer |

Errors: status 422; body `detail[]` of objects with `loc`, `type`, `msg`; the message shown: the repo's own message at the field; responses the contract does not list: show "The task could not be saved. Please try again.".

### Provided by the system

The gitops part of this plan wires these for this repo; rely on them, do not ask for them again:

- env `TASKBOARD46_API_URL=http://taskboard46-api`

### Notes for this repo

The Task API base URL comes from the environment variable `TASKBOARD46_API_URL` (in the cluster `http://taskboard46-api`); the Next.js server calls the API (server component and server action or route handler), the browser never calls it directly.
Rendering is dynamic (no build-time caching of the task list).

## Stories

<!-- As a <persona>, I want <goal>, so that <benefit>. -->

## Acceptance criteria

- **AC-001.1** Given `GET /tasks` of the Task API answers 200 with tasks, when a person opens the start page, then it lists every task in the order returned, each with its `title` and its `due_date` as `YYYY-MM-DD`, or the text `No due date` when `due_date` is `null` (system AC-001.4)
- **AC-001.2** Given `GET /tasks` answers 200 with `[]`, when a person opens the start page, then it shows the text `No tasks yet` and no list (system AC-001.5)
- **AC-001.3** Given the start page, when a person enters a title of 1 to 200 characters after trimming, optionally picks a due date in the date input, and submits, then the web UI sends `POST /tasks` with `title` and `due_date` (`YYYY-MM-DD` or `null`), and on 201 the new task appears in the list without a manual reload and the form is cleared (system AC-001.6)
- **AC-001.4** Given the create form, when a person submits a title that is empty, only whitespace or longer than 200 characters after trimming, then the form shows `Title must be 1 to 200 characters` next to the title field, keeps the entered values and sends no `POST /tasks` (system AC-001.7)
- **AC-001.5** Given `POST /tasks` answers 422 with a `detail` entry whose `loc` ends in `title`, when a person submits the form, then the form shows `Title must be 1 to 200 characters` next to the title field and keeps the entered values (system AC-001.7)
- **AC-001.6** Given `GET /tasks` cannot be reached, takes longer than 5 seconds, or answers anything but 200 with a JSON array, when a person opens the start page, then it shows `Tasks could not be loaded. Please try again later.` (system AC-001.8)
- **AC-001.7** Given `POST /tasks` cannot be reached, takes longer than 5 seconds, or answers anything but 201 or a 422 naming `title`, when a person submits the form, then it shows `The task could not be saved. Please try again.` and keeps the entered values (system AC-001.8)

## Non-goals

## Assumptions

<!-- Spec 149: decisions taken by default, approved with the spec. One bullet each: - **A1** <the decision> (other option: <…>; affects AC-…). A revised one is struck through (~~…~~), never deleted. -->

## Open questions

<!-- Only what may not be decided by default (spec 149): security or access, money, destroying or migrating data, or a request too ambiguous to build. Approval is refused while any is open. Strike answered ones (~~…~~) and fold the answer into the criteria. -->

<!-- Priority levels (spec 196) for the product-manager's PRIORITY line: P0 an outage, data loss, a security problem, or something that blocks all other work; P1 a normal bug or feature; the fallback when nothing signals urgency; P2 cosmetic, a convenience, or something with an easy workaround. A reason is "P<n>: <phrase>", one of: P0: outage, data loss, security problem, blocks all other work; P1: normal bug or feature; P2: cosmetic, convenience, easy workaround. -->

## Changelog

- 2026-12-14 created from the system plan, with its criteria (spec 147)
- 2026-12-14 approved
- 2026-12-14 building
- 2026-12-14 done
