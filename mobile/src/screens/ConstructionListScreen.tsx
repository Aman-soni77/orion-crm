import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api, Product } from "../api/client";
import { Muted, Screen } from "../components/ui";
import { CatalogueStackParamList } from "../navigation/types";
import { colors, spacing } from "../theme";

type Props = NativeStackScreenProps<CatalogueStackParamList, "ConstructionList">;

function rangeLabel(product: Product): string {
  if (product.diameterMinMm != null && product.diameterMaxMm != null) {
    return `${product.diameterMinMm} mm – ${product.diameterMaxMm} mm`;
  }
  return `${product.diameterMm} mm`;
}

export function ConstructionListScreen({ route, navigation }: Props) {
  const { width } = useWindowDimensions();
  const cardWidth = (width - spacing.md * 2 - 12) / 2;
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handle = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams({
        category: route.params.categorySlug,
        specOnly: "true",
        pageSize: "100",
      });
      if (query.trim()) params.set("q", query.trim());
      api<{ data: Product[] }>(`/api/products?${params.toString()}`)
        .then((result) => {
          setProducts(result.data);
          setError(null);
        })
        .catch((err: Error) => setError(err.message))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, route.params.categorySlug]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Product constructions</Text>
        <Muted>Constructions in {route.params.categoryName}.</Muted>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search constructions"
          placeholderTextColor={colors.muted}
          style={styles.search}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {loading ? <ActivityIndicator color={colors.copper} /> : null}
        <View style={styles.grid}>
          {products.map((product) => {
            const image = product.images.find((item) => item.isPrimary) ?? product.images[0];
            return (
              <Pressable
                key={product.id}
                style={[styles.card, { width: cardWidth }]}
                onPress={() => navigation.navigate("ProductDetail", { productId: product.id, productName: product.name })}
              >
                {image ? <Image source={{ uri: image.url }} style={styles.image} /> : <View style={styles.image} />}
                <Text style={styles.name}>{product.name}</Text>
                <Text style={styles.code}>{product.constructionCode || product.construction}</Text>
                <Text style={styles.range}>{rangeLabel(product)}</Text>
                <Text style={styles.action}>View details</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: "800", color: colors.ink },
  search: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
    gap: 6,
  },
  image: { width: "100%", height: 120, borderRadius: 12, backgroundColor: "#E8EEF2" },
  name: { color: colors.ink, fontWeight: "800", fontSize: 15 },
  code: { color: colors.ink, fontSize: 12 },
  range: { color: colors.steel, fontSize: 12 },
  action: { color: colors.copper, fontWeight: "700", marginTop: 4 },
  error: { color: colors.danger },
});
