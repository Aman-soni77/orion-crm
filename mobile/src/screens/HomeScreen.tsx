import React, { useEffect, useState } from "react";
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, Product } from "../api/client";
import { MainTabParamList } from "../navigation/types";
import { colors, spacing } from "../theme";

type Category = {
  id: string;
  name: string;
  slug: string;
  constructionCount: number;
};

type CataloguePage = {
  data: Product[];
  pagination: { total: number };
};

const logo = require("../../assets/orion-logo.png");

/** Not returned by the API. Confirm with the business before treating this as official. */
const YEARS_IN_OPERATION = "34+";

function rangeLabel(product: Product): string {
  if (product.diameterMinMm != null && product.diameterMaxMm != null) {
    return `${product.diameterMinMm}–${product.diameterMaxMm} mm`;
  }
  return `${product.diameterMm} mm`;
}

export function HomeScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const insets = useSafeAreaInsets();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [constructionTotal, setConstructionTotal] = useState<number | null>(null);

  useEffect(() => {
    api<Category[]>("/api/products/categories")
      .then((rows) => setCategories(rows.filter((row) => row.constructionCount > 0)))
      .catch(() => setCategories([]));
    api<CataloguePage>("/api/products?specOnly=true&pageSize=4")
      .then((page) => {
        setProducts(page.data);
        setConstructionTotal(page.pagination.total);
      })
      .catch(() => setProducts([]));
  }, []);

  function openProducts() {
    navigation.navigate("Products", { screen: "ProductList" });
  }

  function openCategory(category: Category) {
    navigation.navigate("Products", {
      screen: "ConstructionList",
      params: { categorySlug: category.slug, categoryName: category.name },
    });
  }

  function openProduct(product: Product) {
    navigation.navigate("Products", {
      screen: "ProductDetail",
      params: { productId: product.id, productName: product.name },
    });
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 28 }}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <View style={styles.headerSide} />
          <Image source={logo} style={styles.logo} resizeMode="contain" />
          <View style={styles.headerSide}>
            <Pressable accessibilityLabel="Search products" onPress={openProducts} style={styles.iconButton}>
              <Text style={styles.icon}>⌕</Text>
            </Pressable>
            <Pressable accessibilityLabel="Account" onPress={() => navigation.navigate("Account")} style={styles.iconButton}>
              <Text style={styles.icon}>☺</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Est. 1992 · ISO 9001 Certified</Text>
          </View>
          <Text style={styles.headline}>Strength in every strand.</Text>
          <Text style={styles.support}>
            Precision-engineered wire ropes, manufactured and certified for the industries that cannot afford failure.
          </Text>
          <Pressable style={styles.primaryButton} onPress={openProducts}>
            <Text style={styles.primaryLabel}>Explore Products</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={openProducts}>
            <Text style={styles.secondaryLabel}>Request Quotation</Text>
          </Pressable>
          <View style={styles.stats}>
            <Stat value={YEARS_IN_OPERATION} label="Yrs experience" />
            <Stat value={constructionTotal == null ? "—" : String(constructionTotal)} label="Constructions" />
            <Stat value={categories.length ? String(categories.length) : "—"} label="Segments" />
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Explore Industries</Text>
          <Pressable onPress={openProducts}>
            <Text style={styles.viewAll}>View all →</Text>
          </Pressable>
        </View>
        <FlatList
          horizontal
          data={categories}
          keyExtractor={(item) => item.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.industryList}
          renderItem={({ item }) => (
            <Pressable style={styles.industryCard} onPress={() => openCategory(item)}>
              <Text style={styles.industryIcon}>▣</Text>
              <Text style={styles.industryName}>{item.name.replace(" Ropes", "")}</Text>
              <Text style={styles.industryCount}>{item.constructionCount} products</Text>
            </Pressable>
          )}
        />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Featured Products</Text>
          <Pressable onPress={openProducts}>
            <Text style={styles.viewAll}>View all →</Text>
          </Pressable>
        </View>
        <View style={styles.productList}>
          {products.map((product) => (
            <View key={product.id} style={styles.productRow}>
              <View style={styles.productCopy}>
                <Text style={styles.productName}>{product.name}</Text>
                <Text style={styles.productMeta}>
                  {product.constructionCode || product.construction} · ⌀ {rangeLabel(product)}
                </Text>
              </View>
              <Pressable onPress={() => openProduct(product)}>
                <Text style={styles.specs}>Specs →</Text>
              </Pressable>
            </View>
          ))}
        </View>

        <View style={styles.promo}>
          <Text style={styles.promoKicker}>Custom requirements</Text>
          <Text style={styles.promoTitle}>Need a non-standard specification?</Text>
          <Text style={styles.promoCopy}>
            The engineering team designs and manufactures wire ropes to the diameter, construction, and load you specify.
          </Text>
          <Pressable style={styles.primaryButton} onPress={openProducts}>
            <Text style={styles.primaryLabel}>Request Quotation</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: {
    backgroundColor: "#17181B",
    minHeight: 58,
    paddingHorizontal: spacing.md,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerSide: { width: 72, flexDirection: "row", justifyContent: "flex-end", gap: 4 },
  logo: { width: 116, height: 28 },
  iconButton: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  icon: { color: "#fff", fontSize: 18 },
  hero: { backgroundColor: colors.navy, padding: spacing.lg, gap: 12 },
  badge: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "#3A3D44",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { color: "#F2A868", fontSize: 11, fontWeight: "700", letterSpacing: 0.4 },
  headline: { color: "#fff", fontSize: 34, fontWeight: "800", lineHeight: 38 },
  support: { color: "#C8C8CC", fontSize: 15, lineHeight: 22 },
  primaryButton: {
    backgroundColor: colors.copper,
    borderRadius: 12,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryLabel: { color: "#fff", fontWeight: "800", fontSize: 16 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: "#E7E5E4",
    borderRadius: 12,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryLabel: { color: "#fff", fontWeight: "700", fontSize: 16 },
  stats: { flexDirection: "row", marginTop: 8 },
  stat: { flex: 1 },
  statValue: { color: "#fff", fontSize: 20, fontWeight: "800" },
  statLabel: { color: "#9A9A9D", fontSize: 12, marginTop: 2 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  viewAll: { color: colors.copper, fontWeight: "700" },
  industryList: { paddingHorizontal: spacing.md, gap: 10 },
  industryCard: {
    width: 148,
    backgroundColor: colors.navy,
    borderRadius: 16,
    padding: 14,
    gap: 8,
    minHeight: 132,
  },
  industryIcon: { color: colors.copper, fontSize: 18 },
  industryName: { color: "#fff", fontWeight: "800", fontSize: 16 },
  industryCount: { color: "#9A9A9D", fontSize: 12 },
  productList: { paddingHorizontal: spacing.md, gap: 10 },
  productRow: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EFEDE9",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  productCopy: { flex: 1, gap: 4 },
  productName: { color: colors.ink, fontWeight: "800", fontSize: 16 },
  productMeta: { color: "#8E8E91", fontSize: 13 },
  specs: { color: colors.copper, fontWeight: "800" },
  promo: {
    margin: spacing.md,
    backgroundColor: colors.navy,
    borderRadius: 18,
    padding: spacing.lg,
    gap: 10,
  },
  promoKicker: { color: colors.copper, fontWeight: "800", letterSpacing: 0.6, fontSize: 12 },
  promoTitle: { color: "#fff", fontSize: 24, fontWeight: "800" },
  promoCopy: { color: "#C8C8CC", lineHeight: 20 },
});
