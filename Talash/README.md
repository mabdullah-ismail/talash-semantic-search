# Talash | Group integration

**Sidrah Naz** — dataset collection, preprocessing, cross-script normalization and TF-IDF construction.

Extract Talash and run from that folder with Python 3.12. Install NumPy, SciPy and scikit-learn using `python -m pip install -r requirements.txt`.

```python
from preprocessing import load_index, known_query

A, vectorizer, ids = load_index()      # 2,696 terms × 400 documents
q = known_query("کتاب", vectorizer)    # 2,696 × 1
X = A.T.tocsr()                       # documents × features for TruncatedSVD
query_row = q.T.tocsr()
```

Use the same fitted projection for X and query_row. Catch ValueError if no query terms are known. Loading is read-only. Calling build() explicitly regenerates the data and index files.

- Talash_400.csv contains original and cleaned texts, source references and IDs. Column j in tfidf_matrix.npz corresponds to ids[j]. Use the same IDs for evaluation.
- vocabulary.csv stores term order and IDF. preprocessing.py uses stopwords.txt and spelling_variants.json for documents and queries.
- DATA_LICENSES.md lists credits and reuse conditions.

Checked all 400 document vectors, equivalent Urdu and Roman Urdu queries, and SVD compatibility.
