import { useMemo, useState } from 'react';
import {
  Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import mfData from '../data/mfInsightsData.json';
import SipMetricDetail from '../components/SipMetricDetail';
import { useDataset } from '../lib/useDataset';

const GROUPS = [
  { key: 'categoryFlows', label: 'Equity fund category flows' },
  { key: 'debtCategoryFlows', label: 'Debt fund category flows' },
  { key: 'hybridCategoryFlows', label: 'Hybrid fund category flows' },
  { key: 'otherCategoryFlows', label: 'Other fund category flows' },
];
const CORE = [
  ['sipInflows', 'Monthly SIP inflows', '₹ crore'],
  ['equityNetFlows', 'Equity net flows', '₹ crore'],
  ['debtNetFlows', 'Debt net flows', '₹ crore'],
  ['totalAUM', 'Total industry AUM', '₹ crore'],
  ['sipAccounts', 'Active SIP accounts', 'accounts'],
  ['sipAUM', 'SIP AUM', '₹ crore'],
  ['newSIPsRegistered', 'New SIPs registered', 'accounts'],
  ['discontinuedSIPs', 'Discontinued SIPs', 'accounts'],
  ['sipContributingAccounts', 'SIP contributing accounts', 'accounts'],
  ['totalDebtNetFlows', 'Total debt net flows', '₹ crore'],
  ['hybridNetFlows', 'Hybrid net flows', '₹ crore'],
  ['equityAUM', 'Equity AUM', '₹ crore'],
  ['debtAUM', 'Debt AUM', '₹ crore'],
  ['hybridAUM', 'Hybrid AUM', '₹ crore'],
  ['otherAUM', 'Other AUM', '₹ crore'],
  ['avgSipTicket', 'Average SIP ticket size', '₹'],
];
const WORKBOOK_METRICS = {
  'MF Schemes': { label: 'MF schemes', unit: 'schemes' },
  'MF Folios': { label: 'MF folios', unit: 'Cr folios' },
  'SIF AUM': { label: 'SIF AUM', unit: '₹ crore' },
  'SIF Folios': { label: 'SIF folios', unit: 'folios' },
  'SIF Schemes': { label: 'SIF schemes', unit: 'schemes' },
  'B30 Contribution': { label: 'B30 contribution', unit: '₹ lakh crore' },
  'T30 Contribution': { label: 'T30 contribution', unit: '₹ lakh crore' },
};
const COLORS = ['#e0a94e', '#4fb0a5', '#a999ff', '#8bd7b5', '#d47b8b', '#71a8db', '#e29555', '#c8a7e8', '#a9c77c', '#df8a62', '#83c4cf'];
const chartStyle = { background: '#171f31', border: '1px solid #29334a', borderRadius: 6, color: '#e6e9f0' };
const compact = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const MONTH_NUMBER = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };

function monthKeyFromLabel(label) {
  const match = /^([A-Za-z]{3})\s+(\d{4})$/.exec(String(label ?? '').trim());
  const month = match && MONTH_NUMBER[match[1]];
  return match && month ? `${match[2]}-${String(month).padStart(2, '0')}` : null;
}

function fiscalYearFor(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return `FY${String((month >= 4 ? year + 1 : year) % 100).padStart(2, '0')}`;
}

function currentFiscalYear() {
  const now = new Date();
  return `FY${String((now.getMonth() >= 3 ? now.getFullYear() + 1 : now.getFullYear()) % 100).padStart(2, '0')}`;
}

function display(value, unit) {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const amount = Number(value);
  if (unit === 'accounts') return compact.format(amount);
  if (unit === 'schemes' || unit === 'folios') return compact.format(amount);
  if (unit === 'Cr folios') return `${compact.format(amount)} Cr`;
  if (unit === '₹') return `₹ ${compact.format(amount)}`;
  if (unit === '₹ lakh crore') return `₹ ${compact.format(amount)} Lakh Cr`;
  return `${amount < 0 ? '−' : ''}₹ ${compact.format(Math.abs(amount))}`;
}

function DataTable({ rows, fields, emptyText }) {
  return (
    <div className="sip-table-wrap">
      <table className="sip-table">
        <thead><tr><th>Month</th>{fields.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.month}>
          <th>{row.label}</th>
          {fields.map(([key, , unit]) => <td key={key} className={Number(row[key]) < 0 ? 'sip-negative' : ''}>{display(row[key], unit)}</td>)}
        </tr>)}</tbody>
        {!rows.length && <tbody><tr><td colSpan={fields.length + 1}>{emptyText}</td></tr></tbody>}
      </table>
    </div>
  );
}

