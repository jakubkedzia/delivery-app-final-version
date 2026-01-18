import * as SecureStore from "expo-secure-store";

export type Role = "DRIVER" | "ADMIN";

export type AuthState = {
  token: string | null;
  email: string | null;
  role: Role | null;
};

const KEY = "MOBILNY_DOSTAWCA_AUTH";

export async function saveAuth(a: AuthState) {
  await SecureStore.setItemAsync(KEY, JSON.stringify(a));
}

export async function clearAuth() {
  await SecureStore.deleteItemAsync(KEY);
}

export async function loadAuth(): Promise<AuthState> {
  const raw = await SecureStore.getItemAsync(KEY);
  if (!raw) return { token: null, email: null, role: null };
  try {
    const parsed = JSON.parse(raw);
    return {
      token: parsed?.token ?? null,
      email: parsed?.email ?? null,
      role: parsed?.role ?? null,
    };
  } catch {
    return { token: null, email: null, role: null };
  }
}
