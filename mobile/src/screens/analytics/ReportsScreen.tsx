import React, { useState } from "react";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { Button, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";

interface ReportResult {
  title: string;
  rows?: Record<string, unknown>[];
  url?: string;
  format?: string;
  rowCount?: number;
}

export function ReportsScreen() {
  const { user } = useAuth();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<ReportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const role = user?.role;
  const canSales = role === "SUPER_ADMIN" || role === "DIRECTOR_MANAGEMENT" || role === "SALES_HEAD" || role === "REGIONAL_SALES_MANAGER" || role === "SALES_EXECUTIVE";
  const canFulfillment = role === "SUPER_ADMIN" || role === "DIRECTOR_MANAGEMENT" || role === "SALES_HEAD" || role === "OPERATIONS_TEAM" || role === "REGIONAL_SALES_MANAGER";
  const canOutstanding = role === "ACCOUNTS_TEAM" || role === "DIRECTOR_MANAGEMENT" || role === "SUPER_ADMIN" || role === "SALES_HEAD";

  async function run(path: string, format: "json" | "csv" | "pdf") {
    setBusy(`${path}:${format}`);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (from.trim()) params.set("from", from.trim());
      if (to.trim()) params.set("to", to.trim());
      params.set("format", format);
      const query = params.toString();
      const data = await api<ReportResult>(`${path}?${query}`);
      setResult(data);
      if (data.url) await Linking.openURL(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load report");
    } finally {
      setBusy(null);
    }
  }

  function actions(path: string) {
    return (
      <View style={styles.row}>
        <Button label="View" variant="secondary" loading={busy === `${path}:json`} onPress={() => void run(path, "json")} />
        <Button label="CSV" variant="secondary" loading={busy === `${path}:csv`} onPress={() => void run(path, "csv")} />
        <Button label="PDF" loading={busy === `${path}:pdf`} onPress={() => void run(path, "pdf")} />
      </View>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Reports</Text>
        <Muted>Date range is optional. Use YYYY-MM-DD.</Muted>
        <Field label="From" value={from} onChangeText={setFrom} placeholder="2026-12-01" />
        <Field label="To" value={to} onChangeText={setTo} placeholder="2026-12-31" />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {canSales ? (
          <View style={styles.card}>
            <Text style={styles.name}>Sales by territory and salesperson</Text>
            {actions("/api/reports/sales")}
          </View>
        ) : null}
        {canSales ? (
          <View style={styles.card}>
            <Text style={styles.name}>Quotation conversion</Text>
            {actions("/api/reports/quotation-conversion")}
          </View>
        ) : null}
        {canFulfillment ? (
          <View style={styles.card}>
            <Text style={styles.name}>Order fulfillment</Text>
            {actions("/api/reports/order-fulfillment")}
          </View>
        ) : null}
        {canOutstanding ? (
          <View style={styles.card}>
            <Text style={styles.name}>Outstanding payments</Text>
            {actions("/api/reports/outstanding-payments")}
          </View>
        ) : null}
        {!canSales && !canFulfillment && !canOutstanding ? <Muted>No reports are available for this role.</Muted> : null}
        {result ? (
          <View style={styles.card}>
            <Text style={styles.name}>{result.title}</Text>
            {result.url ? <Muted>{result.url}</Muted> : null}
            {result.rows?.length === 0 ? <Muted>No rows for this report.</Muted> : null}
            {result.rows?.slice(0, 40).map((row, index) => (
              <Muted key={index}>
                {Object.entries(row)
                  .map(([key, value]) => `${key}: ${value ?? ""}`)
                  .join(" · ")}
              </Muted>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 8,
  },
  name: { fontWeight: "700", color: colors.ink },
  row: { gap: 8 },
  error: { color: colors.danger },
});
