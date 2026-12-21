import React, { memo, useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Image,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useFocusEffect, useIsFocused, useNavigation } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { floatingTabBarInset } from "../navigation/FloatingTabBar";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { useQueryClient } from "@tanstack/react-query";
import {
  Category,
  prefetchCategoryProducts,
  prefetchProduct,
  rangeLabel,
  useCategories,
  useFeaturedProducts,
} from "../api/catalogue";
import { ProductCard, SessionUser } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { CatalogueImage } from "../components/CatalogueImage";
import { IndustryCard } from "../components/IndustryCard";
import { ActionButton } from "../design/ActionButton";
import { AnimatedNumber } from "../design/AnimatedNumber";
import { CableMotif } from "../design/CableMotif";
import { haptic } from "../design/haptics";
import { Icon } from "../design/Icon";
import { PressableScale } from "../design/PressableScale";
import { QuickAction } from "../design/QuickAction";
import { RefreshRing } from "../design/RefreshRing";
import { SectionHeader } from "../design/SectionHeader";
import { Skeleton } from "../design/Skeleton";
import { StatCard, StatCardSkeleton } from "../design/StatCard";
import { gradients, motion, palette, radius, shadow, spacing, type } from "../theme";
import {
  greeting,
  HomeInsights,
  HomeNavigation,
  loadInsights,
  quickActionsFor,
  roleLabel,
} from "./home/homeModel";
import { TerritoryBars } from "./home/TerritoryBars";

const logo = require("../../assets/orion-logo.png");

/** Not returned by the API. Confirm with the business before treating this as official. */
const YEARS_IN_OPERATION = 34;
const PULL_DISTANCE = 90;
const STALE_AFTER_MS = 30_000;
const GUTTER = spacing.md;
const GRID_GAP = 12;
const PRODUCT_THUMB = 58;
const EMPTY_CATEGORIES: Category[] = [];
const EMPTY_PRODUCTS: ProductCard[] = [];

/** Phones show two cards and a peek of the third; wider screens show more instead of bigger cards. */
function carouselCardWidth(screenWidth: number) {
  const visible = screenWidth >= 900 ? 5.3 : screenWidth >= 600 ? 3.6 : 2.35;
  return Math.round((screenWidth - GUTTER - GRID_GAP * Math.floor(visible)) / visible);
}

function industryLabel(name: string): string {
  return name.replace(" Ropes", "").replace(" and Safety Systems", "");
}

