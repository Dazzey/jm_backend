import { strict as assert } from 'node:assert';
import { app } from '@eggjs/mock/bootstrap';

describe('JM API', () => {
  it('GET /api/health', async () => {
    const res = await app.httpRequest().get('/api/health').expect(200);
    assert.equal(res.body.code, 200);
    assert.equal(res.body.data.status, 'ok');
  });

  it('registers, logs in, and protects private data', async () => {
    const phone = `139${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`;
    const password = '123456';

    const register = await app.httpRequest()
      .post('/api/auth/register')
      .send({ phone, password, username: '测试用户' })
      .expect(200);
    assert.ok(register.body.data.token);

    const token = register.body.data.token;
    const me = await app.httpRequest()
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(me.body.data.phone, phone);

    await app.httpRequest().get('/api/orders').expect(401);

    const login = await app.httpRequest()
      .post('/api/auth/login')
      .send({ phone, password })
      .expect(200);
    assert.ok(login.body.data.token);
  });
});
