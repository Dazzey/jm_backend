import BaseController from './base';

export default class HomeController extends BaseController {
  async index() {
    const data = await (this.service as any).platform.home();
    this.success({ data });
  }

  async banners() {
    const data = await (this.service as any).platform.banners();
    this.success({ data });
  }
}
