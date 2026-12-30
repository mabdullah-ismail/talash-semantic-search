// The mathematics of Talash in the browser. Same rules as Talash/preprocessing.py and search.py.
// Vectors over words are Maps (word -> weight), because almost every entry is zero.

// ---------- Cleaning (preprocessing.py) ----------
const STOP = new Set(DATA.stop), PHRASES = new Map(Object.entries(DATA.map));
const MAX_WORDS = Math.max(...Object.keys(DATA.map).map(p => p.split(" ").length));
const LETTERS = { "ي": "ی", "ى": "ی", "ك": "ک", "ه": "ہ", "ـ": "", "\u200d": "", "\u200c": " " };
const W = "\\p{L}\\p{N}_";  // what Python's \w matches
const TOKEN = new RegExp(`(?<![${W}])-?\\d+(?:[.,]\\d+)+(?:[a-z]+)?|(?<![${W}])-\\d+|[\\p{L}\\p{N}]+`, "gu");

// Digits of every script come in runs of ten, so count back to find the value.
function digit(c) {
  let n = 0;
  const code = c.codePointAt(0);
  while (n < 9 && /\p{Nd}/u.test(String.fromCodePoint(code - n - 1))) n++;
  return String(n);
}

function literalTokens(text) {
  text = text.normalize("NFKC").toLowerCase().replace(/[يىكهـ\u200d\u200c]/g, c => LETTERS[c]);
  text = text.replace(/\p{Mn}/gu, "").replace(/[^\P{Nd}0-9]/gu, digit);
  text = text.replace(new RegExp(`(?<=[a-z])['’]s(?![${W}])`, "gu"), "");
  text = text.replace(new RegExp(`(?<=[${W}])['’](?=[${W}])`, "gu"), "");
  text = text.replace(/(?<=[\u0620-\u06ff])ے(?=[\u0620-\u06ff])/g, "ی");
  text = text.replaceAll("اسوسی_ایشن", "اسوسیایشن").replaceAll("_", " ");
  return text.match(TOKEN) || [];
}

function clean(text) {
  const words = literalTokens(text), out = [];
  for (let i = 0, size; i < words.length; i += size) {
    let key;
    for (size = Math.min(MAX_WORDS, words.length - i); size > 0; size--) {  // longest phrase first
      key = words.slice(i, i + size).join(" ");
      if (PHRASES.has(key) || size === 1) break;
    }
    if (key === "app" && ["kay", "ki", "ka", "ke"].includes(words[i + 1]) &&
        !["mobile", "software", "android"].includes(words[i - 1])) key = "aap";
    if (key === "ہوا") {
      if (words.length === 1 || ["چلی", "چلنے", "چلتی"].includes(words[i + 1])) out.push("hawa");
    } else if (!STOP.has(key)) out.push(...(PHRASES.get(key) ?? key).split(" "));
  }
  return out;
}

// ---------- TF-IDF ----------
const N = DATA.docs.length;

function count(words) {
  const tf = new Map();
  for (const w of words) tf.set(w, (tf.get(w) || 0) + 1);
  return tf;
}

function buildIndex(documents) {
  const tfs = documents.map(count), df = new Map(), idf = new Map();
  for (const tf of tfs) for (const w of tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  for (const [w, n] of df) idf.set(w, Math.log((1 + N) / (1 + n)) + 1);  // rarer word, larger weight
  return { df, idf, columns: tfs.map(tf => tfidf(tf, idf)) };
}

// One unit-length column: tf x idf, divided by the length of the vector. Unknown words are skipped.
function tfidf(tf, idf) {
  const v = [...tf].filter(([w]) => idf.has(w)).map(([w, n]) => [w, n * idf.get(w)]);
  const length = Math.hypot(...v.map(e => e[1]));
  return new Map(v.map(([w, x]) => [w, x / length]));
}

const CLEAN = buildIndex(DATA.docs.map(d => d.clean.split(" ")));
const RAW = buildIndex(DATA.docs.map(d => literalTokens(d.text)));
const A = CLEAN.columns;  // A[j] is column j: the document DATA.docs[j]

function sparseDot(a, b) {
  let sum = 0;
  for (const [w, x] of a) if (b.has(w)) sum += x * b.get(w);
  return sum;
}
const timesAT = q => A.map(column => sparseDot(q, column));  // A^T q: one dot product per document

function timesA(x) {  // A x: a combination of the columns of A
  const out = new Map();
  A.forEach((column, j) => { for (const [w, a] of column) out.set(w, (out.get(w) || 0) + a * x[j]); });
  return out;
}

// ---------- SVD: A = U S V^T ----------
const S = DATA.s;
const VT = new Float32Array(Uint8Array.from(atob(DATA.vt), c => c.charCodeAt(0)).buffer);
const v = i => VT.subarray(i * N, (i + 1) * N);                     // right singular vector i
const u = i => timesA(Array.from(v(i), x => x / S[i]));             // u_i = A v_i / s_i
const dot = (a, b) => { let t = 0; for (let i = 0; i < a.length; i++) t += a[i] * b[i]; return t; };
const TOTAL = dot(S, S);
const kept = k => dot(S.slice(0, k), S.slice(0, k)) / TOTAL;        // share of squared singular values
const error = k => Math.sqrt(Math.max(0, 1 - kept(k)));             // ||A - A_k|| / ||A||

const docCoords = (j, k) => Array.from({ length: k }, (_, i) => S[i] * VT[i * N + j]);  // column j of S_k V_k^T
function queryCoords(q, k) {                                                            // U_k^T q = S_k^-1 V_k^T A^T q
  const Aq = timesAT(q);
  return Array.from({ length: k }, (_, i) => dot(v(i), Aq) / S[i]);
}
function cosine(a, b) {
  const lengths = Math.sqrt(dot(a, a) * dot(b, b));
  return lengths > 1e-7 ? dot(a, b) / lengths : 0;
}

// Column j of A_k = A V_k V_k^T: the document after keeping only k concepts.
function smoothed(j, k) {
  const x = new Array(N).fill(0);
  for (let i = 0; i < k; i++) for (let m = 0; m < N; m++) x[m] += VT[i * N + j] * VT[i * N + m];
  return timesA(x);
}

// ---------- The three searches ----------
const queryVector = text => tfidf(count(clean(text)), CLEAN.idf);
const cleanedScores = text => timesAT(queryVector(text));
function rawScores(text) {
  const q = tfidf(count(literalTokens(text)), RAW.idf);
  return RAW.columns.map(column => sparseDot(q, column));
}
function lsaScores(text, k) {
  const q = queryCoords(queryVector(text), k);
  return DATA.docs.map((_, j) => cosine(q, docCoords(j, k)));
}
function best(scores, n = 5) {
  return scores.map((score, j) => ({ j, score })).filter(r => r.score > 1e-6)
    .sort((a, b) => b.score - a.score || a.j - b.j).slice(0, n);
}
