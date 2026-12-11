import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { label, money, OrderRecord } from "../../api/orders";
import { useAuth } from "../../auth/AuthContext";
import { Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "OrderList">;

export function OrderListScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [rows, setRows] = useState<OrderRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await api<OrderRecord[]>("/api/orders"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const grouped = useMemo(() => {
    const map = new Map<string, OrderRecord[]>();
    for (const row of rows) {
      const list = map.get(row.status) ?? [];
      list.push(row);
      map.set(row.status, list);
    }
    return [...map.entries()];
  }, [rows]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{user?.role === "CUSTOMER_DEALER" ? "My orders" : "Order queue"}</Text>
        {loading ? <ActivityIndicator color={colors.navy} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && rows.length === 0 ? <Muted>No orders yet.</Muted> : null}
        {grouped.map(([status, items]) => (
          <View key={status} style={styles.group}>
            <Text style={styles.section}>
              {label(status)} · {items.length}
            </Text>
            {items.map((item) => (
              <Pressable key={item.id} style={styles.card} onPress={() => navigation.navigate("OrderDetail", { orderId: item.id })}>
                <Text style={styles.name}>{item.orderNumber}</Text>
                <Muted>
                  {item.customerSnapshot.name ?? item.customer.companyName} · {label(item.dispatchStatus)}
                </Muted>
                <Muted>
                  {money(item.currency, item.totalAmount)} · {label(item.paymentStatus)}
                </Muted>
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  section: { fontWeight: "700", color: colors.ink, marginTop: 8 },
  group: { gap: 8 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
