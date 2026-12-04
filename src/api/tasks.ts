import { requestJson } from './client';
import type {
  CreateTaskPayload,
  PageResponse,
  TaskItem,
  TaskPriority,
  TaskStatus,
  UpdateTaskPayload,
  UpdateTaskStatusPayload,
} from '../types/task';

export interface ListTasksParams {
  status?: TaskStatus | '';
  priority?: TaskPriority | '';
  q?: string;
  page?: number;
  size?: number;
}

export function fetchTasks(
  params: ListTasksParams = {},
  signal?: AbortSignal,
): Promise<PageResponse<TaskItem>> {
  const searchParams = new URLSearchParams();
  if (params.status) {
    searchParams.set('status', params.status);
  }
  if (params.priority) {
    searchParams.set('priority', params.priority);
  }
  if (params.q && params.q.trim()) {
    searchParams.set('q', params.q.trim());
  }
  searchParams.set('page', String(params.page ?? 0));
  searchParams.set('size', String(params.size ?? 20));

  return requestJson<PageResponse<TaskItem>>(`/api/tasks?${searchParams.toString()}`, { signal });
}

export function createTask(payload: CreateTaskPayload): Promise<TaskItem> {
  return requestJson<TaskItem>('/api/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTask(id: string, payload: UpdateTaskPayload): Promise<TaskItem> {
  return requestJson<TaskItem>(`/api/tasks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function updateTaskStatus(
  id: string,
  payload: UpdateTaskStatusPayload,
): Promise<TaskItem> {
  return requestJson<TaskItem>(`/api/tasks/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteTask(id: string): Promise<void> {
  return requestJson<void>(`/api/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
