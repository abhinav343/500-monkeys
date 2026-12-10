# 500 Monkeys: design note (approved 2026-12-11)

**Goal.** Someone who sees "I won 18 of my last 25 trades" can find out in ten seconds whether that
record means anything. Made for beginner traders being sold courses and tips.

**Non-goals.** No trading advice, no strategy backtesting, no accounts, no server, no AI service.

**Approaches considered**
- Balcony sunlight scanner: dropped, Sunplot and SunMeasure already do it.
- Paste-your-returns backtest checker: dropped, too specialised for general judges.
- **Picked:** compare a guru's claim with 500 monkeys that trade at random.

**How it works**
- Inputs: wins, trades, and how big a typical loss is compared with a typical win (L).
- A trader with no skill breaks even, so wins each trade with probability L / (1 + L).
- Chance of matching the record by luck: binomial upper tail.
- Crowd effect: 500 people tried, and you only hear from the best one.
- Output: a verdict, the number of trades to ask for, and questions to send the guru.
- Second part: the high win-rate trap, with one slider for loss size.

**Constraints.** Static HTML, CSS and JS with no build step, hosted on GitHub Pages. Works on phones.
