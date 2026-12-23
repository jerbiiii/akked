// Vrai module de l'app, avec la base et les services externes remplacés par des faux.
require('reflect-metadata');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { Module, ValidationPipe } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app.module');
const { ConfirmationService } = require('../dist/confirmation/confirmation.service');
const { OrdersService } = require('../dist/orders/orders.service');
const { PrismaService } = require('../dist/prisma.service');
const { TwilioService } = require('../dist/integrations/twilio.service');

const PASSWORD = 'mot-de-passe-de-test';
const calls = [];
const deleted = [];
const ordersPrisma = {
  order: { deleteMany: async (q) => { deleted.push(q); return { count: q.where.id === 'existe' ? 1 : 0 }; } },
};
const trials = [];
const trialsPrisma = {
  voiceTrial: { create: async ({ data }) => trials.unshift({ id: String(trials.length), ...data }), findMany: async () => trials },
};
const fakes = new Map([
  [PrismaService, trialsPrisma],
  [OrdersService, Object.assign(new OrdersService(ordersPrisma, {}), { list: () => [], stats: () => ({ total: 0 }) })],
  [ConfirmationService, { applyIntent: (...a) => calls.push(a), handleIncomingWhatsapp: (m) => calls.push(m) }],
]);
const PUBLIC_URL = 'https://api.test';
let app, base;

before(async () => {
  Object.assign(process.env, { DASHBOARD_PASSWORD: PASSWORD, PUBLIC_URL, TWILIO_AUTH_TOKEN: 'twilio-test', WA_APP_SECRET: 'wa-test' });
  const controllers = Reflect.getMetadata('controllers', AppModule);
  const providers = Reflect.getMetadata('providers', AppModule)
    .filter((p) => p.name !== 'QueueService')
    .map((p) => (fakes.has(p) ? { provide: p, useValue: fakes.get(p) } : p));
  class TestModule {}
  Module({ controllers, providers })(TestModule);
  app = await NestFactory.create(TestModule, { rawBody: true, logger: false });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
});
after(() => app?.close());

const login = (password, ip = '1.1.1.1') =>
  fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': ip },
    body: JSON.stringify({ password }),
  });
const get = (path, token) => fetch(base + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

test('/health reste public (GET et HEAD)', async () => {
  assert.equal((await get('/health')).status, 200);
  assert.equal((await fetch(`${base}/health`, { method: 'HEAD' })).status, 200);
});

test('toutes les routes /orders refusent une requête sans jeton', async () => {
  for (const p of ['/orders', '/orders/stats']) assert.equal((await get(p)).status, 401, p);
  for (const p of ['', '/import', '/x/start', '/x/call', '/x/simulate/text', '/x/simulate/voice', '/x/status'])
    assert.equal((await fetch(`${base}/orders${p}`, { method: 'POST' })).status, 401, p);
});

test('suppression : refusée sans jeton, 204 avec, 404 si la commande est absente', async () => {
  const { token } = await (await login(PASSWORD)).json();
  const del = (id, t) => fetch(`${base}/orders/${id}`, { method: 'DELETE', headers: t ? { Authorization: `Bearer ${t}` } : {} });
  assert.equal((await del('existe')).status, 401);
  assert.deepEqual(deleted, []);
  assert.equal((await del('existe', token)).status, 204);
  assert.deepEqual(deleted, [{ where: { id: 'existe' } }]);
  assert.equal((await del('absente', token)).status, 404);
});

test('mesure vocale : protégée, validée, résumé exact', async () => {
  const { token } = await (await login(PASSWORD)).json();
  const post = (body, t) =>
    fetch(`${base}/trials`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(t && { Authorization: `Bearer ${t}` }) },
      body: JSON.stringify(body),
    });
  assert.equal((await get('/trials')).status, 401);
  assert.equal((await post({ text: 'a', detected: 'confirm', expected: 'confirm' })).status, 401);
  assert.equal((await post({ text: 'a', detected: 'confirm', expected: 'autre' }, token)).status, 400);
  assert.equal(trials.length, 0);
  await post({ text: 'a', detected: 'confirm', expected: 'confirm' }, token);
  await post({ text: '', detected: 'unclear', expected: 'cancel' }, token);
  const summary = await (await post({ text: 'c', detected: 'confirm', expected: 'cancel' }, token)).json();
  assert.deepEqual([summary.total, summary.correct, summary.wrongActions], [3, 1, 1]);
  assert.deepEqual(summary.errors.map((e) => e.text), ['c', '']);
  assert.deepEqual(await (await get('/trials', token)).json(), summary);
});

