"""Talash search: LSA (truncated SVD) next to two keyword baselines.

Usage: python search.py "cricket match" [k]
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent / "Talash"))
from preprocessing import fit, known_query, literal_tokens, load_index, read

DEFAULT_K = 20  # provisional (best topic agreement in math_checks.py), until precision at 5 is measured

A, vectorizer, ids = load_index()  # A is terms x documents, sparse
rows = read("Talash_400.csv")      # row j describes column j of A

# A = U @ diag(s) @ Vt, with s sorted from largest to smallest.
# The matrix is small, so the exact SVD is affordable.
U, s, Vt = np.linalg.svd(A.toarray(), full_matrices=False)

# Plain keyword index: same TF-IDF weighting, but on the raw words, without
# Sidrah's spelling, cross-script and synonym mapping.
A_raw, raw_vectorizer = fit([" ".join(literal_tokens(r["text"])) for r in rows])


def cosine(docs, q):
    """Cosine similarity between vector q and every column of docs."""
    norms = np.linalg.norm(docs, axis=0) * np.linalg.norm(q)
    # A zero vector has no direction, so give it similarity 0 instead of dividing by 0.
    return np.divide(docs.T @ q, norms, out=np.zeros(docs.shape[1]), where=norms > 1e-12)


def lsa_scores(query, k=DEFAULT_K):
    """Project documents and query onto the first k columns of U, then compare."""
    q = known_query(query, vectorizer).toarray().ravel()
    docs_k = s[:k, None] * Vt[:k]  # equals U_k.T @ A, one column per document
    q_k = U[:, :k].T @ q
    return cosine(docs_k, q_k)


def tfidf_scores(query):
    """Keyword baseline on the cleaned words (benefits from the spelling mapping)."""
    q = known_query(query, vectorizer).toarray().ravel()
    return A.T @ q  # columns of A and q already have length 1


def raw_scores(query):
    """Plain keyword baseline on the raw words. All zeros if no word matches."""
    q = raw_vectorizer.transform([" ".join(literal_tokens(query))]).toarray().ravel()
    return A_raw.T @ q


def top(scores, n=5):
    """Best n documents as (id, score, text). Documents scoring 0 or less are dropped."""
    order = np.argsort(-scores, kind="stable")[:n]  # stable: ties keep document order
    return [(ids[j], scores[j], rows[j]["text"]) for j in order if scores[j] > 1e-12]


if __name__ == "__main__":
    query = sys.argv[1]
    k = int(sys.argv[2]) if len(sys.argv) > 2 else DEFAULT_K
    results = [("Plain keywords", raw_scores(query))]
    try:
        results.append(("Keywords after cleaning", tfidf_scores(query)))
        results.append((f"LSA, k={k}", lsa_scores(query, k)))
    except ValueError as error:  # no query word is in the vocabulary
        print(error)
    for name, scores in results:
        print(f"\n{name}")
        for doc_id, score, text in top(scores):
            print(f"  {doc_id}  {score:.3f}  {text[:90]}")