function initials(firstName: string, lastName: string) {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

type InsightsState = { userId: string; data: HomeInsights | null; error: string | null; loadedAt: number };

async function fetchInsights(user: SessionUser): Promise<InsightsState> {
  try {
    return { userId: user.id, data: await loadInsights(user), error: null, loadedAt: Date.now() };
  } catch (err) {
    const error = err instanceof Error ? err.message : "Unable to load your numbers";
    return { userId: user.id, data: null, error, loadedAt: Date.now() };
  }
}

/** A failed refresh keeps the last good numbers on screen instead of replacing them with an error. */
function mergeInsights(prev: InsightsState | null, next: InsightsState): InsightsState {
  if (next.data || !prev || prev.userId !== next.userId || !prev.data) return next;
  return { ...prev, error: next.error, loadedAt: next.loadedAt };
}

const enter = (step: number) => FadeInDown.delay(step * motion.stagger).duration(motion.enter);

export function HomeScreen() {
  const navigation = useNavigation<HomeNavigation>();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuth();

  const industryWidth = carouselCardWidth(width);
  const industryHeight = Math.round(industryWidth * 1.3);
  const tileWidth = (width - GUTTER * 2 - GRID_GAP) / 2;

  const queryClient = useQueryClient();
  const categoryQuery = useCategories();
  const featuredQuery = useFeaturedProducts();
  const [insightsState, setInsightsState] = useState<InsightsState | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const scrollY = useSharedValue(0);
  const pull = useSharedValue(0);

  const categories = categoryQuery.data ?? EMPTY_CATEGORIES;
  const products = featuredQuery.data?.data ?? EMPTY_PRODUCTS;
  const constructionTotal = featuredQuery.data?.pagination.total ?? 0;
  const catalogueLoading = categoryQuery.isPending || featuredQuery.isPending;
  const current = user && insightsState?.userId === user.id ? insightsState : null;
  const insights = current?.data ?? null;
  const insightsError = current && !current.data ? current.error : null;

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchInsights(user).then((next) => {
      if (active) setInsightsState((prev) => mergeInsights(prev, next));
    });
    return () => {
      active = false;
    };
  }, [user]);

  const reloadInsights = useCallback(async () => {
    if (!user) return;
    const next = await fetchInsights(user);
    setInsightsState((prev) => mergeInsights(prev, next));
  }, [user]);

  const loadedAt = current?.loadedAt ?? 0;
  useFocusEffect(
    useCallback(() => {
      if (loadedAt && Date.now() - loadedAt > STALE_AFTER_MS) void reloadInsights();
    }, [loadedAt, reloadInsights]),
  );

  const onRefresh = useCallback(async () => {
    haptic.select();
    setRefreshing(true);
    await Promise.all([categoryQuery.refetch(), featuredQuery.refetch(), reloadInsights()]);
    setRefreshing(false);
    haptic.success();
  }, [categoryQuery, featuredQuery, reloadInsights]);

  const onRetry = useCallback(async () => {
    setRetrying(true);
    await reloadInsights();
    setRetrying(false);
  }, [reloadInsights]);

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
    pull.value = Math.min(1, Math.max(0, -event.contentOffset.y / PULL_DISTANCE));
  });

  const motifStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(scrollY.value, [-120, 0, 300], [-30, 0, 90]) },
      { scale: interpolate(scrollY.value, [-120, 0], [1.12, 1], "clamp") },
    ],
    opacity: interpolate(scrollY.value, [0, 260], [1, 0.25], "clamp"),
  }));

  const openProducts = useCallback(() => navigation.navigate("Products", { screen: "ProductList" }), [navigation]);

  const openCategory = useCallback(
    (category: Category) =>
      navigation.navigate("Products", {
        screen: "ConstructionList",
        params: { categorySlug: category.slug, categoryName: category.name },
      }),
    [navigation],
  );

  const openProduct = useCallback(
    (product: ProductCard) =>
      navigation.navigate("Products", {
        screen: "ProductDetail",
        params: { productId: product.id, productName: product.name },
      }),
    [navigation],
  );

  const warmCategory = useCallback(
    (category: Category) => void prefetchCategoryProducts(queryClient, category.slug),
    [queryClient],
  );
  const warmProduct = useCallback((product: ProductCard) => void prefetchProduct(queryClient, product.id), [queryClient]);

  const quickActions = quickActionsFor(user);
  const showInsightSkeleton = !!user && !insights && !insightsError;

  return (
    <View style={styles.screen}>
      {focused ? <StatusBar style="light" /> : null}
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: floatingTabBarInset(insets.bottom) + spacing.md }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="transparent"
            colors={[palette.orange500]}
            progressBackgroundColor={palette.graphite800}
          />
        }
      >
        <LinearGradient
          colors={gradients.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.4, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + spacing.xs }]}
        >
          <HeroGlow />
          <Animated.View style={[styles.motif, motifStyle]}>
            <CableMotif style={StyleSheet.absoluteFill} />
          </Animated.View>
          {Platform.OS !== "android" ? (
            <RefreshRing pull={pull} refreshing={refreshing} style={[styles.ring, { top: insets.top + 50 }]} />
          ) : null}

          <Animated.View entering={FadeIn.duration(motion.enter)} style={styles.topBar}>
            <Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel="Orion" />
            <View style={styles.topActions}>
              <HeaderIconButton label="Search products" icon="search" onPress={openProducts} />
              {user ? (
                <HeaderIconButton
                  label="Notifications"
                  icon="bell"
                  onPress={() => navigation.navigate("Notifications")}
                />
              ) : null}
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Account"
                onPress={() => navigation.navigate("Account")}
                style={[styles.avatar, user && styles.avatarSignedIn]}
              >
                {user ? (
                  <Text style={styles.avatarText}>{initials(user.firstName, user.lastName)}</Text>
                ) : (
                  <Icon name="user" size={18} color={palette.white} />
                )}
              </PressableScale>
            </View>
          </Animated.View>

          {user ? (
            <View style={styles.heroBody}>
              <Animated.Text entering={enter(1)} style={styles.overline}>
                {greeting()}
              </Animated.Text>
              <Animated.Text entering={enter(2)} style={styles.name} numberOfLines={1}>
                {user.firstName}
              </Animated.Text>
              <Animated.View entering={enter(3)} style={styles.roleChip}>
                <View style={styles.roleDot} />
                <Text style={styles.roleText}>{roleLabel(user.role)}</Text>
              </Animated.View>

              <Animated.View entering={enter(4)} style={styles.highlight}>
                {insights?.highlight ? (
                  <Animated.View entering={FadeIn.duration(motion.enter)}>
                    <Text style={styles.highlightLabel}>{insights.highlight.label}</Text>
                    <AnimatedNumber
                      value={insights.highlight.value}
                      format={insights.highlight.format}
                      style={styles.highlightValue}
                    />
                    <View style={styles.highlightMeta}>
                      {insights.highlight.changePercent != null ? (
                        <ChangePill percent={insights.highlight.changePercent} />
                      ) : null}
                      <Text style={styles.highlightCaption} numberOfLines={1}>
                        {insights.highlight.caption}
                      </Text>
                    </View>
                  </Animated.View>
                ) : insightsError ? (
                  <View style={styles.errorRow}>
                    <Text style={styles.errorText} numberOfLines={2}>
                      {insightsError}
                    </Text>
                    <ActionButton
                      label="Retry"
                      variant="outlineDark"
                      loading={retrying}
                      onPress={() => void onRetry()}
                      style={styles.retry}
                    />
                  </View>
                ) : (
                  <Animated.View exiting={FadeOut.duration(motion.fast)}>
                    <Skeleton dark style={styles.skelLabel} />
                    <Skeleton dark style={styles.skelValue} />
                    <Skeleton dark style={styles.skelCaption} />
                  </Animated.View>
                )}
              </Animated.View>
            </View>
          ) : (
            <View style={styles.heroBody}>
              <Animated.View entering={enter(1)} style={styles.badge}>
                <Text style={styles.badgeText}>EST. 1992 · ISO 9001 CERTIFIED</Text>
              </Animated.View>
              <Animated.Text entering={enter(2)} style={styles.headline}>
                Strength in every strand.
              </Animated.Text>
              <Animated.Text entering={enter(3)} style={styles.support}>
                Precision-engineered wire ropes, manufactured and certified for the industries that cannot afford
                failure.
              </Animated.Text>
              <Animated.View entering={enter(4)} style={styles.ctaRow}>
                <ActionButton label="Explore Products" icon="arrowRight" onPress={openProducts} />
                <ActionButton label="Request Quotation" variant="outlineDark" onPress={openProducts} />
              </Animated.View>
              <Animated.View entering={enter(5)} style={styles.heroStats}>
                <HeroStat value={YEARS_IN_OPERATION} suffix="+" label="Years experience" />
                <View style={styles.heroStatDivider} />
                <HeroStat value={constructionTotal} label="Constructions" loading={catalogueLoading} />
                <View style={styles.heroStatDivider} />
                <HeroStat value={categories.length} label="Segments served" loading={catalogueLoading} />
              </Animated.View>
            </View>
          )}
        </LinearGradient>

        <View style={styles.overlap}>
          {user ? (
            insights || showInsightSkeleton ? (
              <View style={styles.grid}>
                {insights
                  ? insights.stats.map((stat, index) => (
                      <Animated.View key={stat.key} entering={enter(index + 1)}>
                        <StatCard
                          label={stat.label}
                          value={stat.value}
                          format={stat.format}
                          icon={stat.icon}
                          tone={stat.tone}
                          hint={stat.hint}
                          onPress={stat.open ? () => stat.open?.(navigation) : undefined}
                          style={{ width: tileWidth }}
                        />
                      </Animated.View>
                    ))
                  : [0, 1, 2, 3].map((index) => (
                      <Animated.View key={index} exiting={FadeOut.duration(motion.fast)}>
                        <StatCardSkeleton style={{ width: tileWidth }} />
                      </Animated.View>
                    ))}
              </View>
            ) : null
          ) : (
            <QuickActionGrid actions={quickActions} navigation={navigation} tileWidth={tileWidth} startStep={5} />
          )}
        </View>

        {user ? (
          <View style={styles.section}>
            <Animated.View entering={enter(5)}>
              <SectionHeader overline="Shortcuts" title="Quick actions" />
            </Animated.View>
            <QuickActionGrid actions={quickActions} navigation={navigation} tileWidth={tileWidth} startStep={6} />
          </View>
        ) : null}

        {insights && insights.territories.length > 0 ? (
          <Animated.View entering={enter(7)} style={styles.section}>
            <SectionHeader
              overline={insights.highlight?.caption ?? "This period"}
              title="Revenue by territory"
              actionLabel="Reports"
              onAction={() => navigation.navigate("Dashboard")}
            />
            <TerritoryBars rows={insights.territories} />
          </Animated.View>
        ) : null}

        <View style={styles.sectionFlush}>
          <View style={styles.sectionPad}>
            <SectionHeader overline="Segments" title="Explore industries" actionLabel="View all" onAction={openProducts} />
          </View>
          {catalogueLoading ? (
            <View style={styles.industrySkeletons}>
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} style={[styles.industrySkeleton, { width: industryWidth, height: industryHeight }]} />
              ))}
            </View>
          ) : (
            <FlatList
              horizontal
              data={categories}
              keyExtractor={(item) => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.industryList}
              initialNumToRender={4}
              windowSize={3}
              renderItem={({ item, index }) => (
                <Animated.View entering={FadeInDown.delay(index * motion.stagger).duration(motion.enter)}>
                  <IndustryCard
                    slug={item.slug}
                    title={industryLabel(item.name)}
                    count={item.constructionCount}
                    width={industryWidth}
                    height={industryHeight}
                    onPress={() => openCategory(item)}
                    onPressIn={() => warmCategory(item)}
                  />
                </Animated.View>
              )}
            />
          )}
        </View>

        <View style={styles.section}>
          <SectionHeader overline="Catalogue" title="Featured constructions" actionLabel="View all" onAction={openProducts} />
          <View style={styles.productList}>
            {catalogueLoading
              ? [0, 1, 2].map((index) => <ProductRowSkeleton key={index} />)
              : products.map((product, index) => (
                  <Animated.View key={product.id} entering={enter(index)}>
                    <ProductRow product={product} onOpen={openProduct} onWarm={warmProduct} />
                  </Animated.View>
                ))}
          </View>
        </View>

        <View style={styles.section}>
          <LinearGradient
            colors={gradients.card}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.promo}
          >
            <CableMotif style={styles.promoMotif} />
            <Text style={styles.promoKicker}>CUSTOM REQUIREMENTS</Text>
            <Text style={styles.promoTitle}>Need a non-standard specification?</Text>
            <Text style={styles.promoCopy}>
              Our engineering team designs and manufactures wire ropes to your exact diameter, construction, and load
              requirement.
            </Text>
            <ActionButton label="Request Quotation" icon="arrowRight" onPress={openProducts} style={styles.promoCta} />
          </LinearGradient>
        </View>
      </Animated.ScrollView>
    </View>
  );
}

