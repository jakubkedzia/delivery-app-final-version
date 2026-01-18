import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { loadAuth, type AuthState } from "../src/auth/auth";

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();

  const [ready, setReady] = useState(false);
  const [auth, setAuth] = useState<AuthState>({ token: null, email: null, role: null });
  const lastRedirect = useRef<string>("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const a = await loadAuth();
        if (cancelled) return;
        setAuth(a);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;

    (async () => {
      const fresh = await loadAuth();
      if (cancelled) return;

      if (fresh.token !== auth.token || fresh.role !== auth.role || fresh.email !== auth.email) {
        setAuth(fresh);
      }

      const section = String(segments[0] ?? ""); // "auth" / "app" / "" (index)
      const inAuth = section === "auth";
      const inApp = section === "app";

      const want = !fresh.token
        ? "/auth/login"
        : fresh.role === "ADMIN"
        ? "/app/admin"
        : "/app/deliveries";

      if (lastRedirect.current === want) return;

      // niezalogowany: jeśli nie jesteś w auth -> login
      if (!fresh.token && !inAuth) {
        lastRedirect.current = want;
        router.replace(want as any);
        return;
      }

      // zalogowany: jeśli nie jesteś w app -> do miejsca wg roli
      if (fresh.token && !inApp) {
        lastRedirect.current = want;
        router.replace(want as any);
        return;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, segments, router, auth.token, auth.role, auth.email]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerTitleAlign: "center" }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="auth/login" options={{ title: "Logowanie" }} />
      <Stack.Screen name="auth/register" options={{ title: "Rejestracja" }} />
      <Stack.Screen name="app/deliveries" options={{ title: "Dostawy" }} />
      <Stack.Screen name="app/delivery/[id]" options={{ title: "Szczegóły dostawy" }} />
      <Stack.Screen name="app/admin" options={{ title: "Panel ADMIN" }} />
    </Stack>
  );
}
