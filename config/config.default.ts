import { EggAppConfig, EggAppInfo, PowerPartial } from 'egg';

export default (appInfo: EggAppInfo) => {
  const config = {} as PowerPartial<EggAppConfig>;

  // override config from framework / plugin
  // use for cookie sign key, should change to your own and keep security
  config.keys = appInfo.name + '_1778315779288_2931';

  // add your egg config in here
  config.middleware = [ 'errorHandler', 'cors', 'auth' ];

  (config as any).cluster = {
    listen: {
      port: Number(process.env.PORT || 7001),
      hostname: process.env.HOST || '0.0.0.0',
    },
  };

  config.security = {
    csrf: {
      enable: false,
    },
  };

  // change multipart mode to file
  // @see https://github.com/eggjs/multipart/blob/master/src/config/config.default.ts#L104
  config.multipart = {
    mode: 'file',
  };

  (config as any).jwt = {
    secret: process.env.JM_JWT_SECRET || 'jm-dev-secret-change-me',
    expiresIn: process.env.JM_JWT_EXPIRES_IN || '7d',
  };

  (config as any).mysql = {
    enable: process.env.JM_DB_MODE !== 'memory',
    host: process.env.JM_DB_HOST || '127.0.0.1',
    port: Number(process.env.JM_DB_PORT || 3306),
    user: process.env.JM_DB_USER || 'jm_user',
    password: process.env.JM_DB_PASSWORD || 'jm_password',
    database: process.env.JM_DB_DATABASE || 'jm_trade',
    waitForConnections: true,
    connectionLimit: Number(process.env.JM_DB_POOL || 10),
  };

  (config as any).cors = {
    origin: process.env.JM_CORS_ORIGIN || '*',
  };

  // add your special config in here
  // Usage: `app.config.bizConfig.sourceUrl`
  const bizConfig = {
    appName: 'JM 商贸 API',
  };

  // the return config will combines to EggAppConfig
  return {
    ...config,
    bizConfig,
  };
};