function HeroGlow() {
  return (
    <Svg style={styles.heroGlow} viewBox="0 0 100 100" pointerEvents="none">
      <Defs>
        <RadialGradient id="heroGlow" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={palette.orange500} stopOpacity="0.2" />
          <Stop offset="0.55" stopColor={palette.orange500} stopOpacity="0.06" />
          <Stop offset="1" stopColor={palette.orange500} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx="50" cy="50" r="50" fill="url(#heroGlow)" />
    </Svg>
  );
}

function HeaderIconButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: "search" | "bell";
  onPress: () => void;
}) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.iconButton}>
      <Icon name={icon} size={19} color={palette.white} />
    </PressableScale>
  );
}

function ChangePill({ percent }: { percent: number }) {
  const up = percent >= 0;
  return (
    <View style={[styles.pill, up ? styles.pillUp : styles.pillDown]}>
      <Text style={[styles.pillText, { color: up ? "#4ADE80" : "#FB923C" }]}>
        {up ? "▲" : "▼"} {Math.abs(percent).toFixed(1)}%
      </Text>
    </View>
  );
}

function HeroStat({
  value,
  label,
  suffix,
  loading = false,
}: {
  value: number;
  label: string;
  suffix?: string;
  loading?: boolean;
}) {
  return (
    <View style={styles.heroStat}>
      {loading ? (
        <Skeleton dark style={styles.heroStatSkeleton} />
      ) : (
        <View style={styles.heroStatValueRow}>
          <AnimatedNumber value={value} style={styles.heroStatValue} />
          {suffix ? <Text style={styles.heroStatValue}>{suffix}</Text> : null}
        </View>
      )}
      <Text style={styles.heroStatLabel}>{label}</Text>
    </View>
  );
}

