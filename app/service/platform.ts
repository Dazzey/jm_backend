import { Service } from 'egg';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import mysql, { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

type Page = { page: number; pageSize: number };
type Dict = Record<string, any>;

interface MemoryStore {
  ready?: boolean;
  ids: Record<string, number>;
  users: Dict[];
  banners: Dict[];
  products: Dict[];
  orders: Dict[];
  consigns: Dict[];
  addresses: Dict[];
  paymentAccounts: Dict[];
  wallets: Dict[];
  transactions: Dict[];
  coupons: Dict[];
  withdrawals: Dict[];
}

function now() {
  return new Date().toISOString();
}

function publicError(status: number, message: string, details?: any) {
  const err: any = new Error(message);
  err.status = status;
  err.expose = true;
  err.details = details;
  return err;
}

function required(value: any, message: string) {
  if (value === undefined || value === null || value === '') throw publicError(422, message);
}

function money(value: any) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) throw publicError(422, '金额必须大于 0');
  return Number(amount.toFixed(2));
}

function pageSlice<T>(items: T[], page: Page) {
  const start = (page.page - 1) * page.pageSize;
  return {
    items: items.slice(start, start + page.pageSize),
    total: items.length,
    page: page.page,
    pageSize: page.pageSize,
  };
}

function maskPhone(phone = '') {
  return phone.replace(/^(\d{3})\d{4}(\d+)/, '$1****$2');
}

function maskAccount(account = '') {
  if (account.length <= 6) return account ? '***' : '';
  return `${account.slice(0, 3)}****${account.slice(-4)}`;
}

function inviteCode(id: number) {
  return `JM${String(id).padStart(5, '0')}`;
}

function orderNo(prefix: string) {
  return `${prefix}${Date.now()}${Math.floor(Math.random() * 900 + 100)}`;
}

export default class PlatformService extends Service {
  private get memory(): MemoryStore {
    const app = this.app as any;
    if (!app.jmMemoryStore) {
      app.jmMemoryStore = {
        ids: {},
        users: [],
        banners: [],
        products: [],
        orders: [],
        consigns: [],
        addresses: [],
        paymentAccounts: [],
        wallets: [],
        transactions: [],
        coupons: [],
        withdrawals: [],
      };
    }
    return app.jmMemoryStore;
  }

  private async pool(): Promise<Pool | null> {
    const app = this.app as any;
    if (app.jmUseMemory) return null;
    if (app.jmDbPool) return app.jmDbPool;

    const dbConfig = (this.app.config as any).mysql;
    if (!dbConfig?.enable) {
      app.jmUseMemory = true;
      await this.ensureMemory();
      return null;
    }

    try {
      const { enable, ...poolConfig } = dbConfig;
      void enable;
      app.jmDbPool = mysql.createPool(poolConfig);
      await app.jmDbPool.query('SELECT 1');
      await this.ensureSchema(app.jmDbPool);
      await this.ensureSeed(app.jmDbPool);
      return app.jmDbPool;
    } catch (err: any) {
      this.app.logger.warn('[database] MySQL unavailable, using in-memory store: %s', err.message);
      app.jmUseMemory = true;
      await this.ensureMemory();
      return null;
    }
  }

  async health() {
    const pool = await this.pool();
    return pool ? 'mysql' : 'memory';
  }

  private async ensureMemory() {
    const store = this.memory;
    if (store.ready) return;
    store.ready = true;
    const createdAt = now();
    const hash = await bcrypt.hash('123456', 10);

    store.ids = {
      users: 1,
      products: 3,
      banners: 2,
      orders: 0,
      consigns: 0,
      addresses: 1,
      paymentAccounts: 1,
      transactions: 2,
      coupons: 2,
      withdrawals: 0,
    };

    store.users.push({
      id: 1,
      phone: '13800138000',
      username: 'JM 体验用户',
      passwordHash: hash,
      inviteCode: inviteCode(1),
      inviterId: null,
      status: 'active',
      createdAt,
      updatedAt: createdAt,
    });
    store.wallets.push({ userId: 1, balance: 2680, bonusBalance: 360, frozenAmount: 0 });
    store.banners.push(
      { id: 1, title: '春季采购周', imageUrl: '', linkUrl: '/products', status: 'active', sort: 1 },
      { id: 2, title: '会员寄售专区', imageUrl: '', linkUrl: '/consigns', status: 'active', sort: 2 },
    );
    store.products.push(
      { id: 1, title: '精选礼盒套装', coverUrl: '', price: 298, stock: 120, sales: 86, status: 'active', sort: 1, description: '适合企业采购、节日福利和礼赠场景的组合商品。' },
      { id: 2, title: '高端茶饮组合', coverUrl: '', price: 188, stock: 90, sales: 43, status: 'active', sort: 2, description: '轻量采购款，适合门店、社群和会员活动。' },
      { id: 3, title: '生活百货礼包', coverUrl: '', price: 128, stock: 200, sales: 152, status: 'active', sort: 3, description: '覆盖日用消耗品的标准采购包。' },
    );
    store.addresses.push({ id: 1, userId: 1, name: '体验用户', phone: '13800138000', province: '广东省', city: '深圳市', district: '南山区', detail: '科技园示例地址 1 号', isDefault: true, createdAt, updatedAt: createdAt });
    store.paymentAccounts.push({ id: 1, userId: 1, type: 'bank', accountName: '体验用户', accountNo: '6222000000000000', bankName: 'JM 银行', isDefault: true, createdAt, updatedAt: createdAt });
    store.transactions.push(
      { id: 1, userId: 1, type: 'recharge', direction: 'in', amount: 2680, remark: '初始化演示余额', createdAt },
      { id: 2, userId: 1, type: 'bonus', direction: 'in', amount: 360, remark: '邀请奖励演示', createdAt },
    );
    store.coupons.push(
      { id: 1, userId: 1, name: '采购满减券', amount: 30, minAmount: 299, status: 'available', expiredAt: '2026-12-31' },
      { id: 2, userId: 1, name: '新人专享券', amount: 18, minAmount: 99, status: 'available', expiredAt: '2026-12-31' },
    );
  }

