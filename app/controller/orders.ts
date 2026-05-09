import BaseController from './base';

export default class OrdersController extends BaseController {
  async create() {
    const data = await (this.service as any).platform.createOrder(this.currentUserId, this.ctx.request.body || {});
    this.success({ data }, '订单创建成功');
  }

  async index() {
    const data = await (this.service as any).platform.orders(this.currentUserId, this.ctx.query, this.page());
    this.success({ data });
  }

  async show() {
    const data = await (this.service as any).platform.order(this.currentUserId, this.paramId());
    this.success({ data });
  }

  async cancel() {
    const data = await (this.service as any).platform.cancelOrder(this.currentUserId, this.paramId());
    this.success({ data }, '订单已取消');
  }
}
