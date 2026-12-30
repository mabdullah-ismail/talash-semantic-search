"""Write docs/data.js, the data file behind the website in docs/.

Usage: python build_site.py   (run again after changing the texts, the labels or DEFAULT_K)

The browser builds the TF-IDF matrix itself. It only needs the singular values and V from here:
U is not stored, because U_k^T q = S_k^-1 V_k^T (A^T q).
"""
import base64
import json
from pathlib import Path

import numpy as np

from search import DEFAULT_K, Vt, ids, lsa_scores, rows, s, top
from preprocessing import MAP, STOP  # after search.py, which adds Talash/ to the path

HERE = Path(__file__).resolve().parent
gold = json.loads((HERE / "evaluation/talash_gold.json").read_text(encoding="utf-8"))


def precision(k):
    """Mean precision at 5 over the labelled queries."""
    hits = [len({r[0] for r in top(lsa_scores(g["query"], k))} & set(g["relevant"])) for g in gold]
    return sum(hits) / (5 * len(gold))


data = {
    "k": DEFAULT_K,
    "docs": [{"id": r["id"], "topic": r["topic"], "text": r["text"].strip(), "clean": r["clean_text"]} for r in rows],
    "map": MAP,
    "stop": sorted(STOP),
    "s": s.tolist(),
    "vt": base64.b64encode(Vt.astype("<f4").tobytes()).decode(),  # 400 x 400, row i is concept i
    "gold": [{"id": g["id"], "query": g["query"].strip(), "relevant": g["relevant"]} for g in gold],
    "curve": [[k, precision(k)] for k in range(5, 401, 5)],
}
text = "const DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
(HERE / "docs/data.js").write_text(text, encoding="utf-8")
print(f"docs/data.js: {len(text.encode()) / 1e6:.1f} MB, {len(ids)} documents")
