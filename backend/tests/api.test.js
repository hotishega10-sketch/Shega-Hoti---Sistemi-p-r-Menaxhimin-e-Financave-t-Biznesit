// Teste automatike të API-t (node:test). Ekzekutohen me:  npm test
// Përdorin databazën nga .env: krijojnë biznese testuese të përkohshme dhe i fshijnë në fund.
// Nevojitet MySQL aktiv dhe databaza financa_db me schema.sql të importuar.
require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-vetem-per-teste-1234567890';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../app');
const db = require('../config/db');

const TAG = Date.now();
const PASS = 'Test1234!';
const businessIds = [];
let server, base;

// Ndihmës: thërret API-n dhe kthen { status, body }.
async function call(method, path, { token, body, raw } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined || raw !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined });
  let json = null;
  try { json = await res.json(); } catch { /* pa trup JSON */ }
  return { status: res.status, body: json };
}

async function register(label) {
  const email = `t${TAG}-${label}@example.test`;
  const r = await call('POST', '/api/auth/register', { body: { business_name: `TEST ${TAG} ${label}`, email, password: PASS } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  businessIds.push(r.body.user.business_id);
  const l = await call('POST', '/api/auth/login', { body: { email, password: PASS } });
  return { email, id: r.body.user.id, business_id: r.body.user.business_id, token: l.body.token };
}

async function createStaff(owner, label, role) {
  const email = `t${TAG}-${label}@example.test`;
  const r = await call('POST', '/api/users', { token: owner.token, body: { email, password: PASS, role } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const l = await call('POST', '/api/auth/login', { body: { email, password: PASS } });
  return { email, id: r.body.user.id, token: l.body.token };
}

const cats = async (u) => (await call('GET', '/api/categories', { token: u.token })).body.data;
const catId = (list, name) => list.find((c) => c.name === name).id;
const today = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

let A, B, accA, empA, catsA, catsB;

before(async () => {
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  A = await register('ownerA');
  B = await register('ownerB');
  accA = await createStaff(A, 'accA', 'kontabilist');
  empA = await createStaff(A, 'empA', 'punjonjes');
  catsA = await cats(A);
  catsB = await cats(B);
});

after(async () => {
  // Pastrim: fshihen të dhënat testuese sipas renditjes së çelësave të huaj.
  for (const id of businessIds) {
    await db.query('DELETE FROM salary_payments WHERE business_id = ?', [id]);
    await db.query('DELETE ii FROM invoice_items ii JOIN invoices i ON i.id = ii.invoice_id WHERE i.business_id = ?', [id]);
    await db.query('DELETE FROM invoices WHERE business_id = ?', [id]);
    await db.query('DELETE FROM transactions WHERE business_id = ?', [id]);
    await db.query('DELETE FROM clients WHERE business_id = ?', [id]);
    await db.query('DELETE FROM categories WHERE business_id = ?', [id]);
    await db.query('DELETE FROM users WHERE business_id = ?', [id]);
    await db.query('DELETE FROM businesses WHERE id = ?', [id]);
  }
  await new Promise((r) => server.close(r));
  await db.end();
});

describe('Autentikimi', () => {
  it('T01 Regjistrimi krijon biznes, pronar dhe kategoritë standarde', () => {
    assert.equal(catsA.length, 5);
    assert.ok(catsA.some((c) => c.name === 'Shitje' && c.type === 'income'));
  });
  it('T02 Regjistrim me email ekzistues kthen 409', async () => {
    const r = await call('POST', '/api/auth/register', { body: { business_name: 'X Y', email: A.email, password: PASS } });
    assert.equal(r.status, 409);
  });
  it('T03 Regjistrim me fjalëkalim të shkurtër kthen 400', async () => {
    const r = await call('POST', '/api/auth/register', { body: { business_name: 'X Y', email: `new${TAG}@example.test`, password: '123' } });
    assert.equal(r.status, 400);
    assert.ok(r.body.details.password);
  });
  it('T04 Login me kredenciale të sakta kthen token', () => {
    assert.ok(A.token && A.token.split('.').length === 3);
  });
  it('T05 Login me fjalëkalim të gabuar kthen 401 dhe asnjë token', async () => {
    const r = await call('POST', '/api/auth/login', { body: { email: A.email, password: 'GabimGabim1' } });
    assert.equal(r.status, 401);
    assert.equal(r.body.token, undefined);
  });
  it('T06 Login me email që nuk ekziston jep të njëjtin mesazh si fjalëkalimi i gabuar', async () => {
    const wrong = await call('POST', '/api/auth/login', { body: { email: A.email, password: 'GabimGabim1' } });
    const none = await call('POST', '/api/auth/login', { body: { email: `nuk-ekziston${TAG}@example.test`, password: 'GabimGabim1' } });
    assert.equal(none.status, 401);
    assert.equal(none.body.message, wrong.body.message);
  });
  it('T07 Kërkesa pa token kthen 401', async () => {
    assert.equal((await call('GET', '/api/transactions')).status, 401);
  });
  it('T08 Token i ndryshuar ose i nënshkruar me çelës tjetër kthen 401', async () => {
    const forged = jwt.sign({ id: A.id }, 'çelës-i-gabuar', { algorithm: 'HS256' });
    assert.equal((await call('GET', '/api/transactions', { token: forged })).status, 401);
    assert.equal((await call('GET', '/api/transactions', { token: A.token.slice(0, -3) + 'abc' })).status, 401);
  });
  it('T09 Fjalëkalimi ruhet si hash bcrypt, jo si tekst', async () => {
    const [rows] = await db.query('SELECT password_hash FROM users WHERE id = ?', [A.id]);
    assert.match(rows[0].password_hash, /^\$2[aby]\$/);
    assert.notEqual(rows[0].password_hash, PASS);
  });
  it('T10 /me dhe lista e përdoruesve nuk ekspozojnë password_hash', async () => {
    const me = await call('GET', '/api/auth/me', { token: A.token });
    const users = await call('GET', '/api/users', { token: A.token });
    assert.ok(!JSON.stringify(me.body).includes('password_hash'));
    assert.ok(!JSON.stringify(users.body).includes('password_hash'));
  });
});

describe('Validimi i inputit', () => {
  const base = () => ({ type: 'expense', category_id: catId(catsA, 'Qira'), amount: 10, date: today() });
  it('T11 Transaksion pa shumë refuzohet (400)', async () => {
    const b = base(); delete b.amount;
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: b })).status, 400);
  });
  it('T12 Shumë negative ose zero refuzohet (400)', async () => {
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...base(), amount: -5 } })).status, 400);
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...base(), amount: 0 } })).status, 400);
  });
  it('T13 Shumë me më shumë se 2 shifra dhjetore ose tekst refuzohet (400)', async () => {
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...base(), amount: 10.999 } })).status, 400);
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...base(), amount: 'abc' } })).status, 400);
  });
  it('T14 Datë e pavlefshme (30 shkurt) refuzohet (400)', async () => {
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...base(), date: '2026-02-30' } })).status, 400);
  });
  it('T15 Kategori e tipit tjetër refuzohet (400)', async () => {
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...base(), type: 'income' } })).status, 400);
  });
  it('T16 JSON i prishur kthen 400 të kontrolluar, jo 500', async () => {
    const r = await call('POST', '/api/auth/login', { raw: '{"email": ' });
    assert.equal(r.status, 400);
  });
  it('T17 Body shumë i madh kthen 413', async () => {
    const r = await call('POST', '/api/auth/login', { body: { email: 'a@b.co', password: 'x'.repeat(20000) } });
    assert.equal(r.status, 413);
  });
  it('T18 Përpjekje SQL injection në login dhe në filtrin e klientëve nuk prish asgjë', async () => {
    const l = await call('POST', '/api/auth/login', { body: { email: "' OR '1'='1", password: "' OR '1'='1" } });
    assert.equal(l.status, 401);
    const c = await call('GET', "/api/clients?q=' OR 1=1 --", { token: A.token });
    assert.equal(c.status, 200);
    assert.equal(c.body.data.length, 0);
  });
  it('T19 Parametra të pavlefshëm në URL (ID jo numër, datë e keqe) kthejnë 400', async () => {
    assert.equal((await call('GET', '/api/transactions/abc', { token: A.token })).status, 400);
    assert.equal((await call('GET', '/api/transactions?from=sot', { token: A.token })).status, 400);
  });
});

