# Predictefy API notes

Predictefy serves 16+ prediction markets in one format and groups markets that are the same event across venues. No Predictefy request is allowed during this build. The shapes below come from the SDK 1.0.0-beta.20 types and the public API reference.

## SDK results
Reads return the data directly. A list is an array that also carries page: { hasMore, limit, offset, total }. Errors are thrown with status, code, message and retryable. Retry 429 and errors with retryable true up to three times with a growing delay. Stop the run on 402 INSUFFICIENT_CREDITS, 401, or 403, and print the message.

## Groups (5 credits a page)
client.router.fetchMatchedMarketClusters({ venues: 'kalshi', minVenues: 2, includeRawMatches: true, sort: 'similarity', limit: 500, offset })
Add limit to offset while page.hasMore is true. The largest offset is 10000, so stop there and say so. Keep the page size in one named constant.
Each group: { clusterId, canonicalTitle, category, similarity, venues, markets, rawMatches, rawMatchesTruncated }.
Each market in it: { marketId, title, status, sourceExchange, resolutionDate, outcomes }. sourceExchange is the venue name, for example kalshi or polymarket. Use only markets with status open. Other venues can be in the group and are ignored by this bot. A group can hold more than one market from a venue.
Each outcome: { outcomeId, label, side, price }. side is yes or no. price is a stored price for ordering the work only, never a price to buy at.
Each rawMatches item compares two markets: { marketAId, marketBId, relation, similarity, matchQuality: { verdict, confidence, differenceKinds, vetoes } }. The IDs are written venue:id, for example polymarket:7560590 and kalshi:KXFRENCHPRES-27-RGLU. Accept an ID without the venue prefix too.
verdict is one of judged_equivalent, likely_equivalent, judged_not_equivalent, insufficient_evidence, not_judged, unavailable. The bot uses only judged_equivalent pairs with relation identity. Count judged_not_equivalent as judged not the same. Count everything else as not judged. Similarity and group membership alone never make a pair the same event.
When a group has both venues but no rawMatches item for its Kalshi and Polymarket markets, count it as not judged.

Router lookups for one market need marketId written as venue:id, for example client.router.fetchMarketMatches({ marketId: 'polymarket:7560590' }). An ID without the venue gives MARKET_NOT_FOUND. The venue clients below take the venue's own ID without the prefix.

## Market and order book
client.kalshi.fetchMarket({ marketId }) and client.polymarket.fetchMarket({ marketId }) cost 1 credit. outcomes there also carry coverage. Coverage that is not null means Predictefy is recording that order book live. Null coverage means a test order would get PAPER_NO_LIVE_BOOK.
client.kalshi.fetchOrderBook({ outcomeId, limit: 10 }) and client.polymarket.fetchOrderBook({ outcomeId, limit: 10 }) cost 5 credits. Result: { bids: [{ price, size }], asks: [{ price, size }], asOf, timestamp, datetime }. asOf is an ISO time and timestamp is epoch milliseconds. Prices are dollars and sizes are contracts. YES and NO have their own outcomeId and their own book. Do not turn a bid into an ask. Refuse a book older than 30 seconds.

Order the judged pairs by the lower of the two stored sums and read the books of at most 25 pairs in one pass, which is 500 credits. Print how many pairs were read. Allow --max-pairs to change it.

## Fee inputs (public, no key)
Kalshi multiplier: GET https://external-api-read.kalshi.com/trade-api/v2/series/<series ticker> returns { series: { fee_multiplier } }. The series ticker is the market ticker up to the first hyphen.
Polymarket rate: GET https://gamma-api.polymarket.com/markets/<id> returns { feesEnabled, feeSchedule: { rate } }.
Use Node fetch, one lookup per market, and keep the result for the run.

## Test orders (0 credits, TEST balance)
client.placePaperOrder({ venue, marketId, outcomeId, side: 'buy', price, size, tif: 'IOC', idempotencyKey })
marketId here is the venue's own ID. Use a new crypto.randomUUID() for each order. Round the buy price UP to a whole cent. size is whole contracts, at most 25, and no larger than the size available on both sides.
Reply: { id, status, filledSize, avgFillPrice, feesPaid, price, size, reason }. status is open, partially_filled, filled, canceled, expired or rejected. Say an order filled only when filledSize shows it.
Refusals are thrown. PAPER_NO_LIVE_BOOK is a normal refusal. SCOPE_MISSING means the key may not trade.
Before ordering, read coverage for both outcomes and read both books again. If one side has no live coverage, go to the next pair in cost order and print one line saying why. Send both sides on the first pair where both have coverage, even when that pair costs $1 or more, and then label it "Order flow test, not an opportunity" with 1 contract a side. If no pair has coverage on both sides, send nothing and say so. Never send one side alone when the other is already known to be refused. If the first order goes in and the second is refused, print that clearly.
