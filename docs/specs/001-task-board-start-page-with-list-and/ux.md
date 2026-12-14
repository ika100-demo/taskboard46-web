---
spec_id: 001-task-board-start-page-with-list-and
spec_hash: 7fa421baacfb
---

# UX — 001 Task board start page with list and create form

One screen: the start page `/` becomes the task board. It replaces the template's hero, "What's included" and "Get started" sections. The root layout stays as it is (skip link, `SiteHeader` with its Health/Ready/Metrics links, `SiteFooter`, `HydrationMarker`). The spec has no stories, so each flow below follows one person's task, named by the criteria it serves.

## Flows

### F1 — See the tasks

1. The person opens `/`. The server calls `GET /tasks` (5 s timeout, rendered dynamically, never cached) — AC-001.1, AC-001.2, AC-001.6.
2. When tasks come back, the "All tasks" section lists every task in the order the API returns them. Each shows its title and either its due date as `YYYY-MM-DD` or `No due date` — AC-001.1.
3. When the answer is `[]`, the section shows `No tasks yet` and no list — AC-001.2.
4. When the call fails (no connection, more than 5 s, not 200, or not a JSON array), the section shows `Tasks could not be loaded. Please try again later.` and no list. The create form above stays usable — AC-001.6.

### F2 — Create a task

1. On `/`, the person types a title in "Title" and may pick a date in "Due date (optional)" — AC-001.3.
2. The person activates "Add task" or presses Enter in a field — AC-001.3.
3. The browser checks the trimmed title. If it is empty, only whitespace or longer than 200 characters, go to F3. Nothing is sent — AC-001.4.
4. Otherwise the button changes to "Adding…" and is disabled while the server action sends `POST /tasks` with `title` and `due_date` (`YYYY-MM-DD` from the date input, or `null` when empty) — AC-001.3.
5. On 201 the new task appears at the end of the list without a manual reload. If the list was the `No tasks yet` text, a list with that one task replaces it. Both fields are cleared, focus goes back to "Title" and a polite status line reads `Task added.` — AC-001.3.
6. On a 422 naming `title`, go to F3 step 2 — AC-001.5.
7. On any other answer (503, another 4xx/5xx, a 422 naming another field, a body that is not the expected JSON, no connection, more than 5 s), go to F4 — AC-001.7.

### F3 — Fix an invalid title

1. The browser check fails (F2 step 3) — AC-001.4.
2. Under the title field the form shows `Title must be 1 to 200 characters`. The field is marked invalid, both entered values stay, and focus moves to "Title" — AC-001.4, AC-001.5.
3. The person corrects the title and submits again (back to F2 step 3). The message stays until the next submit — AC-001.4, AC-001.5.

### F4 — Saving fails

1. Under the form fields the form shows `The task could not be saved. Please try again.` Both entered values stay and the list does not change — AC-001.7.
2. The person submits again when ready (back to F2 step 3). The message clears when the next submit starts — AC-001.7.

## Screens

### S1 — Task board (start page)

- **Route:** `/` (`app/page.tsx`, replacing the template content)
- **Purpose:** see every task and add a new one
- **Criteria:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7

```
+--------------------------------------------------------------+
| [T] taskboard46-web                  Health  Ready  Metrics  |  SiteHeader (as is)
+--------------------------------------------------------------+
|  Tasks                                              (h1)     |
|                                                              |
|  New task                                           (h2)     |
|  Title                                                       |
|  [______________________________________________]            |
|  ! Title must be 1 to 200 characters    (only when invalid)  |
|  Due date (optional)                                         |
|  [ yyyy-mm-dd  [cal] ]                                       |
|  [ Add task ]                                                |
|  The task could not be saved. Please try again. (on failure) |
|  Task added.                        (status, after a 201)    |
|                                                              |
|  All tasks                                          (h2)     |
|  +--------------------------------------------------------+  |
|  | Buy milk                                   2026-12-20  |  |
|  | Write report                              No due date  |  |
|  +--------------------------------------------------------+  |
|  -- or: No tasks yet                                         |
|  -- or: Tasks could not be loaded. Please try again later.   |
+--------------------------------------------------------------+
| SiteFooter (as is)                                           |
+--------------------------------------------------------------+
```

Elements, in reading and tab order:

