import BaseController from './base';

export default class WalletController extends BaseController {
  async summary() {
    const data = await (this.service as any).platform.walletSummary(this.currentUserId);
    this.success({ data });
  }

  async transactions() {
    const data = await (this.service as any).platform.walletTransactions(this.currentUserId, this.ctx.query, this.page());
    this.success({ data });
  }

  async coupons() {
    const data = await (this.service as any).platform.coupons(this.currentUserId, this.page());
    this.success({ data });
  }

  async bonuses() {
    const data = await (this.service as any).platform.bonuses(this.currentUserId, this.page());
    this.success({ data });
  }
}
