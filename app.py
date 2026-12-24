"""Demo page for Talash. Runs only on this computer and needs no internet.

Usage: python app.py   then open http://localhost:8000
"""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import numpy as np

from search import U, Vt, ids, lsa_scores, raw_scores, rows, s, tfidf_scores, top, vectorizer
from preprocessing import clean, known_query, literal_tokens  # after search.py, which adds Talash/ to the path

PAGE = Path(__file__).resolve().parent / "demo.html"


def unit(v):
    """Scale each column to length 1, because cosine only compares directions."""
    length = np.linalg.norm(v, axis=0)
    return v / np.where(length > 1e-12, length, 1)


def describe(results, query_words, words_of):
    """Add the topic and the words shared with the query to each search result."""
    out = []
    for doc_id, score, text in results:
        row = rows[ids.index(doc_id)]
        shared = sorted(query_words & set(words_of(row)))
        out.append({"id": doc_id, "score": float(score), "text": text.strip(),
                    "topic": row["topic"], "shared": shared})
    return out


def answer(query, k, baseline):
    """Everything the page needs for one search."""
    # First three coordinates of every document's unit vector in concept space.
    points = unit(s[:k, None] * Vt[:k])[:3]
    result = {
        "kept": float(np.sum(s[:k] ** 2) / np.sum(s**2)),
        "docs": [{"id": ids[j], "topic": r["topic"], "text": r["text"].strip(),
                  "xyz": points[:, j].tolist()} for j, r in enumerate(rows)],
        "keyword": [], "lsa": [], "query_xyz": None, "message": "",
    }
    if not query:
        return result

    raw_words, clean_words = set(literal_tokens(query)), set(clean(query).split())
    if baseline == "plain":
        result["keyword"] = describe(top(raw_scores(query)), raw_words,
                                     lambda r: literal_tokens(r["text"]))
    try:
        q = known_query(query, vectorizer).toarray()
    except ValueError as error:  # no query word is in the vocabulary
        result["message"] = str(error)
        return result
    if baseline == "cleaned":
        result["keyword"] = describe(top(tfidf_scores(query)), clean_words,
                                     lambda r: r["clean_text"].split())
    result["lsa"] = describe(top(lsa_scores(query, k)), clean_words,
                             lambda r: r["clean_text"].split())
    result["query_xyz"] = unit(U[:, :k].T @ q)[:3, 0].tolist()
    return result


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/":
            self.reply(PAGE.read_bytes(), "text/html; charset=utf-8")
        elif url.path == "/api":
            args = parse_qs(url.query)
            data = answer(args.get("q", [""])[0].strip(), int(args["k"][0]), args["baseline"][0])
            self.reply(json.dumps(data).encode(), "application/json")
        else:
            self.send_error(404)

    def reply(self, body, content_type):
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass  # keep the terminal quiet during the demo


if __name__ == "__main__":
    print("Talash is running at http://localhost:8000  (Ctrl+C to stop)")
    ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
