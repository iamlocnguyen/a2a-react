import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, requestJson } from './client';

describe('requestJson', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('parses JSON response on 200 OK', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: 'UP' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    const result = await requestJson<{ status: string }>('/api/tasks');
    expect(result.status).toBe('UP');
  });

  it('returns undefined on 204 No Content', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    const result = await requestJson<void>('/api/tasks/123', { method: 'DELETE' });
    expect(result).toBeUndefined();
  });

  it('throws ApiError with fieldErrors for ProblemDetail 400 response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            title: 'Validation Failed',
            status: 400,
            detail: 'One or more fields failed validation.',
            errors: { title: 'Title is required' },
          }),
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    await expect(requestJson('/api/tasks', { method: 'POST', body: '{}' })).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      title: 'Validation Failed',
      message: 'One or more fields failed validation.',
      fieldErrors: { title: 'Title is required' },
    });
  });

  it('handles non-JSON error responses without crashing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>Bad Gateway</html>', { status: 502 })),
    );

    await expect(requestJson('/api/tasks')).rejects.toBeInstanceOf(ApiError);
  });

  it('throws ApiError when response body is malformed JSON on 200', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{bad json', { status: 200 })));

    await expect(requestJson('/api/tasks')).rejects.toMatchObject({
      status: 200,
      title: 'Invalid Response',
    });
  });

  it('throws network ApiError when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(requestJson('/api/tasks')).rejects.toMatchObject({
      status: 0,
      title: 'Network Error',
    });
  });
});
