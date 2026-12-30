![Talash: semantic search for Urdu and Roman Urdu](docs/images/banner.png)

![Python 3.12+](https://img.shields.io/badge/Python-3.12%2B-007f78)
![NumPy](https://img.shields.io/badge/SVD-NumPy-173447)
![scikit-learn](https://img.shields.io/badge/TF--IDF-scikit--learn-d98a00)
![400 documents](https://img.shields.io/badge/corpus-400%20documents-7a2f8f)

**Talash** (تلاش, "search") is a small search engine for Urdu and Roman Urdu. It turns every text into a vector, uses the singular value decomposition (SVD) to find the main concepts in the collection, and ranks documents by the angle between them and the query.

We built it for our Linear Algebra course to answer one question: **can linear algebra find documents that keyword search misses?**

**[Open the website](https://mabdullah-ismail.github.io/talash-semantic-search/)** · **[Report](report/Talash_Report.pdf)** · **[Slides](report/Talash_Presentation.pdf)** · **[How it works, step by step](docs/how-it-works.md)**

## See it work

![Demo: searching "test series" while k changes from 150 to 20 and back](docs/images/demo.gif)

The demo compares keyword search with Latent Semantic Analysis (LSA) and draws all 400 documents in concept space. Here **k** is the number of concepts kept. At k = 20, the top two results for "test series" are cricket texts that contain neither word. At k = 150, every result shares a word with the query, and accuracy on our test queries is higher. That trade-off is the heart of the project.

## The website

**https://mabdullah-ismail.github.io/talash-semantic-search/** walks through the mathematics in six steps, with nothing to install: a small example solved by hand, the TF-IDF matrix, the SVD and its eigenvalues, the choice of k, a live search with every number of the score shown, and the results.

NumPy computes the SVD once. The browser does the rest from `docs/talash.js`, which follows the same rules as `search.py`. To use it without internet, open `docs/index.html` from a copy of this repo.

## The problem

| | Example | How Talash handles it |
| --- | --- | --- |
| One word, many spellings | kitab, kitaab, کتاب | Cleaning maps them to one form |
| One idea, many words | "test series" and "wickets" | SVD places words with similar contexts close together |

## Run it

You need Python 3.12 or newer. The demo runs on your own computer, and needs no internet once the packages are installed.

```bash
git clone https://github.com/mabdullah-ismail/talash-semantic-search.git
cd talash-semantic-search
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r Talash/requirements.txt

python app.py                      # then open http://localhost:8000
```

You can also search from the terminal, or check the mathematics:

```bash
python search.py "test series" 20  # the number is k; the default is 150
python math_checks.py              # tests the linear algebra facts on our matrix
```

## How it works

![Pipeline: texts are cleaned, turned into a TF-IDF matrix and factorised by SVD; each query is cleaned, projected into the same k concepts and ranked by cosine](docs/images/pipeline.png)

The texts become a matrix $A$ with 2,696 rows (words) and 400 columns (documents). We factorise it and keep the $k$ largest singular values:

```math
A = U \Sigma V^{T} \qquad A \approx A_k = U_k \Sigma_k V_k^{T}
```

The query and the documents are projected onto the same $k$ concepts, then compared by angle:

```math
q_k = U_k^{T} q \qquad D_k = U_k^{T} A = \Sigma_k V_k^{T} \qquad \cos\theta = \frac{q_k \cdot d_k}{\lVert q_k \rVert \, \lVert d_k \rVert}
```

| Linear algebra | What it does in Talash |
| --- | --- |
| Rank | $A$ has rank 400, so no document is a combination of the others |
| Orthogonality | The columns of $U$ are orthonormal, so no concept repeats another |
| Singular values | They measure the strength of each concept, from 2.19 down to 0.48 |
| Eigenvalues | Those of $A^{T}A$ are the squared singular values |
| Low-rank approximation | $A_k$ is the closest matrix of rank $k$ to $A$ (Eckart–Young theorem) |
| Projection | It moves queries and documents into the same concept space |

## Results

We wrote 15 queries, labelled the relevant documents by hand, and measured precision at 5: the share of the first five results that are relevant.

| Method | Relevant results in the top 5 (of 75) | Mean precision at 5 |
| --- | ---: | ---: |
| Keywords as typed | 18 | 24.0% |
| Keywords after cleaning | 25 | 33.3% |
| LSA, k = 20 | 19 | 25.3% |
| **LSA, k = 150** | **27** | **36.0%** |
| *Best possible score* | *38* | *50.7%* |

![Mean precision at 5 against k. LSA reaches 36.0% at k = 150, cleaned keywords score 33.3% and the maximum possible is 50.7%](docs/images/precision-vs-k.png)

The best possible score is 50.7% because 13 of the 15 queries have fewer than five relevant documents.

**What we learned**

- Cleaning the text helped most, raising precision from 24.0% to 33.3%.
- LSA added a small gain: two more relevant results than cleaned keywords.
- With all 400 singular values, LSA ranks exactly like keyword search. The difference comes from dropping the small ones.

**Limits**

- The same 15 queries were used to choose k, so the gain needs to be confirmed on new ones.
- At k = 20 and k = 150, every labelled relevant document in LSA's top five shares at least one cleaned word with its query. "test series" shows the wider matching, but it is not one of the 15.

To reproduce the results:

```bash
python evaluation/evaluate_talash.py --project . --gold evaluation/talash_gold.json --out evaluation
```

## What is in the repo

```text
├── app.py, demo.html     demo page and its local server
├── search.py             SVD, projection and cosine ranking
├── math_checks.py        tests of the linear algebra facts
├── build_site.py         writes docs/data.js, the data behind the website
├── Talash/               400 texts, cleaning rules and the TF-IDF matrix
├── evaluation/           test queries, relevance labels, scores and scripts
├── report/               report, slides and proposal
│   └── originals/        first versions of the report and slides
└── docs/                 the website, step-by-step explanation and images
```

## Team

| Member | Part |
| --- | --- |
| [Abdullah Ismail](https://github.com/mabdullah-ismail) | SVD, choice of k, query projection, ranking and the demo |
| [Sidrah Naz](https://github.com/Sidrah-Naz) | Dataset, text cleaning and the TF-IDF matrix |
| [Shazim](https://github.com/Shazim-commits) | Test queries, relevance labels, evaluation, report and slides |

## Data credits and licences

The texts come from three public datasets and are used here for noncommercial study:

- [Dakshina](https://github.com/google-research-datasets/dakshina) (Roark et al., 2020), 223 texts, CC BY-SA 4.0
- [UD Urdu UDTB](https://universaldependencies.org/treebanks/ur_udtb/index.html) (Bhat and Zeman), 118 texts, CC BY-NC-SA 4.0
- [Roman Urdu Data Set](https://doi.org/10.24432/C58325) (Sharf, 2017), 59 texts, CC BY 4.0

Each source keeps its own terms. Full credits and the changes we made are in [DATA_LICENSES.md](Talash/DATA_LICENSES.md). Keep that file with any copy of the data.
