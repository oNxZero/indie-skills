import * as auth from './auth.ts';
import type { Env } from './env.ts';
import { json, Stop } from './http.ts';

type Handler = (req: Request, env: Env, ctx: ExecutionContext, now: number) => Promise<Response>;
const ROUTES: Record<string, Handler> = {
  'GET /api/me': auth.me,
  'GET /api/account/export': auth.exportAll,
  'POST /api/account/delete': auth.remove,
  'POST /api/auth/link': auth.link,
  'POST /api/auth/password': auth.password,
  'POST /api/auth/login': auth.login,
  'POST /api/auth/logout': auth.logout,
  'GET /api/health': async (_r, env) => json({ status: 'ok', release: env.RELEASE ?? 'dev' }),
};

export default {
  async fetch(req, env, ctx): Promise<Response> {
    try {
      if (!env.PEPPER || env.PEPPER.length < 32) throw new Error('PEPPER is missing or shorter than 32 characters');
      const h = ROUTES[`${req.method} ${new URL(req.url).pathname}`];
      if (!h) throw new Stop(404, 'There is nothing here.');
      return await h(req, env, ctx, Date.now());
    } catch (e) {
      if (e instanceof Stop) return json({ error: e.message }, e.status);
      console.error(e); // Workers Issues groups these; no request data in the message
      return json({ error: 'Something went wrong. Try again in a moment.' }, 500);
    }
  },
  async scheduled(_c, env): Promise<void> { await auth.cleanup(env, Date.now()); },
} satisfies ExportedHandler<Env>;
