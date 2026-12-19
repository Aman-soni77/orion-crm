import React, { useMemo, useState } from "react";
import { Image, ImageStyle, StyleProp, View } from "react-native";
import { Product } from "../api/client";
import { catalogueImageUrls } from "../catalogueImageUrls";

function resolveImageUrl(url: string): string | null {
  const marker = "/uploads/catalogue/";
  const index = url.indexOf(marker);
  if (index === -1) return url;
  const key = decodeURIComponent(url.slice(index + marker.length));
  return catalogueImageUrls[key] ?? null;
}

export function CatalogueImage({
  images,
  style,
}: {
  images: Product["images"];
  style: StyleProp<ImageStyle>;
}) {
  const candidates = useMemo(() => {
    const ordered = [...images].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
    return ordered.map((image) => resolveImageUrl(image.url)).filter((url): url is string => Boolean(url));
  }, [images]);
  const [failed, setFailed] = useState(0);
  const uri = candidates[failed];
  if (!uri) return <View style={style} />;
  return <Image source={{ uri }} style={style} onError={() => setFailed((value) => value + 1)} />;
}
