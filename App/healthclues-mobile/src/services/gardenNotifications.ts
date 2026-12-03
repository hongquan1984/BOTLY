import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceEventEmitter } from "react-native";

export const GARDEN_NOTIFICATION_EVENT = "healthclues-garden-notifications-changed";
const STORAGE_KEY = "healthclues-garden-notifications-v1";

export type GardenReadyNotification = {
  id: string;
  slotId: string;
  herbId: string;
  plantedAt: string;
  createdAt: string;
  read: boolean;
};

async function readNotifications(): Promise<GardenReadyNotification[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeNotifications(items: GardenReadyNotification[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(-20)));
  DeviceEventEmitter.emit(GARDEN_NOTIFICATION_EVENT, items.filter((item) => !item.read).length);
}

export async function getUnreadGardenNotificationCount(): Promise<number> {
  const items = await readNotifications();
  return items.filter((item) => !item.read).length;
}

export async function recordGardenReadyNotifications(
  plants: Array<{ slotId: string; herbId: string; plantedAt: string }>,
): Promise<void> {
  if (plants.length === 0) return;
  const current = await readNotifications();
  const known = new Set(current.map((item) => item.id));
  const createdAt = new Date().toISOString();
  const additions = plants
    .map((plant) => ({
      ...plant,
      id: `garden-ready:${plant.slotId}:${plant.plantedAt}`,
      createdAt,
      read: false,
    }))
    .filter((item) => !known.has(item.id));
  if (additions.length > 0) await writeNotifications([...current, ...additions]);
}

export async function markGardenNotificationsRead(): Promise<void> {
  const current = await readNotifications();
  if (current.every((item) => item.read)) return;
  await writeNotifications(current.map((item) => ({ ...item, read: true })));
}