  private async ensureSchema(pool: Pool) {
    const statements = [
      `CREATE TABLE IF NOT EXISTS users (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        phone VARCHAR(32) NOT NULL UNIQUE,
        username VARCHAR(80) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        invite_code VARCHAR(32) NOT NULL UNIQUE,
        inviter_id BIGINT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS banners (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        title VARCHAR(120) NOT NULL,
        image_url VARCHAR(255) NOT NULL DEFAULT '',
        link_url VARCHAR(255) NOT NULL DEFAULT '',
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        sort INT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS products (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        title VARCHAR(160) NOT NULL,
        cover_url VARCHAR(255) NOT NULL DEFAULT '',
        price DECIMAL(12,2) NOT NULL,
        stock INT NOT NULL DEFAULT 0,
        sales INT NOT NULL DEFAULT 0,
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        sort INT NOT NULL DEFAULT 0,
        description TEXT,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS addresses (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        user_id BIGINT NOT NULL,
        name VARCHAR(80) NOT NULL,
        phone VARCHAR(32) NOT NULL,
        province VARCHAR(80) NOT NULL,
        city VARCHAR(80) NOT NULL,
        district VARCHAR(80) NOT NULL,
        detail VARCHAR(255) NOT NULL,
        is_default TINYINT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_addresses_user (user_id)
      )`,
      `CREATE TABLE IF NOT EXISTS orders (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        order_no VARCHAR(40) NOT NULL UNIQUE,
        user_id BIGINT NOT NULL,
        product_id BIGINT NOT NULL,
        quantity INT NOT NULL,
        total_amount DECIMAL(12,2) NOT NULL,
        status VARCHAR(24) NOT NULL,
        pay_status VARCHAR(24) NOT NULL,
        address_id BIGINT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_orders_user (user_id)
      )`,
      `CREATE TABLE IF NOT EXISTS consign_orders (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        consign_no VARCHAR(40) NOT NULL UNIQUE,
        user_id BIGINT NOT NULL,
        product_id BIGINT NOT NULL,
        quantity INT NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        status VARCHAR(24) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_consign_user (user_id)
      )`,
      `CREATE TABLE IF NOT EXISTS payment_accounts (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        user_id BIGINT NOT NULL,
        type VARCHAR(24) NOT NULL,
        account_name VARCHAR(80) NOT NULL,
        account_no VARCHAR(120) NOT NULL,
        bank_name VARCHAR(120) NOT NULL DEFAULT '',
        is_default TINYINT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_payment_user (user_id)
      )`,
      `CREATE TABLE IF NOT EXISTS wallet_accounts (
        user_id BIGINT PRIMARY KEY,
        balance DECIMAL(12,2) NOT NULL DEFAULT 0,
        bonus_balance DECIMAL(12,2) NOT NULL DEFAULT 0,
        frozen_amount DECIMAL(12,2) NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS wallet_transactions (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        user_id BIGINT NOT NULL,
        type VARCHAR(24) NOT NULL,
        direction VARCHAR(8) NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        related_type VARCHAR(40) NOT NULL DEFAULT '',
        related_id BIGINT NULL,
        remark VARCHAR(255) NOT NULL DEFAULT '',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_tx_user (user_id)
      )`,
      `CREATE TABLE IF NOT EXISTS coupons (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        user_id BIGINT NOT NULL,
        name VARCHAR(120) NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        min_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
        status VARCHAR(24) NOT NULL DEFAULT 'available',
        expired_at DATE NULL,
        INDEX idx_coupon_user (user_id)
      )`,
      `CREATE TABLE IF NOT EXISTS withdrawals (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        user_id BIGINT NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        payment_account_id BIGINT NOT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'pending',
        reject_reason VARCHAR(255) NOT NULL DEFAULT '',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_withdraw_user (user_id)
      )`,
    ];

    for (const sql of statements) await pool.query(sql);
  }

