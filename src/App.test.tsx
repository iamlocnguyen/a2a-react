import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('App (Chat Session UI)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows empty state and creates a new session on click', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: '11111111-1111-1111-1111-111111111111',
            title: 'New Chat',
            createdAt: '2026-12-07T05:00:00Z',
            updatedAt: '2026-12-07T05:00:00Z',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Bắt đầu phiên chat mới')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Tạo phiên chat mới' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'New Chat' })).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/chat/sessions',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('sends a message and renders user + assistant replies', async () => {
    const sessionId = '22222222-2222-2222-2222-222222222222';
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: sessionId,
              title: 'New Chat',
              createdAt: '2026-12-07T05:00:00Z',
              updatedAt: '2026-12-07T05:00:00Z',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            session: {
              id: sessionId,
              title: 'Xin chào',
              createdAt: '2026-12-07T05:00:00Z',
              updatedAt: '2026-12-07T05:01:00Z',
            },
            userMessage: {
              id: 1,
              sessionId,
              role: 'USER',
              content: 'Xin chào',
              createdAt: '2026-12-07T05:01:00Z',
            },
            assistantMessage: {
              id: 2,
              sessionId,
              role: 'ASSISTANT',
              content: 'Đã nhận tin nhắn (1 lượt trong phiên): Xin chào',
              createdAt: '2026-12-07T05:01:00Z',
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByLabelText('Nhập tin nhắn')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText('Nhập tin nhắn'), 'Xin chào');
    await user.click(screen.getByRole('button', { name: 'Gửi' }));

    await waitFor(() => {
      expect(
        screen.getByText('Đã nhận tin nhắn (1 lượt trong phiên): Xin chào'),
      ).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: 'Xin chào' })).toBeInTheDocument();
  });

  it('displays server ProblemDetail error when sending fails', async () => {
    const sessionId = '33333333-3333-3333-3333-333333333333';
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: sessionId,
              title: 'New Chat',
              createdAt: '2026-12-07T05:00:00Z',
              updatedAt: '2026-12-07T05:00:00Z',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            title: 'Bad Gateway',
            status: 502,
            detail: 'Failed to generate assistant reply.',
          }),
          { status: 502, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      );

    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByLabelText('Nhập tin nhắn')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText('Nhập tin nhắn'), 'Test error');
    await user.click(screen.getByRole('button', { name: 'Gửi' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Failed to generate assistant reply.');
    });
  });
});
