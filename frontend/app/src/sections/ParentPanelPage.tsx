import { useCallback, useEffect, useRef, useState } from 'react';
import { API, GOOGLE_CLIENT_ID } from '../app/config.ts';
import { LOGO as logo } from '../app/mediaUrls.ts';

const RED = '#EC1A3B';
const BLUE = '#2383C5';
const GREY1 = '#2E2E2E';
const GREY2 = '#616161';
const LINE = '#e0e0e0';

const CONTACT_EMAIL = 'fundacja@wyjatkoweserca.pl';
const GSI_SRC = 'https://accounts.google.com/gsi/client';

// Parent panel: a parent signs in with Google and sees their child's
// subaccount — the same figures as the parent sheet the foundation shares
// today (balance card, summaries, operation history, invoices). Data comes
// from the foundation's register via GET /parent/subaccounts; donors are never
// part of the response. The Google ID token lives only in memory: reloading
// the page signs the parent in again (One Tap does it silently when it can).

type Category = { category: string; amount: number };
type YearRow = { year: number; income: number; fee: number; expense: number; balance: number };
type Operation = {
  date: string; operation: string; invoice: string;
  income: number | null; fee: number | null; expense: number | null; balance: number;
};
type Invoice = {
  date: string | null; number: string; category: string; amount: number | null;
  currency: string; approved: number | null; status: string; note: string;
};
type Subaccount = {
  code: string;
  year: { year: number; opening: number; income: number; fee: number; expense: number; balance: number; toPay: number };
  incomeByCategory: Category[];
  costByCategory: Category[];
  years: YearRow[];
  history: Operation[];
  invoices: Invoice[];
};
type Panel = {
  email: string;
  asOf: string | null;
  subaccounts: Subaccount[];
  admin?: { email: string; codes: string[] };
};
// Admin only: open one subaccount, or see the panel as a given parent email.
type Preview = { code?: string; as?: string };

declare global {
  interface Window { google?: any }
}

const money = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' });
const zl = (v: number | null | undefined) => (v === null || v === undefined ? '' : money.format(v));
const day = (iso: string | null) => (iso ? iso.split('-').reverse().join('.') : '');

function loadGsi(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SRC}"]`);
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => resolve());
    script.addEventListener('error', () => reject(new Error('gsi')));
    if (!existing) {
      script.src = GSI_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

export default function ParentPanelPage() {
  const [token, setToken] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<Preview>({});
  const buttonRef = useRef<HTMLDivElement>(null);

  // Sign-in button (and One Tap) while signed out.
  useEffect(() => {
    if (token) return;
    let cancelled = false;
    loadGsi()
      .then(() => {
        if (cancelled || !buttonRef.current) return;
        const id = window.google.accounts.id;
        id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (res: { credential: string }) => setToken(res.credential),
          auto_select: true,
          use_fedcm_for_prompt: true,
        });
        id.renderButton(buttonRef.current, { theme: 'outline', size: 'large', text: 'signin_with', locale: 'pl', shape: 'pill' });
        id.prompt();
      })
      .catch(() => setError('Nie udało się załadować logowania Google. Sprawdź połączenie i odśwież stronę.'));
    return () => { cancelled = true; };
  }, [token]);

  const load = useCallback(async (credential: string, view: Preview) => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams();
      if (view.code) query.set('code', view.code);
      if (view.as) query.set('as', view.as);
      const qs = query.toString();
      const res = await fetch(`${API}/parent/subaccounts${qs ? `?${qs}` : ''}`, {
        headers: { Authorization: `Bearer ${credential}` },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setToken(null);
        setPanel(null);
        setError('Sesja wygasła. Zaloguj się ponownie.');
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.detail || 'Nie udało się pobrać danych. Spróbuj ponownie za chwilę.');
        return;
      }
      setPanel(await res.json());
      setSelected(0);
    } catch {
      setError('Nie udało się połączyć z serwerem. Spróbuj ponownie za chwilę.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) load(token, preview);
  }, [token, preview, load]);

  const signOut = () => {
    window.google?.accounts?.id?.disableAutoSelect();
    setToken(null);
    setPanel(null);
    setPreview({});
    setError('');
  };

  const sub = panel?.subaccounts[selected];

  return (
    <section style={styles.page}>
      <div style={styles.wrap}>
        <header style={styles.header}>
          <img src={logo} alt="Fundacja Wyjątkowe Serca" style={styles.logo} />
          <h1 style={styles.title}>Subkonto podopiecznego</h1>
        </header>

        {!token && (
          <div style={styles.card}>
            <p style={styles.lead}>
              Zaloguj się kontem Google, którego adres e-mail podałaś lub podałeś fundacji w umowie.
              Zobaczysz saldo subkonta dziecka, wpłaty, wydatki i rozliczenia faktur.
            </p>
            <div ref={buttonRef} style={styles.gsi} />
            <p style={styles.hint}>
              Nie masz konta Google na ten adres (np. @wp.pl, @o2.pl)? Możesz je założyć bez
              zakładania Gmaila: na stronie rejestracji Google wybierz „Użyj mojego obecnego adresu
              e-mail”.
            </p>
          </div>
        )}

        {error && <p style={styles.error}>{error}</p>}
        {loading && <p style={styles.muted}>Wczytuję dane…</p>}

        {panel && !loading && (
          <>
            <div style={styles.bar}>
              <span style={styles.muted}>
                Zalogowano jako {panel.admin ? `${panel.admin.email} (administrator)` : panel.email}
              </span>
              <button type="button" onClick={signOut} style={styles.linkButton}>Wyloguj</button>
            </div>

            {panel.admin && (
              <AdminBar codes={panel.admin.codes} preview={preview} onChange={setPreview} />
            )}

            {panel.admin && preview.as && (
              <p style={styles.previewNote}>
                Podgląd jako {preview.as}: tak widzi panel rodzic zalogowany tym adresem.
              </p>
            )}

            {panel.admin && !preview.as && !preview.code && (
              <p style={styles.muted}>Wybierz subkonto albo wpisz e-mail rodzica.</p>
            )}

            {panel.subaccounts.length === 0 && (!panel.admin || preview.as) && (
              <div style={styles.card}>
                <p style={styles.lead}>
                  Ten adres e-mail nie jest przypisany do żadnego subkonta.
                </p>
                <p style={styles.hint}>
                  Jeśli masz umowę z fundacją, napisz do nas z adresu podanego w umowie albo poproś
                  o dopisanie tego adresu: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                </p>
              </div>
            )}

            {panel.subaccounts.length > 1 && (
              <div style={styles.tabs}>
                {panel.subaccounts.map((s, i) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => setSelected(i)}
                    style={{ ...styles.tab, ...(i === selected ? styles.tabActive : {}) }}
                  >
                    {s.code}
                  </button>
                ))}
              </div>
            )}

            {sub && <SubaccountView sub={sub} asOf={panel.asOf} />}
          </>
        )}
      </div>
    </section>
  );
}

