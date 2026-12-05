import { useState } from 'react';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../hooks/useAuth';
import { payrollService } from '../services/dataServices';
import { Loading, ErrorBox, EmptyState, Modal, Field, FormError } from '../components/ui';
import { money, todayStr, ROLE_LABELS } from '../utils/format';
import { validateAmount, validateDate } from '../utils/validate';

// Forma për pagesën e rrogës ose të një bonusi.
function PayForm({ kind, person, month, onClose, onSaved }) {
  const isSalary = kind === 'rroga';
  const [form, setForm] = useState({
    amount: isSalary && person.suggested_salary ? person.suggested_salary : '',
    paid_on: todayStr(),
    note: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Rrjedha: forma → validim lokal → POST /payroll → backend krijon pagesën + shpenzimin → tabela rifreskohet
  async function submit(e) {
    e.preventDefault();
    const errs = { amount: validateAmount(form.amount), paid_on: validateDate(form.paid_on) };
    setErrors(errs);
    if (errs.amount || errs.paid_on) return;
    setBusy(true); setFormError('');
    try {
      await payrollService.create({
        employee_id: person.employee_id,
        kind,
        period: month,
        amount: form.amount.trim().replace(',', '.'),
        paid_on: form.paid_on,
        note: form.note.trim() || undefined,
      });
      onSaved();
    } catch (err) {
      setFormError(err.message);
      if (err.details) setErrors(err.details);
    } finally { setBusy(false); }
  }

  return (
    <Modal title={isSalary ? 'Paguaj rrogën' : 'Shto bonus'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <FormError error={formError} />
        <p className="muted">{person.email} · muaji {month}</p>
        <Field label="Shuma (€)" error={errors.amount}>
          <input inputMode="decimal" value={form.amount} onChange={set('amount')} placeholder="p.sh. 450.00" autoFocus />
        </Field>
        <Field label="Data e pagesës" error={errors.paid_on}>
          <input type="date" value={form.paid_on} onChange={set('paid_on')} />
        </Field>
        <Field label={isSalary ? 'Shënim (opsional)' : 'Arsyeja e bonusit (opsionale)'} error={errors.note}>
          <input value={form.note} onChange={set('note')} maxLength={255} />
        </Field>
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Anulo</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Duke ruajtur...' : 'Ruaj'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function PayrollPage() {
  const { isOwner } = useAuth();
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [modal, setModal] = useState(null); // null | { kind, person }
  const [actionError, setActionError] = useState('');
  const { data, loading, error, reload } = useFetch(() => payrollService.list(month), [month]);

  async function cancel(paymentId, label) {
    if (!window.confirm(`Të anulohet ${label}? Shpenzimi përkatës do të fshihet.`)) return;
    setActionError('');
    try { await payrollService.remove(paymentId); reload(); }
    catch (err) { setActionError(err.message); }
  }

  const s = data ? data.summary : null;

  return (
    <>
      <div className="page-head">
        <h1>Rrogat</h1>
        <Field label="Muaji"><input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></Field>
      </div>
      <p className="muted">Shiko kush e ka marrë rrogën këtë muaj dhe kush jo. Çdo pagesë regjistrohet edhe si shpenzim.</p>

      {s && (
        <div className="grid stats">
          <div className="card stat"><span className="muted">Rrogat e paguara</span><strong>{s.paid_count} nga {s.staff_count}</strong></div>
          <div className="card stat"><span className="muted">Rrogat e pa paguara</span><strong className={s.unpaid_count ? 'neg' : 'pos'}>{s.unpaid_count}</strong></div>
          <div className="card stat"><span className="muted">Paguar gjithsej (me bonuse)</span><strong>{money(s.total)}</strong></div>
        </div>
      )}

      <FormError error={actionError} />
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> :
        data.rows.length === 0 ? (
          <EmptyState title="Nuk ka staf" hint="Shto kontabilistë ose punonjës te faqja Përdoruesit." />
        ) : (
          <div className="card table-wrap">
            <table>
              <thead><tr><th>Punonjësi</th><th>Roli</th><th>Statusi</th><th className="num">Rroga</th><th>Bonuset</th><th className="num">Totali</th><th /></tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.employee_id}>
                    <td data-label="Punonjësi">{r.email}</td>
                    <td data-label="Roli"><span className="badge role">{ROLE_LABELS[r.role]}</span></td>
                    <td data-label="Statusi">
                      {r.salary
                        ? <span className="badge ok">E paguar · {r.salary.paid_on}</span>
                        : <span className="badge warn">Pa paguar</span>}
                    </td>
                    <td data-label="Rroga" className="num">{r.salary ? money(r.salary.amount) : '—'}</td>
                    <td data-label="Bonuset">
                      {r.bonuses.length === 0 ? '—' : r.bonuses.map((b) => (
                        <div key={b.id} className="bonus-line">
                          +{money(b.amount)}{b.note ? ` · ${b.note}` : ''}
                          {isOwner && <button className="icon-btn small" aria-label="Anulo bonusin" onClick={() => cancel(b.id, 'bonusi')}>✕</button>}
                        </div>
                      ))}
                    </td>
                    <td data-label="Totali" className="num"><strong>{money(r.total)}</strong></td>
                    <td className="row-actions">
                      {!r.salary && <button className="btn small primary" onClick={() => setModal({ kind: 'rroga', person: r })}>Paguaj rrogën</button>}
                      <button className="btn small" onClick={() => setModal({ kind: 'bonus', person: r })}>+ Bonus</button>
                      {isOwner && r.salary && <button className="btn small danger" onClick={() => cancel(r.salary.id, 'rroga')}>Anulo rrogën</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      {modal && (
        <PayForm kind={modal.kind} person={modal.person} month={month}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }} />
      )}
    </>
  );
}
