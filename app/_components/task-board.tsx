"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { FormEvent } from "react";

import { createTaskAction } from "@/app/actions";
import { TaskList } from "@/app/_components/task-list";
import { SAVE_FAILED, TASK_ADDED, TITLE_INVALID } from "@/lib/tasks/messages";
import type { ListTasksResult, Task } from "@/lib/tasks/types";
import { validateTitle } from "@/lib/tasks/validate";

export type TaskBoardProps = { initial: ListTasksResult };

type FocusRequest = { target: "title" | "button"; seq: number };

export function TaskBoard({ initial }: TaskBoardProps) {
  const [tasks, setTasks] = useState<Task[]>(initial.ok ? initial.tasks : []);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [fieldError, setFieldError] = useState(false);
  const [formError, setFormError] = useState(false);
  const [status, setStatus] = useState("");
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [pending, startTransition] = useTransition();
  const titleRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const seq = useRef(0);
  const handled = useRef(0);

  // Focus moves run after the render that shows the outcome.
  // The button is disabled while pending, so a request waits until the transition has ended.
  useEffect(() => {
    if (!focusRequest || pending || handled.current === focusRequest.seq) return;
    handled.current = focusRequest.seq;
    const el = focusRequest.target === "title" ? titleRef.current : buttonRef.current;
    el?.focus();
  }, [focusRequest, pending]);

  function moveFocus(target: FocusRequest["target"]) {
    seq.current += 1;
    setFocusRequest({ target, seq: seq.current });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setFieldError(false);
    setFormError(false);
    setStatus("");
    if (validateTitle(title) !== null) {
      setFieldError(true);
      moveFocus("title");
      return;
    }
    startTransition(async () => {
      const result = await createTaskAction({ title, due_date: dueDate || null });
      if (result.kind === "created") {
        if (initial.ok) setTasks((current) => [...current, result.task]);
        setTitle("");
        setDueDate("");
        setStatus(TASK_ADDED);
        moveFocus("title");
      } else if (result.kind === "invalid-title") {
        setFieldError(true);
        moveFocus("title");
      } else {
        setFormError(true);
        moveFocus("button");
      }
    });
  }

  const list: ListTasksResult = initial.ok ? { ok: true, tasks } : initial;

  return (
    <>
      <section className="section" aria-labelledby="new-task-heading">
        <div className="section-head">
          <h2 id="new-task-heading" className="section-title">
            New task
          </h2>
        </div>
        <form onSubmit={onSubmit} noValidate>
          <div className="field">
            <label className="field-label" htmlFor="task-title">
              Title
            </label>
            <input
              ref={titleRef}
              className="field-input"
              type="text"
              id="task-title"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={fieldError ? "true" : undefined}
              aria-describedby={fieldError ? "task-title-error" : undefined}
            />
            {fieldError ? (
              <p id="task-title-error" className="field-error">
                <span aria-hidden="true">! </span>
                <span>{TITLE_INVALID}</span>
              </p>
            ) : null}
          </div>
          <div className="field">
            <label className="field-label" htmlFor="task-due-date">
              Due date (optional)
            </label>
            <input
              className="field-input"
              type="date"
              id="task-due-date"
              name="due_date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <button ref={buttonRef} type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Adding…" : "Add task"}
          </button>
          {formError ? (
            <p id="task-form-error" className="form-error" role="alert">
              {SAVE_FAILED}
            </p>
          ) : null}
          <p className="form-status" role="status">
            {status}
          </p>
        </form>
      </section>
      <section className="section" aria-labelledby="all-tasks-heading">
        <div className="section-head">
          <h2 id="all-tasks-heading" className="section-title">
            All tasks
          </h2>
        </div>
        <TaskList result={list} />
      </section>
    </>
  );
}