function SubaccountView({ sub, asOf }: { sub: Subaccount; asOf: string | null }) {
  const y = sub.year;
  return (
    <>
      <p style={styles.muted}>
        Subkonto {sub.code}
        {asOf && <> · dane według stanu na dzień {day(asOf)}</>}
      </p>

      <div style={styles.card}>
        <h2 style={styles.cardTitle}>Rok {y.year}</h2>
        <div style={styles.balance}>
          <span style={styles.balanceLabel}>Saldo na dziś</span>
          <span style={styles.balanceValue}>{zl(y.balance)}</span>
        </div>
        <dl style={styles.figures}>
          <Figure label={`Saldo otwarcia 01.01.${y.year}`} value={zl(y.opening)} />
          <Figure label={`Wpłaty ${y.year}`} value={zl(y.income)} />
          <Figure label="Odliczenie na cele statutowe fundacji zgodnie z umową (5%)" value={zl(y.fee)} />
          <Figure label={`Wydatki ${y.year}`} value={zl(y.expense)} />
          <Figure label="Zatwierdzone do wypłaty" value={zl(y.toPay)} />
        </dl>
        <p style={styles.hint}>
          Odliczenie 5% na cele statutowe fundacji zgodnie z umową dotyczy wpłat od 1 września
          2026 r. Zatwierdzone faktury zmniejszają saldo w dniu zatwierdzenia; kwotę
          „do wypłaty” przelewamy na konto podane w umowie.
        </p>
      </div>

      <div style={styles.columns}>
        <Summary title="Wpłaty według rodzaju" rows={sub.incomeByCategory} color={BLUE} />
        <Summary title="Wydatki według kategorii" rows={sub.costByCategory} color={RED} />
      </div>

      {sub.years.length > 0 && (
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Podsumowanie lat</h2>
          <div style={styles.scroll}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Rok</th>
                  <th style={styles.thNum}>Wpłaty</th>
                  <th style={styles.thNum}>Odliczenie na cele statutowe</th>
                  <th style={styles.thNum}>Wydatki</th>
                  <th style={styles.thNum}>Saldo na koniec</th>
                </tr>
              </thead>
              <tbody>
                {sub.years.map((r) => (
                  <tr key={r.year}>
                    <td style={styles.td}>{r.year}</td>
                    <td style={styles.tdNum}>{zl(r.income)}</td>
                    <td style={styles.tdNum}>{zl(r.fee)}</td>
                    <td style={styles.tdNum}>{zl(r.expense)}</td>
                    <td style={styles.tdNum}>{zl(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div style={styles.card}>
        <h2 style={styles.cardTitle}>Historia operacji</h2>
        {sub.history.length === 0 ? (
          <p style={styles.muted}>Brak operacji.</p>
        ) : (
          <div style={styles.scroll}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Data</th>
                  <th style={styles.th}>Operacja</th>
                  <th style={styles.th}>Nr FV</th>
                  <th style={styles.thNum}>Wpłata</th>
                  <th style={styles.thNum}>Odliczenie na cele statutowe</th>
                  <th style={styles.thNum}>Wydatek</th>
                  <th style={styles.thNum}>Saldo</th>
                </tr>
              </thead>
              <tbody>
                {sub.history.map((o, i) => (
                  <tr key={i}>
                    <td style={styles.td}>{day(o.date)}</td>
                    <td style={styles.td}>{o.operation}</td>
                    <td style={styles.td}>{o.invoice}</td>
                    <td style={styles.tdNum}>{zl(o.income)}</td>
                    <td style={styles.tdNum}>{zl(o.fee)}</td>
                    <td style={styles.tdNum}>{zl(o.expense)}</td>
                    <td style={styles.tdNum}>{zl(o.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={styles.card}>
        <h2 style={styles.cardTitle}>Rozliczenia faktur</h2>
        {sub.invoices.length === 0 ? (
          <p style={styles.muted}>Brak zgłoszonych faktur.</p>
        ) : (
          <div style={styles.scroll}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Data</th>
                  <th style={styles.th}>Numer</th>
                  <th style={styles.th}>Kategoria</th>
                  <th style={styles.thNum}>Kwota</th>
                  <th style={styles.thNum}>Zatwierdzono</th>
                  <th style={styles.th}>Status</th>
                  <th style={styles.th}>Uwagi fundacji</th>
                </tr>
              </thead>
              <tbody>
                {sub.invoices.map((f, i) => (
                  <tr key={i}>
                    <td style={styles.td}>{day(f.date)}</td>
                    <td style={styles.td}>{f.number}</td>
                    <td style={styles.td}>{f.category}</td>
                    <td style={styles.tdNum}>
                      {f.amount === null ? '' : f.currency === 'PLN' ? zl(f.amount) : `${f.amount.toLocaleString('pl-PL')} ${f.currency}`}
                    </td>
                    <td style={styles.tdNum}>{zl(f.approved)}</td>
                    <td style={styles.td}>{f.status}</td>
                    <td style={styles.td}>{f.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

function AdminBar({ codes, preview, onChange }: { codes: string[]; preview: Preview; onChange: (p: Preview) => void }) {
  const [email, setEmail] = useState(preview.as ?? '');
  return (
    <div style={styles.adminBar}>
      <strong style={styles.adminTitle}>Podgląd administratora</strong>
      <div style={styles.adminRow}>
        <label style={styles.adminLabel}>
          Subkonto
          <select
            value={preview.code ?? ''}
            onChange={(e) => onChange(e.target.value ? { code: e.target.value } : {})}
            style={styles.input}
          >
            <option value="">— wybierz —</option>
            {codes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <form
          style={styles.adminLabel}
          onSubmit={(e) => {
            e.preventDefault();
            const v = email.trim();
            onChange(v ? { as: v } : {});
          }}
        >
          Zobacz jako (e-mail rodzica)
          <span style={styles.adminInline}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="rodzic@example.com"
              style={{ ...styles.input, flex: 1 }}
            />
            <button type="submit" style={styles.smallButton}>Pokaż</button>
          </span>
        </form>
      </div>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.figure}>
      <dt style={styles.figureLabel}>{label}</dt>
      <dd style={styles.figureValue}>{value}</dd>
    </div>
  );
}

function Summary({ title, rows, color }: { title: string; rows: Category[]; color: string }) {
  const max = Math.max(...rows.map((r) => r.amount), 0);
  return (
    <div style={{ ...styles.card, flex: '1 1 280px' }}>
      <h2 style={styles.cardTitle}>{title}</h2>
      {rows.length === 0 && <p style={styles.muted}>Brak.</p>}
      {rows.map((r) => (
        <div key={r.category} style={styles.summaryRow}>
          <div style={styles.summaryText}>
            <span>{r.category}</span>
            <span style={styles.summaryAmount}>{zl(r.amount)}</span>
          </div>
          <div style={styles.track}>
            <div style={{ ...styles.fill, background: color, width: `${max ? (r.amount / max) * 100 : 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

const plainButton: React.CSSProperties = {
  width: 'auto', height: 'auto', fontFamily: 'inherit', boxShadow: 'none',
};

const styles: Record<string, React.CSSProperties> = {
  page: { display: 'flex', justifyContent: 'center', padding: '40px 16px 64px' },
  wrap: { width: '100%', maxWidth: 960 },
  header: { textAlign: 'center', marginBottom: 24 },
  logo: { width: 120, height: 'auto', marginBottom: 16 },
  title: { color: RED, fontWeight: 700, fontSize: 28, margin: 0, textAlign: 'center' },
  card: {
    background: '#ffffff', border: `1px solid ${LINE}`, borderRadius: 12,
    padding: '20px 22px', marginBottom: 16, textAlign: 'left', minWidth: 0,
  },
  cardTitle: { color: BLUE, fontWeight: 700, fontSize: 18, margin: '0 0 14px' },
  lead: { color: GREY1, fontSize: 16, lineHeight: 1.6, margin: '0 0 18px' },
  hint: { color: GREY2, fontSize: 14, lineHeight: 1.6, margin: '14px 0 0' },
  muted: { color: GREY2, fontSize: 14, margin: '0 0 12px' },
  error: { color: RED, fontSize: 15, fontWeight: 600, margin: '0 0 12px' },
  gsi: { display: 'flex', justifyContent: 'center', minHeight: 44 },
  bar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 },
  linkButton: { ...plainButton, background: 'none', border: 'none', color: BLUE, fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: 14 },
  adminBar: { background: '#f4f8fc', border: `1px solid ${BLUE}55`, borderRadius: 12, padding: '14px 18px', marginBottom: 16 },
  adminTitle: { display: 'block', textAlign: 'left', color: BLUE, fontSize: 15, marginBottom: 10 },
  adminRow: { display: 'flex', gap: 16, flexWrap: 'wrap' },
  adminLabel: { display: 'flex', flexDirection: 'column', textAlign: 'left', gap: 4, fontSize: 13, color: GREY2, flex: '1 1 220px', margin: 0 },
  adminInline: { display: 'flex', gap: 8 },
  input: { height: 38, border: `1px solid ${LINE}`, borderRadius: 8, padding: '0 10px', fontSize: 15, color: GREY1, background: '#fff', minWidth: 0 },
  smallButton: { ...plainButton, background: BLUE, color: '#fff', borderRadius: 8, padding: '0 16px', height: 38, fontSize: 15, fontWeight: 700, cursor: 'pointer' },
  previewNote: { background: '#fff4e5', border: '1px solid #f5c26b', borderRadius: 8, padding: '8px 12px', color: GREY1, fontSize: 14, margin: '0 0 12px' },
  tabs: { display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 },
  tab: { ...plainButton, fontSize: 14, border: `1px solid ${LINE}`, background: '#fff', borderRadius: 999, padding: '6px 16px', cursor: 'pointer', fontWeight: 600, color: GREY1 },
  tabActive: { background: BLUE, borderColor: BLUE, color: '#fff' },
  balance: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, paddingBottom: 14, borderBottom: `1px solid ${LINE}`, marginBottom: 6 },
  balanceLabel: { color: GREY1, fontSize: 16, fontWeight: 600 },
  balanceValue: { color: GREY1, fontSize: 30, fontWeight: 700, fontVariantNumeric: 'tabular-nums' },
  figures: { margin: 0 },
  figure: { display: 'flex', justifyContent: 'space-between', gap: 12, padding: '8px 0', borderBottom: `1px solid #f0f0f0` },
  figureLabel: { color: GREY2, fontWeight: 400, fontSize: 15 },
  figureValue: { color: GREY1, fontWeight: 600, fontSize: 15, margin: 0, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' },
  columns: { display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'stretch' },
  summaryRow: { marginBottom: 10 },
  summaryText: { display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14, color: GREY1, marginBottom: 4 },
  summaryAmount: { fontWeight: 600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' },
  track: { height: 6, borderRadius: 3, background: '#f0f0f0', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  scroll: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 14 },
  th: { textAlign: 'left', color: GREY2, fontWeight: 600, padding: '8px 10px', borderBottom: `1px solid ${LINE}`, whiteSpace: 'nowrap' },
  thNum: { textAlign: 'right', color: GREY2, fontWeight: 600, padding: '8px 10px', borderBottom: `1px solid ${LINE}`, whiteSpace: 'nowrap' },
  td: { padding: '8px 10px', borderBottom: '1px solid #f0f0f0', color: GREY1 },
  tdNum: { padding: '8px 10px', borderBottom: '1px solid #f0f0f0', color: GREY1, textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' },
};
