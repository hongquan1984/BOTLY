import { useEffect, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type FirstLoopStep =
  | "world_shortcut"
  | "journey_intro"
  | "checkin"
  | "oracle"
  | "garden_demo"
  | "oracle_detail"
  | "xu_guide"
  | "done";

export const FIRST_LOOP_STORAGE_KEY = "healthclues-first-loop-v1";
export const FIRST_LOOP_CHANGE_EVENT = "FIRST_LOOP_CHANGE";

const VALID_STEPS: FirstLoopStep[] = [
  "world_shortcut",
  "journey_intro",
  "checkin",
  "oracle",
  "garden_demo",
  "oracle_detail",
  "xu_guide",
  "done",
];

let currentStep: FirstLoopStep = "world_shortcut";
let initialized = false;

function isValidStep(value: string | null): value is FirstLoopStep {
  return value !== null && (VALID_STEPS as string[]).includes(value);
}

export async function initFirstLoop(): Promise<FirstLoopStep> {
  try {
    const stored = await AsyncStorage.getItem(FIRST_LOOP_STORAGE_KEY);
    currentStep = isValidStep(stored) ? stored : "oracle";
  } catch {
    currentStep = "oracle";
  }
  initialized = true;
  DeviceEventEmitter.emit(FIRST_LOOP_CHANGE_EVENT, currentStep);
  return currentStep;
}

export function getFirstLoopStep(): FirstLoopStep {
  return currentStep;
}

export async function setFirstLoopStep(step: FirstLoopStep): Promise<FirstLoopStep> {
  currentStep = step;
  initialized = true;
  try {
    await AsyncStorage.setItem(FIRST_LOOP_STORAGE_KEY, step);
  } catch {
    // Keep in-memory state if AsyncStorage is unavailable.
  }
  DeviceEventEmitter.emit(FIRST_LOOP_CHANGE_EVENT, step);
  return step;
}

import { completeVillageTour } from "./villageTourService";

export async function completeFirstLoop(): Promise<FirstLoopStep> {
  await completeVillageTour().catch(() => undefined);
  return await setFirstLoopStep("done");
}

export async function resetFirstLoopToQuiz(): Promise<FirstLoopStep> {
  try {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    await Promise.all([
      AsyncStorage.removeItem("healthclues-onboarding-completed"),
      AsyncStorage.removeItem("healthclues-village-cinematic-tour-completed-v1"),
      AsyncStorage.removeItem("healthclues-interactive-spotlight-tour-v4"),
      AsyncStorage.removeItem("healthclues-post-tour-roadmap-reviewed-v1"),
      AsyncStorage.removeItem("healthclues-oracle-detail-unlocked-v1"),
      AsyncStorage.removeItem("@healthclues_guest_oracle_v1"),
      AsyncStorage.removeItem("@healthclues_local_goals_v1"),
      AsyncStorage.removeItem(`healthclues-today-checkin-${today}`),
      AsyncStorage.setItem("@healthclues_local_coins_v1", "0"),
      AsyncStorage.setItem("@healthclues_local_exp_v1", "0"),
    ]);
    DeviceEventEmitter.emit("healthclues-economy-changed", { coins: 0, exp: 0, level: 1 });
    DeviceEventEmitter.emit("healthclues-world-state-changed");
  } catch {
    // Best-effort cleanup
  }
  return await setFirstLoopStep("world_shortcut");
}

export function useFirstLoopStep(): FirstLoopStep {
  const [step, setStep] = useState<FirstLoopStep>(currentStep);

  useEffect(() => {
    let mounted = true;
    const sub = DeviceEventEmitter.addListener(
      FIRST_LOOP_CHANGE_EVENT,
      (next: FirstLoopStep) => {
        if (mounted && next) {
          setStep(next);
        }
      }
    );
    if (!initialized) {
      void initFirstLoop().then((resolved) => {
        if (mounted) setStep(resolved);
      });
    }
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return step;
}
