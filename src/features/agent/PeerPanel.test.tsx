import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AgentWorkspace } from './AgentWorkspace';
import type { PeerAgent } from '../../types/agent';

let peersStore: PeerAgent[] = [];

const server = setupServer(
  http.get('/api/agent/tools', () => HttpResponse.json([])),
  http.get('/api/agent/card', () =>
    HttpResponse.json({
      name: 'Personal A2A Orchestrator',
      description: 'Discovers peer A2A agents.',
      url: 'http://localhost:8080/a2a',
      version: '0.1.0',
      protocolVersion: '0.3.0',
      capabilities: { streaming: false, pushNotifications: false },
      defaultInputModes: ['text'],
      defaultOutputModes: ['text'],
      skills: [],
    }),
  ),
  http.get('/api/agent/memories', () => HttpResponse.json([])),
  http.get('/api/agent/peers', () => HttpResponse.json(peersStore)),
  http.post('/api/agent/peers', async ({ request }) => {
    const body = (await request.json()) as {
      name: string;
      baseUrl: string;
      bearerToken?: string;
      enabled: boolean;
    };
    const created: PeerAgent = {
      id: 'peer-1',
      version: 0,
      name: body.name,
      baseUrl: body.baseUrl,
      rpcUrl: null,
      protocolVersion: null,
      status: 'NEVER_SYNCED',
      enabled: body.enabled,
      hasToken: Boolean(body.bearerToken),
      lastErrorCode: null,
      lastSyncAttemptAt: null,
      lastSyncedAt: null,
      cardName: null,
      cardDescription: null,
      skills: [],
    };
    peersStore = [created];
    return HttpResponse.json(created, { status: 201 });
  }),
  http.post('/api/agent/peers/:id/refresh', ({ params }) => {
    peersStore = peersStore.map((p) =>
      p.id === params.id
        ? {
            ...p,
            version: p.version + 1,
            status: 'READY',
            protocolVersion: '1.0',
            rpcUrl: `${p.baseUrl}/a2a`,
            cardName: 'Weather Agent',
            cardDescription: '<script>alert(1)</script> forecasts',
            skills: [
              {
                id: 'forecast',
                name: 'Forecast',
                description: 'Get 7-day forecast',
                tags: ['weather'],
              },
            ],
          }
        : p,
    );
    return HttpResponse.json(peersStore[0]);
  }),
  http.put('/api/agent/peers/:id', async ({ params, request }) => {
    const body = (await request.json()) as {
      version: number;
      name: string;
      baseUrl: string;
      enabled: boolean;
    };
    peersStore = peersStore.map((p) =>
      p.id === params.id
        ? { ...p, version: body.version + 1, name: body.name, baseUrl: body.baseUrl, enabled: body.enabled }
        : p,
    );
    return HttpResponse.json(peersStore[0]);
  }),
  http.delete('/api/agent/peers/:id', ({ params }) => {
    peersStore = peersStore.filter((p) => p.id !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  peersStore = [];
});
afterAll(() => server.close());

describe('PeerPanel', () => {
  it('registers, discovers skills safely, edits, and deletes a peer agent', async () => {
    const user = userEvent.setup();
    render(<AgentWorkspace onTasksMutated={() => {}} />);

    await screen.findByText('Peer A2A Agents (0)');

    const tokenInput = screen.getByLabelText('Bearer Token (optional)');
    expect(tokenInput).toHaveAttribute('type', 'password');

    await user.type(screen.getByLabelText('Peer Name'), 'Weather Peer');
    await user.type(screen.getByLabelText('Base URL'), 'https://weather.example.com');
    await user.type(tokenInput, 'super-secret');
    await user.click(screen.getByRole('button', { name: 'Add Peer' }));

    expect(await screen.findByText('Weather Peer')).toBeInTheDocument();
    expect(screen.getByText('Token set')).toBeInTheDocument();
    expect(tokenInput).toHaveValue('');
    expect(localStorage.length).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Discover Card' }));
    expect(await screen.findByText('READY')).toBeInTheDocument();
    expect(screen.getByText('Discovered Skills (1):')).toBeInTheDocument();
    expect(screen.getByText('<script>alert(1)</script> forecasts')).toBeInTheDocument();

    // https URL rendered as safe link
    const link = screen.getByRole('link', { name: 'https://weather.example.com' });
    expect(link).toHaveAttribute('href', 'https://weather.example.com');

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const nameInput = screen.getByLabelText('Peer Name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Weather Renamed');
    await user.click(screen.getByRole('button', { name: 'Update Peer' }));

    expect(await screen.findByText('Weather Renamed')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Confirm Delete' }));

    await waitFor(() => {
      expect(screen.queryByText('Weather Renamed')).not.toBeInTheDocument();
    });
  });

  it('validates client-side and preserves form inputs when API rejects SSRF or duplicate peer', async () => {
    const user = userEvent.setup();
    render(<AgentWorkspace onTasksMutated={() => {}} />);

    await screen.findByText('Peer A2A Agents (0)');

    await user.type(screen.getByLabelText('Base URL'), 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: 'Add Peer' }));

    expect(screen.getByText('Peer name is required.')).toBeInTheDocument();
    expect(screen.getByText('Base URL must start with http:// or https:// without spaces.')).toBeInTheDocument();

    server.use(
      http.post('/api/agent/peers', () =>
        HttpResponse.json(
          {
            title: 'Peer URL Blocked',
            status: 400,
            detail: 'Peer URL resolves to a blocked internal or special-purpose network address.',
          },
          { status: 400 },
        ),
      ),
    );

    const nameInput = screen.getByLabelText('Peer Name');
    const urlInput = screen.getByLabelText('Base URL');
    const tokenInput = screen.getByLabelText('Bearer Token (optional)');

    await user.type(nameInput, 'Blocked Peer');
    await user.clear(urlInput);
    await user.type(urlInput, 'https://internal.example.com');
    await user.type(tokenInput, 'keep-on-error');
    await user.click(screen.getByRole('button', { name: 'Add Peer' }));

    expect(
      await screen.findByText('Peer URL resolves to a blocked internal or special-purpose network address.'),
    ).toBeInTheDocument();
    expect(nameInput).toHaveValue('Blocked Peer');
    expect(urlInput).toHaveValue('https://internal.example.com');
    expect(tokenInput).toHaveValue('keep-on-error');
  });

  it('allows directly asking a READY peer and renders untrusted output XSS-safely', async () => {
    const user = userEvent.setup();
    peersStore = [
      {
        id: 'peer-ready-1',
        version: 1,
        name: 'Weather Peer',
        baseUrl: 'https://weather.example.com',
        rpcUrl: 'https://weather.example.com/a2a',
        protocolVersion: '1.0',
        status: 'READY',
        enabled: true,
        hasToken: false,
        lastErrorCode: null,
        lastSyncAttemptAt: null,
        lastSyncedAt: null,
        cardName: 'Weather Agent',
        cardDescription: 'Forecasts',
        skills: [{ id: 'forecast', name: 'Forecast', description: 'Weather', tags: ['weather'] }],
      },
    ];
    server.use(
      http.post('/api/agent/peers/:id/ask', ({ params }) =>
        HttpResponse.json({
          peerId: params.id,
          text: '<img src=x onerror=alert(1)> Da Nang 24C',
          contextId: 'ctx-1',
          state: 'completed',
          protocolVersion: '1.0',
          truncated: false,
          untrusted: true,
        }),
      ),
    );

    render(<AgentWorkspace onTasksMutated={() => {}} />);
    await screen.findByText('Weather Peer');

    await user.click(screen.getByRole('button', { name: 'Ask Peer' }));
    await user.type(screen.getByLabelText('Ask Weather Peer'), 'Da Nang weather?');
    await user.click(screen.getByRole('button', { name: 'Send to Peer' }));

    expect(await screen.findByText('Untrusted peer output')).toBeInTheDocument();
    expect(screen.getByText('<img src=x onerror=alert(1)> Da Nang 24C')).toBeInTheDocument();
  });

  it('validates tag slugs client-side and renders category/tag badges on created peers', async () => {
    const user = userEvent.setup();
    server.use(
      http.post('/api/agent/peers', async ({ request }) => {
        const body = (await request.json()) as {
          name: string;
          baseUrl: string;
          enabled: boolean;
          category?: string;
          tags?: string[];
        };
        const created: PeerAgent = {
          id: 'peer-study-1',
          version: 0,
          name: body.name,
          baseUrl: body.baseUrl,
          rpcUrl: null,
          protocolVersion: null,
          status: 'NEVER_SYNCED',
          enabled: body.enabled,
          hasToken: false,
          lastErrorCode: null,
          lastSyncAttemptAt: null,
          lastSyncedAt: null,
          cardName: null,
          cardDescription: null,
          skills: [],
          category: body.category ?? 'general',
          tags: body.tags ?? [],
        };
        peersStore = [...peersStore, created];
        return HttpResponse.json(created, { status: 201 });
      }),
    );

    render(<AgentWorkspace onTasksMutated={() => {}} />);
    await screen.findByText('Peer A2A Agents (0)');

    await user.type(screen.getByLabelText('Peer Name'), 'Lin Says');
    await user.type(screen.getByLabelText('Base URL'), 'https://linsays.com');
    await user.selectOptions(screen.getByLabelText('Domain Category'), 'learning');
    await user.type(screen.getByLabelText('Tags (comma-separated slugs)'), 'bad tag!');
    await user.click(screen.getByRole('button', { name: 'Add Peer' }));

    expect(screen.getByText('Tags must be 1-32 lowercase letters, digits, or hyphens.')).toBeInTheDocument();
    expect(peersStore).toHaveLength(0);

    const tagsInput = screen.getByLabelText('Tags (comma-separated slugs)');
    await user.clear(tagsInput);
    await user.type(tagsInput, 'english, luyen-noi');
    await user.click(screen.getByRole('button', { name: 'Add Peer' }));

    expect(await screen.findByText('Lin Says')).toBeInTheDocument();
    expect(screen.getByText('learning')).toBeInTheDocument();
    expect(screen.getByText('#english')).toBeInTheDocument();
    expect(screen.getByText('#luyen-noi')).toBeInTheDocument();
  });
});
