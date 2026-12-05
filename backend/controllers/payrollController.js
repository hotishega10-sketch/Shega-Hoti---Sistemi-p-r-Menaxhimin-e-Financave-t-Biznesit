const db = require('../config/db');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validate');
const { ROLES } = require('../config/constants');

const pad = (n) => String(n).padStart(2, '0');
const fmt = (c) => (c / 100).toFixed(2);
const cents = (v) => Math.round(Number(v || 0) * 100);
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const STAFF_ROLES = [ROLES.ACCOUNTANT, ROLES.EMPLOYEE]; // pronari nuk merr rrogë nga sistemi

const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

function parseMonth(raw) {
  const m = raw === undefined || raw === '' ? currentMonth() : raw;
  if (typeof m !== 'string' || !MONTH_RE.test(m)) {
    throw new AppError(400, "Parametri 'month' duhet të jetë në formatin YYYY-MM.");
  }
  return m;
}

// Tabela e rrogave për një muaj: çdo anëtar i stafit me statusin e rrogës dhe bonuset.
exports.list = async (req, res) => {
  const month = parseMonth(req.query.month);
  const bid = req.user.business_id;

  const [staff] = await db.query(
    `SELECT id, email, role FROM users WHERE business_id = ? AND role IN (?, ?) ORDER BY role, email`,
    [bid, ...STAFF_ROLES]
  );
  const [payments] = await db.query(
    `SELECT id, employee_id, kind, amount, note, paid_on FROM salary_payments
     WHERE business_id = ? AND period = ? ORDER BY id`,
    [bid, month]
  );
  // Rroga e fundit e paguar më herët: përdoret si shumë e sugjeruar kur paguhet.
  const [past] = await db.query(
    `SELECT employee_id, amount FROM salary_payments
     WHERE business_id = ? AND kind = 'rroga' AND period < ? ORDER BY period DESC, id DESC`,
    [bid, month]
  );

  const rows = staff.map((u) => {
    const mine = payments.filter((p) => p.employee_id === u.id);
    const sal = mine.find((p) => p.kind === 'rroga');
    const bonuses = mine.filter((p) => p.kind === 'bonus');
    const salaryC = sal ? cents(sal.amount) : 0;
    const bonusC = bonuses.reduce((s, b) => s + cents(b.amount), 0);
    const last = past.find((p) => p.employee_id === u.id);
    return {
      employee_id: u.id,
      email: u.email,
      role: u.role,
      salary: sal ? { id: sal.id, amount: fmt(salaryC), paid_on: String(sal.paid_on).slice(0, 10) } : null,
      bonuses: bonuses.map((b) => ({ id: b.id, amount: fmt(cents(b.amount)), note: b.note, paid_on: String(b.paid_on).slice(0, 10) })),
      bonus_total: fmt(bonusC),
      total: fmt(salaryC + bonusC),
      suggested_salary: last ? fmt(cents(last.amount)) : null,
    };
  });

  const paid = rows.filter((r) => r.salary).length;
  const salaryTotal = rows.reduce((s, r) => s + cents(r.salary ? r.salary.amount : 0), 0);
  const bonusTotal = rows.reduce((s, r) => s + cents(r.bonus_total), 0);
  res.json({
    success: true,
    data: {
      month,
      rows,
      summary: {
        staff_count: rows.length,
        paid_count: paid,
        unpaid_count: rows.length - paid,
        salary_total: fmt(salaryTotal),
        bonus_total: fmt(bonusTotal),
        total: fmt(salaryTotal + bonusTotal),
      },
    },
  });
};

// Pagesa e rrogës ose e bonusit. Krijon edhe shpenzimin përkatës (kategoria 'Rroga'),
// kështu kryefaqja dhe transaksionet përditësohen vetë.
exports.create = async (req, res) => {
  const v = new Validator(req.body)
    .id('employee_id')
    .oneOf('kind', ['rroga', 'bonus'])
    .amount()
    .date('paid_on', { required: false })
    .string('note', { max: 255, required: false })
    .done();
  const period = parseMonth(req.body && req.body.period);
  const bid = req.user.business_id;

  const [emp] = await db.query(
    'SELECT id, email FROM users WHERE id = ? AND business_id = ? AND role IN (?, ?)',
    [v.employee_id, bid, ...STAFF_ROLES]
  );
  if (emp.length === 0) throw new AppError(404, 'Punonjësi nuk u gjet.');

  if (v.kind === 'rroga') {
    const [dup] = await db.query(
      "SELECT id FROM salary_payments WHERE employee_id = ? AND period = ? AND kind = 'rroga'",
      [v.employee_id, period]
    );
    if (dup.length > 0) throw new AppError(409, 'Rroga e këtij muaji është paguar tashmë.');
  }

  const [cat] = await db.query(
    "SELECT id FROM categories WHERE business_id = ? AND name = 'Rroga' AND type = 'expense' LIMIT 1",
    [bid]
  );
  if (cat.length === 0) throw new AppError(400, "Kategoria 'Rroga' (shpenzim) nuk ekziston për këtë biznes.");

  const paidOn = v.paid_on || new Date().toISOString().slice(0, 10);
  const label = v.kind === 'rroga' ? 'Rroga' : 'Bonus';
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [t] = await conn.query(
      `INSERT INTO transactions (business_id, user_id, category_id, amount, type, description, \`date\`)
       VALUES (?, ?, ?, ?, 'expense', ?, ?)`,
      [bid, req.user.id, cat[0].id, v.amount, `${label} ${period}: ${emp[0].email}${v.note ? ' (' + v.note + ')' : ''}`, paidOn]
    );
    // salary_key = 1 vetëm për rrogën: indeksi unik e pengon dyfishimin edhe nëse dy kërkesa vijnë njëkohësisht.
    const [p] = await conn.query(
      `INSERT INTO salary_payments (business_id, employee_id, transaction_id, kind, salary_key, period, amount, note, paid_on, created_by_user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [bid, v.employee_id, t.insertId, v.kind, v.kind === 'rroga' ? 1 : null, period, v.amount, v.note || null, paidOn, req.user.id]
    );
    await conn.commit();
    res.status(201).json({ success: true, data: { id: p.insertId, kind: v.kind, period, amount: v.amount.toFixed(2) } });
  } catch (e) {
    await conn.rollback();
    if (e.code === 'ER_DUP_ENTRY') throw new AppError(409, 'Rroga e këtij muaji është paguar tashmë.');
    throw e;
  } finally {
    conn.release();
  }
};

// Anulon një pagesë (vetëm pronari): fshihet shpenzimi dhe pagesa fshihet bashkë me të (ON DELETE CASCADE).
exports.remove = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, 'ID e pavlefshme.');
  const [rows] = await db.query(
    'SELECT transaction_id FROM salary_payments WHERE id = ? AND business_id = ?',
    [id, req.user.business_id]
  );
  if (rows.length === 0) throw new AppError(404, 'Pagesa nuk u gjet.');
  await db.query('DELETE FROM transactions WHERE id = ? AND business_id = ?', [rows[0].transaction_id, req.user.business_id]);
  res.json({ success: true, message: 'Pagesa u anulua.' });
};
