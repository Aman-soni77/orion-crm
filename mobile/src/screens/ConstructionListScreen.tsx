import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ListRenderItem, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useIsFocused } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import Animated, {
  Extrapolation,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { prefetchProduct, useCategories, useCategoryProducts } from "../api/catalogue";
import { ProductCard } from "../api/client";
import { industryPhotoUrl } from "../api/media";
import { IndustryIcon, industryIcon } from "../components/IndustryCard";
import { CollapsingTopBar, TOP_BAR_HEIGHT } from "../design/CollapsingTopBar";
import { Icon } from "../design/Icon";
import { GRID_GAP, GUTTER, gridFor } from "../design/layout";
import { PressableScale } from "../design/PressableScale";
import { ProductTile, ProductTileSkeleton } from "../design/ProductTile";
import { Skeleton } from "../design/Skeleton";
import { useTabBarInset } from "../navigation/FloatingTabBar";
import { CatalogueStackParamList } from "../navigation/types";
import { motion, palette, radius, shadow, spacing, type } from "../theme";

type Props = NativeStackScreenProps<CatalogueStackParamList, "ConstructionList">;

const SEARCH_DEBOUNCE_MS = 250;
/** Only the first screenful animates in; rows recycled while scrolling appear immediately. */
const ANIMATED_ROWS = 3;
/** Same size bucket as the industry cards, so the hero can paint from the image already in memory. */
const CARD_PHOTO_WIDTH = 160;
const SCRIM = ["rgba(11,12,14,0.55)", "rgba(11,12,14,0.1)", "rgba(11,12,14,0.55)", "rgba(11,12,14,0.95)"] as const;
function useDebounced(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(handle);
  }, [delay, value]);
  return debounced;
}

