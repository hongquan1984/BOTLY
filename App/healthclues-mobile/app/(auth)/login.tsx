import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Mail, Lock, Sparkles, ShieldCheck, KeyRound, CheckCircle2 } from "lucide-react-native";
import { colors, typography, spacing, radius } from "@/theme";
import { useLocale } from "@/localization";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  signInWithEmailPassword,
  sendMagicLink,
  sendPasswordReset,
  updatePasswordWithToken,
  consumeWebAuthHash,
} from "@/services/auth";
import { getStoredSession } from "@/services/api";

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ recovery?: string }>();
  const { strings } = useLocale();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [resetSentMsg, setResetSentMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Recovery flow states
  const [isRecoveryMode, setIsRecoveryMode] = useState(params.recovery === "1");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recoveryToken, setRecoveryToken] = useState<string | null>(null);
  const [updateSuccess, setUpdateSuccess] = useState(false);

  // Check for incoming Web auth hash (#access_token=...&type=recovery|magiclink)
  useEffect(() => {
    if (params.recovery === "1") {
      setIsRecoveryMode(true);
    }

    if (
      Platform.OS === "web" &&
      typeof window !== "undefined" &&
      window.location?.hash?.includes("access_token=")
    ) {
      (async () => {
        try {
          const result = await consumeWebAuthHash();
          if (result?.type === "recovery") {
            setIsRecoveryMode(true);
            setRecoveryToken(result.session.access_token);
          } else if (result?.session?.access_token) {
            const onboardingCompleted = await AsyncStorage.getItem("healthclues-onboarding-completed");
            if (onboardingCompleted !== "true") {
              router.replace("/(onboarding)/quiz");
            } else {
              router.replace("/(game)/world");
            }
          }
        } catch {}
      })();
    }
  }, [params.recovery, router]);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError(strings.auth.validationFillAll);
      return;
    }
    setLoading(true);
    setError(null);
    setResetSentMsg(null);
    try {
      await signInWithEmailPassword(email, password);
      const onboardingCompleted = await AsyncStorage.getItem("healthclues-onboarding-completed");
      if (onboardingCompleted !== "true") {
        router.replace("/(onboarding)/quiz");
      } else {
        router.replace("/(game)/world");
      }
    } catch (err: any) {
      setError(err.message || strings.auth.invalidCredentials);
    } finally {
      setLoading(false);
    }
  };

  const handleMagicLink = async () => {
    if (!email.trim()) {
      setError(strings.auth.validationEmailRequired);
      return;
    }
    setLoading(true);
    setError(null);
    setResetSentMsg(null);
    try {
      await sendMagicLink(email);
      setMagicLinkSent(true);
    } catch (err: any) {
      setError(err.message || strings.auth.magicLinkError);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError(strings.auth.validationEmailForReset);
      return;
    }
    setLoading(true);
    setError(null);
    setMagicLinkSent(false);
    try {
      await sendPasswordReset(email);
      setResetSentMsg(strings.auth.resetSent.replace("{email}", email.trim()));
    } catch (err: any) {
      setError(err.message || strings.auth.resetError);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      setError(strings.auth.validationPasswordMin6);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(strings.auth.validationPasswordMatch);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const token = recoveryToken || (await getStoredSession())?.access_token;
      if (!token) {
        throw new Error(strings.auth.validationNoSession);
      }

      await updatePasswordWithToken(token, newPassword);
      setUpdateSuccess(true);

      setTimeout(async () => {
        const onboardingCompleted = await AsyncStorage.getItem("healthclues-onboarding-completed");
        if (onboardingCompleted !== "true") {
          router.replace("/(onboarding)/quiz");
        } else {
              router.replace("/(game)/world");
        }
      }, 1500);
    } catch (err: any) {
      setError(err.message || strings.auth.updateError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand Header */}
          <View style={styles.header}>
            <Image
              source={require("../../assets/icon.png")}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.title}>{strings.auth.title}</Text>
            <View style={styles.subtitleBadge}>
              <Sparkles size={14} color={colors.gold} />
              <Text style={styles.subtitle}>
                {isRecoveryMode ? strings.auth.resetPasswordSubtitle : strings.auth.subtitle}
              </Text>
            </View>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {magicLinkSent && (
              <View style={styles.successBox}>
                <ShieldCheck size={18} color={colors.emeraldLight} />
                <Text style={styles.successText}>
                  {strings.auth.magicLinkSent.replace("{email}", email)}
                </Text>
              </View>
            )}

            {resetSentMsg && (
              <View style={styles.successBox}>
                <ShieldCheck size={18} color={colors.emeraldLight} />
                <Text style={styles.successText}>{resetSentMsg}</Text>
              </View>
            )}

            {updateSuccess && (
              <View style={styles.successBox}>
                <CheckCircle2 size={18} color={colors.emeraldLight} />
                <Text style={styles.successText}>
                  {strings.auth.updateSuccess}
                </Text>
              </View>
            )}

            {isRecoveryMode ? (
              /* --- PASSWORD RECOVERY FORM --- */
              <View>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{strings.auth.newPasswordLabel}</Text>
                  <View style={styles.inputWrapper}>
                    <KeyRound size={18} color={colors.textSecondary} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder={strings.auth.newPasswordPlaceholder}
                      placeholderTextColor={colors.textMuted}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      secureTextEntry
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{strings.auth.confirmNewPasswordLabel}</Text>
                  <View style={styles.inputWrapper}>
                    <Lock size={18} color={colors.textSecondary} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder={strings.auth.confirmPasswordPlaceholder}
                      placeholderTextColor={colors.textMuted}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      secureTextEntry
                    />
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.btnPrimary, loading && styles.btnDisabled]}
                  onPress={handleUpdatePassword}
                  disabled={loading || updateSuccess}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.btnPrimaryText}>{strings.auth.saveNewPassword}</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.btnSecondary}
                  onPress={() => {
                    setIsRecoveryMode(false);
                    setError(null);
                  }}
                  disabled={loading}
                >
                  <Text style={styles.btnSecondaryText}>{strings.auth.backToLogin}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* --- STANDARD LOGIN FORM --- */
              <View>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Email</Text>
                  <View style={styles.inputWrapper}>
                    <Mail size={18} color={colors.textSecondary} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder={strings.auth.emailPlaceholder}
                      placeholderTextColor={colors.textMuted}
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <View style={styles.passwordLabelRow}>
                    <Text style={styles.inputLabel}>{strings.auth.passwordLabel}</Text>
                    <TouchableOpacity
                      onPress={handleForgotPassword}
                      disabled={loading}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.forgotPasswordText}>{strings.auth.forgotPassword}</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.inputWrapper}>
                    <Lock size={18} color={colors.textSecondary} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder={strings.auth.passwordPlaceholder}
                      placeholderTextColor={colors.textMuted}
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry
                    />
                  </View>
                </View>

                {/* Login Action Button */}
                <TouchableOpacity
                  style={[styles.btnPrimary, loading && styles.btnDisabled]}
                  onPress={handleLogin}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.btnPrimaryText}>{strings.auth.loginBtn}</Text>
                  )}
                </TouchableOpacity>

                {/* Magic Link Option */}
                <TouchableOpacity
                  style={styles.btnSecondary}
                  onPress={handleMagicLink}
                  disabled={loading}
                >
                  <Text style={styles.btnSecondaryText}>{strings.auth.magicLinkBtn}</Text>
                </TouchableOpacity>

                {/* Quick Quiz Discovery Button */}
                <TouchableOpacity
                  style={styles.quizDiscoveryBtn}
                  onPress={() => router.push("/(onboarding)/quiz")}
                  activeOpacity={0.8}
                >
                  <Sparkles size={15} color={colors.goldLight} />
                  <Text style={styles.quizDiscoveryBtnText}>
                    {strings.auth.discoverQuiz}
                  </Text>
                </TouchableOpacity>

                {/* Instant Guest / Demo Mode Button */}
                <TouchableOpacity
                  style={[styles.btnPrimary, { backgroundColor: '#059669', marginTop: 12 }]}
                  onPress={async () => {
                    await AsyncStorage.removeItem("healthclues-explicit-logout").catch(() => {});
                    await AsyncStorage.setItem("healthclues-onboarding-completed", "true");
                    await AsyncStorage.setItem("healthclues-mobile-session", JSON.stringify({
                      access_token: "guest-token",
                      user: { id: "guest-user", email: "guest@healthclues.vn" }
                    }));
                    router.replace("/(game)/world");
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.btnPrimaryText, { fontWeight: "800" }]}>
                    {strings.auth.guestMode}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Switch to Register */}
          {!isRecoveryMode && (
            <View style={styles.footer}>
              <Text style={styles.footerText}>{strings.auth.noAccount}</Text>
              <TouchableOpacity onPress={() => router.push("/(auth)/register")}>
                <Text style={styles.footerLink}>{strings.auth.registerBtn}</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  header: {
    alignItems: "center",
    marginBottom: spacing.xxl,
  },
  logo: {
    width: 72,
    height: 72,
    marginBottom: spacing.sm,
    borderRadius: radius.xl,
  },
  title: {
    ...typography.h1,
    color: colors.textGold,
    textAlign: "center",
  },
  subtitleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: colors.borderGold,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textEmerald,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  errorBox: {
    backgroundColor: "rgba(244, 63, 94, 0.15)",
    borderWidth: 1,
    borderColor: colors.rose,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorText: {
    ...typography.caption,
    color: colors.rose,
  },
  successBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    borderWidth: 1,
    borderColor: colors.emerald,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  successText: {
    ...typography.caption,
    color: colors.emeraldLight,
    flex: 1,
  },
  inputGroup: {
    marginBottom: spacing.lg,
  },
  passwordLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  inputLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: "600",
  },
  forgotPasswordText: {
    ...typography.caption,
    color: colors.goldLight,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  inputIcon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    color: colors.textPrimary,
    paddingVertical: Platform.OS === "ios" ? 14 : 10,
    fontSize: 15,
  },
  btnPrimary: {
    backgroundColor: colors.emerald,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: spacing.sm,
    shadowColor: colors.emerald,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  btnPrimaryText: {
    ...typography.bodyBold,
    color: "#ffffff",
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnSecondary: {
    paddingVertical: spacing.md,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  btnSecondaryText: {
    ...typography.caption,
    color: colors.textSecondary,
    textDecorationLine: "underline",
  },
  quizDiscoveryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.35)",
    paddingVertical: 10,
    borderRadius: radius.lg,
    marginTop: spacing.md,
  },
  quizDiscoveryBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.goldLight,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: spacing.xl,
  },
  footerText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  footerLink: {
    ...typography.caption,
    color: colors.emeraldLight,
    fontWeight: "700",
  },
});
