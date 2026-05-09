import BaseController from './base';

export default class WithdrawalsController extends BaseController {
  async create() {
    const data = await (this.service as any).platform.createWithdrawal(this.currentUserId, this.ctx.request.body || {});
    this.success({ data }, '提现申请已提交');
  }

  async index() {
    const data = await (this.service as any).platform.withdrawals(this.currentUserId, this.page());
    this.success({ data });
  }

  async show() {
    const data = await (this.service as any).platform.withdrawal(this.currentUserId, this.paramId());
    this.success({ data });
  }
}
