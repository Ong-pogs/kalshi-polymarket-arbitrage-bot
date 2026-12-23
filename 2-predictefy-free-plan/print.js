export function printer(write, clean = String) {
  return value => write(clean(String(value)).replace(/[\r\n\t]/g, ' ').replace(/[\u2013\u2014]/g, '-').trimEnd().slice(0, 116))
}

export function counts(log, c) {
  log('Groups returned ' + c.groups)
  log('Groups with both venues ' + c.both)
  log('Judged the same event ' + c.same)
  log('Judged not the same ' + c.different)
  log('Not judged ' + c.unknown)
}

function fields(values) {
  const widths = [10, 28, 17, 8, 8, 8, 10, 10, 8]
  return values.map((value, i) => {
    const s = String(value).slice(0, widths[i])
    return i < 3 ? s.padEnd(widths[i]) : s.padStart(widths[i])
  }).join(' ')
}

function ids({ yes, no }) {
  return yes.venue === 'kalshi' ? [yes.marketId, no.marketId] : [no.marketId, yes.marketId]
}

function direction(row) {
  return row.yes.venue === 'kalshi' ? 'K YES P NO' : 'P YES K NO'
}

export function results(log, rows) {
  let shown = rows.filter(r => r.pass)
  if (!shown.length) {
    log('No pair passes.')
    shown = rows.slice(0, 10).reverse()
    if (shown.length) log('Closest pairs, cheapest last')
  } else log('Price differences to check')
  if (!shown.length) return
  if (shown.some(r => r.assumed)) log('* Polymarket rate assumed at 0.05')
  log(fields(['Direction', 'Kalshi', 'Polymarket', 'YES', 'NO', 'Sum', 'Fees', 'Left', 'Size']))
  for (const r of shown) {
    log((r.assumed ? '* ' : '') + r.title)
    log(fields([direction(r), ...ids(r), r.yes.price.toFixed(4), r.no.price.toFixed(4),
      r.sum.toFixed(4), r.fee.toFixed(6), r.left.toFixed(6), r.size]))
  }
}

export function alert(log, time, row) {
  const assumption = row.assumed ? ' P rate 0.05 assumed' : ''
  log([time, direction(row), row.yes.price, row.no.price, 'left', row.left.toFixed(6),
    'size', row.size + assumption, ...ids(row)].join(' '))
}

export function order(log, request, side, reply) {
  log(`Test order, TEST balance, ${request.venue} BUY ${side.toUpperCase()} at ${request.price.toFixed(2)} size ${request.size}`)
  if (reply.error) return log('Refused. ' + reply.error)
  const status = reply.status.includes('filled') && !(reply.filledSize > 0) ? 'unconfirmed' : reply.status
  log(`Reply ${reply.id} ${status}, filled size ${reply.filledSize}, average ${reply.avgFillPrice ?? '-'}, fees ${reply.feesPaid ?? '-'}`)
  if (reply.reason) log('Reason ' + reply.reason)
}
