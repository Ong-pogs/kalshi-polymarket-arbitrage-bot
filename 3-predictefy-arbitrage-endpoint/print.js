import { stripVTControlCharacters } from 'node:util';

const widths = [40, 21, 21, 10, 9, 9];
const money = value => Number.isFinite(value) ? '$' + value.toFixed(2) : 'n/a';

function price(leg) {
  if (!leg) return 'n/a';
  const value = leg.vwap ?? leg.bestAsk;
  return leg.venue + ' ' + (Number.isFinite(value) ? '$' + Number(value.toFixed(6)) : 'n/a');
}

function wrap(text, width) {
  let rest = stripVTControlCharacters(text).replace(/\s+/g, ' ').trim();
  const lines = [];
  while (rest.length > width) {
    const space = rest.lastIndexOf(' ', width);
    const cut = space > 0 ? space : width;
    lines.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  return [...lines, rest];
}

function tableRow(...values) {
  const cells = values.map((value, i) => wrap(value, widths[i]));
  const height = Math.max(...cells.map(cell => cell.length));
  return Array.from({ length: height }, (_, line) => cells.map((cell, i) => {
    const value = cell[line] ?? '';
    return i < 3 ? value.padEnd(widths[i]) : value.padStart(widths[i]);
  }).join('  ').trimEnd()).join('\n');
}

export function report({ rows, meta, page, times, credits, refreshing }, demo = false) {
  const lines = [
    `As of ${meta?.asOf ?? 'unknown'}  |  Source ${meta?.source ?? 'unknown'}  |  Sequence ${meta?.seq ?? 'unknown'}`,
    `Call time (ms) ${times.join(', ')}  |  ${demo ? 'Live credit cost' : 'Credits used'} ${credits} (15 per call)`,
    '100 contracts. Net edge is after venue taker fees and settlement costs. Network costs are not included.',
  ];
  if (refreshing) lines.push('The published list is still refreshing. No rows returned after five retries.');
  if (!rows.some(row => row.executable === true)) lines.push('No executable rows returned.');

  const direct = [];
  const other = [];
  for (const row of rows) {
    const venues = [row.legs.buyYes?.venue, row.legs.buyNo?.venue];
    if (venues.includes('kalshi') && venues.includes('polymarket')) direct.push(row);
    else other.push(row);
  }

  for (const [title, group] of [['Kalshi and Polymarket', direct], ['Other venues', other]]) {
    lines.push('', `${title} (${group.length} ${group.length === 1 ? 'pair' : 'pairs'})`);
    if (!group.length) continue;
    lines.push(
      tableRow('Question', 'YES venue / price', 'NO venue / price', 'Total cost', 'Payout', 'Net edge'),
      '-'.repeat(120));
    group.sort((a, b) => Number(b.executable === true) - Number(a.executable === true));
    let previous;
    for (const row of group) {
      const executable = row.executable === true;
      if (executable !== previous) {
        lines.push(executable ? 'Executable arbitrage' : 'Indicative price discrepancy');
        previous = executable;
      }
      const { buyYes, buyNo } = row.legs;
      lines.push(tableRow(row.question, price(buyYes), price(buyNo),
        money(row.totalCost), money(row.payout), money(row.netEdge)));
      if (!executable) {
        const reasons = new Set([...(row.reasons ?? []), ...(buyYes?.reasons ?? []), ...(buyNo?.reasons ?? [])]);
        const detail = [...reasons].map(reason => reason === 'resolution_equivalence_unverified'
          ? 'Matching settlement rules could not be verified (resolution_equivalence_unverified)'
          : reason).join(', ') || 'No reason supplied';
        lines.push(...wrap(detail, 109).map(line => '  Reason   ' + line));
      }
    }
  }
  if (page?.hasMore || page?.nextCursor) lines.push('More results available. Showing the first page only.');
  return lines.join('\n');
}