function FiscalYearFilter({ value, fiscalYears, onChange, label }) {
  return <label className="sip-fy-filter"><span>Fiscal year</span><select value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>
    {fiscalYears.map((fy) => <option key={fy} value={fy}>{fy}</option>)}
    <option value="All FYs">All FYs</option>
  </select></label>;
}

export default function SipMfTracker() {
  const { data: workbookData } = useDataset('mfSif', 'monthly');
  const [period, setPeriod] = useState('24');
  const [flowGroup, setFlowGroup] = useState('categoryFlows');
  const [selectedMetric, setSelectedMetric] = useState(null);
  const [categoryFY, setCategoryFY] = useState(currentFiscalYear);
  const [industryFY, setIndustryFY] = useState(currentFiscalYear);
  const overall = useMemo(() => [...(mfData.overall?.monthly ?? [])].sort((a, b) => a.month.localeCompare(b.month)), []);
  const categories = useMemo(() => new Map((mfData.categories?.monthly ?? []).map((row) => [row.month, row])), []);
  const allRows = useMemo(() => overall.map((row) => {
    const otherAUM = [row.totalAUM, row.equityAUM, row.debtAUM, row.hybridAUM].every((value) => Number.isFinite(value))
      ? row.totalAUM - row.equityAUM - row.debtAUM - row.hybridAUM : null;
    const avgSipTicket = Number.isFinite(row.sipInflows) && Number.isFinite(row.sipContributingAccounts) && row.sipContributingAccounts > 0
      ? row.sipInflows * 10000000 / row.sipContributingAccounts : null;
    return { ...row, otherAUM, avgSipTicket, ...(categories.get(row.month) ?? {}) };
  }), [overall, categories]);
  const fiscalYears = useMemo(() => [...new Set([currentFiscalYear(), ...allRows.map((row) => fiscalYearFor(row.month))])]
    .sort((first, second) => Number(second.slice(2)) - Number(first.slice(2))), [allRows]);
  const categoryRows = useMemo(() => allRows.filter((row) => categoryFY === 'All FYs' || fiscalYearFor(row.month) === categoryFY), [allRows, categoryFY]);
  const industryRows = useMemo(() => allRows.filter((row) => industryFY === 'All FYs' || fiscalYearFor(row.month) === industryFY), [allRows, industryFY]);
  const rows = period === 'all' ? allRows : allRows.slice(-Number(period));
  const latest = allRows.at(-1) ?? {};
  const latestReported = useMemo(() => Object.fromEntries(CORE.map(([key]) => {
    const reported = [...allRows].reverse().find((row) => row[key] != null);
    const previous = reported ? [...allRows].reverse().find((row) => row.month !== reported.month && row[key] != null) : null;
    const change = reported && previous && previous[key] !== 0
      ? ((reported[key] - previous[key]) / Math.abs(previous[key])) * 100 : null;
    return [key, { row: reported, change }];
  })), [allRows]);
  const group = GROUPS.find((item) => item.key === flowGroup) ?? GROUPS[0];
  const groupKeys = [...new Set(allRows.flatMap((row) => Object.keys(row[group.key] ?? {})))];
  const groupFields = groupKeys.map((key) => [key, key.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase()), '₹ crore']);
  const headlineFields = CORE.filter(([key]) => allRows.some((row) => row[key] != null));
  const workbookMetrics = useMemo(() => (workbookData?.headline ?? []).flatMap((item) => {
    const descriptor = WORKBOOK_METRICS[item.label];
    if (!descriptor) return [];
    const history = (item.history ?? []).flatMap((point) => {
      const month = monthKeyFromLabel(point.month);
      if (!month || !Number.isFinite(Number(point.value))) return [];
      return [{ month, label: point.month, value: Number(point.value) }];
    });
    return history.length ? [{ key: `workbook-${item.label}`, ...descriptor, history }] : [];
  }), [workbookData]);
  const chartData = rows.map((row) => ({ month: row.label, sipInflows: row.sipInflows, equityNetFlows: row.equityNetFlows, debtNetFlows: row.debtNetFlows, totalAUM: row.totalAUM }));
  const latestFiscalRow = categoryRows.at(-1) ?? {};
  const latestFlow = latestFiscalRow[group.key] ?? {};

  return <div className="content product-page sip-mf-page">
    <header className="page-head">
      <div><div className="eyebrow">MUTUAL FUND INDUSTRY · MONTHLY</div><h1 className="page-title">SIP and MF tracker</h1>
        <p className="page-sub">Monthly SIP activity, industry flows, assets under management and category-level fund flows.</p></div>
    </header>

    <div className="sip-toolbar panel">
      <div><span className="eyebrow">LATEST DATA</span><strong>{latest.label ?? '—'}</strong><small>Feed updated {mfData.overall?.lastUpdated ?? '—'}</small></div>
      <div className="sip-period-toggle" role="group" aria-label="Chart and table history range">
        {[['12', '1Y'], ['24', '2Y'], ['all', 'All history']].map(([value, label]) => <button key={value} className={period === value ? 'active' : ''} onClick={() => setPeriod(value)}>{label}</button>)}
      </div>
      <span className="sip-source-note">Monthly AMFI data · ₹ crore unless stated</span>
    </div>

    <section className="sip-card-grid" aria-label="Latest mutual fund indicators">
      {headlineFields.map(([key, label, unit]) => {
        const { row: reported, change } = latestReported[key] ?? {};
        const value = reported?.[key];
        const isOlder = reported && reported.month !== latest.month;
        const note = isOlder
          ? `Latest reported · ${reported.label}`
          : change == null || !Number.isFinite(change)
            ? 'Latest reported value'
            : `${change >= 0 ? '+' : ''}${change.toFixed(1)}% vs prior reported month`;
        const metricHistory = allRows.filter((row) => row[key] != null).map((row) => ({ month: row.month, label: row.label, value: Number(row[key]) }));
        return <button type="button" key={key} className="panel sip-stat sip-stat-button" onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setSelectedMetric({ key, label, unit, history: metricHistory, anchor: { top: rect.top, left: rect.left, bottom: rect.bottom } });
        }} aria-label={`Open monthly and fiscal-year history for ${label}`}><span>{label}</span><strong>{display(value, unit)}</strong><small>{note}</small><i>View history ↗</i></button>;
      })}
      {workbookMetrics.length > 0 && <div className="sip-extra-metrics-heading"><span className="eyebrow">MF &amp; SIF DETAIL</span><span>Monthly workbook metrics</span></div>}
      {workbookMetrics.map((metric) => {
        const latest = metric.history.at(-1);
        const previous = metric.history.at(-2);
        const change = latest && previous && previous.value !== 0 ? ((latest.value - previous.value) / Math.abs(previous.value)) * 100 : null;
        const note = latest?.month !== allRows.at(-1)?.month
          ? `Latest reported · ${latest?.label ?? '—'}`
          : change == null ? 'Latest reported value' : `${change >= 0 ? '+' : ''}${change.toFixed(1)}% vs prior month`;
        return <button type="button" key={metric.key} className="panel sip-stat sip-stat-button" onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setSelectedMetric({ ...metric, anchor: { top: rect.top, left: rect.left, bottom: rect.bottom } });
        }} aria-label={`Open monthly and fiscal-year history for ${metric.label}`}><span>{metric.label}</span><strong>{display(latest?.value, metric.unit)}</strong><small>{note}</small><i>View history ↗</i></button>;
      })}
    </section>

    <section className="sip-chart-grid">
      <article className="panel sip-chart-panel"><div className="sip-section-head"><div><div className="eyebrow">SIP ACTIVITY</div><h2>Monthly SIP inflows</h2></div><span>₹ crore</span></div>
        <div className="sip-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 10, right: 12, left: 2, bottom: 0 }}><defs><linearGradient id="sipFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#e0a94e" stopOpacity={0.35} /><stop offset="95%" stopColor="#e0a94e" stopOpacity={0.02} /></linearGradient></defs><CartesianGrid stroke="#202a3c" vertical={false} /><XAxis dataKey="month" tick={{ fill: '#8993ab', fontSize: 10 }} axisLine={{ stroke: '#29334a' }} tickLine={false} interval="preserveStartEnd" /><YAxis tick={{ fill: '#8993ab', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={chartStyle} /><Area type="monotone" dataKey="sipInflows" name="SIP inflows" stroke="#e0a94e" fill="url(#sipFill)" connectNulls /></AreaChart></ResponsiveContainer></div>
      </article>
      <article className="panel sip-chart-panel"><div className="sip-section-head"><div><div className="eyebrow">INDUSTRY FLOWS</div><h2>Equity vs debt net flows</h2></div><span>₹ crore</span></div>
        <div className="sip-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 10, right: 12, left: 2, bottom: 0 }}><CartesianGrid stroke="#202a3c" vertical={false} /><XAxis dataKey="month" tick={{ fill: '#8993ab', fontSize: 10 }} axisLine={{ stroke: '#29334a' }} tickLine={false} interval="preserveStartEnd" /><YAxis tick={{ fill: '#8993ab', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={chartStyle} /><Line type="monotone" dataKey="equityNetFlows" name="Equity" stroke="#4fb0a5" dot={false} connectNulls /><Line type="monotone" dataKey="debtNetFlows" name="Debt" stroke="#c4675a" dot={false} connectNulls /></LineChart></ResponsiveContainer></div>
      </article>
      <article className="panel sip-chart-panel sip-chart-wide"><div className="sip-section-head"><div><div className="eyebrow">ASSETS UNDER MANAGEMENT</div><h2>Industry AUM mix</h2></div><span>₹ crore</span></div>
        <div className="sip-chart sip-chart-short"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 10, right: 12, left: 2, bottom: 0 }}><CartesianGrid stroke="#202a3c" vertical={false} /><XAxis dataKey="month" tick={{ fill: '#8993ab', fontSize: 10 }} axisLine={{ stroke: '#29334a' }} tickLine={false} interval="preserveStartEnd" /><YAxis tick={{ fill: '#8993ab', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={chartStyle} /><Area type="monotone" dataKey="totalAUM" name="Total AUM" stroke="#e0a94e" fill="#e0a94e22" connectNulls /><Area type="monotone" dataKey="equityAUM" name="Equity AUM" stroke="#4fb0a5" fill="#4fb0a522" connectNulls /><Area type="monotone" dataKey="debtAUM" name="Debt AUM" stroke="#a999ff" fill="#a999ff22" connectNulls /><Area type="monotone" dataKey="hybridAUM" name="Hybrid AUM" stroke="#8bd7b5" fill="#8bd7b522" connectNulls /></AreaChart></ResponsiveContainer></div>
      </article>
    </section>

    <section className="sip-data-section"><div className="sip-section-head"><div><div className="eyebrow">CATEGORY FLOWS · {categoryFY}</div><h2>{group.label}</h2></div><div className="sip-table-tools"><FiscalYearFilter value={categoryFY} fiscalYears={fiscalYears} onChange={setCategoryFY} label="Filter category flows by fiscal year" /><select value={flowGroup} onChange={(event) => setFlowGroup(event.target.value)} aria-label="Fund category flow group">{GROUPS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></div></div>
      <div className="panel sip-data-panel"><div className="sip-latest-strip"><span>Latest month in {categoryFY} · {latestFiscalRow.label ?? '—'}</span>{groupFields.map(([key, label]) => <span key={key} className={Number(latestFlow[key]) < 0 ? 'sip-negative' : ''}>{label} <b>{display(latestFlow[key], '₹ crore')}</b></span>)}</div>
        <DataTable rows={categoryRows.map((row) => ({ ...row, ...(row[group.key] ?? {}) }))} fields={groupFields} emptyText="No category flow data available for this fiscal year." />
      </div>
    </section>

    <section className="sip-data-section"><div className="sip-section-head"><div><div className="eyebrow">MONTHLY HISTORY · {industryFY}</div><h2>Industry, SIP and AUM data</h2></div><div className="sip-table-tools"><span>{industryRows.length} months shown</span><FiscalYearFilter value={industryFY} fiscalYears={fiscalYears} onChange={setIndustryFY} label="Filter industry, SIP and AUM data by fiscal year" /></div></div>
      <div className="panel sip-data-panel"><DataTable rows={industryRows} fields={headlineFields} emptyText="No monthly data available for this fiscal year." /></div>
    </section>
    <footer className="sip-footer">Data refreshes automatically during scheduled site deployments. Values are shown in the published units.</footer>
    {selectedMetric && <SipMetricDetail metric={selectedMetric} onClose={() => setSelectedMetric(null)} />}
  </div>;
}
