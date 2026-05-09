import { Controller } from 'egg';

export default class BaseController extends Controller {
  protected get currentUserId() {
    return Number((this.ctx.state as any).user?.id || 0);
  }

  protected success(data: Record<string, any> = {}, msg = '成功') {
    this.ctx.body = {
      code: 200,
      msg,
      ...data,
    };
  }

  protected page() {
    return {
      page: Math.max(Number(this.ctx.query.page || 1), 1),
      pageSize: Math.min(Math.max(Number(this.ctx.query.pageSize || this.ctx.query.limit || 20), 1), 100),
    };
  }

  protected paramId(name = 'id') {
    return Number((this.ctx.params || {})[name]);
  }
}
