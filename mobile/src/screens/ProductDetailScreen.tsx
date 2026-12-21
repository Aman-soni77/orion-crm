import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useProduct } from "../api/catalogue";
import { Product } from "../api/client";
import { CatalogueImage } from "../components/CatalogueImage";
import { Skeleton } from "../design/Skeleton";
import { useTabBarInset } from "../navigation/FloatingTabBar";
import { Button, Muted, Screen } from "../components/ui";
import { CatalogueStackParamList } from "../navigation/types";
import { colors, spacing } from "../theme";

type Props = NativeStackScreenProps<CatalogueStackParamList, "ProductDetail">;
type Tab = "Overview" | "Specifications" | "Technical Chart" | "Applications";
const tabs: Tab[] = ["Overview", "Specifications", "Technical Chart", "Applications"];

function rangeLabel(product: Product): string {
  if (product.diameterMinMm != null && product.diameterMaxMm != null) {
    return `${product.diameterMinMm}–${product.diameterMaxMm} mm`;
  }
  return `${product.diameterMm} mm`;
}

export function ProductDetailScreen({ route, navigation }: Props) {
  const { width } = useWindowDimensions();
  const tabBarInset = useTabBarInset();
  const query = useProduct(route.params.productId);
  const product = query.data ?? null;
  const error = query.error?.message ?? null;
  const partial = query.isPlaceholderData;
  const [tab, setTab] = useState<Tab>("Overview");
  const [grade, setGrade] = useState("All");

  const grades = useMemo(() => {
    const values = product?.specColumns?.flatMap((column) => (column.grade ? [column.grade] : [])) ?? [];
    return ["All", ...new Set(values)];
  }, [product]);

  const columns = useMemo(() => {
    const all = product?.specColumns ?? [];
    if (grade === "All") return all.filter((column) => column.role !== "diameter");
    return all.filter((column) => column.role !== "diameter" && (!column.grade || column.grade === grade));
  }, [product, grade]);

  if (error) {
    return (
      <Screen style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </Screen>
    );
  }
  if (!product) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator color={colors.copper} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + 96 }]}>
        <CatalogueImage images={product.images} width={width} priority="high" style={styles.image} />
        <Text style={styles.name}>{product.name}</Text>
        <Muted>{product.constructionCode || product.construction}</Muted>
        {partial ? (
          <View style={styles.section}>
            <Skeleton style={styles.skelTabs} />
            <Skeleton style={styles.skelBlock} />
            <Skeleton style={styles.skelBlock} />
          </View>
        ) : null}
        {partial ? null : (
          <>

        <View style={styles.tabs}>
          {tabs.map((item) => (
            <Pressable key={item} onPress={() => setTab(item)} style={[styles.tab, tab === item && styles.tabActive]}>
              <Text style={[styles.tabLabel, tab === item && styles.tabLabelActive]}>{item}</Text>
            </Pressable>
          ))}
        </View>

        {tab === "Overview" ? (
          <View style={styles.section}>
            <Text style={styles.body}>{product.description}</Text>
            <View style={styles.facts}>
              <Fact label="Construction" value={product.constructionCode || product.construction} />
              <Fact label="Diameter range" value={rangeLabel(product)} />
              <Fact label="Grades" value={product.grade} />
              <Fact label="Core types" value={product.coreType} />
              <Fact label="Finish" value={product.finish} />
              <Fact label="Lay" value={product.layDirection} />
            </View>
          </View>
        ) : null}

        {tab === "Specifications" ? (
          <View style={styles.section}>
            {(product.features ?? []).map((feature) => (
              <View key={feature.title} style={styles.noteCard}>
                <Text style={styles.factLabel}>{feature.title}</Text>
                {feature.body ? <Text style={styles.body}>{feature.body}</Text> : null}
              </View>
            ))}
            {product.datasheets.map((sheet) => (
              <Button key={sheet.id} label={sheet.title} variant="secondary" onPress={() => void Linking.openURL(sheet.fileUrl)} />
            ))}
          </View>
        ) : null}

        {tab === "Technical Chart" ? (
          <View style={styles.section}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gradeRow}>
              {grades.map((item) => (
                <Pressable key={item} onPress={() => setGrade(item)} style={[styles.grade, grade === item && styles.gradeActive]}>
                  <Text style={[styles.gradeLabel, grade === item && styles.gradeLabelActive]}>{item === "All" ? "All grades" : item}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.tableWrap}>
              <View>
                <Text style={[styles.cell, styles.head, styles.frozen]}>Dia mm</Text>
                {(product.specRows ?? []).map((row, index) => (
                  <Text key={row.diameterMm} style={[styles.cell, styles.frozen, index % 2 === 1 && styles.alt]}>
                    {row.diameterMm}
                  </Text>
                ))}
              </View>
              <ScrollView horizontal>
                <View>
                  <View style={styles.tableRow}>
                    {columns.map((column) => (
                      <Text key={column.key} style={[styles.cell, styles.head, styles.metric]}>
                        {column.label}
                        {column.unit ? `\n${column.unit}` : ""}
                      </Text>
                    ))}
                  </View>
                  {(product.specRows ?? []).map((row, index) => (
                    <View key={row.diameterMm} style={styles.tableRow}>
                      {columns.map((column) => (
                        <Text key={column.key} style={[styles.cell, styles.metric, index % 2 === 1 && styles.alt]}>
                          {row.values[column.key] ?? "—"}
                        </Text>
                      ))}
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
            {product.specNote ? <Text style={styles.note}>{product.specNote}</Text> : null}
          </View>
        ) : null}

        {tab === "Applications" ? (
          <View style={styles.section}>
            {(product.applications ?? []).map((item) => (
              <View key={item.title} style={styles.noteCard}>
                <Text style={styles.factLabel}>{item.title}</Text>
                {item.body ? <Muted>{item.body}</Muted> : null}
              </View>
            ))}
          </View>
        ) : null}
          </>
        )}
      </ScrollView>
      <View style={[styles.footer, { bottom: tabBarInset }]}>
        <Button
          label="Request quotation"
          onPress={() => navigation.navigate("EnquiryForm", { productId: product.id, productName: product.name })}
        />
      </View>
    </Screen>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 120 },
  image: { width: "100%", height: 220, borderRadius: 16, backgroundColor: "#E8EEF2" },
  name: { fontSize: 28, fontWeight: "800", color: colors.ink },
  body: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tab: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  tabActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  tabLabel: { color: colors.ink, fontWeight: "700", fontSize: 12 },
  tabLabelActive: { color: "#fff" },
  section: { gap: spacing.sm },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  fact: { width: "47%", backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 10 },
  factLabel: { color: colors.steel, fontSize: 12, fontWeight: "700" },
  factValue: { color: colors.ink, fontWeight: "700", marginTop: 4 },
  noteCard: { backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 4 },
  gradeRow: { gap: 8 },
  grade: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  gradeActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  gradeLabel: { color: colors.ink, fontWeight: "700" },
  gradeLabelActive: { color: "#fff" },
  tableWrap: { flexDirection: "row", borderWidth: 1, borderColor: colors.line, borderRadius: 12, overflow: "hidden" },
  tableRow: { flexDirection: "row" },
  cell: { paddingHorizontal: 10, paddingVertical: 10, color: colors.ink, fontVariant: ["tabular-nums"] },
  head: { backgroundColor: "#E8EEF2", fontWeight: "800", color: colors.ink },
  frozen: { width: 72, backgroundColor: colors.card },
  metric: { width: 110 },
  alt: { backgroundColor: "#F8FAFC" },
  note: { color: colors.steel, fontSize: 13, lineHeight: 18 },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.md,
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  error: { color: colors.danger },
  skelTabs: { height: 34, width: "80%", borderRadius: 999 },
  skelBlock: { height: 72, width: "100%" },
});
