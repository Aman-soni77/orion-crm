import React, { useState } from "react";
import { Platform, ScrollView, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as DocumentPicker from "expo-document-picker";
import { apiUpload } from "../../api/client";
import { OrderRecord } from "../../api/orders";
import { Button, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "PoUpload">;

export function PoUploadScreen({ route, navigation }: Props) {
  const [poNumber, setPoNumber] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [asset, setAsset] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function pickFile() {
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
    if (result.canceled || !result.assets?.[0]) return;
    setAsset(result.assets[0]);
    setFileName(result.assets[0].name);
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("poNumber", poNumber.trim());
      if (asset) {
        if (Platform.OS === "web") {
          const blob = await fetch(asset.uri).then((response) => response.blob());
          form.append("file", blob, asset.name);
        } else {
          form.append("file", {
            uri: asset.uri,
            name: asset.name,
            type: asset.mimeType ?? "application/octet-stream",
          } as unknown as Blob);
        }
      }
      const order = await apiUpload<OrderRecord>(`/api/orders/${route.params.orderId}/po`, form);
      navigation.replace("OrderDetail", { orderId: order.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save purchase order");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Purchase order</Text>
        <Muted>Record the customer PO number and upload the PO document before verification.</Muted>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Field label="PO number" value={poNumber} onChangeText={setPoNumber} />
        <Button label={fileName ? `File: ${fileName}` : "Choose PO file"} variant="secondary" onPress={() => void pickFile()} />
        <Button label="Save purchase order" loading={saving} disabled={!poNumber.trim()} onPress={() => void submit()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
