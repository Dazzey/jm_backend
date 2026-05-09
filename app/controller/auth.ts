import BaseController from './base';

export default class AuthController extends BaseController {
  async register() {
    const data = await (this.service as any).platform.register(this.ctx.request.body || {});
    this.success({ data }, '注册成功');
  }

  async login() {
    const data = await (this.service as any).platform.login(this.ctx.request.body || {});
    this.success({ data }, '登录成功');
  }

  async logout() {
    this.success({}, '退出成功');
  }

  async me() {
    const data = await (this.service as any).platform.getProfile(this.currentUserId);
    this.success({ data });
  }
}
