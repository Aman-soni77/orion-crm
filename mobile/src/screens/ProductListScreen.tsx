import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../api/client";
import { Muted, Screen } from "../components/ui";
import { CatalogueStackParamList } from "../navigation/types";
import { colors, spacing } from "../theme";

type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  constructionCount: number;
};

type Props = NativeStackScreenProps<CatalogueStackParamList, "ProductList">;

export function ProductListScreen({ navigation }: Props) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Category[]>("/api/products/categories")
      .then((rows) => setCategories(rows.filter((row) => row.constructionCount > 0)))
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Categories</Text>
        </View>
        <View style={styles.card}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {!error && categories.length === 0 ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.copper} />
            </View>
          ) : null}
          {categories.map((category, index) => (
            <Pressable
              key={category.id}
              style={[styles.row, index < categories.length - 1 && styles.rowBorder]}
              onPress={() =>
                navigation.navigate("ConstructionList", {
                  categorySlug: category.slug,
                  categoryName: category.name,
                })
              }
            >
              <View style={styles.rowText}>
                <Text style={styles.name}>{category.name}</Text>
                {category.description ? <Muted>{category.description}</Muted> : null}
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: 32 },
  header: {
    backgroundColor: colors.copper,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: spacing.lg,
    paddingVertical: 18,
  },
  headerTitle: { color: "#fff", fontSize: 28, fontWeight: "800" },
  card: {
    backgroundColor: colors.card,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.line,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: 16, gap: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowText: { flex: 1, gap: 4 },
  name: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  chevron: { color: colors.steel, fontSize: 28, fontWeight: "400" },
  loading: { padding: spacing.lg },
  error: { color: colors.danger, padding: spacing.md },
});
