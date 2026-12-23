> These are the instructions ChatGPT 6.3 Astra was given in Codex while the build was filmed. They are kept here so you can see everything the model had besides the prompt. Lines about blocked hosts, the offline npm cache and "no key in this session" describe the recording setup, not how you should run the bot.

# Build session rules

Build from the supplied notes and saved responses. Use Node 22.12 or newer and ES modules. Write only inside this folder and keep temporary files here too. Never open private account folders or credential files, including .env, config.json, auth.json and config.toml. Never read or print the shell environment, an email address, an account identity or a user folder path.

The build is filmed. Explain steps concisely and finish within 25 minutes. Do not delegate or spawn subagents. Use only Node fetch for network calls. Do not use shell network tools, web search or browsers. Never run npx, npm view or npm audit.

Keep the code small and readable. Put the matching or grouping step in match.js as one short exported function of about 12 plain lines, with no clever one-liners, so it can be read aloud line by line. Put the price check and fees in price.js. Put printing in print.js. The command entry is bot.js.

Fees, both venues, taker side. Kalshi: 0.07 x C x p x (1 - p) x the series fee_multiplier. Round the trade fee up to $0.000001, then round the order's fee up to the next $0.01 as a conservative upper bound because account precision is unknown. Polymarket: C x rate x p x (1 - p), with the rate from that market's own feeSchedule.rate, 0 when feesEnabled is false, and 0.05 (the highest published rate) when the rate is unknown, shown as an assumption. Work the fee out for the size available, then show it per contract.

Prices are the best ASK on each side at the time of reading, never a midpoint, a last price or a bid. Size is the smaller of the two sizes at those prices, in whole contracts. A pair passes only when YES + NO + fees is under $1.00 and the size is at least 1.

Output is plain text for a screen 120 columns wide. Counts come first, one per line. Then the pairs. Each pair has its title on one line and one aligned row under it: direction, Kalshi market ID, Polymarket market ID, YES price, NO price, sum, fees, left (1.00 minus sum minus fees, can be negative), size. Keep every line at 116 characters or fewer and never print JSON. If no pair passes, say so plainly and print the ten closest pairs in the same format, cheapest last. Show times in UTC. Use ordinary punctuation with no em or en dashes.

Never write risk-free, guaranteed, profit, atomic, paper or simulated in output, comments, file names or the README. Follow this by writing plain text. Do not add word filters or lists of these words to the code. A pair under $1 is a price difference to check, not a promise. Tests and the demo run offline on saved responses in test/fixtures. Keep the saved files unchanged. Label anything read from a saved file as saved data with its time.

## This build

No dependencies and no API keys. The bot places no orders. Use only the public hosts in VENUE_APIS.md.

npm run scan reads both venues live. It reads every page up to the page limits in VENUE_APIS.md, prints a short progress line every 20 pages, saves the slimmed open markets with their read time to .runtime/markets.json, matches by title and then reads the order books of the matched pairs. Print the number of open markets from Kalshi, the number from Polymarket, and the number of matched pairs, then the pairs. Say so when a page limit was reached.
npm run scan -- --saved matches the last saved market lists again without downloading them, and labels the time they were read.
npm run demo runs the same code offline on test/fixtures. npm test runs node --test.

Run npm run scan one time in this session after the tests pass, and use --saved after that. A full read takes several minutes. Wait for it to finish.
The lists are large, up to a few hundred thousand titles. Look titles up in a map. Never compare every title with every other title.
