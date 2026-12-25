export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  EMAIL: { send(m: { to: string; from: { email: string; name: string }; replyTo?: string; subject: string; html: string; text: string }): Promise<unknown> };
  API_LIMIT: { limit(o: { key: string }): Promise<{ success: boolean }> };
  ORIGIN: string;
  BRAND: string;
  MAIL_FROM: string;
  MAIL_REPLY: string;
  TURNSTILE_SITEKEY: string;
  RELEASE?: string;
  /** Secrets. */
  PEPPER: string; // 32+ characters, set once, NEVER changed: every stored password depends on it
  TURNSTILE_SECRET?: string;
  /** Local dev and tests only; ignored unless ORIGIN is localhost. */
  ALLOW_NO_TURNSTILE?: string;
}