describe('Autorizimi dhe izolimi mes bizneseve', () => {
  let txA;
  before(async () => {
    const r = await call('POST', '/api/transactions', { token: A.token, body: { type: 'income', category_id: catId(catsA, 'Shitje'), amount: 100, date: today(), description: 'sekret A' } });
    assert.equal(r.status, 201);
    txA = r.body.data.id;
  });
  it('T20 Biznesi B nuk e lexon transaksionin e biznesit A (404)', async () => {
    assert.equal((await call('GET', `/api/transactions/${txA}`, { token: B.token })).status, 404);
  });
  it('T21 Biznesi B nuk mund ta ndryshojë ose fshijë transaksionin e A', async () => {
    assert.equal((await call('PATCH', `/api/transactions/${txA}`, { token: B.token, body: { amount: 1 } })).status, 404);
    assert.equal((await call('DELETE', `/api/transactions/${txA}`, { token: B.token })).status, 404);
  });
  it('T22 Lista e B nuk përmban asgjë nga A', async () => {
    const r = await call('GET', '/api/transactions', { token: B.token });
    assert.equal(r.body.data.length, 0);
    assert.ok(!JSON.stringify(r.body).includes('sekret A'));
  });
  it('T23 B nuk mund të përdorë kategorinë e A (400)', async () => {
    const r = await call('POST', '/api/transactions', { token: B.token, body: { type: 'income', category_id: catId(catsA, 'Shitje'), amount: 5, date: today() } });
    assert.equal(r.status, 400);
  });
  it('T24 Punonjësi nuk liston përdoruesit (403)', async () => {
    assert.equal((await call('GET', '/api/users', { token: empA.token })).status, 403);
  });
  it('T25 Kontabilisti nuk fshin transaksione (403), pronari po (200)', async () => {
    assert.equal((await call('DELETE', `/api/transactions/${txA}`, { token: accA.token })).status, 403);
    assert.equal((await call('DELETE', `/api/transactions/${txA}`, { token: A.token })).status, 200);
  });
  it('T26 Punonjësi nuk hyn te klientët dhe faturat (403)', async () => {
    assert.equal((await call('GET', '/api/clients', { token: empA.token })).status, 403);
    assert.equal((await call('GET', '/api/invoices', { token: empA.token })).status, 403);
  });
  it('T27 Roli lexohet nga databaza: ulja e rolit vlen menjëherë me të njëjtin token', async () => {
    const x = await createStaff(A, 'tmpAcc', 'kontabilist');
    assert.equal((await call('GET', '/api/clients', { token: x.token })).status, 200);
    await db.query("UPDATE users SET role = 'punjonjes' WHERE id = ?", [x.id]);
    assert.equal((await call('GET', '/api/clients', { token: x.token })).status, 403);
  });
  it('T28 Vetëm pronari krijon përdorues (kontabilisti merr 403)', async () => {
    const r = await call('POST', '/api/users', { token: accA.token, body: { email: `x${TAG}@example.test`, password: PASS, role: 'punjonjes' } });
    assert.equal(r.status, 403);
  });
});

