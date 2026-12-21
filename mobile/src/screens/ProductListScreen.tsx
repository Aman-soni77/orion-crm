import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  ListRenderItem,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useIsFocused } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import Animated, { FadeIn, FadeInDown, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Category,
  prefetchCategoryProducts,
  prefetchProduct,
  useCatalogueSearch,
  useCategories,
  useCategoryProducts,
  useFeaturedProducts,
} from "../api/catalogue";
import { ProductCard } from "../api/client";
import { IndustryCard } from "../components/IndustryCard";
import { CableMotif } from "../design/CableMotif";
import { haptic } from "../design/haptics";
import { Icon } from "../design/Icon";
import { GRID_GAP, GUTTER, gridFor } from "../design/layout";
import { PressableScale } from "../design/PressableScale";
import { ProductTile, ProductTileSkeleton } from "../design/ProductTile";
import { SectionHeader } from "../design/SectionHeader";
import { Skeleton } from "../design/Skeleton";
import { useTabBarInset } from "../navigation/FloatingTabBar";
import { CatalogueStackParamList } from "../navigation/types";
import { gradients, motion, palette, radius, spacing, type } from "../theme";

type Props = NativeStackScreenProps<CatalogueStackParamList, "ProductList">;

const ALL = "all";
const SEARCH_DEBOUNCE_MS = 250;
const ANIMATED_ITEMS = 6;

function segmentLabel(name: string) {
  return name.replace(" Ropes", "").replace(" and Safety Systems", "");
}

function useDebounced(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(handle);
  }, [delay, value]);
  return debounced;
}

