const els = Object.fromEntries(['service-filter','from-date','to-date','reset-filter','window-label','selection-label','error-rate','total-cost','slowest-p95','slowest-detail','comparison-text','trend-list','service-rows','record-count'].map((id) => [id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), document.getElementById(id)]));
const fmtInt = new Intl.NumberFormat('en-US');
const fmtMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
let baseData;

async function loadData() {
  const response = await fetch('/api/usage');
  if (!response.ok) throw new Error('Could not load usage data');
  baseData = await response.json();
  els.fromDate.min = els.toDate.min = baseData.range.from;
  els.fromDate.max = els.toDate.max = baseData.range.to;
  els.fromDate.value = baseData.range.from;
  els.toDate.value = baseData.range.to;
  for (const service of baseData.services) {
    const option = document.createElement('option'); option.value = service; option.textContent = service; els.serviceFilter.append(option);
  }
  els.windowLabel.textContent = `${prettyDate(baseData.range.from)} — ${prettyDate(baseData.range.to)}`;
  render();
}

function prettyDate(iso) { return new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
function average(values) { return values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null; }
function stats(records) {
  const requests = records.reduce((sum, r) => sum + r.requests, 0);
  const errors = records.reduce((sum, r) => sum + r.errors, 0);
  const costs = records.map((r) => r.cost_usd).filter(Number.isFinite);
  const latencyRows = records.filter((r) => Number.isFinite(r.p95_ms));
  const slowest = latencyRows.reduce((best, r) => !best || r.p95_ms > best.p95_ms ? r : best, null);
  return { requests, errors, errorRate: requests ? errors / requests : null, cost: costs.reduce((sum, n) => sum + n, 0), slowest };
}

function trends(records) {
  const services = [...new Set(records.map((r) => r.service))].sort();
  const orderedDates = [...new Set(records.map((r) => r.date))].sort();
  const first = new Set(orderedDates.slice(0, 7));
  const last = new Set(orderedDates.slice(-7));
  const output = {};
  for (const service of services) {
    const rows = records.filter((r) => r.service === service);
    const period = (days) => {
      const rs = rows.filter((r) => days.has(r.date));
      const requests = rs.reduce((sum, r) => sum + r.requests, 0);
      const errors = rs.reduce((sum, r) => sum + r.errors, 0);
      return { errorRate: requests ? errors / requests : null, p95: average(rs.map((r) => r.p95_ms).filter(Number.isFinite)) };
    };
    const start = period(first), end = period(last);
    const errorRise = start.errorRate > 0 && end.errorRate / start.errorRate - 1;
    const latencyRise = start.p95 > 0 && end.p95 / start.p95 - 1;
    output[service] = { start, end, errorRise: Number.isFinite(errorRise) ? errorRise : null, latencyRise: Number.isFinite(latencyRise) ? latencyRise : null, worse: errorRise > .2 || latencyRise > .2 };
  }
  return output;
}

function render() {
  const service = els.serviceFilter.value;
  const from = els.fromDate.value || baseData.range.from;
  const to = els.toDate.value || baseData.range.to;
  const selected = baseData.records.filter((r) => (!service || r.service === service) && r.date >= from && r.date <= to);
  const summary = stats(selected);
  const trend = trends(baseData.records);
  els.selectionLabel.textContent = `${service || 'All services'} · ${from === to ? prettyDate(from) : `${prettyDate(from)} – ${prettyDate(to)}`}`;
  els.errorRate.textContent = summary.errorRate === null ? '—' : `${(summary.errorRate * 100).toFixed(2)}%`;
  els.totalCost.textContent = fmtMoney.format(summary.cost);
  els.slowestP95.textContent = summary.slowest ? `${fmtInt.format(summary.slowest.p95_ms)} ms` : '—';
  els.slowestDetail.textContent = summary.slowest ? `${summary.slowest.service} · ${prettyDate(summary.slowest.date)} · Which service needs a speed check?` : 'Which service needs a speed check?';

  const worsened = Object.entries(trend).filter(([, t]) => t.worse);
  els.comparisonText.textContent = `${worsened.length} service${worsened.length === 1 ? '' : 's'} worsening`;
  els.trendList.replaceChildren();
  if (!worsened.length) {
    const chip = document.createElement('span'); chip.className = 'trend-chip ok'; chip.textContent = 'No service crossed the 20% worsening threshold'; els.trendList.append(chip);
  } else {
    for (const [name, t] of worsened) {
      const chip = document.createElement('span'); chip.className = 'trend-chip';
      const label = document.createElement('strong'); label.textContent = name;
      const changed = [t.errorRise > .2 && `errors +${Math.round(t.errorRise * 100)}%`, t.latencyRise > .2 && `p95 +${Math.round(t.latencyRise * 100)}%`].filter(Boolean);
      const rise = document.createElement('span'); rise.className = 'rise'; rise.textContent = changed.join(' · ');
      chip.append(label, rise); els.trendList.append(chip);
    }
  }

  const byService = new Map();
  for (const row of selected) {
    let value = byService.get(row.service);
    if (!value) { value = { service: row.service, region: row.region, rows: [] }; byService.set(row.service, value); }
    value.rows.push(row);
  }
  const table = [...byService.values()].map((group) => ({ ...group, stats: stats(group.rows), trend: trend[group.service] }))
    .sort((a,b) => Number(b.trend?.worse) - Number(a.trend?.worse) || (b.stats.errorRate || 0) - (a.stats.errorRate || 0));
  els.serviceRows.replaceChildren();
  for (const group of table) {
    const tr = document.createElement('tr');
    const cells = [group.service, group.region, fmtInt.format(group.stats.requests), group.stats.errorRate === null ? '—' : `${(group.stats.errorRate * 100).toFixed(2)}%`, group.stats.slowest ? `${fmtInt.format(group.stats.slowest.p95_ms)} ms` : '—', fmtMoney.format(group.stats.cost)];
    const labels = ['Service', 'Region', 'Requests', 'Error rate', 'P95 latency', 'Spend'];
    for (let i = 0; i < cells.length; i++) { const td = document.createElement('td'); td.dataset.label = labels[i]; td.textContent = cells[i]; if (i === 0) td.className = 'service-name'; if (i === 1) td.className = 'region'; tr.append(td); }
    const td = document.createElement('td'); td.dataset.label = 'Trend'; const badge = document.createElement('span'); badge.className = `trend-badge${group.trend?.worse ? ' worse' : ''}`; badge.textContent = group.trend?.worse ? 'Getting worse' : 'Stable'; td.append(badge); tr.append(td); els.serviceRows.append(tr);
  }
  els.recordCount.textContent = `${selected.length} service-days`;
}

els.serviceFilter.addEventListener('change', render);
els.fromDate.addEventListener('change', () => { if (els.fromDate.value > els.toDate.value) els.toDate.value = els.fromDate.value; render(); });
els.toDate.addEventListener('change', () => { if (els.toDate.value < els.fromDate.value) els.fromDate.value = els.toDate.value; render(); });
els.resetFilter.addEventListener('click', () => { els.serviceFilter.value = ''; els.fromDate.value = baseData.range.from; els.toDate.value = baseData.range.to; render(); });
loadData().catch((error) => { els.trendList.textContent = error.message; els.serviceRows.innerHTML = '<tr><td colspan="7">Unable to load usage data.</td></tr>'; });
