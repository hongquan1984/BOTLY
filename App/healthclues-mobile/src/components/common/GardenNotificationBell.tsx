import React, { useEffect, useState } from "react";
import { DeviceEventEmitter, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Bell } from "lucide-react-native";
import { colors } from "@/theme";
import {
  GARDEN_NOTIFICATION_EVENT,
  getUnreadGardenNotificationCount,
  markGardenNotificationsRead,
} from "@/services/gardenNotifications";

type Props = {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
};

export function GardenNotificationBell({ onPress, style, compact = false }: Props) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void getUnreadGardenNotificationCount().then((next) => {
        if (active) setCount(next);
      });
    };
    refresh();
    const subscription = DeviceEventEmitter.addListener(GARDEN_NOTIFICATION_EVENT, refresh);
    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `Thông báo: ${count}` : "Thông báo"}
      onPress={() => {
        void markGardenNotificationsRead();
        onPress?.();
      }}
      style={({ pressed }) => [styles.button, compact && styles.compact, pressed && styles.pressed, style]}
    >
      <Bell size={compact ? 17 : 18} color={count > 0 ? "#FBBF24" : colors.textSecondary} />
      {count > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 9 ? "9+" : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 34,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(16, 28, 48, 0.94)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  compact: { width: 32, height: 32, borderRadius: 16, borderColor: colors.borderGold },
  pressed: { opacity: 0.72 },
  badge: {
    position: "absolute",
    top: -6,
    right: -5,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EF4444",
    borderWidth: 1,
    borderColor: "#FFF6DF",
  },
  badgeText: { color: "#FFFFFF", fontSize: 9, fontWeight: "900", lineHeight: 12 },
});