function QuickActionGrid({
  actions,
  navigation,
  tileWidth,
  startStep,
}: {
  actions: ReturnType<typeof quickActionsFor>;
  navigation: HomeNavigation;
  tileWidth: number;
  startStep: number;
}) {
  return (
    <View style={styles.grid}>
      {actions.map((action, index) => (
        <Animated.View key={action.key} entering={enter(startStep + index)}>
          <QuickAction
            label={action.label}
            caption={action.caption}
            icon={action.icon}
            tone={action.tone}
            onPress={() => action.open(navigation)}
            style={{ width: tileWidth }}
          />
        </Animated.View>
      ))}
    </View>
  );
}

const ProductRow = memo(function ProductRow({
  product,
  onOpen,
  onWarm,
}: {
  product: ProductCard;
  onOpen: (product: ProductCard) => void;
  onWarm: (product: ProductCard) => void;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${product.name} specifications`}
      onPress={() => onOpen(product)}
      onPressIn={() => onWarm(product)}
      style={styles.productRow}
    >
      <CatalogueImage images={product.images} width={PRODUCT_THUMB} style={styles.productImage} />
      <View style={styles.productCopy}>
        <Text style={styles.productName} numberOfLines={1}>
          {product.name}
        </Text>
        <Text style={styles.productMeta} numberOfLines={1}>
          {product.constructionCode || product.construction} · ⌀ {rangeLabel(product)}
        </Text>
      </View>
      <View style={styles.productArrow}>
        <Icon name="chevronRight" size={16} color={palette.orange600} strokeWidth={2.2} />
      </View>
    </PressableScale>
  );
});

function ProductRowSkeleton() {
  return (
    <View style={styles.productRow}>
      <Skeleton style={styles.productImage} />
      <View style={styles.productCopy}>
        <Skeleton style={styles.skelLine} />
        <Skeleton style={styles.skelLineShort} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.paper },
  hero: {
    paddingHorizontal: spacing.lg - 4,
    paddingBottom: 64,
    borderBottomLeftRadius: radius.xl + 4,
    borderBottomRightRadius: radius.xl + 4,
    overflow: "hidden",
  },
  heroGlow: { position: "absolute", right: -120, top: -110, width: 340, height: 340 },
  motif: { position: "absolute", left: -20, right: -20, bottom: -30, height: 170, opacity: 0.75 },
  ring: { position: "absolute", alignSelf: "center" },

  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 52 },
  logo: { width: 116, height: 28 },
  topActions: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.12)",
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.12)",
  },
  avatarSignedIn: { backgroundColor: palette.orange500, borderColor: palette.orange400 },
  avatarText: { color: palette.white, fontWeight: "800", fontSize: 14, letterSpacing: 0.5 },

  heroBody: { paddingTop: spacing.lg, gap: spacing.sm },
  overline: { ...type.overline, color: palette.orange400 },
  name: { ...type.display, color: palette.white },
  roleChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  roleDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#4ADE80" },
  roleText: { ...type.caption, color: palette.steel300, fontWeight: "700" },

  highlight: {
    marginTop: spacing.sm,
    padding: spacing.md + 2,
    borderRadius: radius.xl,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.12)",
    minHeight: 118,
  },
  highlightLabel: { ...type.overline, color: palette.steel400 },
  highlightValue: { ...type.display, fontSize: 38, lineHeight: 44, color: palette.white, marginTop: spacing.xxs },
  highlightMeta: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xs },
  highlightCaption: { ...type.caption, color: palette.steel400, flex: 1 },
  pill: { paddingHorizontal: spacing.xs + 2, paddingVertical: 3, borderRadius: radius.pill },
  pillUp: { backgroundColor: "rgba(74,222,128,0.14)" },
  pillDown: { backgroundColor: "rgba(251,146,60,0.16)" },
  pillText: { fontSize: 12, fontWeight: "800" },
  errorRow: { gap: spacing.sm },
  errorText: { ...type.label, color: palette.steel300 },
  retry: { alignSelf: "flex-start", minHeight: 40 },
  skelLabel: { width: 90, height: 11, marginBottom: spacing.sm },
  skelValue: { width: 170, height: 34, marginBottom: spacing.sm },
  skelCaption: { width: 120, height: 11 },

  badge: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "rgba(242,168,104,0.28)",
    backgroundColor: "rgba(232,121,47,0.1)",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  badgeText: { color: palette.orange400, fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  headline: { ...type.display, fontSize: 38, lineHeight: 42, color: palette.white, maxWidth: 300 },
  support: { ...type.body, color: palette.steel300 },
  ctaRow: { gap: spacing.sm, marginTop: spacing.xs },
  heroStats: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.1)",
  },
  heroStat: { flex: 1, alignItems: "center" },
  heroStatValueRow: { flexDirection: "row", alignItems: "baseline" },
  heroStatValue: { fontSize: 24, lineHeight: 28, fontWeight: "800", color: palette.orange500 },
  heroStatLabel: { ...type.caption, color: palette.steel400, marginTop: 2 },
  heroStatSkeleton: { width: 44, height: 24, marginBottom: 4 },
  heroStatDivider: { width: StyleSheet.hairlineWidth, alignSelf: "stretch", backgroundColor: "rgba(255,255,255,0.12)" },

  overlap: { marginTop: -40, paddingHorizontal: GUTTER, zIndex: 2, elevation: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP },

  section: { paddingHorizontal: GUTTER, paddingTop: spacing.xl - 4 },
  sectionFlush: { paddingTop: spacing.xl - 4 },
  sectionPad: { paddingHorizontal: GUTTER },
  industryList: { paddingHorizontal: GUTTER, gap: GRID_GAP, paddingBottom: spacing.xs },
  industrySkeletons: { flexDirection: "row", gap: GRID_GAP, paddingHorizontal: GUTTER },
  industrySkeleton: { height: 168, borderRadius: radius.lg },

  productList: { gap: spacing.sm },
  productRow: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
    padding: spacing.sm + 2,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md - 4,
    ...shadow.sm,
  },
  productImage: { width: 58, height: 58, borderRadius: radius.md, backgroundColor: palette.steel100 },
  productCopy: { flex: 1, gap: 4 },
  productName: { ...type.subheading, color: palette.ink },
  productMeta: { ...type.caption, color: palette.steel500 },
  productArrow: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.orange100,
  },
  skelLine: { width: "70%", height: 14 },
  skelLineShort: { width: "45%", height: 11 },

  promo: {
    borderRadius: radius.xl,
    padding: spacing.lg - 2,
    gap: spacing.sm,
    overflow: "hidden",
    ...shadow.lg,
  },
  promoMotif: { position: "absolute", left: -40, right: -40, bottom: -50, height: 150, opacity: 0.45 },
  promoKicker: { ...type.overline, color: palette.orange500 },
  promoTitle: { ...type.title, fontSize: 26, lineHeight: 31, color: palette.white },
  promoCopy: { ...type.body, color: palette.steel300 },
  promoCta: { marginTop: spacing.xs },
});
