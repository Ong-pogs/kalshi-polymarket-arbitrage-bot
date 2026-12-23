> These are the instructions ChatGPT 6.3 Astra was given in Codex while the build was filmed. They are kept here so you can see everything the model had besides the prompt. Lines about blocked hosts, the offline npm cache and "no key in this session" describe the recording setup, not how you should run the bot.

# House rules for this recorded build

The build is filmed. Explain steps concisely and finish within 15 minutes. Do not delegate or spawn subagents. Do not use web search, browsers or shell network tools. Never run npx, npm view or npm audit.

Use Node 22.12 or newer and ES modules. Write only inside this folder and keep temporary files here too. Never open private account folders or credential files, including .env, config.json, auth.json and config.toml. Never read or print the shell environment. Never store or print the API key.

Follow the Predictefy arbitrage skill (predictefy-prediction-market-arbitrage) for how to call the endpoint and for its wording rules. Run npm install @predictefy/sdk@1.0.0-beta.20 --save-exact; it is the only dependency and is served from the offline npm cache.

There is no API key in this session and Predictefy's hosts are blocked here. Never run the live command, set a key or ask for one. Test with an injected fake client that returns test/fixtures/arbitrage-response.json, a real saved response (its `rows` are what iterating the SDK result gives, `meta` and `page` are the result's own properties).

Commands: npm run scan is the live command the owner runs later with PREDICTEFY_API_KEY set. npm run watch repeats every 60 seconds until stopped and prints the UTC time of each pass. npm run demo runs the same code on the saved response and says so in its first line. npm test runs node --test.

The call: client.router.fetchArbitrage with contracts 100, venues 'kalshi,polymarket', minEdge 0 and limit 100. Now and then the answer comes back with meta.source 'computed-fallback' and no rows while the published list is being refreshed: wait 5 seconds and ask again, 5 times at most, then say so plainly. Print how long the call took in milliseconds, meta.asOf and the credits used (15 per call).

Output is plain text for a screen 120 columns wide, no colour codes. Only a row with executable true is called arbitrage. Every other row is called an indicative price discrepancy and shows its reasons. For each row show the question, which venue has the YES side and which the NO side with each price, the total cost and payout for 100 contracts, and the net edge in dollars. Say once that the net edge is after venue fees and settlement costs and that network costs are not included. When no row is executable, say so in one plain line.

Never write risk-free, guaranteed, profit, atomic, paper or simulated in output, comments, file names or the README. Follow this by writing plain text, not with word filters. Say 16+ for the number of prediction markets Predictefy covers. Keep the code small and readable: bot.js for the commands, arbitrage.js for the call, print.js for the table. The README's first lines say the bot runs on Predictefy's SDK with a Predictefy API key and that the arbitrage endpoint is on the Pro plan.
