import BaseController from './base';

export default class PaymentAccountsController extends BaseController {
  async index() {
    const data = await (this.service as any).platform.paymentAccounts(this.currentUserId);
    this.success({ data });
  }

  async create() {
    const data = await (this.service as any).platform.createPaymentAccount(this.currentUserId, this.ctx.request.body || {});
    this.success({ data }, '收款方式已新增');
  }

  async update() {
    const data = await (this.service as any).platform.updatePaymentAccount(this.currentUserId, this.paramId(), this.ctx.request.body || {});
    this.success({ data }, '收款方式已保存');
  }

  async destroy() {
    await (this.service as any).platform.deletePaymentAccount(this.currentUserId, this.paramId());
    this.success({}, '收款方式已删除');
  }
}
