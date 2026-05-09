import BaseController from './base';

export default class ProductsController extends BaseController {
  async index() {
    const data = await (this.service as any).platform.products(this.page());
    this.success({ data });
  }

  async show() {
    const data = await (this.service as any).platform.product(this.paramId());
    this.success({ data });
  }
}