  private async ensureSeed(pool: Pool) {
    const [[ productCount ]] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS count FROM products');
    if (Number(productCount.count) === 0) {
      await pool.query(
        'INSERT INTO products (title, price, stock, sales, sort, description) VALUES ?',
        [[
          [ '精选礼盒套装', 298, 120, 86, 1, '适合企业采购、节日福利和礼赠场景的组合商品。' ],
          [ '高端茶饮组合', 188, 90, 43, 2, '轻量采购款，适合门店、社群和会员活动。' ],
          [ '生活百货礼包', 128, 200, 152, 3, '覆盖日用消耗品的标准采购包。' ],
        ]],
      );
    }

    const [[ bannerCount ]] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS count FROM banners');
    if (Number(bannerCount.count) === 0) {
      await pool.query(
        'INSERT INTO banners (title, link_url, sort) VALUES ?',
        [[
          [ '春季采购周', '/products', 1 ],
          [ '会员寄售专区', '/consigns', 2 ],
        ]],
      );
    }

    const [[ userCount ]] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS count FROM users WHERE phone = ?', [ '13800138000' ]);
    if (Number(userCount.count) === 0) {
      const hash = await bcrypt.hash('123456', 10);
      const [ result ] = await pool.query<ResultSetHeader>(
        'INSERT INTO users (phone, username, password_hash, invite_code) VALUES (?, ?, ?, ?)',
        [ '13800138000', 'JM 体验用户', hash, `TMP${Date.now()}` ],
      );
      const userId = result.insertId;
      await pool.query('UPDATE users SET invite_code = ? WHERE id = ?', [ inviteCode(userId), userId ]);
      await pool.query('INSERT INTO wallet_accounts (user_id, balance, bonus_balance) VALUES (?, ?, ?)', [ userId, 2680, 360 ]);
      await pool.query('INSERT INTO wallet_transactions (user_id, type, direction, amount, remark) VALUES (?, ?, ?, ?, ?)', [ userId, 'recharge', 'in', 2680, '初始化演示余额' ]);
      await pool.query('INSERT INTO wallet_transactions (user_id, type, direction, amount, remark) VALUES (?, ?, ?, ?, ?)', [ userId, 'bonus', 'in', 360, '邀请奖励演示' ]);
      await pool.query('INSERT INTO coupons (user_id, name, amount, min_amount, status, expired_at) VALUES (?, ?, ?, ?, ?, ?)', [ userId, '采购满减券', 30, 299, 'available', '2026-12-31' ]);
    }
  }

  private async query<T extends RowDataPacket[]>(sql: string, params: any[] = []) {
    const pool = await this.pool();
    if (!pool) return null;
    const [ rows ] = await pool.query<T>(sql, params);
    return rows;
  }

  private async execute(sql: string, params: any[] = []) {
    const pool = await this.pool();
    if (!pool) return null;
    const [ result ] = await pool.query<ResultSetHeader>(sql, params);
    return result;
  }

  private nextId(key: string) {
    const store = this.memory;
    store.ids[key] = (store.ids[key] || 0) + 1;
    return store.ids[key];
  }

  private userDto(user: Dict) {
    return {
      id: Number(user.id),
      phone: user.phone,
      maskedPhone: maskPhone(user.phone),
      username: user.username,
      inviteCode: user.invite_code || user.inviteCode,
      status: user.status,
      createdAt: user.created_at || user.createdAt,
    };
  }

  private productDto(row: Dict) {
    return {
      id: Number(row.id),
      title: row.title,
      coverUrl: row.cover_url || row.coverUrl || '',
      price: Number(row.price),
      stock: Number(row.stock),
      sales: Number(row.sales || 0),
      description: row.description || '',
    };
  }

  private orderDto(row: Dict) {
    return {
      id: Number(row.id),
      orderNo: row.order_no || row.orderNo,
      productId: Number(row.product_id || row.productId),
      productTitle: row.product_title || row.productTitle || '',
      quantity: Number(row.quantity),
      totalAmount: Number(row.total_amount || row.totalAmount),
      status: row.status,
      payStatus: row.pay_status || row.payStatus,
      addressId: row.address_id || row.addressId || null,
      createdAt: row.created_at || row.createdAt,
    };
  }

  private consignDto(row: Dict) {
    return {
      id: Number(row.id),
      consignNo: row.consign_no || row.consignNo,
      productId: Number(row.product_id || row.productId),
      productTitle: row.product_title || row.productTitle || '',
      quantity: Number(row.quantity),
      amount: Number(row.amount),
      status: row.status,
      createdAt: row.created_at || row.createdAt,
    };
  }

  private paymentDto(row: Dict) {
    return {
      id: Number(row.id),
      type: row.type,
      accountName: row.account_name || row.accountName,
      accountNoMasked: maskAccount(row.account_no || row.accountNo),
      bankName: row.bank_name || row.bankName || '',
      isDefault: Boolean(row.is_default ?? row.isDefault),
      createdAt: row.created_at || row.createdAt,
    };
  }

