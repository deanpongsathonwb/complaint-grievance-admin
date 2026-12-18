export interface GasResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

const GAS_API_URL = import.meta.env.VITE_GAS_API_URL || '';

export function isGasApiConfigured(): boolean {
  return Boolean(GAS_API_URL.trim());
}

export async function callGasApi<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {},
  sessionId?: string | null
): Promise<GasResponse<T>> {
  if (!GAS_API_URL) {
    return { ok: false, error: 'VITE_GAS_API_URL is not configured' };
  }

  const response = await fetch(GAS_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    redirect: 'follow',
    body: JSON.stringify({
      action,
      sessionId: sessionId ?? null,
      appBaseUrl: typeof window !== 'undefined' ? window.location.origin : '',
      payload,
    }),
  });

  if (!response.ok) {
    return { ok: false, error: `HTTP ${response.status}` };
  }

  const json = (await response.json()) as GasResponse<T>;
  return json;
}
