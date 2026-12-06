import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import App from './App';
import type { TaskItem } from './types/task';

const initialTask: TaskItem = {
  id: '11111111-1111-1111-1111-111111111111',
  title: 'Set up PostgreSQL schema',
  description: 'Run Flyway V1 migration',
  status: 'TODO',
  priority: 'HIGH',
  dueDate: '2026-12-15',
  version: 0,
  createdAt: '2026-11-30T10:00:00Z',
  updatedAt: '2026-11-30T10:00:00Z',
};

let tasksStore: TaskItem[] = [initialTask];

const server = setupServer(
  http.get('/api/tasks', () =>
    HttpResponse.json({
      content: tasksStore,
      page: 0,
      size: 10,
      totalElements: tasksStore.length,
      totalPages: tasksStore.length > 0 ? 1 : 0,
      first: true,
      last: true,
    }),
  ),
  http.post('/api/tasks', async ({ request }) => {
    const body = (await request.json()) as {
      title: string;
      description?: string | null;
      priority: TaskItem['priority'];
      dueDate?: string | null;
    };
    const created: TaskItem = {
      id: '22222222-2222-2222-2222-222222222222',
      title: body.title,
      description: body.description ?? null,
      status: 'TODO',
      priority: body.priority,
      dueDate: body.dueDate ?? null,
      version: 0,
      createdAt: '2026-11-30T10:05:00Z',
      updatedAt: '2026-11-30T10:05:00Z',
    };
    tasksStore = [created, ...tasksStore];
    return HttpResponse.json(created, { status: 201 });
  }),
  http.patch('/api/tasks/:id/status', async ({ params, request }) => {
    const body = (await request.json()) as { status: TaskItem['status']; version: number };
    const idx = tasksStore.findIndex((t) => t.id === params.id);
    if (idx === -1) {
      return HttpResponse.json({ title: 'Not Found', detail: 'Task not found' }, { status: 404 });
    }
    const updated: TaskItem = {
      ...tasksStore[idx],
      status: body.status,
      version: tasksStore[idx].version + 1,
    };
    tasksStore[idx] = updated;
    return HttpResponse.json(updated);
  }),
  http.delete('/api/tasks/:id', ({ params }) => {
    tasksStore = tasksStore.filter((t) => t.id !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  tasksStore = [initialTask];
});
afterAll(() => server.close());

describe('App Task Manager', () => {
  it('loads task list, then creates and deletes a task', async () => {
    const user = userEvent.setup();
    render(<App initialTab="tasks" />);

    expect(await screen.findByText('Set up PostgreSQL schema')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Title/i), 'Write React 19 tests');
    await user.click(screen.getByRole('button', { name: /Create Task/i }));

    expect(await screen.findByText('Write React 19 tests')).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    await user.click(deleteButtons[0]);

    await waitFor(() => {
      expect(screen.queryByText('Write React 19 tests')).not.toBeInTheDocument();
    });
  });

  it('blocks blank and over-length titles client-side without calling API (S1/S2)', async () => {
    const user = userEvent.setup();
    let postCalled = false;
    server.use(
      http.post('/api/tasks', () => {
        postCalled = true;
        return HttpResponse.json({}, { status: 201 });
      }),
    );

    render(<App initialTab="tasks" />);
    await screen.findByText('Set up PostgreSQL schema');

    await user.type(screen.getByLabelText(/Title/i), '   ');
    await user.click(screen.getByRole('button', { name: /Create Task/i }));
    expect(await screen.findByText('Title is required.')).toBeInTheDocument();
    expect(postCalled).toBe(false);

    await user.clear(screen.getByLabelText(/Title/i));
    await user.type(screen.getByLabelText(/Title/i), 'x'.repeat(121));
    await user.click(screen.getByRole('button', { name: /Create Task/i }));
    expect(await screen.findByText('Title must not exceed 120 characters.')).toBeInTheDocument();
    expect(postCalled).toBe(false);
  });

  it('escapes HTML/script payloads safely when rendering tasks (S3)', async () => {
    tasksStore = [
      {
        ...initialTask,
        title: '<script>window.__xss=true</script>',
        description: '<img src=x onerror=alert(1)>',
      },
    ];

    const { container } = render(<App initialTab="tasks" />);

    expect(await screen.findByText('<script>window.__xss=true</script>')).toBeInTheDocument();
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
  });

  it('prevents duplicate POST calls on rapid double submit (S7)', async () => {
    const user = userEvent.setup();
    let postCount = 0;
    server.use(
      http.post('/api/tasks', async () => {
        postCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 60));
        return HttpResponse.json(initialTask, { status: 201 });
      }),
    );

    render(<App initialTab="tasks" />);
    await screen.findByText('Set up PostgreSQL schema');

    await user.type(screen.getByLabelText(/Title/i), 'Single submit only');
    const submitBtn = screen.getByRole('button', { name: /Create Task/i });
    await user.dblClick(submitBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Create Task/i })).toBeEnabled();
    });
    expect(postCount).toBe(1);
  });

  it('shows error banner and preserves form values when API fails (S8)', async () => {
    const user = userEvent.setup();
    server.use(
      http.post('/api/tasks', () =>
        HttpResponse.json(
          { title: 'Service Unavailable', detail: 'Database service is temporarily unavailable.' },
          { status: 503 },
        ),
      ),
    );

    render(<App initialTab="tasks" />);
    await screen.findByText('Set up PostgreSQL schema');

    const titleInput = screen.getByLabelText(/Title/i);
    await user.type(titleInput, 'Preserve my draft');
    await user.click(screen.getByRole('button', { name: /Create Task/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Database service is temporarily unavailable.',
    );
    expect(titleInput).toHaveValue('Preserve my draft');
  });

  it('renders empty state when Spring Boot API returns 0 tasks (S9)', async () => {
    tasksStore = [];
    render(<App initialTab="tasks" />);

    expect(await screen.findByText('No tasks found')).toBeInTheDocument();
  });
});
