import { loadAuth } from "../auth/auth";

// Android emulator: 10.0.2.2 wskazuje na komputer hosta
const BASE_URL = "http://10.0.2.2:3000";

async function request<T>(method: string, path: string, body?: any): Promise<T> {
  const auth = await loadAuth();

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(auth.token ? { Authorization: `Bearer ${auth.token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    throw new Error(data?.message || `HTTP ${res.status}`);
  }

  return data as T;
}

export const apiGet = <T>(path: string) => request<T>("GET", path);
export const apiPost = <T>(path: string, body: any) => request<T>("POST", path, body);
export const apiPatch = <T>(path: string, body: any) => request<T>("PATCH", path, body);
export const apiDelete = <T>(path: string) => request<T>("DELETE", path);