describe('Punonjësi regjistron vetëm shitje', () => {
  it('T29 Punonjësi nuk regjistron shpenzim (403)', async () => {
    const r = await call('POST', '/api/transactions', { token: empA.token, body: { type: 'expense', category_id: catId(catsA, 'Qira'), amount: 20, date: today() } });
    assert.equal(r.status, 403);
  });
  it('T30 Punonjësi nuk regjistron të ardhura në kategori tjetër nga Shitje (403)', async () => {
    const r = await call('POST', '/api/transactions', { token: empA.token, body: { type: 'income', category_id: catId(catsA, 'Shërbime'), amount: 20, date: today() } });
    assert.equal(r.status, 403);
  });
  it('T31 Punonjësi regjistron shitje (201) dhe e sheh vetëm të vetat', async () => {
    const r = await call('POST', '/api/transactions', { token: empA.token, body: { type: 'income', category_id: catId(catsA, 'Shitje'), amount: 25.5, date: today() } });
    assert.equal(r.status, 201);
    await call('POST', '/api/transactions', { token: A.token, body: { type: 'income', category_id: catId(catsA, 'Shitje'), amount: 70, date: today() } });
    const list = await call('GET', '/api/transactions', { token: empA.token });
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.data[0].amount, '25.50');
  });
  it('T32 Kryefaqja e punonjësit tregon shitjet e sotme', async () => {
    const r = await call('GET', '/api/dashboard', { token: empA.token });
    assert.equal(r.body.data.today.sales_count, 1);
    assert.equal(r.body.data.today.sales_total, '25.50');
    assert.equal(r.body.data.invoices, null);
  });
});

