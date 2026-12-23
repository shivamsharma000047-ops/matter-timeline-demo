import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import sentiment_agent as sa


class SentimentTests(unittest.TestCase):
    def test_positive_text_scores_positive(self):
        self.assertGreater(sa.score_text("bullish rally, strong profit growth"), 0)

    def test_negative_text_scores_negative(self):
        self.assertLess(sa.score_text("bearish drop, weak loss and downgrade"), 0)

    def test_negation_flips(self):
        self.assertLess(sa.score_text("not strong"), 0)

    def test_neutral_text_zero(self):
        self.assertEqual(sa.score_text("investors wait for results"), 0.0)

    def test_direction_thresholds(self):
        self.assertEqual(sa.direction_for(0.5), "UP")
        self.assertEqual(sa.direction_for(-0.5), "DOWN")
        self.assertEqual(sa.direction_for(0.0), "NEUTRAL")

    def test_support_resistance(self):
        bars = [sa.PriceBar("2026-12-20", 100, 105, 95),
                sa.PriceBar("2026-12-21", 102, 108, 99)]
        self.assertEqual(sa.support_resistance(bars), (95, 108))

    def test_sample_pipeline_five_assets_sorted(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            results = sa.run("sample", Path(tmp))
            self.assertEqual(len(results), 5)
            mentions = [r.mentions for r in results]
            self.assertEqual(mentions, sorted(mentions, reverse=True))
            self.assertTrue((Path(tmp) / "sample_tickers.csv").exists())
            self.assertTrue((Path(tmp) / "sample_report.html").exists())
            for r in results:
                self.assertIn(r.direction, {"UP", "DOWN", "NEUTRAL"})
                self.assertLessEqual(r.support, r.resistance)
                # prediction move capped at 2%
                self.assertLessEqual(
                    abs(r.predicted_next_price - r.current_price)
                    / r.current_price, 0.021)

    def test_sample_data_is_labelled_synthetic(self):
        posts_by, _news, _bars = sa.sample_data(
            datetime(2026, 12, 23, tzinfo=timezone.utc))
        for posts in posts_by.values():
            for p in posts:
                self.assertEqual(p.source, "sample")


if __name__ == "__main__":
    unittest.main()
