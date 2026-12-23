# Kalshi and Polymarket title scanner

Use Node 22.12 or newer. No installation or keys are needed. The scanner only reads public data.

- `npm test` runs the offline tests.
- `npm run demo` uses the saved lists, books and series data in test/fixtures, read 2026-12-23T13:48:56Z.
- `npm run scan` reads up to 300 pages per venue and saves the open lists to .runtime/markets.json.
- `npm run scan -- --saved` reuses those lists and their timestamps. Books and series fees are read live.
- `npm run scan -- --saved --fuzzy` previews the ten highest scoring additional title pairs offline.
  Omit `--saved` to refresh the lists first. Fuzzy mode skips book checks.

Fuzzy review excludes exact pairs and ignores accents, punctuation and the words a, an, the and will.
Candidates must share a nonnumeric word found in at most 200 Polymarket titles and at least three tokens.
The score is twice the number of shared unique tokens divided by the sum of both unique token counts.
The cutoff is 80%. Numbers and selected timing, comparison and negation words must match in sequence.
Ties follow input order. Even a 100% score can hide changes in meaning or word order.

The scanner counts active Kalshi markets and active, open Polymarket Yes/No markets with order books enabled.
It matches full titles after normalizing Unicode, capitalization, spacing and a final question mark.
The same title can have different deadlines, thresholds or settlement rules. Check both contracts.

When more than 60 pairs match, only the 60 with the lowest listed combinations get book checks.
Each direction needs two available asks. K/P means Kalshi YES and Polymarket NO. P/K reverses the venues.
Kalshi asks come from the opposite bid. Polymarket asks come from the respective outcome books.
Size is the smaller available quantity rounded down to whole contracts.

Sum, fees and left are dollars per contract. Left equals $1 minus the two asks and taker fees.
The Kalshi series multiplier applies before rounding the trade fee up to a millionth of a dollar
and the order fee up to a cent. Polymarket uses its market rate, zero for disabled fees or 0.05
when missing, marked with an asterisk. Checks use unrounded totals before display rounding.

Only positive differences with at least one contract pass. If none pass, the scanner shows up to
ten closest pairs using each pair's cheaper direction. Books are read sequentially and can change
between reads. The scanner places no orders.
