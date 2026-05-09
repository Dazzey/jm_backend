import BaseController from './base';

export default class ConsignsController extends BaseController {
  async create() {
    const data = await (this.service as any).platform.createConsign(this.currentUserId, this.ctx.request.body || {});
    this.success({ data }, '寄售申请已提交');
  }

  async index() {
    const data = await (this.service as any).platform.consigns(this.currentUserId, this.ctx.query, this.page());
    this.success({ data });
  }

  async show() {
    const data = await (this.service as any).platform.consign(this.currentUserId, this.paramId());
    this.success({ data });
  }

  async cancel() {
    const data = await (this.service as any).platform.cancelConsign(this.currentUserId, this.paramId());
    this.success({ data }, '寄售已取消');
  }
}
