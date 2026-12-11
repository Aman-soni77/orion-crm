import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { formatMoney, QuotationRecord, statusLabel } from "../../api/quotations";
import { useAuth } from "../../auth/AuthContext";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "QuotationList">;

export function QuotationListScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [rows, setRows] = useState<QuotationRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const canCreate =
    user?.role === "SALES_EXECUTIVE" ||
    user?.role === "SALES_HEAD" ||
    user?.role === "REGIONAL_SALES_MANAGER" ||
    user?.role === "SUPER_ADMIN";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await api<QuotationRecord[]>("/api/quotations"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load quotations");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen>
      <View style={styles.header}>
        {canCreate ? <Button label="Create quotation" onPress={() => navigation.navigate("CreateQuotation", {})} /> : null}
      </View>
      {loading ? <ActivityIndicator color={colors.navy} style={{ marginTop: 24 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!loading ? <Muted>No quotations in your scope.</Muted> : undefined}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => navigation.navigate("QuotationDetail", { quotationId: item.id })}>
            <Text style={styles.name}>{item.quotationNumber}</Text>
            <Muted>
              {item.customer.companyName} · {statusLabel(item.status)}
            </Muted>
            <Muted>{formatMoney(item.currency, item.totalAmount)}</Muted>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing.md, gap: spacing.sm },
  list: { padding: spacing.md, gap: 10 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 10,
    gap: 4,
  },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger, paddingHorizontal: spacing.md },
});
