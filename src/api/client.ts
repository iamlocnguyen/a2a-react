import type { ProblemDetailBody } from '../types/task';

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';
const API_BASE_URL = rawBaseUrl.trim().replace(/\/+$/, '');

/**
 * Structured HTTP/API error parsed from RFC 9457 ProblemDetail or network failures.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly fieldErrors: Record<string, string>;

  constructor(
    status: number,
    title: string,
    message: string,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.title = title;
    this.fieldErrors = fieldErrors;
  }
}

export async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(0, 'Network Error', 'Unable to reach Spring Boot API server.');
  }

  if (!response.ok) {
    const problem = await tryParseProblem(response);
    throw new ApiError(
      response.status,
      problem?.title ?? `HTTP ${response.status}`,
      problem?.detail ?? `Request failed with status ${response.status}.`,
      problem?.errors ?? {},
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(response.status, 'Invalid Response', 'Spring Boot API returned malformed JSON.');
  }
}

async function tryParseProblem(response: Response): Promise<ProblemDetailBody | null> {
  try {
    const text = await response.text();
    if (!text) {
      return null;
    }
    return JSON.parse(text) as ProblemDetailBody;
  } catch {
    return null;
  }
}
