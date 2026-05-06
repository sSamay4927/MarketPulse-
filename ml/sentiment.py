"""
FinBERT Sentiment Analysis Script
==================================
Reads JSON array of headlines from stdin, runs ProsusAI/finbert,
outputs JSON array of { headline, label, score } to stdout.

Usage (from Node):
  echo '["headline1","headline2"]' | python sentiment.py

Requirements:
  pip install -r requirements.txt
"""

import sys
import json

def main():
    try:
        from transformers import pipeline
    except ImportError:
        print(json.dumps({"error": "transformers not installed. Run: pip install -r requirements.txt"}))
        sys.exit(1)

    # Read headlines from stdin
    raw = sys.stdin.read()
    headlines = json.loads(raw)

    if not headlines:
        print(json.dumps([]))
        return

    # Load FinBERT model
    classifier = pipeline("sentiment-analysis", model="ProsusAI/finbert")

    # Classify each headline
    results = []
    for headline in headlines:
        prediction = classifier(headline[:512])[0]  # Truncate to model max
        results.append({
            "headline": headline,
            "label": prediction["label"],
            "score": round(prediction["score"], 4)
        })

    print(json.dumps(results))

if __name__ == "__main__":
    main()
