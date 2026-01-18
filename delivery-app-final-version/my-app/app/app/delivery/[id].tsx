import { useEffect, useMemo, useState } from "react";
import { View, Text, Pressable, FlatList, RefreshControl, TextInput } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { apiGet, apiPatch, apiPost, apiDelete } from "../../../src/api/client";
import { loadAuth, type Role } from "../../../src/auth/auth";

type Item = { id: string; name: string; qty: number; done: boolean };
type Delivery = { id: string; title: string; status: "PENDING" | "DONE"; items: Item[] };

function normalizeDelivery(input: any): Delivery {
  const d = input?.delivery ?? input;
  return {
    id: String(d?.id ?? d?._id),
    title: String(d?.title ?? d?.name ?? "Dostawa"),
    status: d?.status === "DONE" ? "DONE" : "PENDING",
    items: Array.isArray(d?.items)
      ? d.items.map((it: any) => ({
          id: String(it.id ?? it._id),
          name: String(it.name ?? it.title ?? "Składnik"),
          qty: Number(it.qty ?? 1),
          done: Boolean(it.done),
        }))
      : [],
  };
}

export default function DeliveryDetails() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [role, setRole] = useState<Role | null>(null);

  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // --- ADMIN pola ---
  const [editTitle, setEditTitle] = useState("");
  const [newItemName, setNewItemName] = useState("");
  const [newItemQty, setNewItemQty] = useState("1");

  // lokalne edycje itemów dla admina (name/qty)
  const [draftItems, setDraftItems] = useState<Record<string, { name: string; qty: string }>>({});

  const isAdmin = role === "ADMIN";
  const isDriver = role === "DRIVER";

  const load = async () => {
    setErr(null);
    setLoading(true);
    try {
      const a = await loadAuth();
      setRole(a.role ?? null);

      const res = await apiGet<any>(`/deliveries/${id}`);
      const d = normalizeDelivery(res);
      setDelivery(d);
      setEditTitle(d.title);

      // inicjalizuj drafty pod admina
      const drafts: Record<string, { name: string; qty: string }> = {};
      d.items.forEach((it) => {
        drafts[it.id] = { name: it.name, qty: String(it.qty) };
      });
      setDraftItems(drafts);
    } catch (e: any) {
      setErr(e?.message ?? "Błąd pobierania szczegółów");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const allDone = useMemo(() => {
    return delivery?.items?.length ? delivery.items.every((x) => x.done) : false;
  }, [delivery]);

  // DRIVER / ADMIN: toggle done (admin też może)
  const toggleItemDone = async (itemId: string, nextDone: boolean) => {
    setErr(null);
    try {
      await apiPatch(`/deliveries/${id}/items/${itemId}`, { done: nextDone });
      setDelivery((prev) =>
        prev
          ? { ...prev, items: prev.items.map((x) => (x.id === itemId ? { ...x, done: nextDone } : x)) }
          : prev
      );
    } catch (e: any) {
      setErr(e?.message ?? "Nie udało się zmienić statusu składnika");
    }
  };

  // ADMIN: zapisz tytuł dostawy
  const saveTitle = async () => {
    if (!isAdmin) return;
    const title = editTitle.trim();
    if (!title) {
      setErr("Tytuł nie może być pusty");
      return;
    }
    setErr(null);
    try {
      const res = await apiPatch<any>(`/deliveries/${id}`, { title });
      const d = normalizeDelivery(res.delivery ?? res);
      setDelivery((prev) => (prev ? { ...prev, title: d.title } : prev));
    } catch (e: any) {
      setErr(e?.message ?? "Nie udało się zapisać tytułu");
    }
  };

  // ADMIN: zapisz name/qty dla konkretnego itemu
  const saveItemMeta = async (itemId: string) => {
    if (!isAdmin) return;
    const draft = draftItems[itemId];
    if (!draft) return;

    const name = draft.name.trim();
    const qty = Number(draft.qty);

    if (!name) {
      setErr("Nazwa składnika nie może być pusta");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setErr("Ilość musi być liczbą > 0");
      return;
    }

    setErr(null);
    try {
      const res = await apiPatch<any>(`/deliveries/${id}/items/${itemId}`, { name, qty });
      const d = normalizeDelivery(res.delivery ?? res);
      setDelivery(d);

      // odśwież drafty po zapisie
      const drafts: Record<string, { name: string; qty: string }> = {};
      d.items.forEach((it) => {
        drafts[it.id] = { name: it.name, qty: String(it.qty) };
      });
      setDraftItems(drafts);
    } catch (e: any) {
      setErr(e?.message ?? "Nie udało się zapisać składnika");
    }
  };

  // ADMIN: usuń składnik
  const deleteItem = async (itemId: string) => {
    if (!isAdmin) return;
    setErr(null);
    try {
      const res = await apiDelete<any>(`/deliveries/${id}/items/${itemId}`);
      const d = normalizeDelivery(res.delivery ?? res);
      setDelivery(d);

      setDraftItems((prev) => {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      });
    } catch (e: any) {
      setErr(e?.message ?? "Nie udało się usunąć składnika");
    }
  };

  // ADMIN: dodaj składnik
  const addItem = async () => {
    if (!isAdmin) return;
    const name = newItemName.trim();
    const qty = Number(newItemQty);

    if (!name) {
      setErr("Podaj nazwę składnika");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setErr("Ilość musi być liczbą > 0");
      return;
    }

    setErr(null);
    try {
      const res = await apiPost<any>(`/deliveries/${id}/items`, { name, qty });
      const d = normalizeDelivery(res.delivery ?? res);
      setDelivery(d);

      // dodaj draft dla nowego itemu
      const drafts: Record<string, { name: string; qty: string }> = {};
      d.items.forEach((it) => {
        drafts[it.id] = { name: it.name, qty: String(it.qty) };
      });
      setDraftItems(drafts);

      setNewItemName("");
      setNewItemQty("1");
    } catch (e: any) {
      setErr(e?.message ?? "Nie udało się dodać składnika");
    }
  };

  // ADMIN: usuń dostawę
  const deleteDelivery = async () => {
    if (!isAdmin) return;
    setErr(null);
    try {
      await apiDelete(`/deliveries/${id}`);
      router.replace("/app/admin" as Href);
    } catch (e: any) {
      setErr(e?.message ?? "Nie udało się usunąć dostawy");
    }
  };

  // DRIVER/ADMIN: zatwierdź całą dostawę
  const complete = async () => {
    setErr(null);
    try {
      await apiPatch(`/deliveries/${id}/complete`, {});
      router.replace("/app/deliveries" as Href);
    } catch (e: any) {
      setErr(e?.message ?? "Nie udało się zatwierdzić dostawy");
    }
  };

  return (
    <View style={{ flex: 1, padding: 16, gap: 10 }}>
      {err ? <Text style={{ color: "red" }}>{err}</Text> : null}

      {/* Nagłówek */}
      <View style={{ gap: 8 }}>
        {isAdmin ? (
          <>
            <Text style={{ fontWeight: "900" }}>Tytuł dostawy (ADMIN)</Text>
            <TextInput
              value={editTitle}
              onChangeText={setEditTitle}
              style={{ borderWidth: 1, borderRadius: 10, padding: 10 }}
            />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable
                onPress={saveTitle}
                style={{ flex: 1, borderWidth: 1, borderRadius: 10, padding: 10, alignItems: "center" }}
              >
                <Text style={{ fontWeight: "900" }}>Zapisz tytuł</Text>
              </Pressable>

              <Pressable
                onPress={deleteDelivery}
                style={{ flex: 1, borderWidth: 1, borderRadius: 10, padding: 10, alignItems: "center" }}
              >
                <Text style={{ color: "red", fontWeight: "900" }}>Usuń dostawę</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Text style={{ fontSize: 18, fontWeight: "800" }}>{delivery?.title ?? "..."}</Text>
            <Text>Status: {delivery?.status ?? "..."}</Text>
          </>
        )}
      </View>

      {/* ADMIN: dodawanie składnika */}
      {isAdmin ? (
        <View style={{ borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 }}>
          <Text style={{ fontWeight: "900" }}>Dodaj składnik</Text>
          <TextInput
            value={newItemName}
            onChangeText={setNewItemName}
            placeholder="Nazwa, np. Paleta X"
            style={{ borderWidth: 1, borderRadius: 10, padding: 10 }}
          />
          <TextInput
            value={newItemQty}
            onChangeText={setNewItemQty}
            placeholder="Ilość, np. 2"
            keyboardType="numeric"
            style={{ borderWidth: 1, borderRadius: 10, padding: 10 }}
          />
          <Pressable
            onPress={addItem}
            style={{ borderWidth: 1, borderRadius: 10, padding: 10, alignItems: "center" }}
          >
            <Text style={{ fontWeight: "900" }}>Dodaj</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Lista składników */}
      <FlatList
        data={delivery?.items ?? []}
        keyExtractor={(it) => it.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        renderItem={({ item }) => {
          const draft = draftItems[item.id];

          return (
            <View style={{ borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10, gap: 8 }}>
              {/* ADMIN: edycja name/qty */}
              {isAdmin ? (
                <>
                  <Text style={{ fontWeight: "900" }}>Składnik (ADMIN)</Text>

                  <TextInput
                    value={draft?.name ?? item.name}
                    onChangeText={(txt) =>
                      setDraftItems((prev) => ({ ...prev, [item.id]: { name: txt, qty: prev[item.id]?.qty ?? String(item.qty) } }))
                    }
                    style={{ borderWidth: 1, borderRadius: 10, padding: 10 }}
                  />

                  <TextInput
                    value={draft?.qty ?? String(item.qty)}
                    onChangeText={(txt) =>
                      setDraftItems((prev) => ({ ...prev, [item.id]: { name: prev[item.id]?.name ?? item.name, qty: txt } }))
                    }
                    keyboardType="numeric"
                    style={{ borderWidth: 1, borderRadius: 10, padding: 10 }}
                  />

                  <Text>Status: {item.done ? "ZATWIERDZONE" : "NIEZATWIERDZONE"}</Text>

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <Pressable
                      onPress={() => saveItemMeta(item.id)}
                      style={{ flex: 1, borderWidth: 1, borderRadius: 10, padding: 10, alignItems: "center" }}
                    >
                      <Text style={{ fontWeight: "900" }}>Zapisz</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => deleteItem(item.id)}
                      style={{ flex: 1, borderWidth: 1, borderRadius: 10, padding: 10, alignItems: "center" }}
                    >
                      <Text style={{ color: "red", fontWeight: "900" }}>Usuń</Text>
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={() => toggleItemDone(item.id, !item.done)}
                    style={{ borderWidth: 1, borderRadius: 10, padding: 10, alignItems: "center" }}
                  >
                    <Text style={{ fontWeight: "900" }}>{item.done ? "Cofnij done" : "Ustaw done"}</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  {/* DRIVER: tylko widok + done */}
                  <Text style={{ fontWeight: "800" }}>{item.name}</Text>
                  <Text>Ilość: {item.qty}</Text>
                  <Text>Status: {item.done ? "ZATWIERDZONE" : "NIEZATWIERDZONE"}</Text>

                  <Pressable
                    onPress={() => toggleItemDone(item.id, !item.done)}
                    style={{ marginTop: 2, padding: 10, borderRadius: 10, borderWidth: 1, alignItems: "center" }}
                  >
                    <Text style={{ fontWeight: "800" }}>
                      {item.done ? "Cofnij składnik" : "Zatwierdź składnik"}
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={{ paddingTop: 40 }}>
            <Text style={{ textAlign: "center", opacity: 0.7 }}>Brak składników</Text>
          </View>
        }
      />

      {/* DRIVER/ADMIN: complete */}
      <Pressable
        onPress={complete}
        disabled={!delivery || delivery.status === "DONE" || !allDone}
        style={{
          padding: 12,
          borderRadius: 12,
          borderWidth: 1,
          alignItems: "center",
          opacity: !delivery || delivery.status === "DONE" || !allDone ? 0.5 : 1,
        }}
      >
        <Text style={{ fontWeight: "900" }}>
          Zatwierdź całą dostawę {allDone ? "" : "(najpierw zatwierdź składniki)"}
        </Text>
      </Pressable>

      {/* Mała info o roli */}
      <Text style={{ textAlign: "center", opacity: 0.5 }}>
        Rola: {role ?? "..."} {isAdmin ? "(pełna edycja)" : isDriver ? "(zatwierdzanie)" : ""}
      </Text>
    </View>
  );
}