function diameterSpan(products: ProductCard[]) {
  let min = Infinity;
  let max = -Infinity;
  for (const product of products) {
    const low = Number(product.diameterMinMm ?? product.diameterMm);
    const high = Number(product.diameterMaxMm ?? product.diameterMm);
    if (Number.isFinite(low)) min = Math.min(min, low);
    if (Number.isFinite(high)) max = Math.max(max, high);
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  return min === max ? `${min} mm` : `${min}–${max} mm`;
}

export function ConstructionListScreen({ route, navigation }: Props) {
  const { categorySlug, categoryName } = route.params;
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const focused = useIsFocused();
  const queryClient = useQueryClient();
  const { width, height } = useWindowDimensions();
  const compact = height < 520;
  const heroHeight = Math.round(
    insets.top + (compact ? Math.max(170, height * 0.45) : Math.min(Math.max(width * 0.68, 250), 360)),
  );
  const { columns, itemWidth } = gridFor(width - insets.left - insets.right, 150);

  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), SEARCH_DEBOUNCE_MS);
  const { data, error, isPending, isFetching } = useCategoryProducts(categorySlug, search);
  const allProducts = useCategoryProducts(categorySlug, "");
  const category = useCategories().data?.find((row) => row.slug === categorySlug);
  const products = data ?? [];

  const total = category?.constructionCount ?? allProducts.data?.length;
  const span = useMemo(() => (allProducts.data ? diameterSpan(allProducts.data) : null), [allProducts.data]);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  const photoStyle = useAnimatedStyle(() => {
    const y = scrollY.value;
    return {
      transform: [
        { translateY: y < 0 ? y / 2 : y * 0.45 },
        { scale: y < 0 ? 1 + -y / heroHeight : 1 },
      ],
    };
  });
  const heroCopyStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, heroHeight * 0.55], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollY.value, [0, heroHeight], [0, -24], Extrapolation.CLAMP) }],
  }));
  const goBack = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate("ProductList");
  }, [navigation]);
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

  const heroPhoto = industryPhotoUrl(categorySlug, width);
  const cardPhoto = industryPhotoUrl(categorySlug, CARD_PHOTO_WIDTH);

  const header = (
    <View>
      <View style={[styles.hero, { height: heroHeight }]}>
        <Animated.View style={[StyleSheet.absoluteFill, photoStyle]}>
          {heroPhoto ? (
            <Image
              source={{ uri: heroPhoto }}
              placeholder={cardPhoto ? { uri: cardPhoto } : undefined}
              placeholderContentFit="cover"
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={200}
              priority="high"
            />
          ) : null}
          <LinearGradient colors={SCRIM} locations={[0, 0.35, 0.65, 1]} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <Animated.View
          style={[
            styles.heroCopy,
            { paddingLeft: GUTTER + insets.left, paddingRight: GUTTER + insets.right },
            heroCopyStyle,
          ]}
        >
          <View style={styles.overlineRow}>
            <IndustryIcon name={industryIcon(categorySlug)} color={palette.orange400} size={14} />
            <Text style={styles.overline}>Industry segment</Text>
          </View>
          <Text style={styles.heroTitle} numberOfLines={2}>
            {categoryName}
          </Text>
        </Animated.View>
      </View>

      <View style={[styles.body, { paddingLeft: GUTTER + insets.left, paddingRight: GUTTER + insets.right }]}>
        <View style={styles.stats}>
          <Stat label="Constructions" value={total != null ? String(total) : null} />
          <View style={styles.statDivider} />
          <Stat label="Diameter range" value={span} />
          <View style={styles.statDivider} />
          <Stat label="Pricing" value="On enquiry" />
        </View>
        {category?.description ? (
          <Text style={styles.description} numberOfLines={3}>
            {category.description}
          </Text>
        ) : null}
        <View style={styles.search}>
          <Icon name="search" size={18} color={palette.steel400} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={total != null ? `Search ${total} constructions` : "Search constructions"}
            placeholderTextColor={palette.steel400}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search constructions"
          />
          {isFetching && !isPending ? <Text style={styles.searching}>…</Text> : null}
          {query ? (
            <PressableScale accessibilityLabel="Clear search" onPress={() => setQuery("")} hitSlop={10} style={styles.clear}>
              <Text style={styles.clearText}>✕</Text>
            </PressableScale>
          ) : null}
        </View>
        {error ? <Text style={styles.error}>{error.message}</Text> : null}
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      {focused ? <StatusBar style="light" /> : null}
      <Animated.FlatList
        key={columns}
        data={products}
        numColumns={columns}
        keyExtractor={(item: ProductCard) => item.id}
        renderItem={renderItem}
        columnWrapperStyle={columns > 1 ? [styles.row, { paddingLeft: GUTTER + insets.left, paddingRight: GUTTER + insets.right }] : undefined}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={header}
        ListFooterComponent={<View style={{ height: tabBarInset + spacing.md }} />}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        initialNumToRender={columns * 3}
        maxToRenderPerBatch={columns * 2}
        windowSize={7}
        ListEmptyComponent={
          isPending ? (
            <View style={[styles.skeletons, { paddingLeft: GUTTER + insets.left, paddingRight: GUTTER + insets.right }]}>
              {Array.from({ length: columns * 2 }, (_, index) => (
                <ProductTileSkeleton key={index} width={itemWidth} />
              ))}
            </View>
          ) : error ? undefined : (
            <View style={styles.empty}>
              <Icon name="search" size={28} color={palette.steel300} />
              <Text style={styles.emptyTitle}>No constructions match “{search}”</Text>
              <Text style={styles.emptyCopy}>Try a construction code such as 6x19, or clear the search.</Text>
            </View>
          )
        }
      />

      <CollapsingTopBar
        scrollY={scrollY}
        fadeAt={heroHeight - insets.top - TOP_BAR_HEIGHT}
        title={categoryName}
        onBack={goBack}
      />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string | null }) {
  return (
    <View style={styles.stat}>
      {value ? (
        <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {value}
        </Text>
      ) : (
        <Skeleton style={styles.statSkeleton} />
      )}
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function RowGap() {
  return <View style={styles.rowGap} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.paper },
  hero: { overflow: "hidden", backgroundColor: palette.graphite850, justifyContent: "flex-end" },
  heroCopy: { paddingBottom: spacing.xl + spacing.sm, gap: spacing.xxs },
  overlineRow: { flexDirection: "row", alignItems: "center", gap: spacing.xxs + 2 },
  overline: { ...type.overline, color: palette.orange400 },
  heroTitle: { ...type.display, color: palette.white },

  body: { marginTop: -spacing.lg, gap: spacing.sm, marginBottom: spacing.md },
  stats: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: palette.surface,
    ...shadow.md,
  },
  stat: { flex: 1, alignItems: "center", gap: 2, paddingHorizontal: spacing.xxs },
  statValue: { ...type.subheading, color: palette.ink, fontWeight: "800" },
  statLabel: { ...type.caption, color: palette.steel500 },
  statSkeleton: { width: 56, height: 18, borderRadius: radius.xs },
  statDivider: { width: StyleSheet.hairlineWidth, alignSelf: "stretch", backgroundColor: palette.steel200 },
  description: { ...type.body, color: palette.inkSoft },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md - 2,
    backgroundColor: palette.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
    borderRadius: radius.md,
    minHeight: 48,
  },
  searchInput: { flex: 1, ...type.body, color: palette.ink, paddingVertical: spacing.sm },
  searching: { ...type.label, color: palette.steel400 },
  clear: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.steel100,
  },
  clearText: { color: palette.inkSoft, fontSize: 12, fontWeight: "800" },
  error: { ...type.label, color: palette.danger600 },

  row: { gap: GRID_GAP },
  rowGap: { height: GRID_GAP },
  skeletons: { flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP },
  empty: { alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.xl, paddingTop: spacing.lg },
  emptyTitle: { ...type.subheading, color: palette.ink, textAlign: "center" },
  emptyCopy: { ...type.body, color: palette.steel500, textAlign: "center" },

});
