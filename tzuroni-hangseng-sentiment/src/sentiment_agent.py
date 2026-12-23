#!/usr/bin/env python3
"""
CrowdWisdomTrading intern task: Hang Seng sentiment agent.

Pipeline
--------
1. Collect social posts + news for 5 Hang Seng assets (last 10 days).
2. Score sentiment with a transparent lexicon, weighted by engagement
   and author followers.
3. Align sentiment with daily price bars.
4. Predict next-day (n+1) direction and write CSV + HTML visual report.

Data modes
----------
sample : fully offline, deterministic SYNTHETIC data. Clearly labelled.
         Use it to verify the pipeline end to end without any API key.
live   : free/no-key sources where possible
           - prices : Yahoo Finance chart API daily bars (no key),
                      Stooq daily CSV fallback (no key)
           - news   : Google News RSS (no key)
         Optional, only if YOU set the environment variables yourself:
           - APIFY_TOKEN + APIFY_ACTOR_ID  -> Apify actor dataset items
           - EXA_API_KEY                   -> Exa news search
         No token is stored in this code. Never commit real tokens.

This is an intern assignment / research prototype, not financial advice.
"""
from __future__ import annotations

import argparse
import csv
import html
import json
import math
import os
import random
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ASSETS = [
    {"ticker": "0700.HK", "name": "Tencent Holdings", "keywords": ["Tencent", "0700", "$0700.HK"]},
    {"ticker": "9988.HK", "name": "Alibaba Group", "keywords": ["Alibaba", "9988", "$9988.HK"]},
    {"ticker": "0005.HK", "name": "HSBC Holdings", "keywords": ["HSBC", "0005", "$0005.HK"]},
    {"ticker": "1299.HK", "name": "AIA Group", "keywords": ["AIA Group", "1299", "$1299.HK"]},
    {"ticker": "3690.HK", "name": "Meituan", "keywords": ["Meituan", "3690", "$3690.HK"]},
]

POSITIVE = {
    "bullish", "buy", "buying", "rally", "surge", "gain", "gains", "profit",
    "growth", "strong", "beat", "beats", "upgrade", "upgraded", "record",
    "breakout", "momentum", "optimistic", "positive", "rise", "rises",
    "rising", "jump", "jumps", "soar", "soars", "outperform", "dividend",
    "buyback", "expansion", "recovery", "good", "great", "best",
}
NEGATIVE = {
    "bearish", "sell", "selling", "fall", "falls", "drop", "drops", "loss",
    "losses", "weak", "miss", "misses", "downgrade", "downgraded", "risk",
    "risks", "decline", "declines", "crash", "slump", "negative", "cut",
    "cuts", "warning", "probe", "fine", "lawsuit", "slowdown", "bad",
    "worst", "underperform", "pressure", "concern", "concerns",
}
NEGATORS = {"not", "no", "never", "without"}


@dataclass
class Post:
    ticker: str
    timestamp_utc: datetime
    text: str
    likes: int = 0
    reposts: int = 0
    views: int = 0
    author_followers: int = 0
    source: str = "sample"


@dataclass
class PriceBar:
    date: str
    close: float
    high: float
    low: float


@dataclass
class TickerResult:
    ticker: str
    name: str
    current_price: float
    mentions: int
    sentiment_score: float
    direction: str
    predicted_next_price: float
    position: str
    support: float
    resistance: float
    top_headlines: list = field(default_factory=list)
    price_date: str = ""
    price_source: str = ""
    news_count: int = 0
    social_count: int = 0


# ---------------------------------------------------------------- sentiment
def score_text(text: str) -> float:
    """Lexicon sentiment in [-1, 1]. Simple, transparent, testable."""
    tokens = re.findall(r"[a-z']+", text.lower())
    score = 0.0
    hits = 0
    for i, tok in enumerate(tokens):
        val = 0.0
        if tok in POSITIVE:
            val = 1.0
        elif tok in NEGATIVE:
            val = -1.0
        if val and i > 0 and tokens[i - 1] in NEGATORS:
            val = -val
        if val:
            score += val
            hits += 1
    if hits == 0:
        return 0.0
    return max(-1.0, min(1.0, score / math.sqrt(hits)))


def post_weight(post: Post) -> float:
    engagement = 1.0 + math.log1p(post.likes + 2 * post.reposts + post.views / 100.0)
    reach = 1.0 + math.log1p(post.author_followers) / 10.0
    return engagement * reach


def aggregate(posts: list[Post], headlines: list[str]) -> tuple[int, float]:
    """Return (mentions, weighted sentiment in [-1, 1])."""
    total_w = 0.0
    weighted = 0.0
    for p in posts:
        w = post_weight(p)
        weighted += score_text(p.text) * w
        total_w += w
    for h in headlines:  # news counts double: it is the second source
        w = 2.0
        weighted += score_text(h) * w
        total_w += w
    mentions = len(posts) + len(headlines)
    if total_w == 0:
        return mentions, 0.0
    return mentions, max(-1.0, min(1.0, weighted / total_w))