test('commande supprimée : relance, appel et bouton ignorés, autres erreurs conservées', async () => {
  const jobs = {};
  let find = async () => null;
  const prisma = { order: { findUnique: () => find(), count: async () => 0 } };
  const queue = { register: async (name, handler) => (jobs[name] = handler) };
  const service = new ConfirmationService(prisma, {}, { isConfigured: () => true }, {}, queue);
  await service.onApplicationBootstrap();
  await jobs['akked-reminder']({ orderId: 'x' });
  await jobs['akked-call']({ orderId: 'x' });
  await service.handleIncomingWhatsapp({ type: 'button', from: '216', button: { payload: 'CONFIRM:x' } });
  find = async () => { throw new Error('base indisponible'); };
  await assert.rejects(jobs['akked-reminder']({ orderId: 'x' }), /base indisponible/);
});

test('bon mot de passe : jeton accepté', async () => {
  const res = await login(PASSWORD);
  assert.equal(res.status, 200);
  assert.equal((await get('/orders', (await res.json()).token)).status, 200);
});

test('jetons modifiés, prolongés, expirés ou malformés refusés', async () => {
  const { token } = await (await login(PASSWORD)).json();
  const [exp, sig] = token.split('.');
  const bad = [`${Number(exp) + 1}.${sig}`, `${exp}.x`, `${token}.x`, `${exp}.`, '.', 'undefined'];
  for (const t of bad) assert.equal((await get('/orders', t)).status, 401, t);
  const realNow = Date.now;
  Date.now = () => realNow() + 8 * 24 * 3600 * 1000;
  try {
    assert.equal((await get('/orders', token)).status, 401);
  } finally {
    Date.now = realNow;
  }
});

test('changer le mot de passe déconnecte ; mot de passe absent ou court : API fermée', async () => {
  const { token } = await (await login(PASSWORD)).json();
  try {
    process.env.DASHBOARD_PASSWORD = 'un-autre-mot-de-passe';
    assert.equal((await get('/orders', token)).status, 401);
    for (const p of ['', 'court']) {
      process.env.DASHBOARD_PASSWORD = p;
      assert.equal((await login(p || 'x')).status, 503);
      assert.equal((await get('/orders', token)).status, 503);
    }
  } finally {
    process.env.DASHBOARD_PASSWORD = PASSWORD;
  }
});

test('10 échecs bloquent ce visiteur, pas les autres', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await login('faux', '9.9.9.9')).status, 401);
  assert.equal((await login(PASSWORD, '9.9.9.9')).status, 429);
  assert.equal((await login(PASSWORD, '8.8.8.8')).status, 200);
});

test('webhook WhatsApp : signature obligatoire', async () => {
  const body = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id: 'm1' }] } }] }] });
  const post = (sig) =>
    fetch(`${base}/webhooks/whatsapp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(sig && { 'x-hub-signature-256': sig }) },
      body,
    });
  const good = `sha256=${createHmac('sha256', 'wa-test').update(body).digest('hex')}`;
  calls.length = 0;
  assert.equal((await post()).status, 403);
  assert.equal((await post('sha256=faux')).status, 403);
  delete process.env.WA_APP_SECRET;
  assert.equal((await post(good)).status, 403);
  process.env.WA_APP_SECRET = 'wa-test';
  assert.equal(calls.length, 0);
  assert.equal((await post(good)).status, 200);
  assert.equal(calls.length, 1);
  assert.equal((await get('/webhooks/whatsapp?hub.mode=subscribe&hub.challenge=1')).status, 403);
});

test('webhook Twilio : signature obligatoire', async () => {
  const path = '/voice/digits/abc?attempt=1';
  const params = { Digits: '1', CallSid: 'CA1' };
  const post = (sig) =>
    fetch(base + path, { method: 'POST', headers: sig ? { 'x-twilio-signature': sig } : {}, body: new URLSearchParams(params) });
  const good = createHmac('sha1', 'twilio-test').update(`${PUBLIC_URL}${path}CallSidCA1Digits1`).digest('base64');
  calls.length = 0;
  assert.equal((await post()).status, 403);
  assert.equal((await post('faux')).status, 403);
  assert.equal(calls.length, 0);
  assert.equal((await post(good)).status, 200);
  assert.deepEqual(calls, [['abc', 'confirm']]);
});

test('les identifiants Twilio ne partent pas vers un autre site', async () => {
  await assert.rejects(new TwilioService().downloadRecording('https://api.twilio.com.exemple.test/x'), /refusée/);
});
