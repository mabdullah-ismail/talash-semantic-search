"""Evaluate Talash. Usage: python evaluate_talash.py --project PATH --gold FILE --out DIR"""
import argparse
import csv
import json
import os
from pathlib import Path
import sys

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("OMP_NUM_THREADS", "1")
parser = argparse.ArgumentParser()
parser.add_argument("--project", required=True)
parser.add_argument("--gold", required=True)
parser.add_argument("--out", required=True)
args = parser.parse_args()
sys.path.insert(0, str(Path(args.project).resolve()))
import search

gold = json.loads(Path(args.gold).read_text(encoding="utf-8"))
out = Path(args.out)
out.mkdir(parents=True, exist_ok=True)
valid = set(search.ids)
assert all(set(q["relevant"]) <= valid for q in gold)
ks = [5, 10, 20, 30, 40, 60, 80, 100, 150, 200, 400]
details = []
for item in gold:
    query = item["query"]
    methods = [("raw_keyword", lambda: search.raw_scores(query)),
               ("clean_keyword", lambda: search.tfidf_scores(query))]
    methods += [(f"lsa_k{k}", lambda k=k: search.lsa_scores(query, k)) for k in ks]
    for name, score_fn in methods:
        try:
            ranked = search.top(score_fn(), 5)
        except ValueError as exc:
            if "No known terms" not in str(exc):
                raise
            ranked = []
        ids = [doc_id for doc_id, _, _ in ranked]
        hits = len(set(ids) & set(item["relevant"]))
        details.append({"query_id": item["id"], "query": query, "method": name,
                        "top5": " ".join(ids), "scores": " ".join(f"{s:.6f}" for _, s, _ in ranked),
                        "relevant": " ".join(item["relevant"]), "hits": hits, "P_at_5": hits / 5})
with (out / "talash_per_query.csv").open("w", encoding="utf-8-sig", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=details[0].keys())
    writer.writeheader()
    writer.writerows(details)
summary = []
for name in ["raw_keyword", "clean_keyword"] + [f"lsa_k{k}" for k in ks]:
    rows = [r for r in details if r["method"] == name]
    hits = sum(r["hits"] for r in rows)
    summary.append({"method": name, "queries": len(rows), "relevant_hits": hits,
                    "mean_P_at_5": hits / (5 * len(rows))})
with (out / "talash_summary.csv").open("w", encoding="utf-8-sig", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=summary[0].keys())
    writer.writeheader()
    writer.writerows(summary)
print(json.dumps(summary, indent=2))
