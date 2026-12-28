# Talash: what everything is and how it works

Dec 24, 2026 · Abdullah

## What Talash does

Talash is a small search engine for Urdu and Roman Urdu that finds documents by meaning, not only by matching words. It searches 400 short texts about sports, technology, education and weather.

Keyword search has two problems here:

- **One word has many spellings.** “kitab”, “kitaab” and "کتاب" are the same word, but a computer sees three different ones. We fix this by cleaning the text.
- **One idea has many words.** A search for “test series” misses a text about wickets and matches if it contains neither word. We fix this with Latent Semantic Analysis (LSA), which is built on the singular value decomposition (SVD).

The main idea of LSA: words that appear in similar documents probably have related meanings. SVD finds those patterns, and we compare texts by pattern instead of by exact word.

## The pipeline

![Pipeline: texts are cleaned, turned into a TF-IDF matrix and factorised by SVD; each query is cleaned, projected into the same k concepts and ranked by cosine](pipeline.png)

The top row runs once, before any search. The bottom row runs for every query and must use the same cleaning rules and the same concepts, otherwise the comparison would be meaningless.

## From raw text to a matrix

Sidrah’s part turns 400 texts into a matrix A with 2,696 rows (words) and 400 columns (documents).

**The data.** There are 200 Urdu and 200 Roman Urdu texts, with 50 of each per topic. They come from Dakshina (223), the UD Urdu treebank UDTB (118) and UCI Roman Urdu (59).

**The cleaning.** Each text goes through the same steps, and so does every search query:

1. Convert to lowercase, make Urdu letter forms consistent and remove punctuation.
2. Remove stopwords, which are common words such as “hai”, “ka” and "میں" that say nothing about the topic.
3. Map spelling variants, both scripts and some synonyms to one form. For example, "کتاب" and “kitaab” become “kitab”, and “khelti” becomes “khel”.

**The weights.** Each number in A is a TF-IDF weight. It is high when a word is frequent in that document (TF) but rare across the collection (IDF).

```math
\text{idf}(t) = \ln\frac{1 + n}{1 + \text{df}(t)} + 1
```

Here n = 400 documents, and df(t) is the number of documents containing word t. “series” is in 3 documents and gets 5.61, while “test” is in 8 and gets 4.80.

Each column is then scaled to length 1, so long texts get no advantage over short ones. Most of A is zero: only 4,670 entries are filled, about 12 words per document.

## SVD and concept space

SVD splits A into three matrices, and keeping only the largest k singular values gives a small “concept space” where related texts sit close together.

```math
A = U \Sigma V^{T} \qquad A \approx A_k = U_k \Sigma_k V_k^{T}
```

| Part | Size | What it means for us |
| --- | --- | --- |
| U | 2,696 × 400 | Each column is a concept: a direction made of weighted words |
| Σ | 400 × 400 | Diagonal; the singular values say how strong each concept is |
| Vᵀ | 400 × 400 | Each column says how much of each concept a document has, before scaling by Σ |

The first concepts can be read from their strongest words. The first is mostly cricket (cricket, team, khel, match). One end of the third is education (taleem, university, college), and the other is weather (barish, mausam, garmi).

**Why drop the small singular values?** With all 400, LSA ranks documents exactly as keyword search on the cleaned words does. With fewer, documents must share concepts, so words that occur in similar contexts are pulled together. This is where matching by meaning comes from.

A\_k is the closest rank-k matrix to A (the Eckart-Young theorem). The error is exactly the part we dropped:

```math
\lVert A - A_k \rVert_F = \sqrt{\sigma_{k+1}^2 + \dots + \sigma_{400}^2}
```

## How one search works

