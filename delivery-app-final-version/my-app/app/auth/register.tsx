import { useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { useRouter, type Href } from "expo-router";
import { apiPost } from "../../src/api/client";
import { saveAuth, type Role } from "../../src/auth/auth";

export default function Register() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("DRIVER");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onRegister = async () => {
    setErr(null);
    setLoading(true);
    try {
      const res = await apiPost<{ token: string; email: string; role: Role }>(
        "/auth/register",
        { email, password, role }
      );

      await saveAuth({ token: res.token, email: res.email, role: res.role });

      const next = res.role === "ADMIN" ? "/app/admin" : "/app/deliveries";
      router.replace(next as Href);
    } catch (e: any) {
      setErr(e?.message ?? "Błąd rejestracji");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, padding: 16, gap: 10, justifyContent: "center" }}>
      <Text style={{ fontSize: 24, fontWeight: "800" }}>Rejestracja</Text>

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

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable
          onPress={() => setRole("DRIVER")}
          style={{
            flex: 1,
            borderWidth: 1,
            borderRadius: 10,
            padding: 12,
            alignItems: "center",
            opacity: role === "DRIVER" ? 1 : 0.5,
          }}
        >
          <Text style={{ fontWeight: "800" }}>DRIVER</Text>
        </Pressable>

        <Pressable
          onPress={() => setRole("ADMIN")}
          style={{
            flex: 1,
            borderWidth: 1,
            borderRadius: 10,
            padding: 12,
            alignItems: "center",
            opacity: role === "ADMIN" ? 1 : 0.5,
          }}
        >
          <Text style={{ fontWeight: "800" }}>ADMIN</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={onRegister}
        disabled={loading}
        style={{ borderWidth: 1, borderRadius: 10, padding: 12, alignItems: "center" }}
      >
        <Text style={{ fontWeight: "800" }}>{loading ? "Tworzę..." : "Utwórz konto"}</Text>
      </Pressable>

      <Pressable onPress={() => router.replace("/auth/login" as Href)}>
        <Text style={{ textAlign: "center", marginTop: 6, opacity: 0.8 }}>
          Masz konto? Logowanie
        </Text>
      </Pressable>
    </View>
  );
}
