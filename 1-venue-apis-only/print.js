export function counts({ k, p }, pairs, mode, candidates) {
  console.log('Kalshi open markets', k.markets.length)
  console.log('Polymarket open markets', p.markets.length)
  console.log(candidates ? 'Exact pairs' : 'Matched pairs', pairs.length)
  if (candidates) console.log('Additional fuzzy candidates', candidates.length)
  const source = mode ? 'Saved data' : 'Live data'
  console.log(source, 'UTC - Kalshi', k.readAt, 'Polymarket', p.readAt)
  if (k.limited) console.log('Kalshi page limit reached')
  if (p.limited) console.log('Polymarket page limit reached')
  if (!candidates && pairs.length > 60) console.log('Checking only 60 pairs with the lowest listed totals.')
}

export function preview(pairs) {
  if (!pairs.length) return console.log('No additional fuzzy pairs found.')
  console.log('Title review only. Check dates, outcomes and rules. No book checks.')
  for (const [i, { k, p, score }] of pairs.slice(0, 10).entries()) {
    console.log((i+1) + '. Similarity ' + (score * 100).toFixed(1) + '%', 'Kalshi', k.id, 'Polymarket', p.id)
    for (const [label, market] of [['K', k], ['P', p]]) {
      const title = market.title.replace(/\s+/g, ' ').replace(/[\u2013\u2014]/g, '-')
      for (let j = 0; j < title.length; j += 112) console.log(j ? ' ' : label, title.slice(j,j+112))
    }
  }
}

function line(values, widths) {
  return values.map((v,i) => i < 3 ? v.padEnd(widths[i]) : v.padStart(widths[i])).join(' ')
}

export function report({ rows, missing }, saved) {
  console.log(saved ? 'Books from saved data ' + saved : 'Live book checks completed ' + new Date().toISOString())
  if (missing) console.log('Pairs without a usable price and size including fees', missing)
  const assumed = rows.filter(r => r.p.assumed)
  if (assumed.length) console.log('* Polymarket rate assumed to be 0.05 for', assumed.length, 'directions checked.')
  const passing = rows.filter(r => r.passes)
  let shown = passing
  if (!passing.length) {
    console.log('No checked pair passed.')
    const best = new Map()
    for (const row of rows) {
      const id = row.k.id + '/' + row.p.id
      if (!best.has(id) || row.left > best.get(id).left) best.set(id, row)
    }
    shown = [...best.values()].sort((a,b) => a.left - b.left).slice(-10)
    if (shown.length) console.log('Closest pairs, cheapest last')
  }
  if (!shown.length) return
  console.log('Check deadlines, thresholds and settlement rules. K = Kalshi, P = Polymarket. USD per contract.')
  const header = ['YES/NO','Kalshi ID','Poly ID','YES','NO','Sum','Fees','Left','Size']
  const table = shown.map(r => [
    (r.kYes ? 'K/P' : 'P/K') + (r.p.assumed ? '*' : ''), r.k.id, String(r.p.id),
    ...[r.yes,r.no,r.sum].map(x => x.toFixed(4)), r.fees.toFixed(6), r.left.toFixed(6), String(r.size)
  ])
  const widths = header.map((v,i) => Math.max(v.length, ...table.map(row => row[i].length)))
  const excess = Math.max(0, line(header, widths).length - 116)
  widths[1] -= excess
  const longIds = []
  for (const row of table) {
    if (row[1].length > widths[1]) {
      longIds.push(row[1])
      row[1] = '#' + longIds.length
    }
  }
  console.log(line(header, widths))
  shown.forEach((r,i) => {
    const title = r.k.title.replace(/\s+/g,' ').replace(/[\u2013\u2014]/g,'-')
    console.log(title.length > 116 ? title.slice(0,113) + '...' : title)
    console.log(line(table[i], widths))
  })
  longIds.forEach((id,i) => {
    console.log('#' + (i + 1), id.slice(0,110))
    for (let j = 110; j < id.length; j += 116) console.log(id.slice(j,j+116))
  })
}
