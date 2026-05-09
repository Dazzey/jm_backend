import { Application } from 'egg';

export default (app: Application) => {
  const { controller, router } = app;

  router.get('/api/health', controller.health.index);

  router.post('/api/auth/register', controller.auth.register);
  router.post('/api/auth/login', controller.auth.login);
  router.post('/api/auth/logout', controller.auth.logout);
  router.get('/api/auth/me', controller.auth.me);

  router.get('/api/home', controller.home.index);
  router.get('/api/banners', controller.home.banners);
  router.get('/api/products', controller.products.index);
  router.get('/api/products/:id', controller.products.show);

  router.post('/api/orders', controller.orders.create);
  router.get('/api/orders', controller.orders.index);
  router.get('/api/orders/:id', controller.orders.show);
  router.post('/api/orders/:id/cancel', controller.orders.cancel);

  router.post('/api/consigns', controller.consigns.create);
  router.get('/api/consigns', controller.consigns.index);
  router.get('/api/consigns/:id', controller.consigns.show);
  router.post('/api/consigns/:id/cancel', controller.consigns.cancel);

  router.get('/api/user/profile', controller.user.profile);
  router.put('/api/user/profile', controller.user.updateProfile);
  router.get('/api/user/team', controller.user.team);

  router.get('/api/addresses', controller.addresses.index);
  router.post('/api/addresses', controller.addresses.create);
  router.put('/api/addresses/:id', controller.addresses.update);
  router.delete('/api/addresses/:id', controller.addresses.destroy);
  router.post('/api/addresses/:id/default', controller.addresses.setDefault);

  router.get('/api/payment-accounts', controller.paymentAccounts.index);
  router.post('/api/payment-accounts', controller.paymentAccounts.create);
  router.put('/api/payment-accounts/:id', controller.paymentAccounts.update);
  router.delete('/api/payment-accounts/:id', controller.paymentAccounts.destroy);

  router.get('/api/wallet/summary', controller.wallet.summary);
  router.get('/api/wallet/transactions', controller.wallet.transactions);
  router.get('/api/wallet/coupons', controller.wallet.coupons);
  router.get('/api/wallet/bonuses', controller.wallet.bonuses);

  router.post('/api/withdrawals', controller.withdrawals.create);
  router.get('/api/withdrawals', controller.withdrawals.index);
  router.get('/api/withdrawals/:id', controller.withdrawals.show);
};
