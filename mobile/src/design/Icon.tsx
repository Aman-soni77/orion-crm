import React from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";

export type IconName =
  | "search"
  | "user"
  | "bell"
  | "arrowRight"
  | "chevronRight"
  | "chevronLeft"
  | "trend"
  | "box"
  | "target"
  | "document"
  | "chat"
  | "users"
  | "invoice"
  | "truck"
  | "factory"
  | "pin"
  | "plus"
  | "chart"
  | "check"
  | "clock"
  | "layers"
  | "settings";

/** Line icons on a 24px grid, stroked so they stay crisp at any density. */
export function Icon({
  name,
  size = 20,
  color = "#17181B",
  strokeWidth = 1.9,
}: {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {renderGlyph(name, common, color)}
    </Svg>
  );
}

function renderGlyph(
  name: IconName,
  p: { stroke: string; strokeWidth: number; strokeLinecap: "round"; strokeLinejoin: "round"; fill: string },
  color: string,
) {
  switch (name) {
    case "search":
      return (
        <>
          <Circle cx="11" cy="11" r="6.5" {...p} />
          <Path d="M16 16l4.5 4.5" {...p} />
        </>
      );
    case "user":
      return (
        <>
          <Circle cx="12" cy="8.5" r="3.8" {...p} />
          <Path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4" {...p} />
        </>
      );
    case "bell":
      return (
        <>
          <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15L6 16.5z" {...p} />
          <Path d="M10 20.5a2.2 2.2 0 0 0 4 0" {...p} />
        </>
      );
    case "arrowRight":
      return <Path d="M5 12h14M13 6l6 6-6 6" {...p} />;
    case "chevronRight":
      return <Path d="M9.5 6l6 6-6 6" {...p} />;
    case "chevronLeft":
      return <Path d="M14.5 6l-6 6 6 6" {...p} />;
    case "trend":
      return (
        <>
          <Path d="M3.5 16.5l5.5-5.5 4 4 7.5-7.5" {...p} />
          <Path d="M15 7.5h5.5V13" {...p} />
        </>
      );
    case "box":
      return (
        <>
          <Path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" {...p} />
          <Path d="M4 7.5l8 4.5 8-4.5M12 12v9" {...p} />
        </>
      );
    case "target":
      return (
        <>
          <Circle cx="12" cy="12" r="8" {...p} />
          <Circle cx="12" cy="12" r="4.3" {...p} />
          <Circle cx="12" cy="12" r="1" fill={color} stroke="none" />
        </>
      );
    case "document":
      return (
        <>
          <Path d="M7 3h7l5 5v13H7z" {...p} />
          <Path d="M14 3v5h5M10 13h6M10 17h6" {...p} />
        </>
      );
    case "chat":
      return <Path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5z" {...p} />;
    case "users":
      return (
        <>
          <Circle cx="9" cy="9" r="3.4" {...p} />
          <Path d="M3 19.5c.9-3 3.2-4.6 6-4.6s5.1 1.6 6 4.6" {...p} />
          <Path d="M15.5 5.8a3.4 3.4 0 0 1 0 6.4M17.5 14.9c1.8.6 3 2.1 3.5 4.6" {...p} />
        </>
      );
    case "invoice":
      return (
        <>
          <Path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" {...p} />
          <Path d="M9 8h6M9 12h6M9 16h3" {...p} />
        </>
      );
    case "truck":
      return (
        <>
          <Path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3.2v2.8h-7" {...p} />
          <Circle cx="7" cy="17.5" r="1.8" {...p} />
          <Circle cx="17" cy="17.5" r="1.8" {...p} />
        </>
      );
    case "factory":
      return (
        <>
          <Path d="M3 20.5V10l5 3V10l5 3V10l5 3V5h3v15.5z" {...p} />
          <Path d="M7 17h2M12 17h2" {...p} />
        </>
      );
    case "pin":
      return (
        <>
          <Path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" {...p} />
          <Circle cx="12" cy="10" r="2.4" {...p} />
        </>
      );
    case "plus":
      return <Path d="M12 5v14M5 12h14" {...p} />;
    case "chart":
      return (
        <>
          <Path d="M4 20.5h16" {...p} />
          <Rect x="5.5" y="11" width="3" height="6.5" rx="1" {...p} />
          <Rect x="10.5" y="6.5" width="3" height="11" rx="1" {...p} />
          <Rect x="15.5" y="13" width="3" height="4.5" rx="1" {...p} />
        </>
      );
    case "check":
      return <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} />;
    case "clock":
      return (
        <>
          <Circle cx="12" cy="12" r="8" {...p} />
          <Path d="M12 7.5V12l3 2" {...p} />
        </>
      );
    case "layers":
      return (
        <>
          <Path d="M12 3.5l8.5 4.5-8.5 4.5L3.5 8z" {...p} />
          <Path d="M3.5 12.5l8.5 4.5 8.5-4.5M3.5 16.5l8.5 4.5 8.5-4.5" {...p} />
        </>
      );
    case "settings":
      return (
        <>
          <Circle cx="12" cy="12" r="3" {...p} />
          <Path d="M12 3.5v2.2M12 18.3v2.2M4.8 7.2l1.9 1.1M17.3 15.7l1.9 1.1M4.8 16.8l1.9-1.1M17.3 8.3l1.9-1.1" {...p} />
        </>
      );
  }
}
