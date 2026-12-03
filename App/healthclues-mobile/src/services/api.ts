/**
 * HealthClues Mobile API Client
 * Configurable for Android Emulator (10.0.2.2), Physical Device LAN IP, or Cloud Production.
 */
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const SESSION_STORAGE_KEY = "healthclues-mobile-session";

export interface MobileSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: {
    id: string;
    email?: string;
  };
}

export function resolveServiceUrl(envUrl: string | undefined, defaultPort: number): string {
  // The isolated local preview proxies auth/API through its own origin. This
  // must win over a baked HTTPS Supabase URL so browser requests stay same-
  // origin and do not fail CORS (or accidentally hit production services).
  if (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    window.location?.origin &&
    window.location.origin !== "null" &&
    (window.location.hostname === "127.0.0.1" ||
      window.location.hostname === "localhost")
  ) {
    return window.location.origin;
  }

  // If remote HTTPS, use as is
  if (envUrl && envUrl.startsWith("https://")) {
    return envUrl;
  }

  // Web environment (desktop browser or mobile web testing)
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null") {
      return window.location.origin;
    }
    if (envUrl) {
      const host = typeof window !== "undefined" && window.location?.hostname ? window.location.hostname : "localhost";
      return envUrl.replace("10.0.2.2", host).replace("127.0.0.1", host);
    }
    const host = typeof window !== "undefined" && window.location?.hostname ? window.location.hostname : "localhost";
    return `http://${host}:${defaultPort}`;
  }

  // Android emulator
  if (Platform.OS === "android") {
    if (envUrl && (envUrl.includes("localhost") || envUrl.includes("127.0.0.1"))) {
      return envUrl.replace("localhost", "10.0.2.2").replace("127.0.0.1", "10.0.2.2");
    }
    return envUrl || `http://10.0.2.2:${defaultPort}`;
  }

  // iOS simulator or default fallback
  if (envUrl) {
    return envUrl.replace("10.0.2.2", "localhost");
  }
  return `http://localhost:${defaultPort}`;
}

export function getApiBaseUrl(): string {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null") {
      return window.location.origin;
    }
    return resolveServiceUrl(process.env.EXPO_PUBLIC_API_URL, 3329);
  }
  return resolveServiceUrl(process.env.EXPO_PUBLIC_API_URL, 3329);
}

export async function getStoredSession(): Promise<MobileSession | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MobileSession) : null;
  } catch {
    return null;
  }
}

export async function storeSession(session: MobileSession): Promise<void> {
  await AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export async function removeStoredSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
}

export interface ApiFetchOptions extends RequestInit {
  timeoutMs?: number;
}

const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

let refreshInFlight: Promise<MobileSession | null> | null = null;

async function refreshSessionIfNeeded(current: MobileSession | null): Promise<MobileSession | null> {
  if (!current?.refresh_token) {
    if (current) await removeStoredSession();
    return null;
  }
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const authBase = resolveServiceUrl(process.env.EXPO_PUBLIC_SUPABASE_URL, 54321).replace(/\/$/, "");
      const res = await fetch(`${authBase}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: current.refresh_token }),
      });
      if (!res.ok) {
        await removeStoredSession();
        return null;
      }
      const data = await res.json();
      const next: MobileSession = {
        access_token: data.access_token,
        refresh_token: data.refresh_token || current.refresh_token,
        expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
        user: {
          id: data.user?.id || current.user.id,
          email: data.user?.email || current.user.email,
        },
      };
      await storeSession(next);
      return next;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiFetch<T>(
  endpoint: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  let session = await getStoredSession();
  const nowSec = Math.floor(Date.now() / 1000);
  if (session && session.expires_at && session.expires_at < nowSec + 30) {
    session = (await refreshSessionIfNeeded(session)) || session;
  }

  const baseUrl = getApiBaseUrl();
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${baseUrl.replace(/\/$/, "")}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  const buildHeaders = (token?: string): Record<string, string> => {
    const h: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    };
    if (token) {
      h["Authorization"] = `Bearer ${token}`;
    }
    return h;
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? 10000);

  try {
    let response = await fetch(url, {
      ...options,
      headers: buildHeaders(session?.access_token),
      signal: controller.signal,
    });

    if (response.status === 401 && session?.refresh_token) {
      const refreshed = await refreshSessionIfNeeded(session);
      if (refreshed?.access_token) {
        response = await fetch(url, {
          ...options,
          headers: buildHeaders(refreshed.access_token),
          signal: controller.signal,
        });
      }
    }

    clearTimeout(timeoutId);

    const contentType = response.headers.get("content-type") || "";
    const rawBody = await response.text();
    const looksLikeHtml =
      contentType.includes("text/html") || /^\s*</.test(rawBody);

    let parsedJson: any = undefined;
    if (rawBody && !looksLikeHtml) {
      try {
        parsedJson = JSON.parse(rawBody);
      } catch {
        // Ignore parse failure here and handle cleanly below
      }
    }

    if (!response.ok) {
      let errorMessage = `API Error ${response.status}`;
      const errorJson: Record<string, any> =
        parsedJson && typeof parsedJson === "object" ? parsedJson : {};
      if (looksLikeHtml) {
        errorMessage =
          `Không kết nối được máy chủ API tại ${url} (HTTP ${response.status}, HTML). Hãy mở http://127.0.0.1:8081 và nhấn Ctrl+F5.`;
      } else if (errorJson.error) {
        errorMessage = errorJson.error;
      }
      const apiErr = new Error(errorMessage) as Error & {
        status?: number;
        code?: string;
        coins?: number;
      };
      apiErr.status = response.status;
      if (looksLikeHtml) apiErr.code = "html_response";
      else if (typeof errorJson.code === "string") apiErr.code = errorJson.code;
      if (typeof errorJson.coins === "number") apiErr.coins = errorJson.coins;
      throw apiErr;
    }

    if (looksLikeHtml || parsedJson === undefined) {
      const apiErr = new Error(
        `Không kết nối được máy chủ API tại ${url} (HTTP ${response.status}, HTML). Hãy mở http://127.0.0.1:8081 và nhấn Ctrl+F5.`
      ) as Error & { status?: number; code?: string };
      apiErr.status = 502;
      apiErr.code = "html_response";
      throw apiErr;
    }

    return parsedJson as T;
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error.name === "AbortError") {
      throw new Error("Yêu cầu mạng quá hạn (Network timeout). Vui lòng thử lại.");
    }
    throw error;
  }
}