def direction_for(sentiment: float) -> str:
    if sentiment > 0.08:
        return "UP"
    if sentiment < -0.08:
        return "DOWN"
    return "NEUTRAL"


def support_resistance(bars: list[PriceBar]) -> tuple[float, float]:
    if not bars:
        return 0.0, 0.0
    return min(b.low for b in bars), max(b.high for b in bars)


def build_result(asset, posts, headlines, bars, price_source="") -> TickerResult:
    mentions, sentiment = aggregate(posts, headlines)
    current = bars[-1].close if bars else 0.0
    support, resistance = support_resistance(bars)
    # Cap the implied next-day move at +/-2% so one loud day cannot
    # produce a silly prediction.
    move = max(-0.02, min(0.02, sentiment * 0.02))
    direction = direction_for(sentiment)
    position = {"UP": "LONG (paper)", "DOWN": "SHORT (paper)",
                "NEUTRAL": "NONE"}[direction]
    return TickerResult(
        ticker=asset["ticker"], name=asset["name"], current_price=round(current, 2),
        mentions=mentions, sentiment_score=round(sentiment, 4),
        direction=direction,
        predicted_next_price=round(current * (1 + move), 2),
        position=position, support=round(support, 2),
        resistance=round(resistance, 2), top_headlines=headlines[:3],
        price_date=bars[-1].date if bars else "",
        price_source=price_source, news_count=len(headlines),
        social_count=len(posts),
    )


# ---------------------------------------------------------------- sample data
SAMPLE_TEMPLATES = [
    ("{name} looks bullish, strong growth and buying momentum", 1),
    ("{name} rally continues, profit beat and upgrade talk", 1),
    ("{name} weak today, selling pressure and decline risk", -1),
    ("{name} drop after warning, bearish concern grows", -1),
    ("{name} steady, investors wait for next results", 0),
    ("{name} breakout watch, record volume and positive sentiment", 1),
    ("{name} slump deepens, downgrade and loss fears", -1),
]
SAMPLE_NEWS = [
    "{name} posts strong profit growth as revenue beats estimates",
    "{name} faces pressure as analysts cut outlook on slowdown risk",
    "{name} announces buyback, shares rise on positive momentum",
    "{name} weak guidance raises concern, stock falls",
]
SAMPLE_BASE_PRICE = {"0700.HK": 380.0, "9988.HK": 82.0, "0005.HK": 66.0,
                     "1299.HK": 58.0, "3690.HK": 150.0}


def sample_data(now: datetime | None = None):
    """Deterministic SYNTHETIC data. Not real market or social data."""
    now = now or datetime.now(timezone.utc)
    rng = random.Random(42)
    posts_by, news_by, bars_by = {}, {}, {}
    for asset in ASSETS:
        t = asset["ticker"]
        posts = []
        for _ in range(rng.randint(18, 40)):
            template, _bias = rng.choice(SAMPLE_TEMPLATES)
            posts.append(Post(
                ticker=t,
                timestamp_utc=now - timedelta(hours=rng.randint(1, 240)),
                text=template.format(name=asset["name"]),
                likes=rng.randint(0, 900), reposts=rng.randint(0, 200),
                views=rng.randint(100, 80000),
                author_followers=rng.randint(50, 250000), source="sample",
            ))
        posts_by[t] = posts
        news_by[t] = [rng.choice(SAMPLE_NEWS).format(name=asset["name"])
                      for _ in range(rng.randint(2, 5))]
        price = SAMPLE_BASE_PRICE[t]
        bars = []
        for d in range(10, 0, -1):
            price *= 1 + rng.uniform(-0.015, 0.017)
            bars.append(PriceBar(
                date=(now - timedelta(days=d)).date().isoformat(),
                close=round(price, 2), high=round(price * 1.012, 2),
                low=round(price * 0.988, 2)))
        bars_by[t] = bars
    return posts_by, news_by, bars_by


# ---------------------------------------------------------------- live sources
def fetch_yahoo_bars(ticker: str, days: int = 10) -> list[PriceBar]:
    """Free/no-key daily bars from Yahoo Finance chart API (HKD for .HK)."""
    url = (f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}"
           f"?range=1mo&interval=1d")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8", "replace"))
    result = data["chart"]["result"][0]
    stamps = result.get("timestamp") or []
    quote = result["indicators"]["quote"][0]
    bars = []
    for i, ts in enumerate(stamps):
        try:
            close = quote["close"][i]; high = quote["high"][i]; low = quote["low"][i]
            if close is None or high is None or low is None:
                continue
            date = datetime.fromtimestamp(ts, timezone.utc).date().isoformat()
            bars.append(PriceBar(date, float(close), float(high), float(low)))
        except (IndexError, TypeError, ValueError):
            continue
    return bars[-days:]


