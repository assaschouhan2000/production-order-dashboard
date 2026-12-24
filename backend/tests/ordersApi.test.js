const jwt = require('jsonwebtoken');
const request = require('supertest');
const { createApp } = require('../src/app');
const { openDatabase } = require('../src/db/connection');

const TODAY = '2027-01-10';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  manager: { username: 'manager', password: 'test-password' },
};
const validOrder = { productName: 'Steel shaft', quantity: 50, dueDate: '2027-01-20' };

let db;
let app;
let token;

beforeEach(async () => {
  db = openDatabase(':memory:');
  app = createApp({ db, config, getToday: () => TODAY });
  const login = await request(app).post('/api/auth/login').send(config.manager);
  token = login.body.data.token;
});

afterEach(() => db.close());

const send = (method, path, body) =>
  request(app)[method](path).set('Authorization', `Bearer ${token}`).send(body);
const createOrder = async (overrides) =>
  (await send('post', '/api/orders', { ...validOrder, ...overrides })).body.data;

describe('authentication', () => {
  test('rejects a request with no token', async () => {
    const response = await request(app).get('/api/orders');
    expect(response.status).toBe(401);
  });

  test('rejects a token signed with another secret', async () => {
    token = jwt.sign({ role: 'manager' }, 'someone-elses-secret');
    expect((await send('get', '/api/orders')).status).toBe(401);
  });

  test('rejects a wrong password', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ username: 'manager', password: 'nope' });
    expect(response.status).toBe(401);
  });

  test('blocks repeated failed logins', async () => {
    const attempt = () =>
      request(app).post('/api/auth/login').send({ username: 'manager', password: 'nope' });
    for (let i = 0; i < 10; i += 1) await attempt();
    expect((await attempt()).status).toBe(429);
  });
});

describe('POST /api/orders', () => {
  test('creates a pending order with a priority', async () => {
    const response = await send('post', '/api/orders', { ...validOrder, productName: '  Shaft  ' });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      id: 1,
      productName: 'Shaft',
      quantity: 50,
      status: 'Pending',
      dueDate: '2027-01-20',
      priority: { score: expect.any(Number), level: expect.any(String) },
    });
  });

  test('accepts an order due today', async () => {
    const response = await send('post', '/api/orders', { ...validOrder, dueDate: TODAY });
    expect(response.status).toBe(201);
  });

  test.each([
    ['a blank product name', { productName: '   ' }, 'productName'],
    ['a product name that is too long', { productName: 'x'.repeat(121) }, 'productName'],
    ['a quantity of zero', { quantity: 0 }, 'quantity'],
    ['a negative quantity', { quantity: -5 }, 'quantity'],
    ['a fractional quantity', { quantity: 1.5 }, 'quantity'],
    ['a quantity sent as text', { quantity: '5' }, 'quantity'],
    ['a date that does not exist', { dueDate: '2027-02-30' }, 'dueDate'],
    ['a date in the wrong format', { dueDate: '20/01/2027' }, 'dueDate'],
    ['a due date in the past', { dueDate: '2027-01-09' }, 'dueDate'],
  ])('rejects %s and saves nothing', async (_name, overrides, field) => {
    const response = await send('post', '/api/orders', { ...validOrder, ...overrides });

    expect(response.status).toBe(400);
    expect(Object.keys(response.body.error.details)).toEqual([field]);
    expect((await send('get', '/api/orders')).body.pagination.total).toBe(0);
  });

  test('reports every invalid field at once', async () => {
    const response = await send('post', '/api/orders', {});
    expect(Object.keys(response.body.error.details)).toEqual(['productName', 'quantity', 'dueDate']);
  });

  test('returns 400 for a body that is not JSON', async () => {
    const response = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send('{oops');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});

describe('GET /api/orders', () => {
  const names = (response) => response.body.data.map((order) => order.productName);

  test('puts the highest priority first', async () => {
    await createOrder({ productName: 'Later', dueDate: '2027-03-01' });
    await createOrder({ productName: 'Urgent', dueDate: '2027-01-11', quantity: 900 });

    expect(names(await send('get', '/api/orders'))).toEqual(['Urgent', 'Later']);
  });

  test('splits results into pages', async () => {
    for (const productName of ['A', 'B', 'C']) await createOrder({ productName });

    const response = await send('get', '/api/orders?sort=id&direction=asc&pageSize=2&page=2');

    expect(names(response)).toEqual(['C']);
    expect(response.body.pagination).toEqual({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
  });

  test('filters by status and by product name', async () => {
    const { id } = await createOrder({ productName: 'Steel shaft' });
    await createOrder({ productName: 'Rubber seal' });
    await send('patch', `/api/orders/${id}`, { status: 'In Progress' });

    expect(names(await send('get', '/api/orders?status=In%20Progress'))).toEqual(['Steel shaft']);
    expect(names(await send('get', '/api/orders?search=rubber'))).toEqual(['Rubber seal']);
  });

  test('treats % in a search as text, not as a wildcard', async () => {
    await createOrder({ productName: 'Steel shaft' });
    await createOrder({ productName: '50% alloy' });
    expect(names(await send('get', '/api/orders?search=%25'))).toEqual(['50% alloy']);
  });

  test.each(['page=0', 'pageSize=101', 'status=Lost', 'sort=password', 'direction=up'])(
    'rejects ?%s',
    async (query) => {
      expect((await send('get', `/api/orders?${query}`)).status).toBe(400);
    },
  );
});

describe('PATCH /api/orders/:id', () => {
  test('follows Pending, In Progress, Completed and then stops', async () => {
    const { id } = await createOrder();
    const patch = (status) => send('patch', `/api/orders/${id}`, { status });

    expect((await patch('Completed')).status).toBe(409);
    expect((await patch('In Progress')).body.data.status).toBe('In Progress');
    expect((await patch('Pending')).body.data.status).toBe('Pending');
    await patch('In Progress');
    expect((await patch('Completed')).body.data.status).toBe('Completed');
    expect((await patch('Pending')).status).toBe(409);
  });

  test('rejects an unknown status', async () => {
    const { id } = await createOrder();
    expect((await send('patch', `/api/orders/${id}`, { status: 'Lost' })).status).toBe(400);
  });

  test.each(['999', 'abc', '-1'])('returns 404 for order %s', async (id) => {
    const response = await send('patch', `/api/orders/${id}`, { status: 'In Progress' });
    expect(response.status).toBe(404);
  });
});
