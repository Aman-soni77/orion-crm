import React, { useCallback, useEffect, useState } from "react";
import { FlatList, ListRenderItem, StyleSheet, Text, TextInput, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTabBarInset } from "../navigation/FloatingTabBar";
import { prefetchProduct, useCategoryProducts } from "../api/catalogue";
import { ProductCard } from "../api/client";
import { Icon } from "../design/Icon";
import { GRID_GAP, GUTTER, useGrid } from "../design/layout";
import { ProductTile, ProductTileSkeleton } from "../design/ProductTile";
import { CatalogueStackParamList } from "../navigation/types";
import { motion, palette, radius, spacing, type } from "../theme";

type Props = NativeStackScreenProps<CatalogueStackParamList, "ConstructionList">;

const SEARCH_DEBOUNCE_MS = 250;
/** Only the first screenful animates in; rows recycled while scrolling appear immediately. */
const ANIMATED_ROWS = 3;

function useDebounced(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(handle);
  }, [delay, value]);
  return debounced;
}

export function ConstructionListScreen({ route, navigation }: Props) {
  const { categorySlug, categoryName } = route.params;
  const tabBarInset = useTabBarInset();
  const queryClient = useQueryClient();
  const { columns, itemWidth } = useGrid(150);
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), SEARCH_DEBOUNCE_MS);
  const { data, error, isPending, isFetching } = useCategoryProducts(categorySlug, search);
  const products = data ?? [];

  const openProduct = useCallback(
    (product: ProductCard) => navigation.navigate("ProductDetail", { productId: product.id, productName: product.name }),
    [navigation],
  );
  const warmProduct = useCallback((product: ProductCard) => void prefetchProduct(queryClient, product.id), [queryClient]);

  const renderItem = useCallback<ListRenderItem<ProductCard>>(
    ({ item, index }) => {
      const tile = <ProductTile product={item} width={itemWidth} onOpen={openProduct} onWarm={warmProduct} />;
      if (index >= columns * ANIMATED_ROWS) return tile;
      return <Animated.View entering={FadeInDown.delay(index * 50).duration(motion.enter)}>{tile}</Animated.View>;
    },
    [columns, itemWidth, openProduct, warmProduct],
  );

  return (
    <FlatList
      key={columns}
      data={products}
      numColumns={columns}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      columnWrapperStyle={columns > 1 ? styles.row : undefined}
      ItemSeparatorComponent={RowGap}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + spacing.md }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={columns * 3}
      maxToRenderPerBatch={columns * 2}
      windowSize={7}
      removeClippedSubviews
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.overline}>Constructions</Text>
          <Text style={styles.title} numberOfLines={2}>
            {categoryName}
          </Text>
          <View style={styles.search}>
            <Icon name="search" size={18} color={palette.steel400} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search constructions"
              placeholderTextColor={palette.steel400}
              style={styles.searchInput}
              returnKeyType="search"
            />
            {isFetching && !isPending ? <Text style={styles.searching}>…</Text> : null}
          </View>
          {error ? <Text style={styles.error}>{error.message}</Text> : null}
        </View>
      }
      ListEmptyComponent={
        isPending ? (
          <View style={styles.skeletons}>
            {Array.from({ length: columns * 2 }, (_, index) => (
              <ProductTileSkeleton key={index} width={itemWidth} />
            ))}
          </View>
        ) : error ? undefined : (
          <Text style={styles.empty}>No constructions match “{search}”.</Text>
        )
      }
    />
  );
}

function RowGap() {
  return <View style={styles.rowGap} />;
}

const styles = StyleSheet.create({
  rowGap: { height: GRID_GAP },
  content: { paddingHorizontal: GUTTER, paddingTop: spacing.sm },
  row: { gap: GRID_GAP },
  header: { gap: spacing.xs, marginBottom: spacing.md },
  overline: { ...type.overline, color: palette.orange600 },
  title: { ...type.title, color: palette.ink },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md - 2,
    backgroundColor: palette.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
    borderRadius: radius.md,
    minHeight: 48,
  },
  searchInput: { flex: 1, ...type.body, color: palette.ink, paddingVertical: spacing.sm },
  searching: { ...type.label, color: palette.steel400 },
  skeletons: { flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP },
  empty: { ...type.body, color: palette.steel500, textAlign: "center", marginTop: spacing.xl },
  error: { ...type.label, color: palette.danger600 },
});