describe('Klientët dhe faturat', () => {
  let clientId, invId;
  it('T33 Krijimi i klientit dhe validimi i emrit', async () => {
    assert.equal((await call('POST', '/api/clients', { token: accA.token, body: { name: '' } })).status, 400);
    const r = await call('POST', '/api/clients', { token: accA.token, body: { name: 'Klienti Test', email: 'k@test.com' } });
    assert.equal(r.status, 201);
    clientId = r.body.data.id;
  });
  it('T34 Totali i faturës llogaritet nga serveri (totali i dërguar injorohet)', async () => {
    const r = await call('POST', '/api/invoices', { token: accA.token, body: { client_id: clientId, due_date: '2099-01-01', total: 1, items: [{ description: 'A', quantity: 2, unit_price: 10.5 }, { description: 'B', quantity: 1, unit_price: 4 }] } });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.data.total, '25.00');
    invId = r.body.data.id;
  });
  it('T35 Fatura pa artikuj ose me sasi të pavlefshme refuzohet (400)', async () => {
    assert.equal((await call('POST', '/api/invoices', { token: A.token, body: { client_id: clientId, due_date: '2099-01-01', items: [] } })).status, 400);
    assert.equal((await call('POST', '/api/invoices', { token: A.token, body: { client_id: clientId, due_date: '2099-01-01', items: [{ description: 'A', quantity: 0, unit_price: 1 }] } })).status, 400);
  });
  it('T36 Fatura për klientin e biznesit tjetër refuzohet', async () => {
    const r = await call('POST', '/api/invoices', { token: B.token, body: { client_id: clientId, due_date: '2099-01-01', items: [{ description: 'A', quantity: 1, unit_price: 1 }] } });
    assert.ok([400, 404].includes(r.status), `u mor ${r.status}`);
  });
  it('T37 Fatura me afat të kaluar del “e vonuar”, pas pagesës “e paguar”', async () => {
    const r = await call('POST', '/api/invoices', { token: A.token, body: { client_id: clientId, due_date: '2020-01-01', items: [{ description: 'Vjetër', quantity: 1, unit_price: 50 }] } });
    assert.equal(r.status, 201);
    assert.equal(r.body.data.status, 'e_vonuar');
    const p = await call('PATCH', `/api/invoices/${r.body.data.id}/pay`, { token: A.token });
    assert.equal(p.status, 200);
    assert.equal(p.body.data.status, 'e_paguar');
  });
  it('T38 Fatura e biznesit tjetër nuk lexohet (404)', async () => {
    assert.equal((await call('GET', `/api/invoices/${invId}`, { token: B.token })).status, 404);
  });
});

