import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";

interface Notice {
  id: string;
  title: string;
  body: string;
  type: string;
  readAt: string | null;
  createdAt: string;
}

export function NotificationScreen() {
  const [items, setItems] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ unread: number; items: Notice[] }>("/api/notifications");
      setItems(result.items);
      setUnread(result.unread);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function markRead(id: string) {
    try {
      await api(`/api/notifications/${id}/read`, { method: "PATCH" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to mark notification read");
    }
  }

  async function markAll() {
    setBusy(true);
    try {
      const result = await api<{ unread: number; items: Notice[] }>("/api/notifications/read-all", { method: "POST" });
      setItems(result.items);
      setUnread(result.unread);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to mark notifications read");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Notifications</Text>
        <Muted>{unread} unread</Muted>
        <Button label="Mark all read" variant="secondary" loading={busy} onPress={() => void markAll()} />
      </View>
      {loading ? <ActivityIndicator color={colors.navy} style={{ marginTop: 16 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!loading && !error ? <Muted>No notifications yet.</Muted> : undefined}
        renderItem={({ item }) => (
          <Pressable style={[styles.card, !item.readAt && styles.unread]} onPress={() => void markRead(item.id)}>
            <Text style={styles.name}>{item.title}</Text>
            <Muted>{item.body}</Muted>
            <Muted>
              {item.type.replaceAll("_", " ")} · {new Date(item.createdAt).toLocaleString()}
              {item.readAt ? "" : " · unread"}
            </Muted>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing.md, gap: spacing.sm },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  list: { padding: spacing.md, paddingTop: 0 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 10,
    gap: 4,
  },
  unread: { borderColor: colors.copper },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger, paddingHorizontal: spacing.md },
});
