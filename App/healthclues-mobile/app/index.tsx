import React, { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet, Platform } from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getStoredSession } from "@/services/api";
import { consumeWebAuthHash } from "@/services/auth";
import { colors } from "@/theme";

const GAME_ENTRY_ROUTE = "/(game)/world" as const;

export default function IndexScreen() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        // Handle incoming Web auth hash (#access_token=...&type=recovery|magiclink|signup)
        if (
          Platform.OS === "web" &&
          typeof window !== "undefined" &&
          window.location?.hash?.includes("access_token=")
        ) {
          const authResult = await consumeWebAuthHash();
          if (!active) return;
          if (authResult?.type === "recovery") {
            router.replace("/(auth)/login?recovery=1");
            return;
          }
          if (authResult?.session?.access_token) {
            const onboardingCompleted = await AsyncStorage.getItem("healthclues-onboarding-completed");
            if (onboardingCompleted !== "true") {
              router.replace("/(onboarding)/quiz");
            } else {
              router.replace(GAME_ENTRY_ROUTE);
            }
            return;
          }
        }

        const [session, onboardingCompleted, explicitLogout] = await Promise.all([
          getStoredSession(),
          AsyncStorage.getItem("healthclues-onboarding-completed"),
          AsyncStorage.getItem("healthclues-explicit-logout"),
        ]);
        if (!active) return;

        if (explicitLogout === "true" && !session?.access_token) {
          router.replace("/(auth)/login");
          return;
        }

        // Allow instant direct access on local web preview
        if (
          Platform.OS === "web" &&
          typeof window !== "undefined" &&
          (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
        ) {
          await AsyncStorage.setItem("healthclues-onboarding-completed", "true");
          if (!session?.access_token) {
            await AsyncStorage.setItem("healthclues-mobile-session", JSON.stringify({
              access_token: "local-dev-token",
              user: { id: "dev-user", email: "tester@healthclues.vn" }
            }));
          }
          router.replace(GAME_ENTRY_ROUTE);
          return;
        }

        // If user hasn't completed quiz, ALWAYS show Quiz / Welcome Onboarding first (matching web game)
        if (onboardingCompleted !== "true") {
          router.replace("/(onboarding)/quiz");
          return;
        }

        // A completed quiz is not an account. Require an email/password session
        // before entering the persistent game so Journey, Backpack and rewards
        // cannot silently remain browser-only state.
        if (!session?.access_token) {
          router.replace("/(auth)/login");
          return;
        }

        // If quiz completed and the player is authenticated, enter RPG World
        router.replace(GAME_ENTRY_ROUTE);
      } catch {
        if (active) router.replace("/(onboarding)/quiz");
      }
    })();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.emerald} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
