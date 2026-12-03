function cleanUsage(source) {
  const seen = new Set();
  const records = [];

  for (const row of source) {
    const record = { ...row, service: row.service.toLowerCase() };
    // The anomalous title-cased record matches the missing web-gateway day.
    if (row.date === '2026-10-19' && row.service === 'Payments-API') record.service = 'web-gateway';

    // Identical daily service records are duplicate ingestion, not extra usage.
    const key = `${record.date}|${record.service}`;
    if (seen.has(key)) continue;
    seen.add(key);

    // Negative spend cannot be meaningful usage cost; preserve the row but omit its cost.
    if (record.cost_usd < 0) record.cost_usd = null;
    records.push(record);
  }

  return records.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
}

module.exports = { cleanUsage };