  private addressDto(row: Dict) {
    return {
      id: Number(row.id),
      name: row.name,
      phone: row.phone,
      maskedPhone: maskPhone(row.phone),
      province: row.province,
      city: row.city,
      district: row.district,
      detail: row.detail,
      isDefault: Boolean(row.is_default ?? row.isDefault),
    };
  }

  private withdrawalDto(item: Dict) {
    return {
      id: Number(item.id),
      amount: Number(item.amount),
      paymentAccountId: Number(item.payment_account_id || item.paymentAccountId),
      status: item.status,
      rejectReason: item.reject_reason || item.rejectReason || '',
      createdAt: item.created_at || item.createdAt,
    };
  }

  private issueToken(user: Dict) {
    const id = Number(user.id);
    const token = jwt.sign({ phone: user.phone }, (this.app.config as any).jwt.secret, {
      subject: String(id),
      expiresIn: (this.app.config as any).jwt.expiresIn,
    });
    return { token, user: this.userDto(user) };
  }

  async register(input: Dict) {
    required(input.phone, '请输入手机号');
    required(input.password, '请输入密码');
    if (!/^1\d{10}$/.test(String(input.phone))) throw publicError(422, '手机号格式不正确');
    if (String(input.password).length < 6) throw publicError(422, '密码至少 6 位');

    const pool = await this.pool();
    const passwordHash = await bcrypt.hash(String(input.password), 10);

    if (!pool) {
      await this.ensureMemory();
      const store = this.memory;
      if (store.users.some(user => user.phone === input.phone)) throw publicError(409, '手机号已注册');
      const inviter = input.inviteCode ? store.users.find(user => user.inviteCode === input.inviteCode) : null;
      const id = this.nextId('users');
      const user = {
        id,
        phone: String(input.phone),
        username: input.username || `JM 用户${String(id).padStart(3, '0')}`,
        passwordHash,
        inviteCode: inviteCode(id),
        inviterId: inviter?.id || null,
        status: 'active',
        createdAt: now(),
        updatedAt: now(),
      };
      store.users.push(user);
      store.wallets.push({ userId: id, balance: 0, bonusBalance: 0, frozenAmount: 0 });
      return this.issueToken(user);
    }

    const exists = await this.query<RowDataPacket[]>('SELECT id FROM users WHERE phone = ?', [ input.phone ]);
    if (exists?.length) throw publicError(409, '手机号已注册');
    const inviterRows = input.inviteCode ? await this.query<RowDataPacket[]>('SELECT id FROM users WHERE invite_code = ?', [ input.inviteCode ]) : [];
    const [ result ] = await pool.query<ResultSetHeader>(
      'INSERT INTO users (phone, username, password_hash, invite_code, inviter_id) VALUES (?, ?, ?, ?, ?)',
      [ input.phone, input.username || 'JM 用户', passwordHash, `TMP${Date.now()}`, inviterRows?.[0]?.id || null ],
    );
    await pool.query('UPDATE users SET invite_code = ? WHERE id = ?', [ inviteCode(result.insertId), result.insertId ]);
    await pool.query('INSERT INTO wallet_accounts (user_id) VALUES (?)', [ result.insertId ]);
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM users WHERE id = ?', [ result.insertId ]);
    return this.issueToken(rows![0]);
  }

  async login(input: Dict) {
    required(input.phone, '请输入手机号');
    required(input.password, '请输入密码');

    const pool = await this.pool();
    if (!pool) {
      await this.ensureMemory();
      const user = this.memory.users.find(item => item.phone === input.phone);
      if (!user || !(await bcrypt.compare(String(input.password), user.passwordHash))) throw publicError(401, '账号或密码错误');
      return this.issueToken(user);
    }

    const rows = await this.query<RowDataPacket[]>('SELECT * FROM users WHERE phone = ? AND status = ?', [ input.phone, 'active' ]);
    const user = rows?.[0];
    if (!user || !(await bcrypt.compare(String(input.password), user.password_hash))) throw publicError(401, '账号或密码错误');
    return this.issueToken(user);
  }

  async getProfile(userId: number) {
    const pool = await this.pool();
    let user: Dict | undefined;
    if (!pool) {
      await this.ensureMemory();
      user = this.memory.users.find(item => item.id === userId);
    } else {
      const rows = await this.query<RowDataPacket[]>('SELECT * FROM users WHERE id = ?', [ userId ]);
      user = rows?.[0];
    }
    if (!user) throw publicError(404, '用户不存在');
    const wallet = await this.walletSummary(userId);
    return { ...this.userDto(user), wallet };
  }

  async updateProfile(userId: number, input: Dict) {
    required(input.username, '请输入昵称');
    const pool = await this.pool();
    if (!pool) {
      const user = this.memory.users.find(item => item.id === userId);
      if (!user) throw publicError(404, '用户不存在');
      user.username = String(input.username).slice(0, 80);
      user.updatedAt = now();
      return this.userDto(user);
    }
    await this.execute('UPDATE users SET username = ? WHERE id = ?', [ String(input.username).slice(0, 80), userId ]);
    return this.getProfile(userId);
  }

