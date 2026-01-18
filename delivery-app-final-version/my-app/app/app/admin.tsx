import { useEffect, useState } from "react";
import { View, Text, Pressable, FlatList, TextInput, RefreshControl } from "react-native";
import { useRouter, type Href } from "expo-router";
import { apiGet, apiPost, apiPatch, apiDelete } from "../../src/api/client";
import { clearAuth, loadAuth, type Role } from "../../src/auth/auth";

type Delivery = { id: string; title: string; status: "PENDING" | "DONE" };

function normList(input: any): Delivery[] {
  const arr =
    Array.isArray(input) ? input :
    Array.isArray(input?.deliveries) ? input.deliveries :
    Array.isArray(input?.data) ? input.data :
    [];

  return arr.map((d: any) => ({
    id: String(d.id ?? d._id),
    title: String(d.title ?? d.name ?? "Dostawa"),
    status: d.status === "DONE" ? "DONE" : "PENDING",
  }));
}

export default function Admin() {
  const router = useRouter();

  const [me, setMe] = useState<{ email: string; role: Role } | null>(null);
  const [list, setList] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState("");

  const load = async () => {
    setErr(null);
    setLoading(true);
    try {
      const a = await loadAuth();
      if (a.email && a.role) setMe({ email: a.email, role: a.role });

      const res = await apiGet<any>("/deliveries?all=1"); // jeśli nie masz parametru, to usuń ?all=1
      setList(normList(res));
    } catch (e: any) {
      setErr(e?.message ?? "Błąd pobierania");
      setList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onLogout = async () => {
    await clearAuth();
    router.replace("/auth/login" as Href);
  };

  const addDelivery = async () => {
    setErr(null);
    const title = newTitle.trim();
    if (!title) {
      setErr("Podaj tytuł dostawy");
      return;
    }
    try {
      const res = await apiPost<any>("/deliveries", {
        title,
        items: [
          { name: "Paczka A", qty: 1 },
          { name: "Paczka B", qty: 2 },
        ],
      });
      const created: Delivery = {
        id: String(res.delivery.id),
        title: String(res.delivery.title),
        status: res.delivery.status === "DONE" ? "DONE" : "PENDING",
      };
      setList((prev) => [created, ...prev]);
      setNewTitle("");
    } catch (e: any) {
      setErr(e?.message ?? "Nie udało się dodać dostawy");
    }
  };

  const removeDelivery = async (id: string) => {
    setErr(null);
    try {
      await apiDelete(`/deliveries/${id}`);
      setList((prev) => prev.filter((x) => x.id !== id));
    } catch (e: any) {
      setErr(e?.message ?? "Nie udało się usunąć dostawy");
    }
  };

  // Blokada roli w UI
  if (me && me.role !== "ADMIN") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 16 }}>
        <Text style={{ fontWeight: "800", fontSize: 16 }}>Brak uprawnień (ADMIN)</Text>
        <Pressable
          onPress={() => router.replace("/app/deliveries" as Href)}
          style={{ marginTop: 12, borderWidth: 1, padding: 12, borderRadius: 12 }}
        >
          <Text style={{ fontWeight: "800" }}>Wróć do dostaw</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, padding: 16, gap: 10 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontWeight: "700" }}>
          {me?.email} ({me?.role})
        </Text>

        <View style={{ flexDirection: "row", gap: 14 }}>
          <Pressable onPress={() => router.replace("/app/deliveries" as Href)}>
            <Text style={{ fontWeight: "800" }}>DOSTAWY</Text>
          </Pressable>

          <Pressable onPress={onLogout}>
            <Text style={{ color: "red", fontWeight: "800" }}>Wyloguj</Text>
          </Pressable>
        </View>
      </View>

      {err ? <Text style={{ color: "red" }}>{err}</Text> : null}

      <View style={{ gap: 8, borderWidth: 1, borderRadius: 12, padding: 12 }}>
        <Text style={{ fontWeight: "900" }}>Dodaj nową dostawę</Text>
        <TextInput
          value={newTitle}
          onChangeText={setNewTitle}
          placeholder="Np. Dostawa #3"
          style={{ borderWidth: 1, borderRadius: 10, padding: 10 }}
        />
        <Pressable
          onPress={addDelivery}
          style={{ borderWidth: 1, borderRadius: 10, padding: 10, alignItems: "center" }}
        >
          <Text style={{ fontWeight: "900" }}>Dodaj</Text>
        </Pressable>
      </View>

      <FlatList
        data={list}
        keyExtractor={(it) => it.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        renderItem={({ item }) => (
          <View style={{ borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 }}>
            <Pressable onPress={() => router.push((`/app/delivery/${item.id}` as unknown) as Href)}>
              <Text style={{ fontWeight: "900" }}>{item.title}</Text>
              <Text>Status: {item.status}</Text>
              <Text style={{ marginTop: 6, opacity: 0.7 }}>Kliknij, aby edytować składniki</Text>
            </Pressable>

            <Pressable
              onPress={() => removeDelivery(item.id)}
              style={{ marginTop: 12, padding: 10, borderRadius: 10, borderWidth: 1, alignItems: "center" }}
            >
              <Text style={{ color: "red", fontWeight: "900" }}>Usuń dostawę</Text>
            </Pressable>
          </View>
        )}
        
      />
    </View>
  );
}
