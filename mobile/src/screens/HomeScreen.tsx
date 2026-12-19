import React, { useEffect, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, Product } from "../api/client";
import { CatalogueImage } from "../components/CatalogueImage";
import { IndustryCard } from "../components/IndustryCard";
import { MainTabParamList } from "../navigation/types";
import { industrial as palette } from "../theme";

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

function industryLabel(name: string): string {
  return name.replace(" Ropes", "").replace(" and Safety Systems", "");
}

export function HomeScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const industryWidth = Math.min(168, Math.max(132, width * 0.38));
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [constructionTotal, setConstructionTotal] = useState<number | null>(null);

  useEffect(() => {
    api<Category[]>("/api/products/categories")
      .then((rows) => setCategories(rows.filter((row) => row.constructionCount > 0)))
      .catch(() => setCategories([]));
    api<CataloguePage>("/api/products?specOnly=true&pageSize=4")
      .then((page) => {
        setProducts(page.data.slice(0, 4));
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
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <View style={styles.headerSide} />
          <Image source={logo} style={styles.logo} resizeMode="contain" />
          <View style={[styles.headerSide, styles.headerActions]}>
            <Pressable accessibilityLabel="Search products" onPress={openProducts} style={styles.iconButton}>
              <Text style={styles.icon}>⌕</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Account"
              onPress={() => navigation.navigate("Account")}
              style={styles.iconButton}
            >
              <Text style={styles.icon}>☺</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroGlow} />
          <View style={styles.badge}>
            <Text style={styles.badgeText}>EST. 1992 · ISO 9001 CERTIFIED</Text>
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
            <Stat value={categories.length ? String(categories.length) : "—"} label="Segments served" />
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
            <IndustryCard
              id={item.id}
              slug={item.slug}
              title={industryLabel(item.name)}
              count={item.constructionCount}
              width={industryWidth}
              onPress={() => openCategory(item)}
            />
          )}
        />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Explore Products</Text>
          <Pressable onPress={openProducts}>
            <Text style={styles.viewAll}>View all →</Text>
          </Pressable>
        </View>
        <View style={styles.productList}>
          {products.map((product) => (
            <Pressable key={product.id} style={styles.productRow} onPress={() => openProduct(product)}>
              <CatalogueImage images={product.images} style={styles.productImage} />
              <View style={styles.productCopy}>
                <Text style={styles.productName}>{product.name}</Text>
                <Text style={styles.productMeta}>
                  {product.constructionCode || product.construction} · ⌀ {rangeLabel(product)}
                </Text>
              </View>
              <Text style={styles.specs}>Specs →</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.promo}>
          <Text style={styles.promoKicker}>CUSTOM REQUIREMENTS</Text>
          <Text style={styles.promoTitle}>Need a non-standard specification?</Text>
          <Text style={styles.promoCopy}>
            Our engineering team designs and manufactures wire ropes to your exact diameter, construction, and load
            requirement.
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
  screen: { flex: 1, backgroundColor: palette.background },
  scroll: { paddingBottom: 28 },
  header: {
    backgroundColor: palette.header,
    minHeight: 58,
    paddingHorizontal: 16,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerSide: { width: 76 },
  headerActions: { flexDirection: "row", justifyContent: "flex-end", gap: 2 },
  logo: { width: 124, height: 30 },
  iconButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  icon: { color: palette.white, fontSize: 18 },
  hero: {
    backgroundColor: palette.hero,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 22,
    gap: 12,
    overflow: "hidden",
  },
  heroGlow: {
    position: "absolute",
    right: -40,
    top: -30,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: palette.heroDeep,
    opacity: 0.9,
  },
  badge: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "#3A342C",
    backgroundColor: "#241C16",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: { color: palette.orangeSoft, fontSize: 11, fontWeight: "700", letterSpacing: 0.6 },
  headline: { color: palette.white, fontSize: 36, fontWeight: "800", lineHeight: 40, maxWidth: 280 },
  support: { color: "#C8C8CC", fontSize: 15, lineHeight: 22 },
  primaryButton: {
    backgroundColor: palette.orange,
    borderRadius: 12,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryLabel: { color: palette.white, fontWeight: "800", fontSize: 16 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: "#5C5C60",
    borderRadius: 12,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryLabel: { color: palette.white, fontWeight: "700", fontSize: 16 },
  stats: {
    flexDirection: "row",
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#2C2D31",
    paddingTop: 14,
  },
  stat: { flex: 1 },
  statValue: { color: palette.orange, fontSize: 22, fontWeight: "800" },
  statLabel: { color: palette.muted, fontSize: 12, marginTop: 2 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 12,
  },
  sectionTitle: { color: palette.ink, fontSize: 20, fontWeight: "800" },
  viewAll: { color: palette.orange, fontWeight: "700" },
  industryList: { paddingHorizontal: 16, gap: 12 },
  productList: { paddingHorizontal: 16, gap: 10 },
  productRow: {
    backgroundColor: palette.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  productImage: { width: 56, height: 56, borderRadius: 12, backgroundColor: "#F3F1EE" },
  productCopy: { flex: 1, gap: 4 },
  productName: { color: palette.ink, fontWeight: "800", fontSize: 16 },
  productMeta: { color: palette.mutedStrong, fontSize: 13 },
  specs: { color: palette.orange, fontWeight: "800" },
  promo: {
    margin: 16,
    marginTop: 22,
    backgroundColor: palette.heroDeep,
    borderRadius: 20,
    padding: 20,
    gap: 10,
  },
  promoKicker: { color: palette.orange, fontWeight: "800", letterSpacing: 0.8, fontSize: 12 },
  promoTitle: { color: palette.white, fontSize: 26, fontWeight: "800", lineHeight: 30 },
  promoCopy: { color: "#C8C8CC", lineHeight: 21 },
});
