import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

export function safeImpact(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
): void {
  if (Platform.OS === "web") return;
  try {
    void Haptics.impactAsync(style).catch(() => {});
  } catch {}
}

export function safeNotification(
  type: Haptics.NotificationFeedbackType = Haptics.NotificationFeedbackType.Success
): void {
  if (Platform.OS === "web") return;
  try {
    void Haptics.notificationAsync(type).catch(() => {});
  } catch {}
}
