import { useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import {
  MobileSession,
  apiFetch,
  getStoredSession,
  storeSession,
  removeStoredSession,
} from "../services/api";
import {
  signInWithEmailPassword,
  signUpWithEmailPassword,
  sendMagicLink,
  refreshCurrentSession,
  signOut as authSignOut,
} from "../services/auth";

export function useAuth() {
  const [session, setSession] = useState<MobileSession | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const initAuth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const stored = await getStoredSession();
      if (!stored) {
        setSession(null);
        return;
      }
      // Check expiry (renew if within 60 seconds)
      const now = Math.floor(Date.now() / 1000);
      if (stored.expires_at < now + 60) {
        const refreshed = await refreshCurrentSession();
        setSession(refreshed);
      } else {
        setSession(stored);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load auth session");
      setSession(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  const login = async (email: string, pass: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await signInWithEmailPassword(email, pass);
      setSession(res);
      return res;
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = async (email: string, pass: string) => {
    setLoading(true);
    setError(null);
    try {
      return await signUpWithEmailPassword(email, pass);
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const requestMagicLink = async (email: string) => {
    setLoading(true);
    setError(null);
    try {
      return await sendMagicLink(email);
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const clearUserScopedLocalData = async (resetOnboarding = false) => {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const checkinKeys = allKeys.filter((k) => k.startsWith("healthclues-today-checkin-"));
      const keysToRemove = [
        "@healthclues_local_goals_v1",
        "@healthclues_local_goals_dirty_v1",
        "@healthclues_local_coins_v1",
        "@healthclues_local_exp_v1",
        ...checkinKeys,
      ];
      if (resetOnboarding) {
        keysToRemove.push("healthclues-onboarding-completed", "healthclues-first-loop-step-v1");
      }
      await AsyncStorage.multiRemove(keysToRemove);
    } catch {}
  };

  const logout = async () => {
    setLoading(true);
    try {
      await AsyncStorage.setItem("healthclues-explicit-logout", "true").catch(() => {});
      await clearUserScopedLocalData(false);
      await authSignOut();
      setSession(null);
    } finally {
      setLoading(false);
    }
  };

  const deleteAccount = async () => {
    setLoading(true);
    try {
      await apiFetch("/api/healthclues/account", { method: "DELETE" }).catch(() => {});
      await Notifications.cancelAllScheduledNotificationsAsync?.().catch(() => {});
      await AsyncStorage.setItem("healthclues-explicit-logout", "true").catch(() => {});
      await clearUserScopedLocalData(true);
      await authSignOut().catch(() => {});
      await removeStoredSession().catch(() => {});
      setSession(null);
    } finally {
      setLoading(false);
    }
  };

  return {
    session,
    isAuthenticated: !!session?.access_token,
    user: session?.user ?? null,
    loading,
    error,
    login,
    register,
    requestMagicLink,
    logout,
    deleteAccount,
    refreshAuth: initAuth,
  };
}
