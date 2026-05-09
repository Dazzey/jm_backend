import BaseController from './base';

export default class HealthController extends BaseController {
  async index() {
    const db = await (this.service as any).platform.health();
    this.success({
      data: {
        name: 'JM 商贸 API',
        status: 'ok',
        database: db,
        time: new Date().toISOString(),
      },
    });
  }
}