1. `<main id="main-content">` holding `<h1 class="hero-title">Tasks</h1>`. The `hero`/`eyebrow`/feature grid are not used.
2. **New task** section (`section.section`, `aria-labelledby` its `h2.section-title` "New task"). This is a client component form calling a server action.
   - Label "Title" plus `<input type="text" name="title" id="task-title">`. **No `required` and no `maxLength`.** Either attribute would block the spec's own message (native validation would show instead, or input past 200 characters would be cut off), so the length check is the trimmed-length check of AC-001.4.
   - Field message slot directly under the title input: `<p id="task-title-error">`. It is rendered only when there is a message.
   - Label "Due date (optional)" plus `<input type="date" name="due_date" id="task-due-date">`, no format check of its own.
   - `<button type="submit" class="btn btn-primary">Add task</button>`. While the request runs it reads "Adding…" and is disabled.
   - Form message slot under the button: `<p id="task-form-error" role="alert">`, for the save failure.
   - Status slot: `<p role="status">`, always in the DOM. It holds `Task added.` after a 201 and is empty otherwise.
3. **All tasks** section (`section.section`, `aria-labelledby` its `h2.section-title` "All tasks"), showing one of:
   - `<ul>` of tasks in API order, one `<li>` per task: the title as text (rendered as text, never as HTML) and then the due date as `YYYY-MM-DD` exactly as the API sends it (no locale reformatting). When `due_date` is `null` it shows `No due date`. Long titles wrap. Cards may reuse the `.card`/`.card-title`/`.card-text` styles; each item uses no icon and no heading.
   - `<p>No tasks yet</p>` (no `<ul>` in the DOM)
   - `<p role="alert">Tasks could not be loaded. Please try again later.</p>` (no `<ul>` in the DOM)

Reuses: the root layout, `SiteHeader`, `SiteFooter`, `HydrationMarker` (inputs before hydration must not do a native submit), and the CSS classes `section`, `section-head`, `section-title`, `btn btn-primary`, `card`, `lead`. Form field styles (label, input, field error) do not exist in `globals.css` yet. Add them there using the existing design tokens, with no UI library. `FeatureCard` and `icons` are not used on this page.

## States

S1 has two independent parts: the task list (server render) and the create form (client).

| Part | State | What the person sees |
|---|---|---|
| List | loading | `Loading tasks…` in the "All tasks" section (route `loading` UI, shown during the up to 5 s `GET /tasks`) |
| List | empty | `No tasks yet` |
| List | success | the list of tasks, each with its title and `YYYY-MM-DD` or `No due date` |
| List | error | `Tasks could not be loaded. Please try again later.` |
| Form | idle (empty) | empty "Title" and "Due date (optional)" fields, button `Add task`, no messages |
| Form | loading | button `Adding…`, disabled; fields keep their values; earlier messages cleared |
| Form | success | fields cleared, the new task at the end of the list, status `Task added.` |
| Form | error: invalid title (browser check or 422 naming `title`) | `Title must be 1 to 200 characters` under "Title"; values kept; button `Add task` again |
| Form | error: save failed | `The task could not be saved. Please try again.` under the button; values kept; list unchanged; button `Add task` again |

The route `error.tsx` boundary ("Something went wrong") is not the answer to an API failure. Both API failures are handled in place with the texts above.

## Accessibility

- **Headings:** one `h1` "Tasks", then `h2` "New task" and `h2` "All tasks". Each section is labelled by its `h2` through `aria-labelledby`.
- **Keyboard order:** skip link, brand, Health, Ready, Metrics, then "Title", "Due date (optional)", "Add task". The list holds no interactive elements. Enter in either field submits the form.
- **Labels:** each input has a visible `<label for>` ("Title", "Due date (optional)"). The button's visible text is its name. The list is a plain `<ul>`, labelled by its section heading.
- **Focus after each action:**
  - invalid title (browser check or 422): focus moves to "Title"
  - success: focus moves to the cleared "Title", so the next task can be typed at once
  - save failure: focus returns to "Add task"; the message is announced by `role="alert"`
  - while saving: focus stays where it was. The disabled button must not drop focus to `<body>`: return it to the button when the request ends.
- **Field error:** while the message shows, the title input has `aria-invalid="true"` and `aria-describedby="task-title-error"`. Without the message, both attributes are removed.
- **Announcements:** the save failure (`role="alert"`) and the list load error (`role="alert"`) are announced. `Task added.` goes through the polite `role="status"` region.
- **Not colour alone:** every error is a full sentence of text, and the field error also starts with a "!"/warning glyph marked `aria-hidden`. Red colour and border only add to the text. Text and borders meet WCAG AA contrast in both the light and dark themes that `globals.css` already defines.
- **Disabled state:** "Adding…" changes the text, so the state does not rely on reduced opacity alone.
