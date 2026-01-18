import { useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { useRouter, type Href } from "expo-router";
import { apiPost } from "../../src/api/client";
import { saveAuth, type Role } from "../../src/auth/auth";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("driver@a.pl");
  const [password, setPassword] = useState("driver123");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onLogin = async () => {
    setErr(null);
    setLoading(true);
    try {
      const res = await apiPost<{ token: string; email: string; role: Role }>(
        "/auth/login",
        { email, password }
      );

      await saveAuth({ token: res.token, email: res.email, role: res.role });

      const next = res.role === "ADMIN" ? "/app/admin" : "/app/deliveries";
      router.replace(next as Href);
    } catch (e: any) {
      setErr(e?.message ?? "Błąd logowania");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, padding: 16, gap: 10, justifyContent: "center" }}>
      <Text style={{ fontSize: 24, fontWeight: "800" }}>Logowanie</Text>

      {err ? <Text style={{ color: "red" }}>{err}</Text> : null}

      <Text>Email</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        style={{ borderWidth: 1, borderRadius: 10, padding: 12 }}
      />

      <Text>Hasło</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        style={{ borderWidth: 1, borderRadius: 10, padding: 12 }}
      />

      <Pressable
        onPress={onLogin}
        disabled={loading}
        style={{ borderWidth: 1, borderRadius: 10, padding: 12, alignItems: "center" }}
      >
        <Text style={{ fontWeight: "800" }}>{loading ? "Loguję..." : "Zaloguj"}</Text>
      </Pressable>

      <Pressable onPress={() => router.push("/auth/register" as Href)}>
        <Text style={{ textAlign: "center", marginTop: 6, opacity: 0.8 }}>
          Nie masz konta? Rejestracja
        </Text>
      </Pressable>
    </View>
  );
}
