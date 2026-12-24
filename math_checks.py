"""Check on our own matrix each linear algebra fact the report relies on.

Usage: python math_checks.py
"""
import numpy as np

from search import A, U, Vt, cosine, lsa_scores, rows, s, tfidf_scores

D = A.toarray()
n = D.shape[1]

print("Rank of A:", np.linalg.matrix_rank(D), "of at most", min(D.shape))

# Orthogonality: U^T U = I and V^T V = I, so concept directions do not overlap.
assert np.allclose(U.T @ U, np.eye(n)) and np.allclose(Vt @ Vt.T, np.eye(n))
print("Columns of U and V are orthonormal: OK")

# The eigenvalues of A^T A are the squared singular values.
eigenvalues = np.linalg.eigvalsh(D.T @ D)[::-1]  # eigvalsh sorts ascending
assert np.allclose(eigenvalues, s**2)
print("Eigenvalues of A^T A equal squared singular values: OK")

# Projection: U_k^T A gives the same document coordinates as S_k V_k^T.
assert np.allclose(U[:, :100].T @ D, s[:100, None] * Vt[:100])
print("U_k^T A equals S_k V_k^T: OK")

# With every singular value kept, LSA scores are the keyword scores rescaled by
# one constant per query (the length of the projected query), so ranks agree.
full, keyword = lsa_scores("cricket match", n), tfidf_scores("cricket match")
assert np.allclose(full * (full @ keyword) / (full @ full), keyword)
print("LSA with k = 400 ranks like keyword search: OK")

# Topic agreement: how many of a document's 5 nearest neighbours share its topic.
# This is only a rough guide to k. The real choice uses the labelled test queries.
topics = np.array([r["topic"] for r in rows])
print("\n  k  kept  rel. error  topic agreement of 5 nearest documents")
for k in (5, 10, 20, 50, 100, 150, 200, 300, 400):
    # Eckart-Young: the error of the best rank-k matrix is the discarded singular values.
    A_k = U[:, :k] @ (s[:k, None] * Vt[:k])
    error = np.linalg.norm(D - A_k)
    assert np.isclose(error, np.sqrt(np.sum(s[k:] ** 2)))

    docs_k = s[:k, None] * Vt[:k]
    similarity = np.array([cosine(docs_k, docs_k[:, j]) for j in range(n)])
    np.fill_diagonal(similarity, -np.inf)  # a document is not its own neighbour
    nearest = np.argsort(-similarity, axis=1, kind="stable")[:, :5]
    agreement = np.mean(topics[nearest] == topics[:, None])
    kept = np.sum(s[:k] ** 2) / np.sum(s**2)
    print(f"{k:3d}  {kept:4.0%}  {error / np.linalg.norm(D):10.3f}  {agreement:.3f}")
