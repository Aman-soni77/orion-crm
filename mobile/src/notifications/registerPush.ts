import { Platform } from "react-native";
import { api } from "../api/client";

export async function registerPushToken() {
  if (Platform.OS === "web") return;
  try {
    const Notifications = await import("expo-notifications");
    const existing = await Notifications.getPermissionsAsync();
    const permission = existing.granted ? existing : await Notifications.requestPermissionsAsync();
    if (!permission.granted) return;
    const token = await Notifications.getExpoPushTokenAsync();
    if (!token.data) return;
    await api("/api/notifications/devices", {
      method: "POST",
      body: JSON.stringify({ token: token.data, platform: Platform.OS }),
    });
  } catch {
    // In-app notifications still work when push registration is unavailable.
  }
}
