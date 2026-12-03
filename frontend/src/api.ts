const rawEnvUrl =
  (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
    ?.VITE_API_URL ?? '';

export const API_BASE = rawEnvUrl.replace(/\/$/, '');
export const apiUrl = (path: string) => `${API_BASE}${path}`;