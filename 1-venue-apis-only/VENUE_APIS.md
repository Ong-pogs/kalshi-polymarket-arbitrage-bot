# Public venue API notes

Checked with unauthenticated GET calls on 23 December 2026. No key is needed for any call here. Use Node's built in fetch with a 60 second timeout. Read one page at a time per venue and wait one second between pages of the same venue. The two venues can be read in parallel. Read order books one pair at a time with a quarter second between requests. Stop at once on HTTP 429 and name the venue that sent it.

## Kalshi
Host for all reads: https://external-api-read.kalshi.com/trade-api/v2
Since 24 December 2026 every REST GET goes to this host. The older api.elections.kalshi.com and trading hosts are for orders and are not used here.

GET /markets?status=open&limit=1000&mve_filter=exclude
Returns { markets, cursor }. Pass cursor as &cursor= for the next page. An empty cursor is the last page. mve_filter=exclude leaves out multi-leg combo markets. There are well over 100,000 open markets. Page limit for this bot: 300.
Fields used: ticker, event_ticker, title, yes_sub_title, status (open markets say active), yes_ask_dollars, no_ask_dollars, yes_ask_size_fp, close_time, rules_primary. Dollar and size fields are strings.
GET /markets/<ticker>/orderbook?depth=10
Returns { orderbook_fp: { yes_dollars: [[price, size]], no_dollars: [[price, size]] } }, strings, worst bid first and best bid last. A Kalshi book lists only BIDS. The YES ask is 1 minus the best NO bid, and its size is that NO bid's size. The NO ask is 1 minus the best YES bid, and its size is that YES bid's size.
GET /series/<series ticker>
Returns { series: { fee_type, fee_multiplier } }. The series ticker is the market ticker up to the first hyphen.

## Polymarket
GET https://gamma-api.polymarket.com/events/keyset?closed=false&limit=100
Returns { events, next_cursor }. Pass next_cursor as &after_cursor= for the next page. A missing next_cursor is the last page. 100 is the largest page. Each event has a markets array. Open events still contain finished markets, so keep a market only when active is true, closed is false and enableOrderBook is true. Page limit for this bot: 300.
Market fields used: id, question, outcomes and clobTokenIds (both are JSON encoded strings in the same order), endDate, description, feesEnabled, feeSchedule ({ rate }), bestAsk and bestBid (both for the YES side, so a listed NO ask is about 1 minus bestBid). If clobTokenIds is null use positionIds. Use only markets whose outcomes are Yes and No.
GET https://clob.polymarket.com/book?token_id=<outcome token ID>
Returns { bids: [{ price, size }], asks: [{ price, size }], timestamp }, strings, in no fixed order. Read the YES token for the YES ask and the NO token for the NO ask. Take the lowest ask.

Read order books for at most 60 matched pairs in one run, cheapest listed prices first, and say so when there were more.
Two markets with the same title can still differ in deadline, threshold or settlement source.
