import { Context, Next } from 'egg';

export default function cors() {
  return async (ctx: Context, next: Next) => {
    const corsConfig = (ctx.app.config as any).cors || {};
    ctx.set('Access-Control-Allow-Origin', corsConfig.origin || '*');
    ctx.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    ctx.set('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    ctx.set('Access-Control-Max-Age', '86400');

    if (ctx.method === 'OPTIONS') {
      ctx.status = 204;
      return;
    }

    await next();
  };
}
