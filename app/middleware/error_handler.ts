import { Context, Next } from 'egg';

export default function errorHandler() {
  return async (ctx: Context, next: Next) => {
    try {
      await next();
      if (ctx.status === 404 && !ctx.body) {
        ctx.status = 404;
        ctx.body = { code: 404, msg: '接口不存在' };
      }
    } catch (err: any) {
      const status = err.status || 500;
      ctx.status = status;
      ctx.body = {
        code: status,
        msg: err.expose ? err.message : '服务暂时不可用',
        details: err.details,
      };

      if (status >= 500) {
        ctx.app.logger.error(err);
      } else {
        ctx.app.logger.warn('[request rejected] %s %s %s', ctx.method, ctx.path, err.message);
      }
    }
  };
}
