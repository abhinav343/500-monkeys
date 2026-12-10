# 500 Monkeys

**Is that trading guru skilled, or just lucky?**

Type in the record they brag about, such as "I won 18 of my last 25 trades". 500 monkeys then trade at
random, and you see how many did just as well. For that claim, about 11 of them do.

You get a verdict, the number of trades to ask for before the record means something, and questions to
send the guru. A second section shows why a high win rate alone proves nothing: if each loss is nine times
the size of a win, a trader with no skill still wins 90% of the time.

Everything runs in your browser. Nothing you type is sent anywhere.

## Run it

```
python -m http.server 5520
```

Then open http://localhost:5520. There is no build step. Run the tests with `node --test` (Node 20 or later).

## The maths

- **No skill means breaking even.** If a typical loss is L times a typical win, a break-even trader wins
  each trade with probability p = L / (1 + L).
- **One monkey's chance** of k or more wins in n trades is the upper tail of a Binomial(n, p).
- **The crowd.** You only hear from the winners, so the question is whether anyone in a crowd could have
  done it: 1 − (1 − chance)^500.
- **Trades to ask for** is the shortest record at the same win rate from which that crowd chance stays
  under 5%. It searches up to 5,000 trades.

| Verdict | When |
|---|---|
| Loses money / makes no money | The wins don't cover the losses |
| Could easily be luck | At least 1 monkey in 500 matches on average |
| Luck could still explain it | Crowd chance is 5% or more |
| Luck is a poor explanation | Crowd chance is under 5% |

The tests compare the formulas with exact integer counting, with SciPy, and with a simulated crowd.

## Limits

- It takes the claim as true. A guru who hides losing trades will pass.
- It assumes trades are independent, all wins are one size and all losses are another, and it ignores fees.
- 500 is a chosen crowd size. The real number of people posting trades is probably larger, which would make
  luck an even better explanation.
- It isn't investment advice.

## Credits

- Built for the Silicon Valley Buildathon, December 2026, by Abhinav Gupta with help from Claude, an AI
  assistant by Anthropic. Claude wrote the code and the first draft of the text.
- Typeface: Bricolage Grotesque, from Google Fonts (SIL Open Font License).
- The monkeys are drawn in code. There are no other libraries or assets.
