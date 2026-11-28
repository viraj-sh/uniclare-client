import type {
  Captcha,
  Notification,
  OtpInfo,
  Profile,
  Result,
  ResultSummary,
  Session,
} from "./types";

const TRANSPORT: "bridge" | "http" =
  import.meta.env.VITE_TRANSPORT === "http" ? "http" : "bridge";

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL || window.location.origin).replace(/\/+$/, "") +
  "/api";

const TOKEN_KEY = "session_token";

export class BackendError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "BackendError";
    this.code = code;
  }
}

type Envelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

const token = (): string => localStorage.getItem(TOKEN_KEY) || "";

// ---- bridge transport ------------------------------------------------

const bridgeReady = new Promise<void>((resolve) => {
  if (typeof window === "undefined") return resolve();
  const w = window as any;
  if (w.pywebview?.api) return resolve();
  window.addEventListener("pywebviewready", () => resolve(), { once: true });
});

async function bridgeCall<T>(method: string, args: object = {}): Promise<T> {
  await bridgeReady;
  const env: Envelope<T> = await (window as any).pywebview.api[method](args);
  if (!env.ok) throw new BackendError(env.error.code, env.error.message);
  return env.data;
}

// ---- http transport --------------------------------------------------

type HttpMethod = "GET" | "POST";

async function httpCall<T>(
  method: HttpMethod,
  path: string,
  opts: { body?: object; auth?: boolean; query?: Record<string, string | number> } = {},
): Promise<T> {
  const { body, auth = true, query } = opts;
  const url = new URL(API_BASE + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
  }

  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const t = token();
    if (t) headers["Authorization"] = `Bearer ${t}`;
  }

  const res = await fetch(url.toString(), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new BackendError(
      data?.error?.code ?? "http_error",
      data?.error?.message ?? `Error ${res.status}`,
    );
  }
  return data as T;
}

// ---- public surface --------------------------------------------------

export const api = {
  // ---- auth ----

  getCaptcha: async (): Promise<Captcha> => {
    if (TRANSPORT === "http") return httpCall<Captcha>("GET", "/auth/captcha", { auth: false });
    return bridgeCall<Captcha>("get_captcha");
  },

  login: async (
    mobile: string,
    password: string,
    captcha_code: number,
    captcha_token: string,
  ): Promise<{ session_token: string }> => {
    if (TRANSPORT === "http") {
      const { token: t } = await httpCall<Session>("POST", "/auth/login", {
        auth: false,
        body: {
          reg_no: mobile,
          password,
          captcha_code,
          session_token: captcha_token,
        },
      });
      return { session_token: t };
    }
    return bridgeCall<{ session_token: string }>("login", {
      mobile,
      password,
      captcha_code,
      captcha_token,
    });
  },

  logout: async (): Promise<null> => {
    if (TRANSPORT === "http") return httpCall<null>("POST", "/auth/logout");
    return bridgeCall<null>("logout", { token: token() });
  },

  status: async (): Promise<boolean> => {
    if (TRANSPORT === "http") {
      const { valid } = await httpCall<{ valid: boolean }>("GET", "/auth/session");
      return valid;
    }
    return bridgeCall<boolean>("status", { token: token() });
  },

  sendOtp: async (mobile: string): Promise<OtpInfo> => {
    if (TRANSPORT === "http")
      return httpCall<OtpInfo>("POST", "/auth/otp", {
        auth: false,
        body: { mobile_no: mobile },
      });
    return bridgeCall<OtpInfo>("request_otp", { mobile_no: mobile });
  },

  resetPassword: async (
    mobile: string,
    otp: string,
    new_password: string,
    session_token: string,
  ): Promise<null> => {
    if (TRANSPORT === "http")
      return httpCall<null>("POST", "/auth/reset-password", {
        auth: false,
        body: {
          mobile_no: mobile,
          otp_code: otp,
          new_password,
          session_token,
        },
      });
    return bridgeCall<null>("reset_password", {
      mobile_no: mobile,
      otp_code: otp,
      new_password,
      session_token,
    });
  },

  // ---- data ----

  getProfile: async (): Promise<Profile> => {
    if (TRANSPORT === "http") return httpCall<Profile>("GET", "/profile");
    return bridgeCall<Profile>("get_profile", { token: token() });
  },

  getResults: async (): Promise<ResultSummary[]> => {
    if (TRANSPORT === "http") return httpCall<ResultSummary[]>("GET", "/results");
    return bridgeCall<ResultSummary[]>("get_results", { token: token() });
  },

  // (a): keep signature, HTTP branch ignores reg_no — server derives it.
  getResult: async (exam_no: string, reg_no: string): Promise<Result> => {
    if (TRANSPORT === "http") {
      void reg_no;
      return httpCall<Result>(
        "GET",
        `/results/${encodeURIComponent(exam_no)}`,
      );
    }
    return bridgeCall<Result>("get_result", { token: token(), exam_no, reg_no });
  },

  getNotifications: async (limit = 20): Promise<Notification[]> => {
    if (TRANSPORT === "http")
      return httpCall<Notification[]>("GET", "/notifications", {
        query: { limit },
      });
    return bridgeCall<Notification[]>("get_notifications", { token: token(), limit });
  },

  // ---- system ----

  healthCheck: async (): Promise<Record<string, boolean>> => {
    if (TRANSPORT === "http") return httpCall<Record<string, boolean>>("GET", "/health", { auth: false });
    return bridgeCall<Record<string, boolean>>("health");
  },
};
