import { useEffect, useState } from "react";
import { View, Text, Pressable, FlatList, RefreshControl } from "react-native";
import { useRouter, type Href } from "expo-router";
import { apiGet, apiPatch } from "../../src/api/client";
import { clearAuth, loadAuth, type Role } from "../../src/auth/auth";

type DeliveryListItem = {
  id: string;
  title: string;
  status: "PENDING" | "DONE";
};

function norm(input: any): DeliveryListItem[] {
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

export default function Deliveries() {
  const router = useRouter();
  const [me, setMe] = useState<{ email: string; role: Role } | null>(null);
  const [list, setList] = useState<DeliveryListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    setErr(null);
    setLoading(true);
    try {
      const a = await loadAuth();
      if (a.email && a.role) setMe({ email: a.email, role: a.role });

      const res = await apiGet<any>("/deliveries");
      const deliveries = norm(res).filter((d) => d.status !== "DONE");
      setList(deliveries);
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

  const completeDelivery = async (id: string) => {
    setErr(null);
    try {
      await apiPatch(`/deliveries/${id}/complete`, {});
      setList((prev) => prev.filter((x) => x.id !== id)); // znika z listy
    } catch (e: any) {
      setErr(e?.message ?? "Nie udało się zatwierdzić dostawy");
    }
  };

  return (
    <View style={{ flex: 1, padding: 16, gap: 10 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontWeight: "700" }}>
          {me?.email} ({me?.role})
        </Text>

        <View style={{ flexDirection: "row", gap: 14 }}>
          {me?.role === "ADMIN" ? (
            <Pressable onPress={() => router.push("/app/admin" as Href)}>
              <Text style={{ fontWeight: "800" }}>ADMIN</Text>
            </Pressable>
          ) : null}

          <Pressable onPress={onLogout}>
            <Text style={{ color: "red", fontWeight: "800" }}>Wyloguj</Text>
          </Pressable>
        </View>
      </View>

      {err ? <Text style={{ color: "red" }}>{err}</Text> : null}

      <FlatList
        data={list}
        keyExtractor={(it) => it.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        renderItem={({ item }) => (
          <View style={{ borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 }}>
            <Pressable onPress={() => router.push((`/app/delivery/${item.id}` as unknown) as Href)}>
              <Text style={{ fontWeight: "800" }}>{item.title}</Text>
              <Text>Status: {item.status}</Text>
              <Text style={{ marginTop: 6, opacity: 0.7 }}>Kliknij, aby wejść w szczegóły</Text>
            </Pressable>

            <Pressable
              onPress={() => completeDelivery(item.id)}
              style={{ marginTop: 12, padding: 10, borderRadius: 10, borderWidth: 1, alignItems: "center" }}
            >
              <Text style={{ fontWeight: "800" }}>Zatwierdź dostawę</Text>
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          <View style={{ paddingTop: 40 }}>
            <Text style={{ textAlign: "center", opacity: 0.7 }}>Brak aktywnych dostaw</Text>
          </View>
        }
      />
    </View>
  );
}
