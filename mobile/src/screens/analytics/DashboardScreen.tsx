import React, { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";

interface DashboardData {
  scope: string;
  totalCustomers: number;
  enquiriesThisWeek: number;
  enquiriesThisMonth: number;
  activeLeads: number;
  pendingQuotations: number;
  confirmedOrders: number;
  revenue: { currentPeriod: number; previousPeriod: number; changePercent: number; periodLabel: string };
  salespersonPerformance: {
    salesperson: { id: string; firstName: string; lastName: string };
    visitsDone: number;
    leadsConverted: number;
    acceptedQuotations: number;
    revenue: number;
  }[];
  territoryReports: {
    territory: { id: string; name: string; code: string };
    customers: number;
    leads: number;
    confirmedOrders: number;
    revenue: number;
  }[];
}

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  const width = max <= 0 ? 0 : Math.max(4, Math.round((value / max) * 100));
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel}>{label}</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${width}%` }]} />
      </View>
      <Muted>{value}</Muted>
    </View>
  );
}

export function DashboardScreen() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError(null);
      api<DashboardData>("/api/dashboard")
        .then((result) => {
          if (active) setData(result);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Unable to load dashboard");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const cards = data
    ? [
        ["Customers", data.totalCustomers],
        ["Enquiries this week", data.enquiriesThisWeek],
        ["Enquiries this month", data.enquiriesThisMonth],
        ["Active leads", data.activeLeads],
        ["Pending quotations", data.pendingQuotations],
        ["Confirmed orders", data.confirmedOrders],
      ]
    : [];

  const maxTerritory = Math.max(1, ...(data?.territoryReports.map((row) => row.revenue) ?? [1]));
  const maxPerson = Math.max(1, ...(data?.salespersonPerformance.map((row) => row.revenue) ?? [1]));

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>Overview</Text>
        <Text style={styles.title}>Dashboard</Text>
        {data ? <Muted>Scope: {data.scope}</Muted> : null}
        {loading ? <ActivityIndicator color={colors.navy} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && !error && !data ? <Muted>No dashboard figures yet.</Muted> : null}
        <View style={styles.grid}>
          {cards.map(([label, value]) => (
            <View key={String(label)} style={styles.card}>
              <Muted>{label}</Muted>
              <Text style={styles.value}>{value}</Text>
            </View>
          ))}
        </View>
        {data ? (
          <View style={styles.card}>
            <Text style={styles.section}>Sales revenue</Text>
            <Muted>{data.revenue.periodLabel}</Muted>
            <Text style={styles.value}>INR {data.revenue.currentPeriod.toFixed(2)}</Text>
            <Muted>
              Previous INR {data.revenue.previousPeriod.toFixed(2)} · {data.revenue.changePercent}%
            </Muted>
            <Bar label="This month" value={data.revenue.currentPeriod} max={Math.max(data.revenue.currentPeriod, data.revenue.previousPeriod, 1)} />
            <Bar label="Previous" value={data.revenue.previousPeriod} max={Math.max(data.revenue.currentPeriod, data.revenue.previousPeriod, 1)} />
          </View>
        ) : null}
        {data?.salespersonPerformance.length ? (
          <View style={styles.card}>
            <Text style={styles.section}>Salesperson performance</Text>
            {data.salespersonPerformance.map((row) => (
              <View key={row.salesperson.id} style={styles.block}>
                <Text style={styles.name}>
                  {row.salesperson.firstName} {row.salesperson.lastName}
                </Text>
                <Muted>
                  {row.visitsDone} visits · {row.leadsConverted} converted leads · {row.acceptedQuotations} accepted quotations
                </Muted>
                <Bar label="Revenue" value={row.revenue} max={maxPerson} />
              </View>
            ))}
          </View>
        ) : !loading && data ? (
          <Muted>No salesperson figures in this scope.</Muted>
        ) : null}
        {data?.territoryReports.length ? (
          <View style={styles.card}>
            <Text style={styles.section}>Territory reports</Text>
            {data.territoryReports.map((row) => (
              <View key={row.territory.id} style={styles.block}>
                <Text style={styles.name}>
                  {row.territory.name} · {row.territory.code}
                </Text>
                <Muted>
                  {row.customers} customers · {row.leads} leads · {row.confirmedOrders} confirmed orders
                </Muted>
                <Bar label="Revenue" value={row.revenue} max={maxTerritory} />
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  kicker: { color: colors.copper, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase", fontSize: 12 },
  title: { fontSize: 28, fontWeight: "700", color: colors.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
    minWidth: 140,
    flexGrow: 1,
  },
  value: { fontSize: 22, fontWeight: "700", color: colors.ink },
  section: { fontWeight: "700", color: colors.ink },
  name: { fontWeight: "700", color: colors.ink },
  block: { gap: 4, marginTop: 8 },
  error: { color: colors.danger },
  barRow: { gap: 4 },
  barLabel: { color: colors.steel, fontSize: 12 },
  track: { height: 8, backgroundColor: "#E2E8F0", borderRadius: 8, overflow: "hidden" },
  fill: { height: 8, backgroundColor: colors.copper, borderRadius: 8 },
});
