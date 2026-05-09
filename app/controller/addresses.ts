import BaseController from './base';

export default class AddressesController extends BaseController {
  async index() {
    const data = await (this.service as any).platform.addresses(this.currentUserId);
    this.success({ data });
  }

  async create() {
    const data = await (this.service as any).platform.createAddress(this.currentUserId, this.ctx.request.body || {});
    this.success({ data }, '地址已新增');
  }

  async update() {
    const data = await (this.service as any).platform.updateAddress(this.currentUserId, this.paramId(), this.ctx.request.body || {});
    this.success({ data }, '地址已保存');
  }

  async destroy() {
    await (this.service as any).platform.deleteAddress(this.currentUserId, this.paramId());
    this.success({}, '地址已删除');
  }

  async setDefault() {
    const data = await (this.service as any).platform.setDefaultAddress(this.currentUserId, this.paramId());
    this.success({ data }, '默认地址已设置');
  }
}
