import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

/** Haptics are fire-and-forget: a device without a vibration motor must never break an action. */
export const haptic = {
  tap() {
    if (Platform.OS === "web") return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  },
  select() {
    if (Platform.OS === "web") return;
    void Haptics.selectionAsync().catch(() => undefined);
  },
  success() {
    if (Platform.OS === "web") return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  },
  error() {
    if (Platform.OS === "web") return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
  },
};
