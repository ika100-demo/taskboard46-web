import { LOAD_FAILED, NO_DUE_DATE, NO_TASKS } from "@/lib/tasks/messages";
import type { ListTasksResult } from "@/lib/tasks/types";

export type TaskListProps = { result: ListTasksResult };

export function TaskList({ result }: TaskListProps) {
  if (!result.ok) {
    return <p role="alert">{LOAD_FAILED}</p>;
  }
  if (result.tasks.length === 0) {
    return <p>{NO_TASKS}</p>;
  }
  return (
    <ul>
      {result.tasks.map((task) => (
        <li key={task.id} className="card">
          <span className="card-title">{task.title}</span>{" "}
          <span className="card-text">{task.due_date ?? NO_DUE_DATE}</span>
        </li>
      ))}
    </ul>
  );
}