export function ProductListScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const focused = useIsFocused();
  const queryClient = useQueryClient();
  const { width, height } = useWindowDimensions();
  const compact = height < 520;

  const [segment, setSegment] = useState(ALL);
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), SEARCH_DEBOUNCE_MS);
  const searching = search.length > 0;

  const categoriesQuery = useCategories();
  const featured = useFeaturedProducts();
  const segmentProducts = useCategoryProducts(segment, "", segment !== ALL);
  const results = useCatalogueSearch(search);

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const activeCategory = categories.find((category) => category.slug === segment);
  const mode: "search" | "segment" | "industries" = searching ? "search" : segment !== ALL ? "segment" : "industries";

  const usableWidth = width - insets.left - insets.right;
  const sideInsets = { paddingLeft: insets.left, paddingRight: insets.right };
  const industryGrid = gridFor(usableWidth, 150, 5);
  const productGrid = gridFor(usableWidth, 150, 6);
  const grid = mode === "industries" ? industryGrid : productGrid;

  const openCategory = useCallback(
    (category: Category) =>
      navigation.navigate("ConstructionList", { categorySlug: category.slug, categoryName: category.name }),
    [navigation],
  );
  const warmCategory = useCallback(
    (category: Category) => void prefetchCategoryProducts(queryClient, category.slug),
    [queryClient],
  );
  const openProduct = useCallback(
    (product: ProductCard) => navigation.navigate("ProductDetail", { productId: product.id, productName: product.name }),
    [navigation],
  );
  const warmProduct = useCallback((product: ProductCard) => void prefetchProduct(queryClient, product.id), [queryClient]);

  const selectSegment = useCallback(
    (slug: string) => {
      haptic.select();
      setSegment(slug);
      if (slug !== ALL) void prefetchCategoryProducts(queryClient, slug);
    },
    [queryClient],
  );

  const products = mode === "search" ? results.data : mode === "segment" ? segmentProducts.data : undefined;
  const productsPending =
    mode === "search" ? results.isPending : mode === "segment" ? segmentProducts.isPending : false;
  const listError =
    mode === "search" ? results.error : mode === "segment" ? segmentProducts.error : categoriesQuery.error;

  const renderIndustry = useCallback<ListRenderItem<Category>>(
    ({ item, index }) => {
      const card = (
        <IndustryCard
          slug={item.slug}
          title={segmentLabel(item.name)}
          count={item.constructionCount}
          width={industryGrid.itemWidth}
          height={Math.round(industryGrid.itemWidth * 1.12)}
          onPress={() => openCategory(item)}
          onPressIn={() => warmCategory(item)}
        />
      );
      if (index >= ANIMATED_ITEMS) return card;
      return <Animated.View entering={FadeInDown.delay(index * motion.stagger).duration(motion.enter)}>{card}</Animated.View>;
    },
    [industryGrid.itemWidth, openCategory, warmCategory],
  );

  const renderProduct = useCallback<ListRenderItem<ProductCard>>(
    ({ item, index }) => {
      const tile = <ProductTile product={item} width={productGrid.itemWidth} onOpen={openProduct} onWarm={warmProduct} />;
      if (index >= ANIMATED_ITEMS) return tile;
      return <Animated.View entering={FadeInDown.delay(index * 50).duration(motion.enter)}>{tile}</Animated.View>;
    },
    [openProduct, productGrid.itemWidth, warmProduct],
  );

  const header = (
    <View>
      <LinearGradient
        colors={gradients.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.4, y: 1 }}
        style={[
          styles.hero,
          { paddingTop: insets.top + (compact ? spacing.sm : spacing.md) },
          compact && styles.heroCompact,
        ]}
      >
        <CableMotif style={styles.motif} />
        {compact ? null : <Text style={styles.overline}>Orion catalogue</Text>}
        <Text style={styles.title} numberOfLines={1}>
          Wire rope constructions
        </Text>
        {compact ? null : (
          <Text style={styles.subtitle} numberOfLines={2}>
            {featured.data
              ? `${featured.data.pagination.total} certified constructions across ${categories.length} industries`
              : "Certified constructions for every lifting, hauling and mooring duty"}
          </Text>
        )}
        <View style={[styles.search, compact && styles.searchCompact]}>
          <Icon name="search" size={18} color={palette.steel300} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search name or code, e.g. 6x36"
            placeholderTextColor={palette.steel400}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search catalogue"
          />
          {query ? (
            <PressableScale accessibilityLabel="Clear search" onPress={() => setQuery("")} hitSlop={10} style={styles.clear}>
              <Text style={styles.clearText}>✕</Text>
            </PressableScale>
          ) : null}
        </View>
      </LinearGradient>

      {searching ? (
        <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)} style={styles.sectionPad}>
          <SectionHeader
            overline="Search"
            title={
              results.data
                ? `${results.data.length} ${results.data.length === 1 ? "result" : "results"} for “${search}”`
                : `Searching “${search}”`
            }
          />
        </Animated.View>
      ) : (
        <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            keyboardShouldPersistTaps="handled"
          >
            <SegmentChip label="All industries" active={segment === ALL} onPress={() => selectSegment(ALL)} />
            {categoriesQuery.isPending
              ? [0, 1, 2].map((index) => <Skeleton key={index} style={styles.chipSkeleton} />)
              : categories.map((category) => (
                  <SegmentChip
                    key={category.id}
                    label={segmentLabel(category.name)}
                    count={category.constructionCount}
                    active={segment === category.slug}
                    onPress={() => selectSegment(category.slug)}
                  />
                ))}
          </ScrollView>
          <View style={styles.sectionPad}>
            {mode === "segment" && activeCategory ? (
              <SectionHeader
                overline={`${activeCategory.constructionCount} constructions`}
                title={segmentLabel(activeCategory.name)}
                actionLabel="Open segment"
                onAction={() => openCategory(activeCategory)}
              />
            ) : (
              <SectionHeader overline="Segments" title="Browse by industry" />
            )}
          </View>
        </Animated.View>
      )}
      {listError ? <Text style={styles.error}>{listError.message}</Text> : null}
    </View>
  );

  const footerSpace = { height: tabBarInset + spacing.md };

  if (mode === "industries") {
    return (
      <View style={styles.screen}>
        {focused ? <StatusBar style="light" /> : null}
        <FlatList
          key={`industries-${grid.columns}`}
          data={categories}
          numColumns={grid.columns}
          keyExtractor={(item) => item.id}
          renderItem={renderIndustry}
          columnWrapperStyle={grid.columns > 1 ? styles.row : undefined}
          ItemSeparatorComponent={RowGap}
          ListHeaderComponent={header}
          ListFooterComponent={<View style={footerSpace} />}
          contentContainerStyle={sideInsets}
          ListEmptyComponent={
            categoriesQuery.isPending ? (
              <GridSkeleton columns={grid.columns} itemWidth={grid.itemWidth} height={grid.itemWidth * 1.12} />
            ) : undefined
          }
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          windowSize={7}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {focused ? <StatusBar style="light" /> : null}
      <FlatList
        key={`products-${grid.columns}`}
        data={products ?? []}
        numColumns={grid.columns}
        keyExtractor={(item) => item.id}
        renderItem={renderProduct}
        columnWrapperStyle={grid.columns > 1 ? styles.row : undefined}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={header}
        ListFooterComponent={<View style={footerSpace} />}
        contentContainerStyle={sideInsets}
        ListEmptyComponent={
          productsPending ? (
            <View style={styles.gridPad}>
              <View style={styles.skeletonGrid}>
                {Array.from({ length: grid.columns * 2 }, (_, index) => (
                  <ProductTileSkeleton key={index} width={grid.itemWidth} />
                ))}
              </View>
            </View>
          ) : listError ? undefined : (
            <View style={styles.empty}>
              <Icon name="search" size={28} color={palette.steel300} />
              <Text style={styles.emptyTitle}>No constructions found</Text>
              <Text style={styles.emptyCopy}>Try a construction code such as 6x19 or 8x36, or browse by industry.</Text>
            </View>
          )
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        initialNumToRender={grid.columns * 3}
        maxToRenderPerBatch={grid.columns * 2}
        windowSize={7}
        removeClippedSubviews
      />
    </View>
  );
}

const SegmentChip = memo(function SegmentChip({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count?: number;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={count != null ? `${label}, ${count} constructions` : label}
      hapticFeedback={false}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
        {label}
      </Text>
      {count != null ? (
        <View style={[styles.chipCount, active && styles.chipCountActive]}>
          <Text style={[styles.chipCountText, active && styles.chipCountTextActive]}>{count}</Text>
        </View>
      ) : null}
    </PressableScale>
  );
});

function GridSkeleton({ columns, itemWidth, height }: { columns: number; itemWidth: number; height: number }) {
  return (
    <View style={styles.gridPad}>
      <View style={styles.skeletonGrid}>
        {Array.from({ length: columns * 2 }, (_, index) => (
          <Skeleton key={index} style={{ width: itemWidth, height, borderRadius: radius.lg }} />
        ))}
      </View>
    </View>
  );
}

function RowGap() {
  return <View style={styles.rowGap} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.paper },
  hero: {
    paddingHorizontal: GUTTER + 4,
    paddingBottom: spacing.lg,
    gap: spacing.xs,
    overflow: "hidden",
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroCompact: { paddingBottom: spacing.sm },
  searchCompact: { marginTop: spacing.xs, minHeight: 42 },
  motif: { position: "absolute", left: -30, right: -30, bottom: -36, height: 130, opacity: 0.5 },
  overline: { ...type.overline, color: palette.orange400 },
  title: { ...type.title, color: palette.white },
  subtitle: { ...type.body, color: palette.steel300 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md - 2,
    minHeight: 50,
    borderRadius: radius.md,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.16)",
  },
  searchInput: { flex: 1, ...type.body, color: palette.white, paddingVertical: spacing.sm },
  clear: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  clearText: { color: palette.white, fontSize: 12, fontWeight: "800" },

  chips: { paddingHorizontal: GUTTER, paddingTop: spacing.md, paddingBottom: spacing.xs, gap: spacing.xs },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.pill,
    backgroundColor: palette.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
  },
  chipActive: { backgroundColor: palette.graphite850, borderColor: palette.graphite850 },
  chipText: { ...type.label, color: palette.ink, fontWeight: "700" },
  chipTextActive: { color: palette.white },
  chipCount: {
    minWidth: 22,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.pill,
    backgroundColor: palette.steel100,
    alignItems: "center",
  },
  chipCountActive: { backgroundColor: palette.orange500 },
  chipCountText: { ...type.caption, fontWeight: "800", color: palette.inkSoft },
  chipCountTextActive: { color: palette.white },
  chipSkeleton: { width: 110, height: 40, borderRadius: radius.pill },

  sectionPad: { paddingHorizontal: GUTTER, paddingTop: spacing.md },
  gridPad: { paddingHorizontal: GUTTER },
  row: { gap: GRID_GAP, paddingHorizontal: GUTTER },
  rowGap: { height: GRID_GAP },
  skeletonGrid: { flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP },
  empty: { alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.xl, paddingTop: spacing.xl },
  emptyTitle: { ...type.subheading, color: palette.ink },
  emptyCopy: { ...type.body, color: palette.steel500, textAlign: "center" },
  error: { ...type.label, color: palette.danger600, paddingHorizontal: GUTTER, paddingBottom: spacing.sm },
});
