import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { useDataset } from '../lib/useDataset';

function asPercent(value) {
  const number = Number(value);
  return Math.abs(number) <= 1 ? number * 100 : number;
}

function formatValue(value, format, decimalPlaces = 1) {
  if (value == null) return '';
  if (typeof value === 'string' && value.trim().toUpperCase() === 'NA') return 'NA';
  if (!Number.isFinite(Number(value))) return '—';
  const number = Number(value);
  if (format === 'currency') return `₹${number.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`;
  if (format === 'percent') return `${asPercent(number).toFixed(decimalPlaces)}%`;
  return number.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function CompanyTable({ group, rows, variant = 'financial' }) {
  const metrics = rows.filter((row) => group.companies.some((company) => row.values?.[company] != null));
  return (
    <section className="panel competition-group-card">
      <div className="competition-group-head"><span>{group.label}</span><b>{group.companies.length} firms</b></div>
      <div className="competition-table-wrap">
        <table className="competition-table">
          <thead><tr><th>{variant === 'financial' ? 'Metric' : 'Revenue stream'}</th>{group.companies.map((company) => <th key={company}>{company}</th>)}</tr></thead>
          <tbody>
            {metrics.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                {group.companies.map((company) => {
                  const value = row.values?.[company];
                  const numericValue = Number(value);
                  const percent = row.format === 'percent' && Number.isFinite(numericValue) ? Math.max(0, Math.min(asPercent(numericValue), 100)) : 0;
                  return <td key={company} className={variant === 'mix' ? 'mix-value-cell' : 'mono'}>
                    {variant === 'mix' && value != null && <span className="mix-track"><i style={{ width: `${percent}%` }} /></span>}
                    <span>{formatValue(value, row.format, row.decimalPlaces)}</span>
                  </td>;
                })}
              </tr>
            ))}
            {!metrics.length && <tr><td colSpan={group.companies.length + 1} className="competition-empty-cell">No comparison data for this group yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function Competition() {
  const { data, loading } = useDataset('competition', 'monthly');
  const periods = data?.periods ?? [];
  const pricing = data?.pricing;
  const [selectedView, setSelectedView] = useState('FY27H1');
  const periodIds = selectedView === 'FY27Q12'
    ? ['FY27Q1', 'FY27Q2']
    : [selectedView];
  const visiblePeriods = periodIds.map((id) => periods.find((item) => item.id === id)).filter(Boolean);
  const viewLabels = { FY26: 'FY26', FY27Q12: 'Q1–Q2 FY27', FY27H1: 'H1 FY27' };

  return (
    <div className="content product-page competition-page">
      <div className="page-head product-page-head competition-page-head">
        <div>
          <div className="eyebrow">{viewLabels[selectedView]} · BROKER COMPARISON</div>
          <h1 className="page-title">Competition</h1>
        </div>
        <div className="competition-period-toggle" role="group" aria-label="Comparison period">
          {[
            ['FY26', 'FY26'],
            ['FY27Q12', 'Q1–Q2 FY27'],
            ['FY27H1', 'H1 FY27'],
          ].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={selectedView === id} onClick={() => setSelectedView(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {!loading && !visiblePeriods.length ? (
        <div className="panel news-empty competition-empty"><Building2 size={22} /><strong>{viewLabels[selectedView]} comparison data isn’t available</strong><span>Check the Competition workbook tab and regenerate the data.</span></div>
      ) : visiblePeriods.map((period) => (
        <div className="competition-period-block" key={period.id}>
          <section className="competition-section">
            <div className="competition-section-title"><h2>{period.label} financials</h2></div>
            <div className="competition-group-grid">{period.groups.map((group) => <CompanyTable key={group.label} group={group} rows={period.financials ?? []} />)}</div>
          </section>

          {!!period.revenueMix?.length && <section className="competition-section">
            <div className="competition-section-title"><h2>{period.label} revenue mix</h2></div>
            <div className="competition-group-grid">{period.groups.map((group) => <CompanyTable key={group.label} group={group} rows={period.revenueMix} variant="mix" />)}</div>
          </section>}
        </div>
      ))}

      {!!pricing?.players?.length && <section className="competition-section peer-pricing-section">
        <div className="competition-section-title">
          <div><div className="eyebrow">BROKERAGE & ACCOUNT CHARGES</div><h2>Peer pricing comparison</h2></div>
          <span>Source: Peer Pricing Comparison workbook tab</span>
        </div>
        <div className="panel peer-pricing-table-panel">
          <div className="peer-pricing-table-wrap">
            <table className="peer-pricing-table">
              <thead><tr><th scope="col">Player</th>{pricing.metrics.map((metric) => <th scope="col" key={metric}>{metric}</th>)}</tr></thead>
              <tbody>
                {pricing.players.map((player) => (
                  <tr key={player.name}>
                    <th scope="row">{player.name}</th>
                    {pricing.metrics.map((metric) => <td key={metric}>{player.values?.[metric] == null ? '—' : String(player.values[metric])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>}
    </div>
  );
}
