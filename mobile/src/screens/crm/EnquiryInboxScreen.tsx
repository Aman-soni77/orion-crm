import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { EnquiryRecord } from "../../api/crm";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "EnquiryInbox">;

export function EnquiryInboxScreen({ navigation }: Props) {
  const [rows, setRows] = useState<EnquiryRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      api<EnquiryRecord[]>("/api/enquiries")
        .then((data) => {
          if (active) setRows(data);
        })
        .catch((err: Error) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  return (
    <Screen>
      {loading ? <ActivityIndicator color={colors.navy} style={{ marginTop: 24 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!loading ? <Muted>No enquiries.</Muted> : undefined}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.enquiryNumber}</Text>
            <Muted>
              {item.status} · {item.customer?.companyName ?? item.guest?.company ?? item.guest?.name ?? "Guest"}
            </Muted>
            <Text style={styles.body}>{item.message}</Text>
            {item.status !== "CONVERTED" ? (
              <Button
                label="Convert to lead"
                onPress={() =>
                  navigation.navigate("EnquiryConvert", {
                    enquiryId: item.id,
                    companyName: item.customer?.companyName ?? item.guest?.company ?? undefined,
                  })
                }
              />
            ) : (
              <Muted>Converted{item.lead ? ` · ${item.lead.leadNumber}` : ""}</Muted>
            )}
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.md },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 10,
    gap: 6,
  },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink },
  body: { color: colors.steel },
  error: { color: colors.danger, padding: spacing.md },
});