  async home() {
    const banners = await this.banners();
    const products = await this.products({ page: 1, pageSize: 6 });
    return {
      banners,
      notice: 'JM 商贸演示平台已上线，采购、寄售、提现流程均可体验。',
      quickActions: [
        { label: '立即采购', path: '/products' },
        { label: '寄售记录', path: '/consigns' },
        { label: '我的订单', path: '/orders' },
        { label: '资产中心', path: '/wallet' },
      ],
      products: products.items,
    };
  }

  async banners() {
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM banners WHERE status = ? ORDER BY sort ASC, id ASC', [ 'active' ]);
    const source = rows || this.memory.banners;
    return source.map(item => ({
      id: Number(item.id),
      title: item.title,
      imageUrl: item.image_url || item.imageUrl || '',
      linkUrl: item.link_url || item.linkUrl || '',
    }));
  }

  async products(page: Page) {
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM products WHERE status = ? ORDER BY sort ASC, id ASC LIMIT ? OFFSET ?', [ 'active', page.pageSize, (page.page - 1) * page.pageSize ]);
    if (rows) {
      const countRows = await this.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM products WHERE status = ?', [ 'active' ]);
      return { items: rows.map(item => this.productDto(item)), total: Number(countRows?.[0]?.total || rows.length), page: page.page, pageSize: page.pageSize };
    }
    await this.ensureMemory();
    const result = pageSlice(this.memory.products.filter(item => item.status === 'active').sort((a, b) => a.sort - b.sort), page);
    return { ...result, items: result.items.map(item => this.productDto(item)) };
  }

  async product(id: number) {
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM products WHERE id = ? AND status = ?', [ id, 'active' ]);
    const row = rows ? rows[0] : this.memory.products.find(item => item.id === id && item.status === 'active');
    if (!row) throw publicError(404, '商品不存在');
    return this.productDto(row);
  }

