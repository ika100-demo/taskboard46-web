import { TaskBoard } from "@/app/_components/task-board";
import { listTasks } from "@/lib/tasks/api";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initial = await listTasks();
  return (
    <main id="main-content">
      <h1 className="hero-title">Tasks</h1>
      <TaskBoard initial={initial} />
    </main>
  );
}