A query is treated as a very short document: it is cleaned, projected into concept space and compared with every document by angle. Here is “test series” with k = 20, a small value that shows the effect of LSA most clearly. The default is k = 150; [Choosing k](#choosing-k) explains why.

1. **Clean and weigh.** The query becomes a vector q of 2,696 numbers. All are zero except “series” = 0.76 and “test” = 0.65.
2. **Project.** Multiplying by U\_kᵀ turns q into 20 concept coordinates. Documents go through the same U\_kᵀ, which gives Σ\_k V\_kᵀ, so both are in the same space.
3. **Compare.** Cosine similarity measures the angle between the query and each document. 1 means the same direction, and 0 means unrelated.
4. **Rank.** The five highest scores are shown.

```math
q_k = U_k^{T} q \qquad D_k = U_k^{T} A = \Sigma_k V_k^{T} \qquad \cos\theta = \frac{q_k \cdot d_k}{\lVert q_k \rVert \, \lVert d_k \rVert}
```

The top result is document T096: “Jab ke inho ne 356 one day matches mein kul 502 wickets apne naam ki hain”. It contains neither “test” nor “series”, so its keyword score is exactly 0. Its LSA score is 0.90.

**Why LSA finds it.** Three documents contain both “test” and “match”, and two contain both “series” and “match”. T096 contains “match” and “wicket”. These shared neighbours place all of these words in the cricket part of concept space.

## Choosing k

We use k = 150. Shazim labelled the relevant documents for 15 test queries, and we measured precision at 5: the share of the first five results that are relevant, averaged over the queries.

![Line chart of mean precision at 5 against k: 4.0% at k = 5, 25.3% at k = 20, 36.0% at k = 150 and from 200 to 300, 33.3% at k = 400. Cleaned keywords score 33.3% and the maximum possible is 50.7%](precision-vs-k.png)

| Method | Relevant results in top 5 (of 75) | Mean precision at 5 |
| --- | --- | --- |
| Words as typed | 18 | 24.0% |
| Cleaned words | 25 | 33.3% |
| LSA, k = 20 | 19 | 25.3% |
| LSA, k = 150 or 200 | 27 | 36.0% |
| LSA, k = 400 | 25 | 33.3% |

- **The maximum possible score is 50.7%, not 100%.** 13 of the 15 queries have fewer than five relevant documents, so at most 38 of the 75 places can be filled correctly.
- **The gain is small.** LSA at k = 150 finds two more relevant results than cleaned words. The same queries were used to choose k, so new queries are needed to confirm it.
- **The choice is a trade-off.** At k = 20, “test series” brings up T096 and T074, which share no word with the query. At k = 150 all five results share a word with it, and those two fall to ranks 177 and 31.

Before the labels existed we used k = 20, because it gave the best topic agreement among nearest documents:

![Bar chart of topic agreement by k: highest at k = 20, 91.5%, falling to 66.5% at k = 200](choosing-k.png)

“Kept of A” is the share of the squared singular values that remains. It rises slowly, with no point where a small k captures most of A, so it cannot choose k for us. Search quality has to.

- **Too small:** different ideas are squeezed into the same few concepts.
- **Too large:** LSA goes back to behaving like keyword search. At k = 400 it scores the same 33.3% as cleaned words.

Sharing a topic is only a rough sign of relevance, because two sports texts can be about completely different things. That is why the labelled queries decided k.

## The code, file by file

All ranking happens in `search.py`; the other files feed it, check it or display it. The code is in the [private GitHub repo](https://github.com/mabdullah-ismail/talash-semantic-search).

| File | What it does |
| --- | --- |
| `Talash/preprocessing.py` | Cleans text, builds the matrix and loads the saved one (Sidrah) |
| `Talash/Talash_400.csv` | The 400 texts, original and cleaned, with topic and source |
| `Talash/tfidf_matrix.npz`, `vocabulary.csv` | The saved matrix A, and its words with their IDF values |
| `search.py` | Computes the SVD and scores documents (Abdullah) |
| `math_checks.py` | Tests the linear algebra facts on our matrix and prints the results for each k |
| `app.py` | A small local web server that passes searches to `search.py` |
| `demo.html` | The page you see: results, map and slider |

The functions in `search.py`:

- `lsa_scores(query, k)` projects the query and documents, then returns one cosine score per document.
- `tfidf_scores(query)` is keyword search on the cleaned words.
- `raw_scores(query)` is keyword search on the words as typed, without the spelling and script mapping.
- `cosine(docs, q)` computes the cosine formula for every document at once.
- `top(scores, n)` returns the n best documents and drops any that score 0 or less.

We keep both keyword versions to compare fairly. Cleaning already solves the spelling problem, so only the comparison with `tfidf_scores` shows what LSA itself adds.

## The demo page

The demo shows keyword search and LSA side by side, and it runs on your own computer without internet.

To start it after downloading the repo, open a terminal in the project folder. The first two steps are needed only once:

1. Create an environment: `python -m venv .venv`
2. Activate it, then install the packages with `pip install -r Talash/requirements.txt`. To activate on Windows use `.venv\Scripts\activate`; on Mac or Linux use `source .venv/bin/activate`.
3. With the environment active, run `python app.py` and open http://localhost:8000. Press Ctrl+C to stop it.

What is on the page:

- **Two result lists.** Each result shows its ID, topic, score and the words it shares with the query. A red bar marks a result that shares no query word.
- **The 3D map.** Each point is a document, and its colour and shape show its topic. The red line is the query, and the five circled points are LSA’s top results. Drag to rotate.
- **The k slider.** Results and map update as k changes.

The map shows only the first 3 of the k directions, so two points that look close may differ in the others. As k grows, points move toward the centre because more of each document lies in directions the map cannot show.

A good order for presenting:

1. Search “test series” at k = 150, the default. All five LSA results share a word with the query. Move k to 20, and the top two results contain neither word. Explain the trade-off: k = 20 makes looser connections, but k = 150 scores better on the labelled queries.
2. Move k to 400 and choose “cleaned words”. The two lists become identical, which shows that dropping singular values makes the difference.
3. Set k back to 150 and search "کتاب". “Words as typed” finds nothing, while “cleaned words” works. This shows the value of the cleaning, not of LSA.

## Limits and what is left

On our 15 labelled queries LSA scores slightly higher than keyword search on cleaned words, but the test is too small to call this a general result.

- **No proof of matching without shared words.** At k = 20 and k = 150, every labelled relevant document in LSA’s top five shares at least one cleaned word with its query. “test series” shows the effect, but it is not one of the labelled queries.
- **Small collection.** 1,959 of the 2,696 words appear in only one document, so LSA has little evidence about them.
- **Little change for common words.** For “hockey” or “exam”, all five top LSA results already contain the word.
- **Unknown words.** If no query word is in the vocabulary, LSA cannot search, and the page says so.
- **High scores are not proof.** With a small k, many documents get high cosine scores. Use the ranking, not the score, to judge results.

Still to do before submission on Dec 29, 2026:

- [x] Write 10 to 15 test queries and label the relevant documents by hand (Shazim)
- [x] Measure precision at 5 for keyword search and LSA at several k values (Shazim)
- [x] Set the final k from those results (Abdullah)
- [ ] Finish the report and slides (Shazim)

## Linear algebra terms and where we use them

Each course concept has a specific place in the project, and `math_checks.py` confirms the starred ones on our matrix.

| Concept | In plain words | In Talash |
| --- | --- | --- |
| Vector | A list of numbers with a direction | Each document and each query |
| Rank \* | The number of independent columns | A has rank 400, the maximum, so no document is a combination of the others |
| Orthogonality \* | Directions at right angles | Columns of U are orthonormal, so concepts do not overlap |
| Singular values \* | The strength of each concept | They run from 2.19 down to 0.48 |
| Eigenvalues \* | Scaling factors of a square matrix | Those of AᵀA are the squared singular values |
| Projection \* | The part of a vector that lies in a smaller space | U\_kᵀq and U\_kᵀA |
| Low-rank approximation \* | The closest simpler matrix | A\_k, with only k concepts |
| Norm | The length of a vector | Used to scale vectors to length 1 |
| Dot product and cosine | How closely two directions agree | The ranking score |
