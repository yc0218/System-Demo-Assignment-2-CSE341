import type { ActivityLog, SyncResponse } from '@ppdk/shared-contracts';

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 10_000;

/** status 0 means the server could not be reached. */
export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH', path: string, options: { token?: string; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers: {
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiRequestError(0, 'Cannot reach the PPDK server. Check the Wi-Fi.');
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new ApiRequestError(response.status, (data as { error?: string })?.error ?? 'Cannot reach the PPDK server. Check the Wi-Fi.');
  }
  return data as T;
}

export const sendLogs = (token: string, logs: ActivityLog[]) => api<SyncResponse>('POST', '/telemetry/sync', { token, body: { logs } });
