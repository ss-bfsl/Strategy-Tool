import { useMemo, useState } from 'react';
import {
  Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import mfData from '../data/mfInsightsData.json';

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
const COLORS = ['#e0a94e', '#4fb0a5', '#a999ff', '#8bd7b5', '#d47b8b', '#71a8db', '#e29555', '#c8a7e8', '#a9c77c', '#df8a62', '#83c4cf'];
const chartStyle = { background: '#171f31', border: '1px solid #29334a', borderRadius: 6, color: '#e6e9f0' };
const compact = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

function display(value, unit) {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const amount = Number(value);
  if (unit === 'accounts') return compact.format(amount);
  if (unit === '₹') return `₹ ${compact.format(amount)}`;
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

export default function SipMfTracker() {
  const [period, setPeriod] = useState('24');
  const [flowGroup, setFlowGroup] = useState('categoryFlows');
  const overall = useMemo(() => [...(mfData.overall?.monthly ?? [])].sort((a, b) => a.month.localeCompare(b.month)), []);
  const categories = useMemo(() => new Map((mfData.categories?.monthly ?? []).map((row) => [row.month, row])), []);
  const allRows = useMemo(() => overall.map((row) => {
    const otherAUM = [row.totalAUM, row.equityAUM, row.debtAUM, row.hybridAUM].every((value) => Number.isFinite(value))
      ? row.totalAUM - row.equityAUM - row.debtAUM - row.hybridAUM : null;
    const avgSipTicket = Number.isFinite(row.sipInflows) && Number.isFinite(row.sipContributingAccounts) && row.sipContributingAccounts > 0
      ? row.sipInflows * 10000000 / row.sipContributingAccounts : null;
    return { ...row, otherAUM, avgSipTicket, ...(categories.get(row.month) ?? {}) };
  }), [overall, categories]);
  const fiscalYears = useMemo(() => [...new Set(allRows.map((row) => {
    const [year, month] = row.month.split('-').map(Number);
    return `FY${String((month >= 4 ? year + 1 : year) % 100).padStart(2, '0')}`;
  }))].reverse(), [allRows]);
  const latestFY = fiscalYears[0] ?? 'All FYs';
  const [selectedFY, setSelectedFY] = useState('');
  const activeFY = fiscalYears.includes(selectedFY) ? selectedFY : latestFY;
  const fiscalRows = useMemo(() => allRows.filter((row) => {
    if (activeFY === 'All FYs') return true;
    const [year, month] = row.month.split('-').map(Number);
    const rowFY = `FY${String((month >= 4 ? year + 1 : year) % 100).padStart(2, '0')}`;
    return rowFY === activeFY;
  }), [allRows, activeFY]);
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
  const chartData = rows.map((row) => ({ month: row.label, sipInflows: row.sipInflows, equityNetFlows: row.equityNetFlows, debtNetFlows: row.debtNetFlows, totalAUM: row.totalAUM }));
  const latestFiscalRow = fiscalRows.at(-1) ?? {};
  const latestFlow = latestFiscalRow[group.key] ?? {};

  return <div className="content product-page sip-mf-page">
    <header className="page-head">
      <div><div className="eyebrow">MUTUAL FUND INDUSTRY · MONTHLY</div><h1 className="page-title">SIP and MF tracker</h1>
        <p className="page-sub">Monthly SIP activity, industry flows, assets under management and category-level fund flows.</p></div>
      <a className="source-link" href={mfData.source} target="_blank" rel="noreferrer">Source: Vrid Mutual Fund Insights ↗</a>
    </header>

    <div className="sip-toolbar panel">
      <div><span className="eyebrow">LATEST DATA</span><strong>{latest.label ?? '—'}</strong><small>Feed updated {mfData.overall?.lastUpdated ?? '—'}</small></div>
      <div className="sip-period-toggle" role="group" aria-label="Chart and table history range">
        {[['12', '1Y'], ['24', '2Y'], ['all', 'All history']].map(([value, label]) => <button key={value} className={period === value ? 'active' : ''} onClick={() => setPeriod(value)}>{label}</button>)}
      </div>
      <label className="sip-fy-filter"><span>Table fiscal year</span><select value={activeFY} onChange={(event) => setSelectedFY(event.target.value)} aria-label="Filter tables by fiscal year">{fiscalYears.map((fy) => <option key={fy} value={fy}>{fy}</option>)}<option value="All FYs">All FYs</option></select></label>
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
        return <article key={key} className="panel sip-stat"><span>{label}</span><strong>{display(value, unit)}</strong><small>{note}</small></article>;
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

    <section className="sip-data-section"><div className="sip-section-head"><div><div className="eyebrow">CATEGORY FLOWS · {activeFY}</div><h2>{group.label}</h2></div><select value={flowGroup} onChange={(event) => setFlowGroup(event.target.value)} aria-label="Fund category flow group">{GROUPS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></div>
      <div className="panel sip-data-panel"><div className="sip-latest-strip"><span>Latest month in {activeFY} · {latestFiscalRow.label ?? '—'}</span>{groupFields.map(([key, label]) => <span key={key} className={Number(latestFlow[key]) < 0 ? 'sip-negative' : ''}>{label} <b>{display(latestFlow[key], '₹ crore')}</b></span>)}</div>
        <DataTable rows={fiscalRows.map((row) => ({ ...row, ...(row[group.key] ?? {}) }))} fields={groupFields} emptyText="No category flow data available for this fiscal year." />
      </div>
    </section>

    <section className="sip-data-section"><div className="sip-section-head"><div><div className="eyebrow">MONTHLY HISTORY · {activeFY}</div><h2>Industry, SIP and AUM data</h2></div><span>{fiscalRows.length} months shown</span></div>
      <div className="panel sip-data-panel"><DataTable rows={fiscalRows} fields={headlineFields} emptyText="No monthly data available for this fiscal year." /></div>
    </section>
    <footer className="sip-footer">Source: <a href={mfData.source} target="_blank" rel="noreferrer">Vrid Mutual Fund Insights</a> · Updated automatically from its public AMFI data feeds during scheduled site deployments. Values are reproduced in the source feed’s units.</footer>
  </div>;
}