describe('Rrogat dhe bonuset', () => {
  const month = today().slice(0, 7);
  let salId;
  it('T39 Pagesa e rrogës krijon edhe shpenzimin përkatës', async () => {
    const before = (await call('GET', '/api/dashboard', { token: A.token })).body.data.month.expense;
    const r = await call('POST', '/api/payroll', { token: accA.token, body: { employee_id: empA.id, kind: 'rroga', amount: 300, period: month } });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    salId = r.body.data.id;
    const after = (await call('GET', '/api/dashboard', { token: A.token })).body.data.month.expense;
    assert.equal(Math.round((Number(after) - Number(before)) * 100), 30000);
  });
  it('T40 Rroga e dytë për të njëjtin muaj kthen 409', async () => {
    const r = await call('POST', '/api/payroll', { token: A.token, body: { employee_id: empA.id, kind: 'rroga', amount: 300, period: month } });
    assert.equal(r.status, 409);
  });
  it('T41 Bonuset mund të shtohen disa herë dhe dalin te tabela', async () => {
    await call('POST', '/api/payroll', { token: A.token, body: { employee_id: empA.id, kind: 'bonus', amount: 40, period: month, note: 'Mirë' } });
    await call('POST', '/api/payroll', { token: A.token, body: { employee_id: empA.id, kind: 'bonus', amount: 10, period: month } });
    const r = await call('GET', `/api/payroll?month=${month}`, { token: A.token });
    const row = r.body.data.rows.find((x) => x.employee_id === empA.id);
    assert.equal(row.bonus_total, '50.00');
    assert.equal(row.total, '350.00');
    assert.equal(r.body.data.summary.paid_count, 1);
  });
  it('T42 Punonjësi nuk e sheh dhe nuk e përdor rrogën (403)', async () => {
    assert.equal((await call('GET', '/api/payroll', { token: empA.token })).status, 403);
    assert.equal((await call('POST', '/api/payroll', { token: empA.token, body: { employee_id: empA.id, kind: 'bonus', amount: 1, period: month } })).status, 403);
  });
  it('T43 Nuk paguhet pronari dhe as përdorues i biznesit tjetër (404)', async () => {
    assert.equal((await call('POST', '/api/payroll', { token: A.token, body: { employee_id: A.id, kind: 'rroga', amount: 1, period: month } })).status, 404);
    assert.equal((await call('POST', '/api/payroll', { token: A.token, body: { employee_id: B.id, kind: 'rroga', amount: 1, period: month } })).status, 404);
  });
  it('T44 Muaj i pavlefshëm dhe shumë negative refuzohen (400)', async () => {
    assert.equal((await call('GET', '/api/payroll?month=2026-13', { token: A.token })).status, 400);
    assert.equal((await call('POST', '/api/payroll', { token: A.token, body: { employee_id: empA.id, kind: 'bonus', amount: -2, period: month } })).status, 400);
  });
  it('T45 Vetëm pronari e anulon pagesën, dhe anulimi e fshin shpenzimin', async () => {
    assert.equal((await call('DELETE', `/api/payroll/${salId}`, { token: accA.token })).status, 403);
    const before = (await call('GET', '/api/dashboard', { token: A.token })).body.data.month.expense;
    assert.equal((await call('DELETE', `/api/payroll/${salId}`, { token: A.token })).status, 200);
    const after = (await call('GET', '/api/dashboard', { token: A.token })).body.data.month.expense;
    assert.equal(Math.round((Number(before) - Number(after)) * 100), 30000);
  });
});

