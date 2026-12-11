import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api, Product, ProductFilters } from "../api/client";
import { Chip, Muted, Screen } from "../components/ui";
import { colors, spacing } from "../theme";
import { CatalogueStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<CatalogueStackParamList, "ProductList">;

export function ProductListScreen({ navigation }: Props) {
  const [query, setQuery] = useState("");
  const [segment, setSegment] = useState<string | undefined>();
  const [construction, setConstruction] = useState<string | undefined>();
  const [products, setProducts] = useState<Product[]>([]);
  const [filters, setFilters] = useState<ProductFilters | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (segment) params.set("segment", segment);
      if (construction) params.set("construction", construction);
      const suffix = params.toString() ? `?${params.toString()}` : "";
      const [list, filterOptions] = await Promise.all([
        api<{ data: Product[] }>(`/api/products${suffix}`),
        filters ? Promise.resolve(filters) : api<ProductFilters>("/api/products/filters"),
      ]);
      setProducts(list.data);
      setFilters(filterOptions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load products");
    } finally {
      setLoading(false);
    }
  }, [query, segment, construction, filters]);

  useEffect(() => {
    const handle = setTimeout(() => {
      void load();
    }, 250);
    return () => clearTimeout(handle);
  }, [load]);

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.kicker}>Orion catalogue</Text>
        <Text style={styles.heading}>Wire ropes</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name, SKU, construction, or grade"
          placeholderTextColor={colors.muted}
          style={styles.search}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="All segments" selected={!segment} onPress={() => setSegment(undefined)} />
          {(filters?.segments ?? []).map((item) => (
            <Chip key={item} label={item} selected={segment === item} onPress={() => setSegment(item)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="All constructions" selected={!construction} onPress={() => setConstruction(undefined)} />
          {(filters?.constructions ?? []).map((item) => (
            <Chip key={item} label={item} selected={construction === item} onPress={() => setConstruction(item)} />
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 32 }} color={colors.navy} />
      ) : error ? (
        <View style={styles.state}>
          <Text style={styles.error}>{error}</Text>
          <Pressable onPress={() => void load()}>
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Muted>No products match these filters.</Muted>}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              accessibilityRole="button"
              accessibilityLabel={item.name}
              onPress={() => navigation.navigate("ProductDetail", { productId: item.id, productName: item.name })}
            >
              {item.images[0] ? <Image source={{ uri: item.images[0].url }} style={styles.image} /> : <View style={styles.image} />}
              <View style={styles.cardBody}>
                <Text style={styles.name}>{item.name}</Text>
                <Muted>
                  {item.sku} · {item.diameterMm} mm · {item.construction}
                </Muted>
                <Text style={styles.meta}>
                  {item.segment} · {item.coating} · Grade {item.grade}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: spacing.sm },
  kicker: { color: colors.copper, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase", fontSize: 12 },
  heading: { fontSize: 28, fontWeight: "700", color: colors.ink },
  search: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.ink,
  },
  chips: { gap: 8, paddingVertical: 2 },
  list: { padding: spacing.md, gap: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 12,
  },
  image: { width: "100%", height: 140, backgroundColor: "#E4E9EC" },
  cardBody: { padding: spacing.md, gap: 4 },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink },
  meta: { fontSize: 13, color: colors.steel },
  state: { padding: spacing.lg, gap: 8 },
  error: { color: colors.danger },
  retry: { color: colors.navy, fontWeight: "700" },
});
