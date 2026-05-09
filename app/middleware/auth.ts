import { Context, Next } from 'egg';
import * as jwt from 'jsonwebtoken';

const publicRoutes = [
  'GET /api/health',
  'POST /api/auth/register',
  'POST /api/auth/login',
  'POST /api/auth/logout',
  'GET /api/home',
  'GET /api/banners',
  'GET /api/products',
];

function isPublic(ctx: Context) {
  const routeKey = `${ctx.method} ${ctx.path}`;
  if (publicRoutes.includes(routeKey)) return true;
  return ctx.method === 'GET' && /^\/api\/products\/\d+$/.test(ctx.path);
}

export default function auth() {
  return async (ctx: Context, next: Next) => {
    if (!ctx.path.startsWith('/api') || isPublic(ctx)) {
      await next();
      return;
    }

    const rawHeader = ctx.get('Authorization');
    const header = Array.isArray(rawHeader) ? rawHeader[0] || '' : rawHeader;
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) {
      ctx.throw(401, '请先登录');
    }

    try {
      const payload = jwt.verify(token, (ctx.app.config as any).jwt.secret) as jwt.JwtPayload;
      (ctx.state as any).user = {
        id: Number(payload.sub),
        phone: String(payload.phone || ''),
      };
      await next();
    } catch {
      ctx.throw(401, '登录已过期，请重新登录');
    }
  };
}
