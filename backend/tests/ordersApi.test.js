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
const patch = (id, body) => send('patch', `/api/orders/${id}`, body);
const activity = async (id) => (await send('get', `/api/orders/${id}/activity`)).body.data;

/** The API refuses past due dates, so a late order has to be made late afterwards. */
async function createLateOrder(overrides) {
  const { id } = await createOrder(overrides);
  db.prepare('UPDATE orders SET due_date = ? WHERE id = ?').run('2027-01-07', id);
  return id;
}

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

  test('uses sensible defaults when the optional fields are left out', async () => {
    expect(await createOrder()).toMatchObject({
      customerName: '',
      customerImportance: 'Standard',
      blocksOtherOrders: false,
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
    ['an unknown importance', { customerImportance: 'VIP' }, 'customerImportance'],
    ['text for a yes or no field', { blocksOtherOrders: 'yes' }, 'blocksOtherOrders'],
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

  test('searches by customer too', async () => {
    await createOrder({ customerName: 'Borneo Pumps' });
    await createOrder({ customerName: 'Selat Marine' });
    const response = await send('get', '/api/orders?search=borneo');
    expect(response.body.data.map((order) => order.customerName)).toEqual(['Borneo Pumps']);
  });

  test('lists only open orders that are late', async () => {
    await createOrder({ productName: 'On time' });
    await createLateOrder({ productName: 'Late' });
    const cancelled = await createLateOrder({ productName: 'Late but cancelled' });
    await patch(cancelled, { status: 'Cancelled', reason: 'Not needed' });

    for (const sort of ['priority', 'dueDate']) {
      const response = await send('get', `/api/orders?overdue=true&sort=${sort}`);
      expect(names(response)).toEqual(['Late']);
      expect(response.body.data[0].daysOverdue).toBe(3);
    }
  });

  test('treats % in a search as text, not as a wildcard', async () => {
    await createOrder({ productName: 'Steel shaft' });
    await createOrder({ productName: '50% alloy' });
    expect(names(await send('get', '/api/orders?search=%25'))).toEqual(['50% alloy']);
  });

  test.each(['page=0', 'pageSize=101', 'status=Lost', 'sort=password', 'direction=up', 'overdue=maybe'])(
    'rejects ?%s',
    async (query) => {
      expect((await send('get', `/api/orders?${query}`)).status).toBe(400);
    },
  );
});

describe('PATCH /api/orders/:id', () => {
  test('moves an order from Pending to Completed', async () => {
    const { id } = await createOrder();
    expect((await patch(id, { status: 'Completed' })).status).toBe(409);
    expect((await patch(id, { status: 'In Progress' })).body.data.status).toBe('In Progress');
    expect((await patch(id, { status: 'Completed' })).body.data.status).toBe('Completed');
  });

  test.each(['On Hold', 'Cancelled'])('needs a reason for %s', async (status) => {
    const { id } = await createOrder();

    const refused = await patch(id, { status, reason: '  ' });
    expect(refused.status).toBe(400);
    expect(refused.body.error.details).toHaveProperty('reason');

    const accepted = await patch(id, { status, reason: 'Waiting for steel' });
    expect(accepted.body.data.status).toBe(status);
  });

  test('reopens a completed order only with a reason', async () => {
    const { id } = await createOrder();
    await patch(id, { status: 'In Progress' });
    await patch(id, { status: 'Completed' });

    expect((await patch(id, { status: 'In Progress' })).status).toBe(400);
    const reopened = await patch(id, { status: 'In Progress', reason: 'Completed by mistake' });
    expect(reopened.body.data.status).toBe('In Progress');
  });

  test('a cancelled order stays cancelled', async () => {
    const { id } = await createOrder();
    await patch(id, { status: 'Cancelled', reason: 'Customer withdrew' });
    expect((await patch(id, { status: 'Pending', reason: 'Oops' })).status).toBe(409);
  });

  test('corrects the quantity only while Pending or On Hold', async () => {
    const { id } = await createOrder();
    const correct = (quantity) => patch(id, { quantity, reason: 'Typing mistake' });

    expect((await patch(id, { quantity: 60 })).status).toBe(400); // no reason
    expect((await correct(0)).status).toBe(400);
    expect((await correct(60)).body.data.quantity).toBe(60);

    await patch(id, { status: 'In Progress' });
    expect((await correct(70)).status).toBe(409);

    await patch(id, { status: 'On Hold', reason: 'Checking the quantity' });
    expect((await correct(70)).body.data.quantity).toBe(70);
  });

  test('sets the priority by hand and back to automatic', async () => {
    const { id, priority } = await createOrder();

    const manual = await patch(id, { priorityOverride: 'High', reason: 'Asked by the director' });
    expect(manual.body.data.priority).toEqual({ score: 100, level: 'High', isManual: true });

    const automatic = await patch(id, { priorityOverride: null, reason: 'No longer urgent' });
    expect(automatic.body.data.priority).toEqual(priority);
  });

  test('refuses a change based on an old version of the order', async () => {
    const { id, version } = await createOrder();
    await patch(id, { status: 'In Progress', version });

    const response = await patch(id, { status: 'On Hold', reason: 'No steel', version });

    expect(response.status).toBe(409);
    expect(await activity(id)).toHaveLength(2);
  });

  test.each([
    ['an unknown status', { status: 'Lost' }],
    ['an unknown priority', { priorityOverride: 'Urgent' }],
    ['nothing to change', {}],
    ['two changes at once', { status: 'In Progress', quantity: 5 }],
  ])('rejects %s', async (_name, body) => {
    const { id } = await createOrder();
    expect((await patch(id, body)).status).toBe(400);
  });

  test.each(['999', 'abc', '-1'])('returns 404 for order %s', async (id) => {
    expect((await patch(id, { status: 'In Progress' })).status).toBe(404);
  });
});

describe('GET /api/orders/:id/activity', () => {
  test('shows who changed what and why, newest first', async () => {
    const { id } = await createOrder();
    await patch(id, { quantity: 60, reason: 'Typing mistake' });
    await patch(id, { priorityOverride: 'High', reason: 'Key customer called' });

    expect(await activity(id)).toMatchObject([
      { change: 'priority', oldValue: 'Automatic', newValue: 'High', reason: 'Key customer called' },
      { change: 'quantity', oldValue: '50', newValue: '60', reason: 'Typing mistake' },
      { change: 'created', newValue: 'Pending', username: 'manager' },
    ]);
  });

  test('a refused change is not logged', async () => {
    const { id } = await createOrder();
    await patch(id, { status: 'Completed' });
    expect(await activity(id)).toHaveLength(1);
  });

  test('returns 404 for an order that does not exist', async () => {
    expect((await send('get', '/api/orders/999/activity')).status).toBe(404);
  });
});
