import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AgentWorkspace } from './AgentWorkspace';
import type { MemoryItem } from '../../types/agent';

let memoriesStore: MemoryItem[] = [
  {
    id: 'mem-1',
    category: 'preference',
    content: 'Prefers concise answers',
    createdAt: '2026-12-03T00:00:00Z',
    updatedAt: '2026-12-03T00:00:00Z',
  },
];

const server = setupServer(
  http.get('/api/agent/tools', () =>
    HttpResponse.json([
      {
        name: 'task_list',
        description: 'List tasks',
        parameters: {},
        skillId: 'tasks',
        skillName: 'Task Management',
        risk: 'READ',
      },
    ]),
  ),
  http.get('/api/agent/card', () =>
    HttpResponse.json({
      name: 'Personal A2A Agent',
      description: 'Extensible personal AI agent',
      url: 'http://localhost:8080/a2a',
      version: '0.1.0',
      protocolVersion: '0.3.0',
      capabilities: { streaming: false, pushNotifications: false },
      defaultInputModes: ['text'],
      defaultOutputModes: ['text'],
      skills: [{ id: 'tasks', name: 'Task Management', description: 'List tasks', tags: ['tasks'] }],
    }),
  ),
  http.get('/api/agent/memories', () => HttpResponse.json(memoriesStore)),
  http.get('/api/agent/peers', () => HttpResponse.json([])),
  http.post('/api/agent/memories', async ({ request }) => {
    const body = (await request.json()) as { category?: string; content: string };
    const created: MemoryItem = {
      id: `mem-${memoriesStore.length + 1}`,
      category: body.category || 'general',
      content: body.content,
      createdAt: '2026-12-03T00:00:00Z',
      updatedAt: '2026-12-03T00:00:00Z',
    };
    memoriesStore = [created, ...memoriesStore];
    return HttpResponse.json(created, { status: 201 });
  }),
  http.delete('/api/agent/memories/:id', ({ params }) => {
    memoriesStore = memoriesStore.filter((m) => m.id !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post('/api/agent/chat', async () =>
    HttpResponse.json({
      conversationId: 'conv-1',
      status: 'COMPLETED',
      reply: 'You have 1 open task.',
      traces: [{ name: 'task_list', argsSummary: '{}', outcome: 'OK' }],
    }),
  ),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  memoriesStore = [
    {
      id: 'mem-1',
      category: 'preference',
      content: 'Prefers concise answers',
      createdAt: '2026-12-03T00:00:00Z',
      updatedAt: '2026-12-03T00:00:00Z',
    },
  ];
});
afterAll(() => server.close());

describe('AgentWorkspace', () => {
  it('loads tools, agent card, memories, and executes chat with tool traces', async () => {
    const onTasksMutated = vi.fn();
    const user = userEvent.setup();
    render(<AgentWorkspace onTasksMutated={onTasksMutated} />);

    expect(await screen.findByText('task_list')).toBeInTheDocument();
    expect(screen.getByText('Personal A2A Agent')).toBeInTheDocument();
    expect(screen.getByText('Peer A2A Agents (0)')).toBeInTheDocument();
    expect(screen.getByText(/"url": "http:\/\/localhost:8080\/a2a"/)).toBeInTheDocument();
    expect(screen.getByText('Prefers concise answers')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Agent message'), 'Check my tasks');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('You have 1 open task.')).toBeInTheDocument();
    expect(screen.getByText('task_list({}) → OK')).toBeInTheDocument();
    expect(onTasksMutated).toHaveBeenCalledTimes(1);
  });

  it('rejects blank chat input and preserves input when API fails', async () => {
    const user = userEvent.setup();
    render(<AgentWorkspace onTasksMutated={vi.fn()} />);

    await screen.findByText('task_list');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a message for the agent.');

    server.use(
      http.post('/api/agent/chat', () =>
        HttpResponse.json(
          {
            title: 'LLM Not Configured',
            status: 503,
            detail: 'Gemini API key is not configured on the server.',
          },
          { status: 503 },
        ),
      ),
    );

    const input = screen.getByLabelText('Agent message');
    await user.type(input, 'Keep this text');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Gemini API key is not configured on the server.',
    );
    expect(input).toHaveValue('Keep this text');
  });

  it('adds and deletes personal memory items safely', async () => {
    const user = userEvent.setup();
    render(<AgentWorkspace onTasksMutated={vi.fn()} />);

    await screen.findByText('Prefers concise answers');
    await user.type(screen.getByLabelText('Memory content'), '<script>alert(1)</script>');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('<script>alert(1)</script>')).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    await user.click(deleteButtons[0]);

    await waitFor(() => {
      expect(screen.queryByText('<script>alert(1)</script>')).not.toBeInTheDocument();
    });
  });

  it('refreshes AUTO memories after chat and runs training curation preview/export', async () => {
    const user = userEvent.setup();
    server.use(
      http.post('/api/agent/chat', () => {
        memoriesStore = [
          {
            id: 'mem-auto-1',
            category: 'preference',
            content: 'Prefers PostgreSQL 19',
            source: 'AUTO',
            createdAt: '2026-12-05T00:00:00Z',
            updatedAt: '2026-12-05T00:00:00Z',
          },
          ...memoriesStore,
        ];
        return HttpResponse.json({
          conversationId: 'conv-train-1',
          status: 'COMPLETED',
          reply: 'Got it.',
          traces: [],
        });
      }),
      http.put('/api/agent/training/curations/:id', ({ params }) =>
        HttpResponse.json({
          conversationId: params.id,
          contentHash: 'abc',
          approvedAt: '2026-12-05T00:00:00Z',
          eligible: true,
        }),
      ),
      http.post('/api/agent/training/exports/preview', () =>
        HttpResponse.json({
          acceptedCount: 1,
          rejectedCount: 0,
          rejectionReasons: {},
          estimatedBytes: 120,
          truncatedByLimit: false,
        }),
      ),
      http.post('/api/agent/training/exports', () =>
        new HttpResponse('{"contents":[]}\n', {
          status: 200,
          headers: {
            'Content-Type': 'application/x-ndjson',
            'X-Export-Accepted': '1',
          },
        }),
      ),
    );

    render(<AgentWorkspace onTasksMutated={vi.fn()} />);
    await screen.findByText('Prefers concise answers');

    await user.type(screen.getByLabelText('Agent message'), 'I prefer PostgreSQL 19');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Prefers PostgreSQL 19')).toBeInTheDocument();
    expect(screen.getByText('AUTO')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Approve Session' }));
    expect(await screen.findByText('Approved session conv-train-1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Preview Export' }));
    expect(await screen.findByText(/Accepted: 1/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Export JSONL' }));
    expect(await screen.findByText('Exported 1 Vertex SFT example(s).')).toBeInTheDocument();
  });
});
