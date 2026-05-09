import BaseController from './base';

export default class UserController extends BaseController {
  async profile() {
    const data = await (this.service as any).platform.getProfile(this.currentUserId);
    this.success({ data });
  }

  async updateProfile() {
    const data = await (this.service as any).platform.updateProfile(this.currentUserId, this.ctx.request.body || {});
    this.success({ data }, '资料已保存');
  }

  async team() {
    const data = await (this.service as any).platform.team(this.currentUserId, this.page());
    this.success({ data });
  }
}