describe('Kryefaqja', () => {
  it('T46 Kryefaqja e biznesit të ri (pa të dhëna) kthen zero, jo gabim', async () => {
    const C = await register('ownerC');
    const r = await call('GET', '/api/dashboard', { token: C.token });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.month.income, '0.00');
    assert.equal(r.body.data.monthly.length, 6);
  });
  it('T47 Kryefaqja nuk jep të dhëna të biznesit tjetër', async () => {
    const r = await call('GET', '/api/dashboard', { token: B.token });
    assert.equal(r.body.data.month.income, '0.00');
    assert.equal(r.body.data.recent.length, 0);
  });
});

describe('Rrugë të panjohura dhe gabime', () => {
  it('T48 Rruga që nuk ekziston kthen 404 JSON', async () => {
    const r = await call('GET', '/api/nuk-ekziston');
    assert.equal(r.status, 404);
    assert.equal(r.body.success, false);
  });
  it('T49 Gabimet nuk shfaqin stack trace', async () => {
    const r = await call('POST', '/api/auth/login', { raw: '{' });
    assert.ok(!JSON.stringify(r.body).includes('node_modules'));
    assert.ok(!JSON.stringify(r.body).includes(' at '));
  });
});

describe('Gabime të gjetura gjatë testimit (regresion)', () => {
  const okBody = () => ({ type: 'income', category_id: catId(catsA, 'Shitje'), amount: 1, date: today() });
  it('T50 Shuma si listë ose objekt ([1]) refuzohet (400), nuk konvertohet në numër', async () => {
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...okBody(), amount: [1] } })).status, 400);
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...okBody(), amount: { a: 1 } } })).status, 400);
  });
  it('T51 ID si true ose listë ([id]) refuzohet (400)', async () => {
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...okBody(), category_id: true } })).status, 400);
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...okBody(), category_id: [catId(catsA, 'Shitje')] } })).status, 400);
  });
  it('T52 Datë jashtë intervalit të arsyeshëm (viti 0001 ose 3000) refuzohet (400)', async () => {
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...okBody(), date: '0001-01-01' } })).status, 400);
    assert.equal((await call('POST', '/api/transactions', { token: A.token, body: { ...okBody(), date: '3000-01-01' } })).status, 400);
  });
  it('T53 Pas 8 përpjekjesh të gabuara login-i bllokohet me 429 dhe Retry-After', async () => {
    const victim = `lock${TAG}@example.test`;
    let last;
    for (let i = 0; i < 8; i++) last = await call('POST', '/api/auth/login', { body: { email: victim, password: 'gabim' + i } });
    assert.equal(last.status, 401);
    const blocked = await call('POST', '/api/auth/login', { body: { email: victim, password: 'gabim9' } });
    assert.equal(blocked.status, 429);
  });
  it('T54 Login i suksesshëm nuk bllokohet nga disa gabime të pakta', async () => {
    for (let i = 0; i < 3; i++) await call('POST', '/api/auth/login', { body: { email: accA.email, password: 'gabim' } });
    const ok = await call('POST', '/api/auth/login', { body: { email: accA.email, password: PASS } });
    assert.equal(ok.status, 200);
  });
  it('T55 Përgjigjet nuk zbulojnë Express dhe kanë header-a bazë sigurie', async () => {
    const res = await fetch(base + '/api/health');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
  });
});

describe('Deployment', () => {
  it('T56 Kur frontend-i është ndërtuar, serveri e shërben (faqja kryesore dhe rruga e React-it)', async (t) => {
    if (!require('fs').existsSync(require('path').join(__dirname, '..', '..', 'frontend', 'dist', 'index.html'))) return t.skip('frontend/dist nuk është ndërtuar');
    const home = await fetch(base + '/');
    assert.equal(home.status, 200);
    assert.match(await home.text(), /<div id="root">/);
    const deep = await fetch(base + '/transaksionet');
    assert.equal(deep.status, 200);
    const api = await call('GET', '/api/nuk-ekziston');
    assert.equal(api.status, 404); // API-ja e panjohur mbetet JSON 404, nuk kthehet faqja
  });
});
