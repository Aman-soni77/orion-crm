import React, { memo, useMemo, useState } from "react";
import { StyleProp, View, ViewStyle } from "react-native";
import { Image, ImageStyle } from "expo-image";
import { Product } from "../api/client";
import { resizedImageUrl } from "../api/media";
import { catalogueImageUrls } from "../catalogueImageUrls";
import { palette } from "../theme";

function resolveImageUrl(url: string): string | null {
  const marker = "/uploads/catalogue/";
  const index = url.indexOf(marker);
  if (index === -1) return url;
  const key = decodeURIComponent(url.slice(index + marker.length));
  return catalogueImageUrls[key] ?? null;
}

export const CatalogueImage = memo(function CatalogueImage({
  images,
  style,
  width,
  priority = "normal",
  contentFit = "cover",
}: {
  images: Product["images"];
  style: StyleProp<ImageStyle>;
  /** Rendered width in dp, used to request a right-sized file. */
  width: number;
  priority?: "low" | "normal" | "high";
  contentFit?: "cover" | "contain";
}) {
  const candidates = useMemo(() => {
    const ordered = [...images].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
    const urls: string[] = [];
    for (const image of ordered) {
      const original = resolveImageUrl(image.url);
      if (!original) continue;
      const resized = resizedImageUrl(original, width);
      if (resized) urls.push(resized);
      urls.push(original);
    }
    return urls;
  }, [images, width]);
  const [failed, setFailed] = useState(0);
  const uri = candidates[failed];

  if (!uri) return <View style={[style as StyleProp<ViewStyle>, { backgroundColor: palette.steel100 }]} />;
  return (
    <Image
      source={{ uri }}
      style={[{ backgroundColor: palette.steel100 }, style]}
      contentFit={contentFit}
      cachePolicy="memory-disk"
      transition={180}
      priority={priority}
      recyclingKey={uri}
      onError={() => setFailed((value) => value + 1)}
    />
  );
});
