import {
  MobileSession,
  getStoredSession,
  storeSession,
  removeStoredSession,
  resolveServiceUrl,
} from "./api";

export function getSupabaseUrl(): string {
  return resolveServiceUrl(process.env.EXPO_PUBLIC_SUPABASE_URL, 54321);
}

const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

function authHeaders() {
  return {
    apikey: SUPABASE_ANON_KEY,
    "Content-Type": "application/json",
  };
}

export async function signInWithEmailPassword(
  email: string,
  pass: string
): Promise<MobileSession> {
  const cleanEmail = email.trim().toLowerCase();

  // Every player session must be issued by Supabase Auth.
  try {
    const url = `${getSupabaseUrl().replace(/\/$/, "")}/auth/v1/token?grant_type=password`;
    const response = await fetch(url, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ email: cleanEmail, password: pass }),
    });

    if (!response.ok) {
      let message = "Đăng nhập thất bại";
      try { const err = await response.json(); message = err.error_description || err.msg || err.error || message; } catch {}
      throw new Error(message);
    }
    const data = await response.json();
    const session: MobileSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
      user: { id: data.user.id, email: data.user.email },
    };
    await storeSession(session);
    return session;
  } catch (err) { throw err; }
}

export async function signUpWithEmailPassword(
  email: string,
  pass: string
): Promise<{ user: any; needsEmailConfirmation: boolean }> {
  const url = `${getSupabaseUrl().replace(/\/$/, "")}/auth/v1/signup`;
  const response = await fetch(url, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ email: email.trim().toLowerCase(), password: pass }),
  });

  if (!response.ok) {
    let message = "Đăng ký tài khoản thất bại";
    try {
      const err = await response.json();
      message = err.error_description || err.msg || err.error || message;
    } catch {}
    throw new Error(message);
  }

  const data = await response.json();
  return {
    user: data.user || data,
    needsEmailConfirmation: !data.access_token,
  };
}

export async function sendMagicLink(email: string): Promise<boolean> {
  const url = `${getSupabaseUrl().replace(/\/$/, "")}/auth/v1/otp`;
  const response = await fetch(url, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      create_user: true,
    }),
  });

  if (!response.ok) {
    let message = "Không thể gửi liên kết đăng nhập";
    try {
      const err = await response.json();
      message = err.error_description || err.msg || err.error || message;
    } catch {}
    throw new Error(message);
  }

  return true;
}

export async function refreshCurrentSession(): Promise<MobileSession | null> {
  const current = await getStoredSession();
  if (!current?.refresh_token) {
    await removeStoredSession();
    return null;
  }

  const url = `${getSupabaseUrl().replace(/\/$/, "")}/auth/v1/token?grant_type=refresh_token`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ refresh_token: current.refresh_token }),
    });

    if (!response.ok) {
      await removeStoredSession();
      return null;
    }

    const data = await response.json();
    const refreshed: MobileSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
      user: {
        id: data.user.id,
        email: data.user.email || current.user.email,
      },
    };

    await storeSession(refreshed);
    return refreshed;
  } catch {
    return null;
  }
}

export async function signOut(): Promise<void> {
  await removeStoredSession();
}

export async function sendPasswordReset(email: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  let redirectTo: string | undefined;
  if (typeof window !== "undefined" && window.location?.origin) {
    redirectTo = `${window.location.origin}/login`;
  }

  const recoverUrl = `${getSupabaseUrl().replace(/\/$/, "")}/auth/v1/recover`;
  // GoTrue reads the recovery redirect from the query string. Keeping it out
  // of the JSON body prevents local preview links from falling back to the
  // stale site URL (for example the 3D office on port 3000).
  const url = redirectTo
    ? `${recoverUrl}?redirect_to=${encodeURIComponent(redirectTo)}`
    : recoverUrl;
  const response = await fetch(url, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      email: cleanEmail,
    }),
  });

  if (!response.ok) {
    let message = "Không thể gửi email đặt lại mật khẩu";
    try {
      const err = await response.json();
      message = err.error_description || err.msg || err.error || message;
    } catch {}
    throw new Error(message);
  }

  return true;
}

export async function updatePasswordWithToken(
  accessToken: string,
  newPassword: string
): Promise<void> {
  const url = `${getSupabaseUrl().replace(/\/$/, "")}/auth/v1/user`;
  const response = await fetch(url, {
    method: "PUT",
    headers: {
      ...authHeaders(),
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ password: newPassword }),
  });

  if (!response.ok) {
    let message = "Cập nhật mật khẩu thất bại";
    try {
      const err = await response.json();
      message = err.error_description || err.msg || err.error || message;
    } catch {}
    throw new Error(message);
  }
}

export async function consumeWebAuthHash(): Promise<{
  session: MobileSession;
  type: string | null;
} | null> {
  if (typeof window === "undefined" || !window.location?.hash) {
    return null;
  }

  const hash = window.location.hash.startsWith("#")
    ? window.location.hash.substring(1)
    : window.location.hash;

  if (!hash) {
    return null;
  }

  const params = new URLSearchParams(hash);
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token") || "";
  const expiresIn = params.get("expires_in");
  const type = params.get("type");

  if (!accessToken) {
    return null;
  }

  try {
    const userUrl = `${getSupabaseUrl().replace(/\/$/, "")}/auth/v1/user`;
    const userRes = await fetch(userUrl, {
      method: "GET",
      headers: {
        ...authHeaders(),
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!userRes.ok) {
      return null;
    }

    const userData = await userRes.json();
    const session: MobileSession = {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: expiresIn
        ? Math.floor(Date.now() / 1000) + parseInt(expiresIn, 10)
        : Math.floor(Date.now() / 1000) + 3600,
      user: {
        id: userData.id,
        email: userData.email,
      },
    };

    await storeSession(session);

    if (typeof window.history?.replaceState === "function") {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search
      );
    }

    return { session, type };
  } catch {
    return null;
  }
}

