import { useWindowDimensions } from "react-native";
import { spacing } from "../theme";

export const GUTTER = spacing.md;
export const GRID_GAP = 12;

/**
 * Column count follows the available width: two columns on a 360 dp budget phone, three on a small
 * tablet or a landscape phone, four and up on large tablets.
 */
export function gridFor(screenWidth: number, minItemWidth = 150, maxColumns = 6) {
  const usable = screenWidth - GUTTER * 2;
  const columns = Math.max(1, Math.min(maxColumns, Math.floor((usable + GRID_GAP) / (minItemWidth + GRID_GAP))));
  const itemWidth = Math.floor((usable - GRID_GAP * (columns - 1)) / columns);
  return { columns, itemWidth };
}

export function useGrid(minItemWidth = 150, maxColumns = 6) {
  const { width } = useWindowDimensions();
  return { ...gridFor(width, minItemWidth, maxColumns), screenWidth: width };
}
