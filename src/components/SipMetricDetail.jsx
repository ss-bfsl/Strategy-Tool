import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const FORMAT = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const FLOW_METRICS = new Set([
  'sipInflows', 'equityNetFlows', 'debtNetFlows', 'totalDebtNetFlows', 'hybridNetFlows',
  'newSIPsRegistered', 'discontinuedSIPs',
]);
const AVERAGE_METRICS = new Set(['avgSipTicket']);

function fiscalYear(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return `FY${String((month >= 4 ? year + 1 : year) % 100).padStart(2, '0')}`;
}

function formatValue(value, unit) {
  if (!Number.isFinite(value)) return '—';
  if (unit === 'accounts') return FORMAT.format(value);
  if (unit === 'schemes' || unit === 'folios') return FORMAT.format(value);
  if (unit === 'Cr folios') return `${FORMAT.format(value)} Cr`;
  if (unit === '₹ lakh crore') return `₹ ${FORMAT.format(value)} Lakh Cr`;
  return `₹ ${FORMAT.format(value)}`;
}

function percentChange(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function adjacentMonth(monthKey, offset) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export default function SipMetricDetail({ metric, onClose }) {
  const [range, setRange] = useState('12');
  const [position, setPosition] = useState({ top: metric.anchor.bottom + 12, left: metric.anchor.left });
  const modalRef = useRef(null);
  const { label, unit, history } = metric;

  useLayoutEffect(() => {
    const rect = modalRef.current?.getBoundingClientRect();
    if (!rect) return;
    const margin = 14;
    const left = Math.max(margin, Math.min(metric.anchor.left, window.innerWidth - rect.width - margin));
    const below = metric.anchor.bottom + 10;
    const above = metric.anchor.top - rect.height - 10;
    const top = below + rect.height <= window.innerHeight - margin
      ? below
      : above >= margin
        ? above
        : Math.max(margin, Math.min(metric.anchor.top, window.innerHeight - rect.height - margin));
    setPosition({ top, left });
  }, [metric.anchor]);

  useEffect(() => {
    const closeOnEscape = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const historyWithChanges = useMemo(() => {
    const byMonth = new Map(history.map((row) => [row.month, row]));
    return history.map((row) => {
      const previousMonth = byMonth.get(adjacentMonth(row.month, -1));
      const yearAgo = byMonth.get(adjacentMonth(row.month, -12));
      return {
        ...row,
        mom: percentChange(row.value, previousMonth?.value),
        yoy: percentChange(row.value, yearAgo?.value),
      };
    });
  }, [history]);

  const annual = useMemo(() => {
    const grouped = new Map();
    history.forEach((row) => {
      const year = fiscalYear(row.month);
      const records = grouped.get(year) ?? [];
      records.push(row);
      grouped.set(year, records);
    });
    return [...grouped.entries()].map(([year, records]) => {
      const value = FLOW_METRICS.has(metric.key)
        ? records.reduce((total, row) => total + row.value, 0)
        : AVERAGE_METRICS.has(metric.key)
          ? records.reduce((total, row) => total + row.value, 0) / records.length
          : records.at(-1).value;
      return { year, value, endMonth: records.at(-1).label, months: records.length };
    }).reverse();
  }, [history, metric.key]);

  const chartRows = range === 'all' ? historyWithChanges : historyWithChanges.slice(-Number(range));
  const latest = historyWithChanges.at(-1);
  const mom = latest?.mom ?? null;
  const yoy = latest?.yoy ?? null;
  const method = FLOW_METRICS.has(metric.key)
    ? 'Fiscal-year total · sum of monthly values'
    : AVERAGE_METRICS.has(metric.key)
      ? 'Fiscal-year average · average of reported months'
      : 'Fiscal-year closing value · latest reported month';

  return <div className="sip-detail-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section ref={modalRef} className="panel sip-detail-modal" style={{ top: position.top, left: position.left }} role="dialog" aria-modal="true" aria-labelledby="sip-detail-title">
      <header className="sip-detail-head"><div><div className="eyebrow">MONTHLY HISTORY &amp; ANALYTICS</div><h2 id="sip-detail-title">{label}</h2><p>Latest reported: {latest?.label ?? 'No reported data'} · {unit}</p></div>
        <button type="button" className="btn sip-detail-close" onClick={onClose} aria-label="Close metric details"><X size={16} /></button>
      </header>

      <div className="sip-detail-stats">
        <article><span>Latest reported</span><strong>{formatValue(latest?.value, unit)}</strong><small>{latest?.label ?? '—'}</small></article>
        <article><span>Month on month</span><strong className={mom != null && mom < 0 ? 'sip-negative' : ''}>{mom == null ? '—' : `${mom >= 0 ? '+' : ''}${mom.toFixed(1)}%`}</strong><small>vs previous reported month</small></article>
        <article><span>Year on year</span><strong className={yoy != null && yoy < 0 ? 'sip-negative' : ''}>{yoy == null ? '—' : `${yoy >= 0 ? '+' : ''}${yoy.toFixed(1)}%`}</strong><small>same month, prior year</small></article>
      </div>

      <section className="sip-detail-section"><div className="sip-detail-subhead"><div><h3>Monthly trend</h3><p>{history.length} reported months</p></div><div className="sip-detail-range">{[['12', '1Y'], ['24', '2Y'], ['all', 'All']].map(([value, text]) => <button type="button" key={value} className={range === value ? 'active' : ''} onClick={() => setRange(value)}>{text}</button>)}</div></div>
        <div className="sip-detail-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartRows} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}><CartesianGrid stroke="#29334a" vertical={false} /><XAxis dataKey="label" tick={{ fill: '#8993ab', fontSize: 10 }} axisLine={{ stroke: '#29334a' }} tickLine={false} interval="preserveStartEnd" /><YAxis tick={{ fill: '#8993ab', fontSize: 10 }} axisLine={false} tickLine={false} width={72} /><Tooltip contentStyle={{ background: '#121826', border: '1px solid #29334a', borderRadius: 4, color: '#e6e9f0' }} formatter={(value) => [formatValue(Number(value), unit), label]} /><Line type="monotone" dataKey="value" stroke="#e0a94e" strokeWidth={2} dot={false} activeDot={{ r: 4 }} connectNulls={false} /></LineChart></ResponsiveContainer></div>
      </section>

      <section className="sip-detail-section"><div className="sip-detail-subhead"><div><h3>Fiscal-year values</h3><p>{method}</p></div></div>
        <div className="sip-detail-table-wrap"><table className="sip-detail-table"><thead><tr><th>FY</th><th>Value</th><th>Through</th><th>Months</th></tr></thead><tbody>{annual.map((row) => <tr key={row.year}><th>{row.year}</th><td>{formatValue(row.value, unit)}</td><td>{row.endMonth}</td><td>{row.months}/12</td></tr>)}</tbody></table></div>
      </section>

      <section className="sip-detail-section"><div className="sip-detail-subhead"><div><h3>Monthly values</h3><p>Includes MoM and YoY comparisons when the matching data is available.</p></div></div>
        <div className="sip-detail-table-wrap sip-monthly-detail-wrap"><table className="sip-detail-table"><thead><tr><th>Month</th><th>Value</th><th>MoM</th><th>YoY</th></tr></thead><tbody>{[...historyWithChanges].reverse().map((row) => <tr key={row.month}><th>{row.label}</th><td>{formatValue(row.value, unit)}</td><td className={row.mom != null && row.mom < 0 ? 'sip-negative' : ''}>{row.mom == null ? '—' : `${row.mom >= 0 ? '+' : ''}${row.mom.toFixed(1)}%`}</td><td className={row.yoy != null && row.yoy < 0 ? 'sip-negative' : ''}>{row.yoy == null ? '—' : `${row.yoy >= 0 ? '+' : ''}${row.yoy.toFixed(1)}%`}</td></tr>)}</tbody></table></div>
      </section>
    </section>
  </div>;
}