def fetch_stooq_bars(ticker: str, days: int = 10) -> list[PriceBar]:
    symbol = ticker.lower()  # e.g. 0700.hk
    url = f"https://stooq.com/q/d/l/?s={symbol}&i=d"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        text = resp.read().decode("utf-8", "replace").strip()
        if text.startswith("<"):  # bot-verification page, not CSV
            return []
        rows = text.splitlines()
    bars = []
    for row in csv.DictReader(rows):
        try:
            bars.append(PriceBar(row["Date"], float(row["Close"]),
                                 float(row["High"]), float(row["Low"])))
        except (KeyError, TypeError, ValueError):
            continue
    return bars[-days:]


def fetch_google_news(query: str, limit: int = 10) -> list[str]:
    q = urllib.parse.quote_plus(query + " stock")
    url = f"https://news.google.com/rss/search?q={q}&hl=en-HK&gl=HK&ceid=HK:en"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        root = ET.fromstring(resp.read())
    titles = []
    cutoff = datetime.now(timezone.utc) - timedelta(days=10)
    for item in root.iter("item"):
        title = item.findtext("title")
        if not title:
            continue
        raw_date = item.findtext("pubDate") or ""
        try:
            published = parsedate_to_datetime(raw_date)
            if published.tzinfo is None:
                published = published.replace(tzinfo=timezone.utc)
        except (TypeError, ValueError):
            continue
        if published < cutoff:
            continue
        titles.append(f"[{published.date().isoformat()}] {title.strip()}")
        if len(titles) >= limit:
            break
    return titles


def fetch_apify_posts(asset) -> list[Post]:
    """Optional. Runs only if APIFY_TOKEN and APIFY_ACTOR_ID are set by you."""
    token = os.environ.get("APIFY_TOKEN")
    actor = os.environ.get("APIFY_ACTOR_ID")
    if not token or not actor:
        return []
    url = (f"https://api.apify.com/v2/acts/{actor}"
           f"/run-sync-get-dataset-items?token={token}")
    payload = json.dumps({"searchTerms": asset["keywords"],
                          "maxItems": 100}).encode()
    req = urllib.request.Request(
        url, data=payload, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        items = json.loads(resp.read().decode("utf-8", "replace"))
    posts = []
    cutoff = datetime.now(timezone.utc) - timedelta(days=10)
    for it in items if isinstance(items, list) else []:
        text = it.get("text") or it.get("full_text") or it.get("content") or ""
        raw_ts = it.get("createdAt") or it.get("timestamp") or ""
        try:
            ts = datetime.fromisoformat(str(raw_ts).replace("Z", "+00:00"))
        except ValueError:
            continue
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        if ts < cutoff or not text:
            continue
        posts.append(Post(
            ticker=asset["ticker"], timestamp_utc=ts, text=text,
            likes=int(it.get("likeCount") or it.get("likes") or 0),
            reposts=int(it.get("retweetCount") or it.get("reposts") or 0),
            views=int(it.get("viewCount") or it.get("views") or 0),
            author_followers=int((it.get("author") or {}).get("followers") or 0),
            source="apify"))
    return posts


def fetch_exa_news(asset, limit: int = 8) -> list[str]:
    """Optional. Runs only if EXA_API_KEY is set by you."""
    key = os.environ.get("EXA_API_KEY")
    if not key:
        return []
    payload = json.dumps({
        "query": f"{asset['name']} {asset['ticker']} stock news",
        "numResults": limit, "type": "auto",
        "startPublishedDate": (datetime.now(timezone.utc)
                               - timedelta(days=10)).isoformat(),
    }).encode()
    req = urllib.request.Request(
        "https://api.exa.ai/search", data=payload,
        headers={"Content-Type": "application/json", "x-api-key": key})
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read().decode("utf-8", "replace"))
    return [r["title"] for r in data.get("results", []) if r.get("title")]


PRICE_SOURCE = {}


def live_data():
    posts_by, news_by, bars_by = {}, {}, {}
    for asset in ASSETS:
        t = asset["ticker"]
        try:
            bars_by[t] = fetch_yahoo_bars(t)
            PRICE_SOURCE[t] = "Yahoo Finance"
        except Exception:
            bars_by[t] = []
        if not bars_by[t]:
            try:
                bars_by[t] = fetch_stooq_bars(t)
                PRICE_SOURCE[t] = "Stooq" if bars_by[t] else "none"
            except Exception:
                bars_by[t] = []
                PRICE_SOURCE[t] = "none"
        headlines = fetch_google_news(asset["name"])
        headlines += fetch_exa_news(asset)
        news_by[t] = headlines
        posts_by[t] = fetch_apify_posts(asset)
    return posts_by, news_by, bars_by


