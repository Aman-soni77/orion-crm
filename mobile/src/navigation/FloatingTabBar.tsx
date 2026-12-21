import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { industrial } from "../theme";

export function floatingTabBarInset(bottomInset: number) {
  return 8 + 64 + Math.max(bottomInset, 22);
}

/** Bottom space a tab screen must leave so its last item can scroll clear of the floating bar. */
export function useTabBarInset() {
  return floatingTabBarInset(useSafeAreaInsets().bottom);
}

const ICONS: Record<string, (color: string) => React.ReactNode> = {
  Home: (color) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  ),
  Products: (color) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x={4} y={4} width={6.5} height={6.5} rx={1.2} stroke={color} strokeWidth={1.8} />
      <Rect x={13.5} y={4} width={6.5} height={6.5} rx={1.2} stroke={color} strokeWidth={1.8} />
      <Rect x={4} y={13.5} width={6.5} height={6.5} rx={1.2} stroke={color} strokeWidth={1.8} />
      <Rect x={13.5} y={13.5} width={6.5} height={6.5} rx={1.2} stroke={color} strokeWidth={1.8} />
    </Svg>
  ),
  Enquiries: (color) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6A2.5 2.5 0 0 1 16.5 15H11l-4 3.5V15H7.5A2.5 2.5 0 0 1 5 12.5v-6Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  ),
  Work: (color) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x={4} y={8} width={16} height={11} rx={1.5} stroke={color} strokeWidth={1.8} />
      <Path d="M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8" stroke={color} strokeWidth={1.8} />
    </Svg>
  ),
  Account: (color) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" stroke={color} strokeWidth={1.8} />
      <Path d="M5.5 19.5c1.2-3 3.5-4.5 6.5-4.5s5.3 1.5 6.5 4.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  ),
};

export function FloatingTabBar({
  state,
  descriptors,
  navigation,
  hasUnreadEnquiries,
}: BottomTabBarProps & { hasUnreadEnquiries: boolean }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 22) }]}>
      <View style={styles.bar}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id="tabBarFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={industrial.hero} />
              <Stop offset="1" stopColor={industrial.barEnd} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" rx="22" fill="url(#tabBarFill)" />
        </Svg>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const options = descriptors[route.key].options;
          const label = options.tabBarAccessibilityLabel ?? options.title ?? route.name;
          return (
            <TabItem
              key={route.key}
              label={label}
              focused={focused}
              showDot={route.name === "Enquiries" && hasUnreadEnquiries}
              icon={ICONS[route.name] ?? ICONS.Home}
              onPress={() => {
                const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

function TabItem({
  label,
  focused,
  showDot,
  icon,
  onPress,
}: {
  label: string;
  focused: boolean;
  showDot: boolean;
  icon: (color: string) => React.ReactNode;
  onPress: () => void;
}) {
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, { duration: 180 });
  }, [focused, progress]);

  const pillStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.94 + progress.value * 0.06 }],
  }));

  const activeIconStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const inactiveIconStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: focused }} onPress={onPress} style={styles.item}>
      <Animated.View style={[styles.pill, pillStyle]} />
      <View>
        <Animated.View style={inactiveIconStyle}>{icon(industrial.tabInactive)}</Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.iconLayer, activeIconStyle]}>{icon(industrial.header)}</Animated.View>
        {showDot ? <View style={styles.dot} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dock: {
    paddingHorizontal: 18,
    paddingTop: 8,
    backgroundColor: "transparent",
  },
  bar: {
    height: 64,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    shadowColor: industrial.shadow,
    shadowOpacity: 0.5,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  item: {
    minWidth: 64,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    position: "absolute",
    width: 58,
    height: 40,
    borderRadius: 16,
    backgroundColor: industrial.orange,
    shadowColor: industrial.orange,
    shadowOpacity: 0.45,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  iconLayer: {
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    top: -2,
    right: -3,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: industrial.orange,
    borderWidth: 1,
    borderColor: industrial.hero,
  },
});
