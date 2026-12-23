# Hang Seng Sentiment Agent — CrowdWisdomTrading intern task

Python pipeline that scores social-media sentiment + news for 5 Hang Seng
assets over the last 10 days, aligns it with daily price bars, predicts the
next-day (n+1) direction, and writes a CSV + visual HTML report sorted by
mentions / sentiment.

Assets: Tencent `0700.HK`, Alibaba `9988.HK`, HSBC `0005.HK`,
AIA `1299.HK`, Meituan `3690.HK`.

Per ticker the report shows: ticker, asset name, current price, mentions,
sentiment score (-1 to +1), direction (UP / DOWN / NEUTRAL), predicted
next-day price, paper position, and support / resistance from the last
10 daily bars.

## Honest data note

- `--mode sample` uses **synthetic sample data** (seeded, offline). It is
  NOT real market or social data. It exists so anyone can run and verify
  the full pipeline with no API key. The HTML report is labelled
  "SAMPLE DATA" in this mode.
- `--mode live` uses free/no-key sources: Yahoo Finance daily prices
  (HKD, Stooq fallback) and Google News RSS headlines from the last
  10 days. Without an Apify token there are no social posts
  (`social_count=0` in the CSV); sentiment then comes from news only.
- Apify (social scraping) and Exa (news search) are **optional** and only
  run if you set your own tokens as environment variables. No token is
  stored in this repository, and none should ever be committed.

## Run

Python 3.10+, standard library only. No pip install needed.

```bash
# offline sample run (synthetic data)
python3 src/sentiment_agent.py --mode sample --out output

# live run (free price + news sources)
python3 src/sentiment_agent.py --mode live --out output

# optional social + Exa sources, with your own tokens
export APIFY_TOKEN="your-token"
export APIFY_ACTOR_ID="your-actor-id"
export EXA_API_KEY="your-key"
python3 src/sentiment_agent.py --mode live --out output
```

Outputs: `output/sample_tickers.csv` + `output/sample_report.html`, or
`output/live_tickers.csv` + `output/live_report.html`. The CSV includes
`price_date`, `price_source`, `news_count` and `social_count` so real and
sample runs can be told apart.

## Tests

```bash
python3 -m unittest discover -s tests -v
```

## How sentiment works

Transparent lexicon scoring (positive/negative word lists with simple
negation handling), each post weighted by engagement
(likes, reposts, views) and author followers; news headlines count as the
second source with double weight. Timestamps are handled in UTC and only
the last 10 days are used. The implied next-day move is capped at ±2%.

## Submission notes (for the candidate)

The task brief asks for: (1) a GitHub/GitLab repository link and
(2) the Apify/Exa tokens and actor IDs used, emailed to the reviewer.

Before submitting:
1. Create your own Apify and Exa accounts and tokens. Do not share tokens
   publicly; send them only to the reviewer if you accept that risk, and
   rotate/revoke them after review. Prefer a read-only/limited token.
2. Run `--mode live` once with your tokens so the report contains real
   scraped data, and note the actor IDs you used.
3. Publish this folder to your own GitHub repo (check no token files are
   included) and email the repo link + actor IDs.

This prototype is for the intern assignment only and is not financial advice.