# ---------------------------------------------------------------- outputs
def write_csv(results: list[TickerResult], path: Path) -> None:
    fields = ["ticker", "name", "current_price", "mentions",
              "sentiment_score", "direction", "predicted_next_price",
              "position", "support", "resistance", "price_date",
              "price_source", "news_count", "social_count"]
    with path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fields)
        writer.writeheader()
        for r in results:
            writer.writerow({f: getattr(r, f) for f in fields})


def write_html(results: list[TickerResult], path: Path, mode: str) -> None:
    label = ("SAMPLE DATA - synthetic, not real market/social data"
             if mode == "sample" else
             "LIVE DATA - Yahoo Finance prices (HKD) + Google News RSS, "
             "no social posts without Apify token")
    rows = []
    for r in results:
        pct = int(abs(r.sentiment_score) * 100)
        colour = {"UP": "#1B6E3A", "DOWN": "#B3261E",
                  "NEUTRAL": "#52665F"}[r.direction]
        headlines = "<br>".join(html.escape(h) for h in r.top_headlines)
        rows.append(f"""<tr>
<td><strong>{html.escape(r.ticker)}</strong><br>{html.escape(r.name)}</td>
<td>{r.current_price:.2f}<br><small>{html.escape(r.price_date)}<br>{html.escape(r.price_source)}</small></td><td>{r.mentions}</td>
<td>{r.sentiment_score:+.3f}<div class="bar"><span style="width:{pct}%;background:{colour}"></span></div></td>
<td style="color:{colour}"><strong>{r.direction}</strong></td>
<td>{r.predicted_next_price:.2f}</td><td>{html.escape(r.position)}</td>
<td>{r.support:.2f} / {r.resistance:.2f}</td>
<td class="news">{headlines}</td></tr>""")
    doc = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hang Seng Sentiment Report</title>
<style>
body{{font-family:Arial,sans-serif;margin:24px;color:#12302B;background:#F4F8F6}}
table{{border-collapse:collapse;width:100%;background:#fff}}
th,td{{border:1px solid #d5e0da;padding:8px;text-align:left;vertical-align:top;font-size:14px}}
th{{background:#0B4F4A;color:#fff}}
.bar{{height:8px;background:#e3ece8;margin-top:4px;width:110px}}
.bar span{{display:block;height:8px}}
.news{{font-size:12px;color:#52665F;max-width:320px}}
.badge{{display:inline-block;background:#FFC94A;color:#3A2800;padding:4px 10px;border-radius:12px;font-weight:bold}}
</style></head><body>
<h1>Hang Seng Sentiment Report</h1>
<p><span class="badge">{html.escape(label)}</span></p>
<p>5 assets, last 10 days sentiment + news (live mode without tokens: news only, social=0), sorted by mentions then
sentiment. Next-day direction is a simple model prediction, not financial advice.</p>
<table><tr><th>Ticker</th><th>Price</th><th>Mentions</th><th>Sentiment</th>
<th>Direction n+1</th><th>Predicted price</th><th>Position</th>
<th>Support / Resistance</th><th>Top headlines</th></tr>
{''.join(rows)}</table>
<p>Generated {datetime.now(timezone.utc).isoformat()} UTC. Mode: {html.escape(mode)}.</p>
</body></html>"""
    path.write_text(doc, encoding="utf-8")


def run(mode: str, out_dir: Path) -> list[TickerResult]:
    if mode == "sample":
        posts_by, news_by, bars_by = sample_data()
    else:
        posts_by, news_by, bars_by = live_data()
    results = [build_result(a, posts_by[a["ticker"]], news_by[a["ticker"]],
                            bars_by[a["ticker"]],
                            PRICE_SOURCE.get(a["ticker"], "sample")
                            if mode == "live" else "sample")
               for a in ASSETS]
    results.sort(key=lambda r: (r.mentions, abs(r.sentiment_score)),
                 reverse=True)
    out_dir.mkdir(parents=True, exist_ok=True)
    write_csv(results, out_dir / f"{mode}_tickers.csv")
    write_html(results, out_dir / f"{mode}_report.html", mode)
    return results


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=["sample", "live"], default="sample")
    parser.add_argument("--out", default="output")
    args = parser.parse_args(argv)
    results = run(args.mode, Path(args.out))
    for r in results:
        print(f"{r.ticker:9} price={r.current_price:8.2f} "
              f"mentions={r.mentions:3} sentiment={r.sentiment_score:+.3f} "
              f"direction={r.direction:7} predicted={r.predicted_next_price:.2f}")
    print(f"Wrote {args.out}/{args.mode}_tickers.csv and "
          f"{args.out}/{args.mode}_report.html")
    return 0


if __name__ == "__main__":
    sys.exit(main())