  async createOrder(userId: number, input: Dict) {
    required(input.productId, '请选择商品');
    const quantity = Math.max(Number(input.quantity || 1), 1);
    const product = await this.product(Number(input.productId));
    if (product.stock < quantity) throw publicError(409, '库存不足');
    const total = Number((product.price * quantity).toFixed(2));
    const pool = await this.pool();

    if (!pool) {
      const item = this.memory.products.find(row => row.id === product.id)!;
      item.stock -= quantity;
      item.sales += quantity;
      const order = {
        id: this.nextId('orders'),
        orderNo: orderNo('PO'),
        userId,
        productId: product.id,
        productTitle: product.title,
        quantity,
        totalAmount: total,
        status: 'processing',
        payStatus: 'paid',
        addressId: input.addressId || null,
        createdAt: now(),
      };
      this.memory.orders.unshift(order);
      this.memory.transactions.unshift({ id: this.nextId('transactions'), userId, type: 'purchase', direction: 'out', amount: total, remark: `采购 ${product.title}`, createdAt: now() });
      return this.orderDto(order);
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('UPDATE products SET stock = stock - ?, sales = sales + ? WHERE id = ? AND stock >= ?', [ quantity, quantity, product.id, quantity ]);
      const [ result ] = await conn.query<ResultSetHeader>(
        'INSERT INTO orders (order_no, user_id, product_id, quantity, total_amount, status, pay_status, address_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [ orderNo('PO'), userId, product.id, quantity, total, 'processing', 'paid', input.addressId || null ],
      );
      await conn.query('INSERT INTO wallet_transactions (user_id, type, direction, amount, related_type, related_id, remark) VALUES (?, ?, ?, ?, ?, ?, ?)', [ userId, 'purchase', 'out', total, 'order', result.insertId, `采购 ${product.title}` ]);
      await conn.commit();
      return this.order(userId, result.insertId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async orders(userId: number, query: Dict, page: Page) {
    const status = query.status ? String(query.status) : '';
    const rows = await this.query<RowDataPacket[]>(
      `SELECT o.*, p.title AS product_title FROM orders o JOIN products p ON p.id = o.product_id
       WHERE o.user_id = ? ${status ? 'AND o.status = ?' : ''} ORDER BY o.id DESC LIMIT ? OFFSET ?`,
      status ? [ userId, status, page.pageSize, (page.page - 1) * page.pageSize ] : [ userId, page.pageSize, (page.page - 1) * page.pageSize ],
    );
    if (rows) {
      const countRows = await this.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM orders WHERE user_id = ? ${status ? 'AND status = ?' : ''}`, status ? [ userId, status ] : [ userId ]);
      return { items: rows.map(row => this.orderDto(row)), total: Number(countRows?.[0]?.total || rows.length), page: page.page, pageSize: page.pageSize };
    }
    const items = this.memory.orders.filter(item => item.userId === userId && (!status || item.status === status));
    const result = pageSlice(items, page);
    return { ...result, items: result.items.map(item => this.orderDto(item)) };
  }

  async order(userId: number, id: number) {
    const rows = await this.query<RowDataPacket[]>('SELECT o.*, p.title AS product_title FROM orders o JOIN products p ON p.id = o.product_id WHERE o.id = ? AND o.user_id = ?', [ id, userId ]);
    const row = rows ? rows[0] : this.memory.orders.find(item => item.id === id && item.userId === userId);
    if (!row) throw publicError(404, '订单不存在');
    return this.orderDto(row);
  }

  async cancelOrder(userId: number, id: number) {
    const order = await this.order(userId, id);
    if (order.status === 'completed') throw publicError(409, '已完成订单不可取消');
    const pool = await this.pool();
    if (!pool) {
      const row = this.memory.orders.find(item => item.id === id && item.userId === userId)!;
      row.status = 'cancelled';
      return this.orderDto(row);
    }
    await this.execute('UPDATE orders SET status = ? WHERE id = ? AND user_id = ?', [ 'cancelled', id, userId ]);
    return this.order(userId, id);
  }

  async createConsign(userId: number, input: Dict) {
    required(input.productId, '请选择商品');
    const quantity = Math.max(Number(input.quantity || 1), 1);
    const product = await this.product(Number(input.productId));
    const amount = Number((product.price * quantity * 0.92).toFixed(2));
    const result = await this.execute(
      'INSERT INTO consign_orders (consign_no, user_id, product_id, quantity, amount, status) VALUES (?, ?, ?, ?, ?, ?)',
      [ orderNo('CO'), userId, product.id, quantity, amount, 'pending' ],
    );
    if (result) return this.consign(userId, result.insertId);

    const consign = { id: this.nextId('consigns'), consignNo: orderNo('CO'), userId, productId: product.id, productTitle: product.title, quantity, amount, status: 'pending', createdAt: now() };
    this.memory.consigns.unshift(consign);
    return this.consignDto(consign);
  }

  async consigns(userId: number, query: Dict, page: Page) {
    const status = query.status ? String(query.status) : '';
    const rows = await this.query<RowDataPacket[]>(
      `SELECT c.*, p.title AS product_title FROM consign_orders c JOIN products p ON p.id = c.product_id
       WHERE c.user_id = ? ${status ? 'AND c.status = ?' : ''} ORDER BY c.id DESC LIMIT ? OFFSET ?`,
      status ? [ userId, status, page.pageSize, (page.page - 1) * page.pageSize ] : [ userId, page.pageSize, (page.page - 1) * page.pageSize ],
    );
    if (rows) {
      const countRows = await this.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM consign_orders WHERE user_id = ? ${status ? 'AND status = ?' : ''}`, status ? [ userId, status ] : [ userId ]);
      return { items: rows.map(row => this.consignDto(row)), total: Number(countRows?.[0]?.total || rows.length), page: page.page, pageSize: page.pageSize };
    }
    const items = this.memory.consigns.filter(item => item.userId === userId && (!status || item.status === status));
    const result = pageSlice(items, page);
    return { ...result, items: result.items.map(item => this.consignDto(item)) };
  }

  async consign(userId: number, id: number) {
    const rows = await this.query<RowDataPacket[]>('SELECT c.*, p.title AS product_title FROM consign_orders c JOIN products p ON p.id = c.product_id WHERE c.id = ? AND c.user_id = ?', [ id, userId ]);
    const row = rows ? rows[0] : this.memory.consigns.find(item => item.id === id && item.userId === userId);
    if (!row) throw publicError(404, '寄售记录不存在');
    return this.consignDto(row);
  }

  async cancelConsign(userId: number, id: number) {
    const consign = await this.consign(userId, id);
    if (consign.status === 'completed') throw publicError(409, '已完成寄售不可取消');
    const result = await this.execute('UPDATE consign_orders SET status = ? WHERE id = ? AND user_id = ?', [ 'cancelled', id, userId ]);
    if (!result) this.memory.consigns.find(item => item.id === id && item.userId === userId)!.status = 'cancelled';
    return this.consign(userId, id);
  }

  async addresses(userId: number) {
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', [ userId ]);
    return (rows || this.memory.addresses.filter(item => item.userId === userId)).map(item => this.addressDto(item));
  }

  async createAddress(userId: number, input: Dict) {
    for (const key of [ 'name', 'phone', 'province', 'city', 'district', 'detail' ]) required(input[key], `缺少字段 ${key}`);
    const isFirst = (await this.addresses(userId)).length === 0;
    const result = await this.execute(
      'INSERT INTO addresses (user_id, name, phone, province, city, district, detail, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [ userId, input.name, input.phone, input.province, input.city, input.district, input.detail, isFirst ? 1 : 0 ],
    );
    if (result) return (await this.addresses(userId)).find(item => item.id === result.insertId);
    const item = { id: this.nextId('addresses'), userId, ...input, isDefault: isFirst, createdAt: now(), updatedAt: now() };
    this.memory.addresses.push(item);
    return this.addressDto(item);
  }

  async updateAddress(userId: number, id: number, input: Dict) {
    const result = await this.execute(
      'UPDATE addresses SET name = ?, phone = ?, province = ?, city = ?, district = ?, detail = ? WHERE id = ? AND user_id = ?',
      [ input.name, input.phone, input.province, input.city, input.district, input.detail, id, userId ],
    );
    if (!result) {
      const item = this.memory.addresses.find(row => row.id === id && row.userId === userId);
      if (!item) throw publicError(404, '地址不存在');
      Object.assign(item, input, { updatedAt: now() });
      return this.addressDto(item);
    }
    const item = (await this.addresses(userId)).find(row => row.id === id);
    if (!item) throw publicError(404, '地址不存在');
    return item;
  }

  async deleteAddress(userId: number, id: number) {
    const result = await this.execute('DELETE FROM addresses WHERE id = ? AND user_id = ?', [ id, userId ]);
    if (!result) this.memory.addresses = this.memory.addresses.filter(item => !(item.id === id && item.userId === userId));
  }

  async setDefaultAddress(userId: number, id: number) {
    const pool = await this.pool();
    if (!pool) {
      const target = this.memory.addresses.find(item => item.id === id && item.userId === userId);
      if (!target) throw publicError(404, '地址不存在');
      this.memory.addresses.forEach(item => {
        if (item.userId === userId) item.isDefault = item.id === id;
      });
      return this.addressDto(target);
    }
    await pool.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [ userId ]);
    await pool.query('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?', [ id, userId ]);
    const item = (await this.addresses(userId)).find(row => row.id === id);
    if (!item) throw publicError(404, '地址不存在');
    return item;
  }

  async paymentAccounts(userId: number) {
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM payment_accounts WHERE user_id = ? ORDER BY is_default DESC, id DESC', [ userId ]);
    return (rows || this.memory.paymentAccounts.filter(item => item.userId === userId)).map(item => this.paymentDto(item));
  }

  async createPaymentAccount(userId: number, input: Dict) {
    required(input.type, '请选择收款类型');
    required(input.accountName, '请输入姓名');
    required(input.accountNo, '请输入收款账号');
    const isFirst = (await this.paymentAccounts(userId)).length === 0;
    const result = await this.execute(
      'INSERT INTO payment_accounts (user_id, type, account_name, account_no, bank_name, is_default) VALUES (?, ?, ?, ?, ?, ?)',
      [ userId, input.type, input.accountName, input.accountNo, input.bankName || '', isFirst ? 1 : 0 ],
    );
    if (result) return (await this.paymentAccounts(userId)).find(item => item.id === result.insertId);
    const item = { id: this.nextId('paymentAccounts'), userId, type: input.type, accountName: input.accountName, accountNo: input.accountNo, bankName: input.bankName || '', isDefault: isFirst, createdAt: now(), updatedAt: now() };
    this.memory.paymentAccounts.push(item);
    return this.paymentDto(item);
  }

  async updatePaymentAccount(userId: number, id: number, input: Dict) {
    const result = await this.execute(
      'UPDATE payment_accounts SET type = ?, account_name = ?, account_no = ?, bank_name = ? WHERE id = ? AND user_id = ?',
      [ input.type, input.accountName, input.accountNo, input.bankName || '', id, userId ],
    );
    if (!result) {
      const item = this.memory.paymentAccounts.find(row => row.id === id && row.userId === userId);
      if (!item) throw publicError(404, '收款方式不存在');
      Object.assign(item, input, { updatedAt: now() });
      return this.paymentDto(item);
    }
    const item = (await this.paymentAccounts(userId)).find(row => row.id === id);
    if (!item) throw publicError(404, '收款方式不存在');
    return item;
  }

  async deletePaymentAccount(userId: number, id: number) {
    const result = await this.execute('DELETE FROM payment_accounts WHERE id = ? AND user_id = ?', [ id, userId ]);
    if (!result) this.memory.paymentAccounts = this.memory.paymentAccounts.filter(item => !(item.id === id && item.userId === userId));
  }

  async walletSummary(userId: number) {
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM wallet_accounts WHERE user_id = ?', [ userId ]);
    const row = rows ? rows[0] : this.memory.wallets.find(item => item.userId === userId);
    return {
      balance: Number(row?.balance || 0),
      bonusBalance: Number(row?.bonus_balance ?? row?.bonusBalance ?? 0),
      frozenAmount: Number(row?.frozen_amount ?? row?.frozenAmount ?? 0),
    };
  }

  async walletTransactions(userId: number, query: Dict, page: Page) {
    const type = query.type ? String(query.type) : '';
    const rows = await this.query<RowDataPacket[]>(
      `SELECT * FROM wallet_transactions WHERE user_id = ? ${type ? 'AND type = ?' : ''} ORDER BY id DESC LIMIT ? OFFSET ?`,
      type ? [ userId, type, page.pageSize, (page.page - 1) * page.pageSize ] : [ userId, page.pageSize, (page.page - 1) * page.pageSize ],
    );
    const mapper = (item: Dict) => ({ id: Number(item.id), type: item.type, direction: item.direction, amount: Number(item.amount), remark: item.remark, createdAt: item.created_at || item.createdAt });
    if (rows) {
      const countRows = await this.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM wallet_transactions WHERE user_id = ? ${type ? 'AND type = ?' : ''}`, type ? [ userId, type ] : [ userId ]);
      return { items: rows.map(mapper), total: Number(countRows?.[0]?.total || rows.length), page: page.page, pageSize: page.pageSize };
    }
    const result = pageSlice(this.memory.transactions.filter(item => item.userId === userId && (!type || item.type === type)), page);
    return { ...result, items: result.items.map(mapper) };
  }

  async coupons(userId: number, page: Page) {
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM coupons WHERE user_id = ? ORDER BY id DESC LIMIT ? OFFSET ?', [ userId, page.pageSize, (page.page - 1) * page.pageSize ]);
    const mapper = (item: Dict) => ({ id: Number(item.id), name: item.name, amount: Number(item.amount), minAmount: Number(item.min_amount ?? item.minAmount), status: item.status, expiredAt: item.expired_at || item.expiredAt });
    if (rows) {
      const countRows = await this.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM coupons WHERE user_id = ?', [ userId ]);
      return { items: rows.map(mapper), total: Number(countRows?.[0]?.total || rows.length), page: page.page, pageSize: page.pageSize };
    }
    const result = pageSlice(this.memory.coupons.filter(item => item.userId === userId), page);
    return { ...result, items: result.items.map(mapper) };
  }

  async bonuses(userId: number, page: Page) {
    return this.walletTransactions(userId, { type: 'bonus' }, page);
  }

  async createWithdrawal(userId: number, input: Dict) {
    const amount = money(input.amount);
    required(input.paymentAccountId, '请选择收款方式');
    const wallet = await this.walletSummary(userId);
    if (wallet.balance < amount) throw publicError(409, '可提现余额不足');
    const pool = await this.pool();

    if (!pool) {
      const walletRow = this.memory.wallets.find(item => item.userId === userId)!;
      walletRow.balance = Number((walletRow.balance - amount).toFixed(2));
      walletRow.frozenAmount = Number((walletRow.frozenAmount + amount).toFixed(2));
      const item = { id: this.nextId('withdrawals'), userId, amount, paymentAccountId: Number(input.paymentAccountId), status: 'pending', rejectReason: '', createdAt: now(), updatedAt: now() };
      this.memory.withdrawals.unshift(item);
      this.memory.transactions.unshift({ id: this.nextId('transactions'), userId, type: 'withdrawal', direction: 'out', amount, remark: '提现申请冻结', createdAt: now() });
      return this.withdrawalDto(item);
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('UPDATE wallet_accounts SET balance = balance - ?, frozen_amount = frozen_amount + ? WHERE user_id = ? AND balance >= ?', [ amount, amount, userId, amount ]);
      const [ result ] = await conn.query<ResultSetHeader>('INSERT INTO withdrawals (user_id, amount, payment_account_id, status) VALUES (?, ?, ?, ?)', [ userId, amount, input.paymentAccountId, 'pending' ]);
      await conn.query('INSERT INTO wallet_transactions (user_id, type, direction, amount, related_type, related_id, remark) VALUES (?, ?, ?, ?, ?, ?, ?)', [ userId, 'withdrawal', 'out', amount, 'withdrawal', result.insertId, '提现申请冻结' ]);
      await conn.commit();
      return this.withdrawal(userId, result.insertId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async withdrawals(userId: number, page: Page) {
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM withdrawals WHERE user_id = ? ORDER BY id DESC LIMIT ? OFFSET ?', [ userId, page.pageSize, (page.page - 1) * page.pageSize ]);
    if (rows) {
      const countRows = await this.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM withdrawals WHERE user_id = ?', [ userId ]);
      return { items: rows.map(item => this.withdrawalDto(item)), total: Number(countRows?.[0]?.total || rows.length), page: page.page, pageSize: page.pageSize };
    }
    const result = pageSlice(this.memory.withdrawals.filter(item => item.userId === userId), page);
    return { ...result, items: result.items.map(item => this.withdrawalDto(item)) };
  }

  async withdrawal(userId: number, id: number) {
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM withdrawals WHERE id = ? AND user_id = ?', [ id, userId ]);
    const row = rows ? rows[0] : this.memory.withdrawals.find(item => item.id === id && item.userId === userId);
    if (!row) throw publicError(404, '提现记录不存在');
    return this.withdrawalDto(row);
  }

  async team(userId: number, page: Page) {
    const rows = await this.query<RowDataPacket[]>('SELECT * FROM users WHERE inviter_id = ? ORDER BY id DESC LIMIT ? OFFSET ?', [ userId, page.pageSize, (page.page - 1) * page.pageSize ]);
    if (rows) {
      const countRows = await this.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM users WHERE inviter_id = ?', [ userId ]);
      return { items: rows.map(item => this.userDto(item)), total: Number(countRows?.[0]?.total || rows.length), page: page.page, pageSize: page.pageSize };
    }
    const result = pageSlice(this.memory.users.filter(item => item.inviterId === userId), page);
    return { ...result, items: result.items.map(item => this.userDto(item)) };
  }
}
