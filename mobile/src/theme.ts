import { Platform, TextStyle, ViewStyle } from "react-native";

/**
 * Orion design system.
 *
 * Graphite surfaces carry the brand, orange is reserved for the one action or value that matters
 * on a screen, and steel blues are used for secondary data. Screens built before the redesign read
 * `colors` and `industrial`; new work should prefer `palette`, `type`, `shadow`, `radius`, and `motion`.
 */
export const palette = {
  graphite950: "#0B0C0E",
  graphite900: "#121316",
  graphite850: "#17181B",
  graphite800: "#1D1E21",
  graphite700: "#2A2C31",
  graphite600: "#3A3D44",
  steel500: "#6B7280",
  steel400: "#8E9199",
  steel300: "#B9BCC3",
  steel200: "#DADCE0",
  steel100: "#ECEDEF",
  paper: "#F6F5F2",
  surface: "#FFFFFF",
  ink: "#17181B",
  inkSoft: "#4A4D55",
  orange600: "#D4661D",
  orange500: "#E8792F",
  orange400: "#F2A868",
  orange100: "#FCEBDD",
  blue500: "#4F7EA8",
  blue100: "#E3ECF5",
  success600: "#15803D",
  success100: "#DCF2E3",
  warning600: "#B45309",
  warning100: "#FDF0D8",
  danger600: "#C2410C",
  danger100: "#FBE4DA",
  white: "#FFFFFF",
};

export const gradients = {
  hero: [palette.graphite800, palette.graphite900, palette.graphite950] as const,
  card: [palette.graphite700, palette.graphite850] as const,
  accent: [palette.orange400, palette.orange500, palette.orange600] as const,
  shimmer: ["rgba(255,255,255,0)", "rgba(255,255,255,0.55)", "rgba(255,255,255,0)"] as const,
  shimmerDark: ["rgba(255,255,255,0)", "rgba(255,255,255,0.08)", "rgba(255,255,255,0)"] as const,
};

export const spacing = {
  xxs: 4,
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 44,
};

export const radius = {
  xs: 8,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

const tight = Platform.select({ ios: -0.4, default: -0.2 });

export const type = {
  display: { fontSize: 34, lineHeight: 38, fontWeight: "800", letterSpacing: tight } as TextStyle,
  title: { fontSize: 24, lineHeight: 29, fontWeight: "800", letterSpacing: tight } as TextStyle,
  heading: { fontSize: 19, lineHeight: 24, fontWeight: "800" } as TextStyle,
  subheading: { fontSize: 16, lineHeight: 21, fontWeight: "700" } as TextStyle,
  body: { fontSize: 15, lineHeight: 22, fontWeight: "400" } as TextStyle,
  label: { fontSize: 13, lineHeight: 17, fontWeight: "600" } as TextStyle,
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" } as TextStyle,
  overline: { fontSize: 11, lineHeight: 14, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase" } as TextStyle,
  metric: { fontSize: 28, lineHeight: 32, fontWeight: "800", letterSpacing: tight } as TextStyle,
};

/** Android elevation is kept low: large elevations are expensive to composite on budget devices. */
export const shadow = {
  sm: {
    shadowColor: palette.graphite950,
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  } as ViewStyle,
  md: {
    shadowColor: palette.graphite950,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  } as ViewStyle,
  lg: {
    shadowColor: palette.graphite950,
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  } as ViewStyle,
  glow: {
    shadowColor: palette.orange500,
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  } as ViewStyle,
};

export const motion = {
  stagger: 70,
  enter: 420,
  fast: 160,
  pressScale: 0.96,
  countUp: 900,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
};

/** Legacy tokens used by screens that have not been moved to the new design system yet. */
export const colors = {
  ink: palette.ink,
  steel: palette.steel500,
  muted: palette.steel500,
  line: palette.steel200,
  paper: palette.paper,
  card: palette.surface,
  /** Primary graphite. Kept as `navy` so existing screens pick up the theme. */
  navy: palette.graphite850,
  /** Accent orange. Kept as `copper` so existing screens pick up the theme. */
  copper: palette.orange500,
  danger: "#DC2626",
  success: "#16A34A",
  warning: "#F59E0B",
};

/** Industrial tokens used by the catalogue cards and the floating tab bar. */
export const industrial = {
  background: palette.paper,
  header: palette.graphite850,
  hero: palette.graphite800,
  heroDeep: "#0F1011",
  barEnd: palette.graphite900,
  shadow: "#0D0E10",
  orange: palette.orange500,
  orangeSoft: palette.orange400,
  border: "#EFEDE9",
  muted: "#9A9A9D",
  mutedStrong: "#8E8E91",
  tabInactive: "#8C8C90",
  white: palette.white,
  ink: palette.ink,
};
