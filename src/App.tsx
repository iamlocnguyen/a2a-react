import { useCallback, useEffect, useState } from 'react';
import { ApiError } from './api/client';
import {
  createTask,
  deleteTask,
  fetchTasks,
  updateTask,
  updateTaskStatus,
} from './api/tasks';
import { TaskForm } from './features/tasks/TaskForm';
import { TaskList } from './features/tasks/TaskList';
import { AgentWorkspace } from './features/agent/AgentWorkspace';
import type {
  CreateTaskPayload,
  PageResponse,
  TaskItem,
  TaskPriority,
  TaskStatus,
  UpdateTaskPayload,
} from './types/task';

const PAGE_SIZE = 10;

const EMPTY_PAGE: PageResponse<TaskItem> = {
  content: [],
  page: 0,
  size: PAGE_SIZE,
  totalElements: 0,
  totalPages: 0,
  first: true,
  last: true,
};

export interface AppProps {
  initialTab?: 'tasks' | 'agent';
}

export function App({ initialTab = 'agent' }: AppProps = {}) {
  const [pageData, setPageData] = useState<PageResponse<TaskItem>>(EMPTY_PAGE);
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const [resolvedKey, setResolvedKey] = useState<string>('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<{ key: string; message: string } | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [activeTab, setActiveTab] = useState<'tasks' | 'agent'>(initialTab);

  const requestKey = `${statusFilter}|${priorityFilter}|${searchQuery}|${page}|${reloadTick}`;
  const isLoading = resolvedKey !== requestKey;
  const listError = actionError ?? (fetchError?.key === requestKey ? fetchError.message : null);

  useEffect(() => {
    const controller = new AbortController();
    fetchTasks(
      {
        status: statusFilter,
        priority: priorityFilter,
        q: searchQuery,
        page,
        size: PAGE_SIZE,
      },
      controller.signal,
    )
      .then((data) => {
        setPageData(data);
        setFetchError(null);
        setResolvedKey(requestKey);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setFetchError({
          key: requestKey,
          message: err instanceof ApiError ? err.message : 'Could not load tasks.',
        });
        setResolvedKey(requestKey);
      });

    return () => controller.abort();
  }, [statusFilter, priorityFilter, searchQuery, page, reloadTick, requestKey]);

  const refreshList = useCallback(() => {
    setActionError(null);
    setReloadTick((tick) => tick + 1);
  }, []);

  async function handleCreate(payload: CreateTaskPayload) {
    await createTask(payload);
    setPage(0);
    refreshList();
  }

  async function handleUpdate(id: string, payload: UpdateTaskPayload) {
    await updateTask(id, payload);
    setEditingTask(null);
    refreshList();
  }

  async function handleStatusChange(task: TaskItem, nextStatus: TaskStatus) {
    setBusyTaskId(task.id);
    setActionError(null);
    try {
      await updateTaskStatus(task.id, { status: nextStatus, version: task.version });
      refreshList();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to update task status.');
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleDelete(task: TaskItem) {
    setBusyTaskId(task.id);
    setActionError(null);
    try {
      await deleteTask(task.id);
      if (editingTask?.id === task.id) {
        setEditingTask(null);
      }
      refreshList();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to delete task.');
    } finally {
      setBusyTaskId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">A2A Task Manager</h1>
            <p className="text-xs text-slate-500">
              Spring Boot 4.2 · Java 21 LTS · PostgreSQL · React 19.3 · TypeScript
            </p>
          </div>
          <div className="flex items-center gap-3">
            <nav aria-label="Workspace mode" className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveTab('agent')}
                className={`rounded-md px-3 py-1 transition ${
                  activeTab === 'agent' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Personal Agent
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tasks')}
                className={`rounded-md px-3 py-1 transition ${
                  activeTab === 'tasks' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Task Manager
              </button>
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {activeTab === 'agent' ? (
          <AgentWorkspace onTasksMutated={refreshList} />
        ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-4">
          <TaskForm
            key={editingTask?.id ?? 'new'}
            editingTask={editingTask}
            onCreate={handleCreate}
            onUpdate={handleUpdate}
            onCancelEdit={() => setEditingTask(null)}
          />
        </section>

        <section className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3">
            <input
              type="search"
              aria-label="Search tasks"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(0);
              }}
              placeholder="Search title or description..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as TaskStatus | '');
                setPage(0);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="DONE">Done</option>
            </select>
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value as TaskPriority | '');
                setPage(0);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Priorities</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>

          {listError && (
            <div
              role="alert"
              className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <span>{listError}</span>
              <button
                type="button"
                onClick={refreshList}
                className="font-medium underline hover:text-red-900"
              >
                Retry
              </button>
            </div>
          )}

          <TaskList
            tasks={pageData.content}
            isLoading={isLoading}
            busyTaskId={busyTaskId}
            onStatusChange={handleStatusChange}
            onEdit={setEditingTask}
            onDelete={handleDelete}
          />

          {pageData.totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
              <span>
                Page {pageData.page + 1} of {pageData.totalPages} ({pageData.totalElements} tasks)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pageData.first}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pageData.last}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
        </div>
        )}
      </main>
    </div>
  );
}

export default App;
