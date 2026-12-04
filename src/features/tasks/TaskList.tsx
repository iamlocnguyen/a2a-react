import type { TaskItem, TaskPriority, TaskStatus } from '../../types/task';

interface TaskListProps {
  tasks: TaskItem[];
  isLoading: boolean;
  busyTaskId: string | null;
  onStatusChange: (task: TaskItem, nextStatus: TaskStatus) => Promise<void>;
  onEdit: (task: TaskItem) => void;
  onDelete: (task: TaskItem) => Promise<void>;
}

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  LOW: 'bg-slate-100 text-slate-700',
  MEDIUM: 'bg-amber-100 text-amber-800',
  HIGH: 'bg-rose-100 text-rose-800',
};

const STATUS_STYLES: Record<TaskStatus, string> = {
  TODO: 'border-slate-300 bg-slate-50 text-slate-700',
  IN_PROGRESS: 'border-blue-300 bg-blue-50 text-blue-700',
  DONE: 'border-emerald-300 bg-emerald-50 text-emerald-700',
};

export function TaskList({
  tasks,
  isLoading,
  busyTaskId,
  onStatusChange,
  onEdit,
  onDelete,
}: TaskListProps) {
  if (isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading tasks...
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-base font-medium text-slate-700">No tasks found</p>
        <p className="mt-1 text-sm text-slate-500">
          Create a new task using the form or adjust your active filters.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {tasks.map((task) => {
        const isBusy = busyTaskId === task.id;
        return (
          <li
            key={task.id}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-base font-semibold text-slate-900">{task.title}</h3>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[task.priority]}`}
                  >
                    {task.priority}
                  </span>
                </div>

                {task.description && (
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-600">
                    {task.description}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  {task.dueDate && <span>Due: {task.dueDate}</span>}
                  <span>v{task.version}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`Status for ${task.title}`}
                  value={task.status}
                  disabled={isBusy}
                  onChange={(e) => void onStatusChange(task, e.target.value as TaskStatus)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none disabled:opacity-50 ${STATUS_STYLES[task.status]}`}
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="DONE">Done</option>
                </select>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onEdit(task)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Edit
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onDelete(task)}
                  className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
