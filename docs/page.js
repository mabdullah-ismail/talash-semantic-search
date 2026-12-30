// The six steps of the page. All calculations are in talash.js.
const $ = id => document.getElementById(id);
const f = (x, digits = 2) => (Object.is(Math.round(x * 10 ** digits), -0) ? 0 : x).toFixed(digits);
const pct = (x, digits = 0) => f(100 * x, digits) + "%";
const TOPICS = {  // colour and shape both mark the topic
  sports: { color: "#2f7de0", shape: "circle" }, technology: { color: "#d98a00", shape: "square" },
  education: { color: "#0b7a55", shape: "triangle" }, weather: { color: "#7a2f8f", shape: "diamond" },
};
const state = { step: 0, toy: 0, doc: 95, concept: 0, k: DATA.k, query: "test series", baseline: "plain", picked: 0, gold: 0 };

// ---------- Building blocks ----------
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.flat().filter(c => c != null && c !== false));  // strings become text, never HTML
  return node;
}
// Fixed HTML written in this file only. Texts from the data and the user always go through el().
const html = markup => document.createRange().createContextualFragment(markup);
const p = markup => html(`<p>${markup}</p>`);
const direction = text => (/[\u0600-\u06ff]/.test(text) ? "rtl" : "ltr");
const word = text => el("bdi", {}, text);
const numbers = (...pairs) => el("div", { className: "big" }, pairs.map(([value, label]) => el("div", {}, el("b", {}, value), el("span", {}, label))));

function table(head, rows, options = {}) {
  const body = rows.map((row, i) => {
    const tr = el("tr", { className: options.on === i ? "on" : "" }, row.map(cell => el("td", {}, cell)));
    if (options.pick) Object.assign(tr, { className: tr.className + " pick", onclick: () => options.pick(i) });
    return tr;
  });
  return el("div", { className: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, head.map(h => el("th", {}, h)))), el("tbody", {}, body)));
}

// Words with a bar each. `isNew` marks a word that the text itself does not contain.
function bars(list, isNew = () => false) {
  const most = Math.max(...list.map(([, x]) => Math.abs(x)));
  return el("div", { className: "bars" }, list.flatMap(([w, x]) => {
    const bar = el("i", { className: isNew(w) ? "new" : x < 0 ? "minus" : "" });
    bar.style.width = 100 * Math.abs(x) / most + "%";
    return [el("bdi", { className: isNew(w) ? "new" : "" }, w), bar, el("span", {}, f(x, 3))];
  }));
}

function chips(label, options, chosen, pick) {
  const box = el("div", { className: "chips", role: "group", ariaLabel: label });
  options.forEach(([value, text]) => box.append(el("button", { type: "button", ariaPressed: String(value === chosen), onclick: () => pick(value) }, text)));
  return box;
}

function kSlider(redraw) {
  const steps = [1, 2, 3, 5, 10, 15, 20, 30, 40, 50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400];
  const out = el("output", {}, "k = " + state.k);
  const input = el("input", { type: "range", id: "k", min: 0, max: steps.length - 1, value: steps.indexOf(state.k), ariaLabel: "Number of concepts kept" });
  input.oninput = () => { state.k = steps[input.value]; out.textContent = "k = " + state.k; redraw(); };
  return el("div", { className: "k" }, out, input);
}

// ---------- Formulas (MathML) ----------
const mi = x => `<mi>${x}</mi>`, mn = x => `<mn>${x}</mn>`, mo = x => `<mo stretchy="false">${x}</mo>`;
const vec = x => `<mi mathvariant="bold">${x}</mi>`;
const sub = (a, b) => `<msub>${a}${b}</msub>`, sup = (a, b) => `<msup>${a}${b}</msup>`, both = (a, b, c) => `<msubsup>${a}${b}${c}</msubsup>`;
const frac = (a, b) => `<mfrac><mrow>${a}</mrow><mrow>${b}</mrow></mfrac>`, root = x => `<msqrt>${x}</msqrt>`;
const T = mi("T"), K = mi("k"), EQ = mo("="), norm = x => `<mo form="prefix" stretchy="false">‖</mo>${x}<mo form="postfix" stretchy="false">‖</mo>`;
const formula = body => html(`<div class="formula"><math display="block"><mrow>${body}</mrow></math></div>`);
const inline = body => `<math><mrow>${body}</mrow></math>`;
const matrix = rows => `<mrow><mo>[</mo><mtable>${rows.map(r => `<mtr>${r.map(x => `<mtd>${typeof x === "number" ? mn(x) : x}</mtd>`).join("")}</mtr>`).join("")}</mtable><mo>]</mo></mrow>`;

// ---------- Line chart (SVG) ----------
// series: { points: [[x, y]], color, dash, name }. Hovering shows the values at the nearest x.
function lineChart({ series, xmax, ymax, yticks, yformat, xlabel, height = 260, mark, tip, labels = [] }) {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "chart"); svg.setAttribute("height", height); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", xlabel);
  const add = (tag, attributes, text) => {
    const node = document.createElementNS(NS, tag);
    for (const a in attributes) node.setAttribute(a, attributes[a]);
    if (text != null) node.textContent = text;
    svg.append(node);
    return node;
  };
  function draw() {
    const w = svg.clientWidth;
    if (!w) return;
    const x = t => 46 + (w - 62) * t / xmax, y = t => 12 + (height - 56) * (1 - t / ymax);
    svg.replaceChildren();
    for (const t of yticks) {
      add("line", { class: "grid", x1: 46, x2: w - 16, y1: y(t), y2: y(t) });
      add("text", { x: 38, y: y(t) + 4, "text-anchor": "end" }, yformat(t));
    }
    for (let i = 0; i <= 4; i++) add("text", { x: x(xmax * i / 4), y: height - 26, "text-anchor": "middle" }, Math.round(xmax * i / 4));
    add("text", { x: x(xmax / 2), y: height - 6, "text-anchor": "middle" }, xlabel);
    for (const s of series) add("polyline", { points: s.points.map(([a, b]) => `${x(a)},${y(b)}`).join(" "), fill: "none", stroke: s.color, "stroke-width": s.dash ? 1.5 : 2.5, "stroke-dasharray": s.dash || "none" });
    for (const l of labels) add("text", { x: x(l.x), y: y(l.y), "text-anchor": l.anchor || "start", class: l.strong ? "strong" : "" }, l.text);
    if (mark) {
      add("line", { x1: x(mark[0]), x2: x(mark[0]), y1: y(0), y2: y(mark[1]), stroke: "#c22f1c", "stroke-dasharray": "3 3" });
      add("circle", { cx: x(mark[0]), cy: y(mark[1]), r: 6, fill: "#c22f1c", stroke: "#fff", "stroke-width": 2 });
    }
    svg.onpointermove = e => {
      const at = (e.clientX - svg.getBoundingClientRect().left - 46) / (w - 62) * xmax;
      const near = series[0].points.reduce((a, b) => (Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a));
      showTip(e, tip(near));
    };
    svg.onpointerleave = hideTip;
  }
  new ResizeObserver(draw).observe(svg);
  return svg;
}
function showTip(e, text) {
  $("tip").hidden = false; $("tip").textContent = text;
  $("tip").style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - 330)) + "px";
  $("tip").style.top = e.clientY + 18 + "px";
}
const hideTip = () => { $("tip").hidden = true; };

// ---------- Step 1: the idea, on a matrix small enough to solve by hand ----------
const TOY = { words: ["test", "match", "wicket", "barish"], A: [[1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1]], u: [1, 2, 1, 0].map(x => x / Math.sqrt(6)) };

function idea() {
  const column = j => TOY.A.map(r => r[j]);
  const q = TOY.words.map((_, i) => +(i === state.toy)), qk = dot(TOY.u, q);
  const rows = [0, 1, 2].map(j => {
    const d = column(j), dk = dot(TOY.u, d);
    return ["d" + sub1(j + 1) + ": " + TOY.words.filter((_, i) => d[i]).join(" "), f(cosine(q, d)), f(dk), f(cosine([qk], [dk]))];
  });
  const chosen = TOY.words[state.toy], missed = [0, 1, 2].filter(j => !column(j)[state.toy] && Math.abs(qk * dot(TOY.u, column(j))) > 1e-9);
  return [
    el("h2", {}, "Search by meaning is a question about vectors"),
    el("p", { className: "lead" }, "Keyword search only finds a text that repeats your word. Talash turns every text into a vector, finds the main directions in the collection with the SVD, and compares directions. Here is the whole method on three tiny texts."),
    el("div", { className: "cols" },
      el("section", {},
        el("h3", {}, "1. Write the texts as a matrix"),
        p("One row per word, one column per text. The texts are “test match”, “match wicket” and “barish”."),
        formula(mi("A") + EQ + `<mrow><mtable>${TOY.words.map(w => `<mtr><mtd><mtext>${w}</mtext></mtd></mtr>`).join("")}</mtable></mrow>` + matrix(TOY.A)),
        el("h3", {}, "2. Find the eigenvalues of AᵀA"),
        p(`${inline(sup(mi("A"), T) + mi("A"))} holds the dot product of every pair of texts. The first two share the word “match”, which gives the 1 off the diagonal.`),
        formula(sup(mi("A"), T) + mi("A") + EQ + matrix([[2, 1, 0], [1, 2, 0], [0, 0, 1]])),
        formula(mi("det") + mo("(") + sup(mi("A"), T) + mi("A") + mo("−") + mi("λ") + mi("I") + mo(")") + EQ + mo("(") + mn(1) + mo("−") + mi("λ") + mo(")") + mo("[") + sup(`<mrow>${mo("(") + mn(2) + mo("−") + mi("λ") + mo(")")}</mrow>`, mn(2)) + mo("−") + mn(1) + mo("]") + EQ + mn(0)),
        p(`So λ = 3, 1, 1. The singular values are their square roots: ${inline(sub(mi("σ"), mn(1)) + EQ + root(mn(3)) + mo("≈") + mn("1.73"))}, then 1 and 1.`)),
      el("section", {},
        el("h3", {}, "3. Keep the strongest direction"),
        formula(sub(vec("v"), mn(1)) + EQ + frac(mn(1), root(mn(2))) + matrix([[1], [1], [0]]) + `<mspace width="1.2em"/>` + sub(vec("u"), mn(1)) + EQ + frac(mi("A") + sub(vec("v"), mn(1)), sub(mi("σ"), mn(1))) + EQ + frac(mn(1), root(mn(6))) + matrix([[1], [2], [1], [0]])),
        p("This single concept mixes test, match and wicket. The word “match” ties the other two together."),
        el("h3", {}, "4. Project the query and compare"),
        el("div", { className: "controls" }, el("label", {}, "Search for one word", chips("Query word", TOY.words.map((w, i) => [i, w]), state.toy, i => { state.toy = i; refresh(); }))),
        formula(sub(mi("q"), mn(1)) + EQ + both(vec("u"), mn(1), T) + vec("q") + EQ + mn(f(qk))),
        table(["Text", "Keyword cosine", "Projection", "LSA cosine"], rows),
        el("p", { className: "point" }, state.toy === 3
          ? "“barish” is perpendicular to the one concept we kept, so its projection is 0 and LSA finds nothing. Keeping too few concepts loses information, so the choice of k matters."
          : missed.length ? `The text d${sub1(missed[0] + 1)} does not contain “${chosen}”, so keyword search gives it 0. After projection it points the same way as the query, and its score is 1.`
            : `Both sports texts contain “${chosen}”. LSA gives them the same direction, and “barish” stays at 0.`))),
    el("p", { className: "soft small" }, "This example is made up so that it can be checked by hand. Every other step uses our 400 real texts."),
  ];
}
const sub1 = n => "₀₁₂₃₄₅₆₇₈₉"[n];

// ---------- Step 2: the matrix ----------
function matrixStep() {
  const d = DATA.docs[state.doc], tf = count(d.clean.split(" ")), column = A[state.doc];
  const length = Math.hypot(...[...tf].map(([w, n]) => n * CLEAN.idf.get(w)));
  const select = el("select", { id: "doc", onchange: () => { state.doc = select.selectedIndex; refresh(); } },
    DATA.docs.map((x, j) => el("option", { selected: j === state.doc }, `${x.id} (${x.topic}) ${x.text.slice(0, 50)}`)));
  const canvas = el("canvas", { role: "img", ariaLabel: "Every nonzero entry of the matrix drawn as a dot" });
  canvas.style.height = "330px";
  requestAnimationFrame(() => drawMatrix(canvas));
  const text = el("p", { dir: direction(d.text) }, d.text);
  return [
    el("h2", {}, "400 texts become one matrix"),
    el("p", { className: "lead" }, "Each text is a column with 2,696 numbers, one for every word in the collection. Almost all of them are zero."),
    el("div", { className: "cols" },
      el("section", {},
        el("div", { className: "controls" }, el("label", {}, "Choose a text and see its column", select)),
        el("div", { className: "point" }, text),
        p("After cleaning, spelling variants share one form (kitab, kitaab and کتاب all become kitab) and common words are removed. Each word that is left gets a weight:"),
        table(["Word", "tf: times here", "df: texts with it", "idf", "tf × idf", "÷ length"],
          [...tf].sort((a, b) => column.get(b[0]) - column.get(a[0])).map(([w, n]) => [word(w), n, CLEAN.df.get(w), f(CLEAN.idf.get(w), 3), f(n * CLEAN.idf.get(w), 3), f(column.get(w), 3)])),
        el("p", { className: "small soft" }, `Length of the tf × idf vector: ${f(length, 3)}. Dividing by it makes the column a unit vector.`)),
      el("section", {},
        el("h3", {}, "The weight of a word"),
        formula(mi("idf") + mo("(") + mi("t") + mo(")") + EQ + mi("ln") + frac(mn(1) + mo("+") + mi("n"), mn(1) + mo("+") + mi("df") + mo("(") + mi("t") + mo(")")) + mo("+") + mn(1)),
        formula(sub(mi("a"), mi("tj")) + EQ + frac(mi("tf") + mo("(") + mi("t") + mo(",") + mi("j") + mo(")") + mo("·") + mi("idf") + mo("(") + mi("t") + mo(")"), mtext("length of column j"))),
        p("Here n = 400. A word found in few texts has a small df, so its weight is large. It says more about the text than a common word does."),
        el("h3", {}, "The whole matrix A"),
        canvas,
        el("p", { className: "small soft" }, "One dot for each of the 4,670 nonzero entries. Only 0.43% of the matrix is filled. The red line is the text chosen on the left."),
        el("h3", {}, "Rank"),
        p("rank(A) = 400, the most that 400 columns allow. The columns are linearly independent: no text is a combination of the others. So rank alone cannot tell us how many concepts to keep.")))];
}
const mtext = x => `<mtext>${x}</mtext>`;

const TERM_ROW = new Map([...CLEAN.idf.keys()].map((w, i) => [w, i]));  // rows in order of first appearance
function drawMatrix(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight, r = devicePixelRatio || 1, c = canvas.getContext("2d");
  canvas.width = w * r; canvas.height = h * r; c.scale(r, r);
  c.strokeStyle = "#d3e3d9"; c.strokeRect(.5, .5, w - 1, h - 1);
  const x = j => 3 + (w - 6) * j / N, y = i => 3 + (h - 6) * i / TERM_ROW.size;
  c.fillStyle = "#c22f1c"; c.globalAlpha = .35; c.fillRect(x(state.doc) - .75, 1, 1.5, h - 2); c.globalAlpha = 1;
  A.forEach((column, j) => {
    c.fillStyle = j === state.doc ? "#c22f1c" : "#0f7a43";
    const size = j === state.doc ? 4 : 1.6;
    for (const t of column.keys()) c.fillRect(x(j) - size / 2, y(TERM_ROW.get(t)) - size / 2, size, size);
  });
}

// ---------- Step 3: the SVD ----------
let orthogonal = null;  // largest dot product between two different v's, worked out once
function svdStep() {
  const i = state.concept, ui = u(i), vi = v(i), other = u(i ? 0 : 1);
  const words = [...ui].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8);
  // A singular vector's sign is arbitrary, so show the strongest word as positive.
  const sign = Math.sign(words[0][1]);
  const texts = Array.from(vi, (x, j) => [j, sign * x]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (orthogonal === null) {
    orthogonal = 0;
    for (let a = 0; a < N; a++) for (let b = 0; b < a; b++) orthogonal = Math.max(orthogonal, Math.abs(dot(v(a), v(b))));
  }
  const Bv = timesAT(timesA(vi));  // A^T (A v)
  const residual = Math.max(...Bv.map((x, j) => Math.abs(x - S[i] ** 2 * vi[j])));
  const tiny = x => (x < 1e-5 ? "0.00000" : f(x, 5));
  return [
    el("h2", {}, "The SVD finds the concepts hidden in the matrix"),
    el("p", { className: "lead" }, "It splits A into perpendicular directions, sorted from strongest to weakest. Nobody told it about sports or weather."),
    el("div", { className: "cols even" },
      el("section", {},
        shapes(),
        el("h3", {}, "Where the singular values come from"),
        p(`Put the SVD into ${inline(sup(mi("A"), T) + mi("A"))}. Since ${inline(sup(mi("U"), T) + mi("U") + EQ + mi("I"))}, U cancels:`),
        formula(sup(mi("A"), T) + mi("A") + EQ + mi("V") + mi("Σ") + sup(mi("U"), T) + mi("U") + mi("Σ") + sup(mi("V"), T) + EQ + mi("V") + sup(mi("Σ"), mn(2)) + sup(mi("V"), T)),
        p("This is the eigenvalue decomposition of a symmetric matrix. The columns of V are its eigenvectors, and its eigenvalues are the squared singular values:"),
        formula(sup(mi("A"), T) + mi("A") + sub(vec("v"), mi("i")) + EQ + sub(mi("λ"), mi("i")) + sub(vec("v"), mi("i")) + `<mspace width="1.4em"/>` + sub(mi("λ"), mi("i")) + EQ + both(mi("σ"), mi("i"), mn(2)) + `<mspace width="1.4em"/>` + sub(vec("u"), mi("i")) + EQ + frac(mi("A") + sub(vec("v"), mi("i")), sub(mi("σ"), mi("i")))),
        el("h3", {}, "All 400 singular values"),
        lineChart({ series: [{ points: S.map((x, n) => [n + 1, x]), color: "#0f7a43" }], xmax: 400, ymax: 2.4, yticks: [0, .5, 1, 1.5, 2], yformat: t => f(t, 1), xlabel: "Concept number", height: 230, mark: [i + 1, S[i]], tip: ([n, x]) => `Concept ${n}: σ = ${f(x, 3)}, λ = ${f(x * x, 3)}` }),
        p("They fall slowly, from 2.19 to 0.48. None is zero, which again shows that the rank is 400.")),
      el("section", {},
        el("div", { className: "controls" }, el("label", {}, "Look inside a concept", chips("Concept", [0, 1, 2, 3, 4, 5, 6, 7].map(n => [n, String(n + 1)]), i, n => { state.concept = n; refresh(); }))),
        numbers([f(S[i], 3), "singular value σ"], [f(S[i] ** 2, 3), "eigenvalue λ = σ²"], [pct(S[i] ** 2 / TOTAL, 1), "of the total, 400"]),
        el("h3", {}, `Strongest words in concept ${i + 1}`),
        bars(words.map(([w, x]) => [w, sign * x])),
        el("p", { className: "small soft" }, "These are the largest entries of uᵢ. Grey bars are negative: those words point the opposite way."),
        el("h3", {}, "Texts that point most along it"),
        el("ol", { className: "results" }, texts.map(([j, x]) => el("li", {},
          el("p", { className: "text", dir: direction(DATA.docs[j].text) }, DATA.docs[j].text),
          el("div", { className: "meta" }, `${DATA.docs[j].id}, ${DATA.docs[j].topic}`)))),
        el("h3", {}, "Checked now, on the real matrix"),
        table(["Fact", "Should be", "Is"], [
          [`Length of u${idx(i)}`, "1", f(Math.sqrt(sparseDot(ui, ui)), 5)],
          [`u${idx(i)} · u${idx(i ? 0 : 1)}`, "0", tiny(Math.abs(sparseDot(ui, other)))],
          ["Largest |vᵢ · vⱼ| over all 79,800 pairs", "0", tiny(orthogonal)],
          [`Largest error in AᵀA v${idx(i)} = λ v${idx(i)}`, "0", tiny(residual)]]))),
  ];
}
const idx = i => String(i + 1).split("").map(sub1).join("");
function shapes() {
  const box = (name, size, w, h) => { const d = el("div", {}, el("b", {}, name), size); d.style.width = w + "px"; d.style.height = h + "px"; return d; };
  return el("div", { className: "shapes" }, box("A", "2,696 × 400", 100, 190), el("span", {}, "="), box("U", "2,696 × 400", 100, 190), box("Σ", "400 × 400", 92, 84), box("Vᵀ", "400 × 400", 92, 84));
}

// ---------- Step 4: choosing k ----------
function rankStep() {
  const live = el("div"), points = Array.from({ length: 401 }, (_, k) => [k, kept(k)]);
  const j = 95;  // T096, a cricket text that later comes first for "test series" at k = 20
  function draw() {
    const k = state.k, before = A[j], after = smoothed(j, k), own = w => !before.has(w);
    live.replaceChildren(el("div", { className: "cols even" },
      el("section", {},
        numbers([pct(kept(k)), "of the squared singular values kept"], [f(error(k), 3), "relative error of Aₖ"]),
        lineChart({ series: [{ points, color: "#0f7a43" }], xmax: 400, ymax: 1, yticks: [0, .25, .5, .75, 1], yformat: t => pct(t), xlabel: "k, the number of concepts kept", mark: [k, kept(k)], tip: ([n, x]) => `k = ${n}: keeps ${pct(x, 1)}, relative error ${f(error(n), 3)}` }),
        el("h3", {}, "Eckart–Young theorem"),
        p("No matrix of rank k is closer to A than Aₖ. Its error is exactly the part we threw away:"),
        formula(norm(mi("A") + mo("−") + sub(mi("A"), K)) + EQ + root(both(mi("σ"), `<mrow>${K + mo("+") + mn(1)}</mrow>`, mn(2)) + mo("+") + mo("⋯") + mo("+") + both(mi("σ"), mn(400), mn(2))) + EQ + mn(f(error(k) * Math.sqrt(TOTAL)))),
        p(`‖A‖ is 20, because the squared singular values add up to 400: one for each unit column. The relative error is ${f(error(k) * Math.sqrt(TOTAL))} ÷ 20 = ${f(error(k), 3)}.`)),
      el("section", {},
        el("h3", {}, `What this does to one text (${DATA.docs[j].id})`),
        el("p", { className: "point", dir: direction(DATA.docs[j].text) }, DATA.docs[j].text),
        p(`Its column in Aₖ, strongest words first. Words in <b style="color:var(--query)">red</b> are <b>not in the text</b>. They come from texts linked to this one by shared words.`),
        bars([...after].sort((a, b) => b[1] - a[1]).slice(0, 12), own),
        el("p", { className: "point" }, k === 400 ? "With all 400 concepts nothing is lost: Aₖ = A, the red words are gone, and LSA ranks exactly like keyword search."
          : "This is how LSA can connect different words. Fewer concepts means more borrowing, and also less precision.")))); 
  }
  draw();
  return [
    el("h2", {}, "Keep k concepts and drop the rest"),
    formula(sub(mi("A"), K) + EQ + sub(mi("U"), K) + sub(mi("Σ"), K) + both(mi("V"), K, T) + EQ + sub(mi("σ"), mn(1)) + sub(vec("u"), mn(1)) + both(vec("v"), mn(1), T) + mo("+") + mo("⋯") + mo("+") + sub(mi("σ"), K) + sub(vec("u"), K) + both(vec("v"), K, T)),
    kSlider(draw), live,
  ];
}

// ---------- Step 5: search ----------
let activeCloud = null;  // the canvas of the open search step
let cloud = null;  // what the map draws: { points, query, rank }
function searchStep() {
  const input = el("input", { type: "text", id: "q", dir: "auto", value: state.query, autocomplete: "off" });
  input.style.width = "min(560px, 80vw)";
  const live = el("div"), examples = el("div");
  const canvas = el("canvas", { id: "cloud", role: "img", ariaLabel: "The 400 texts and the query on the first three concepts. The five closest texts are listed beside it." });
  const run = text => { input.value = state.query = text; state.picked = 0; showExamples(); draw(); };
  const showExamples = () => examples.replaceChildren(chips("Example queries", ["test series", "cricket match", "کتاب", "mausam", "university admission", DATA.gold[5].query].map(x => [x, x]), state.query, run));
  showExamples();
  activeCloud = canvas;
  const draw = () => { live.replaceChildren(...searchResults(draw, canvas)); };
  const form = el("form", { onsubmit: e => { e.preventDefault(); run(input.value.trim()); } },
    el("div", { className: "controls" }, el("label", {}, "Search in Urdu or Roman Urdu", input), el("button", { className: "go" }, "Search")));
  const page = [
    el("h2", {}, "Search is a projection and an angle"),
    form, el("div", { className: "controls" }, examples), kSlider(draw), live];
  draw();
  startCloud(canvas);
  return page;
}

function searchResults(redraw, canvas) {
  const { query, k } = state, cleaned = clean(query), q = queryVector(query);
  const lsa = q.size ? best(lsaScores(query, k)) : [];
  const plain = state.baseline === "plain", keyword = best(plain ? rawScores(query) : cleanedScores(query));
  const qk = q.size ? queryCoords(q, k) : null;
  cloud = { points: DATA.docs.map((_, j) => unit(docCoords(j, k)).slice(0, 3)), query: qk && unit(qk).slice(0, 3), rank: new Set(lsa.map(r => r.j)) };
  const shared = (j, asTyped) => {
    const words = new Set(asTyped ? literalTokens(DATA.docs[j].text) : DATA.docs[j].clean.split(" "));
    return [...new Set(asTyped ? literalTokens(query) : cleaned)].filter(w => words.has(w));
  };
  const choose = el("select", { id: "baseline", ariaLabel: "Keyword matching", onchange: () => { state.baseline = choose.value; redraw(); } },
    el("option", { value: "plain", selected: plain }, "words as typed"), el("option", { value: "cleaned", selected: !plain }, "cleaned words"));
  const lists = el("div", { className: "cols even" },
    el("section", {}, el("h3", {}, "Keyword search, ", choose), resultList(keyword, j => shared(j, plain))),
    el("section", {}, el("h3", {}, `LSA search, k = ${k}`), resultList(lsa, j => shared(j, false), n => { state.picked = n; redraw(); }),
      lsa.length > 0 && el("p", { className: "small soft" }, "Click a result to see how its score is calculated.")));
  if (!lsa.length) return [el("p", { className: "point" }, q.size ? "The query has no component along these k concepts. Try a larger k." : "None of these words is in our 400 texts, so there is no query vector. Please try other words."), lists];

  const { j, score } = lsa[Math.min(state.picked, lsa.length - 1)], dk = docCoords(j, k), show = Math.min(k, 5);
  const lq = Math.sqrt(dot(qk, qk)), ld = Math.sqrt(dot(dk, dk));
  return [lists,
    el("h2", {}, `How ${DATA.docs[j].id} got its score of ${f(score, 3)}`),
    el("div", { className: "cols even" },
      el("section", {},
        el("h3", {}, "1. The query becomes a unit vector q"),
        table(["Word", "idf", "Weight in q"], [...q].map(([w, x]) => [word(w), f(CLEAN.idf.get(w), 3), f(x, 3)])),
        el("h3", {}, "2. Project both onto the same k concepts"),
        formula(sub(vec("q"), K) + EQ + both(mi("U"), K, T) + vec("q") + `<mspace width="1.6em"/>` + sub(vec("d"), K) + EQ + both(mi("U"), K, T) + vec("d")),
        table(["Concept", "qₖ", "dₖ", "product"], Array.from({ length: show }, (_, i) => [i + 1, f(qk[i], 3), f(dk[i], 3), f(qk[i] * dk[i], 4)])
          .concat(k > show ? [[`… all ${k} added up`, "", "", f(dot(qk, dk), 4)]] : [["Sum", "", "", f(dot(qk, dk), 4)]]))),
      el("section", {},
        el("h3", {}, "3. Compare their directions"),
        formula(mi("cos") + mi("θ") + EQ + frac(sub(vec("q"), K) + mo("·") + sub(vec("d"), K), norm(sub(vec("q"), K)) + norm(sub(vec("d"), K)))),
        formula(EQ + frac(mn(f(dot(qk, dk), 4)), mn(f(lq, 4)) + mo("×") + mn(f(ld, 4))) + EQ + `<mn mathvariant="bold">${f(score, 3)}</mn>`),
        numbers([f(Math.acos(Math.min(1, score)) * 180 / Math.PI, 1) + "°", "angle between them"], [f(lq, 3), "length of q after projection"], [f(ld, 3), "length of d after projection"]),
        el("p", { className: "point" }, "Both vectors started with length 1. Projection onto fewer directions can only shorten them, so the cosine divides by the new lengths."),
        el("h3", {}, "The same angle, seen in 3D"),
        p("The first three of the k coordinates, with every vector scaled to length 1. Drag to rotate. The red line is the query, and the circled texts are its five closest."),
        canvas, legend())),
  ];
}
function resultList(results, shared, pick) {
  if (!results.length) return el("p", { className: "point" }, "No text matches.");
  return el("ol", { className: "results" }, results.map(({ j, score }, n) => {
    const d = DATA.docs[j], words = shared(j);
    const body = [el(pick ? "span" : "p", { className: "text", dir: direction(d.text) }, d.text),
      el("span", { className: "meta" }, el("span", {}, `${n + 1}. ${d.id}`), el("span", {}, d.topic), el("span", {}, f(score, 3)),
        words.length ? el("span", {}, "shares: ", word(words.join(", "))) : el("span", { className: "none" }, "shares no query word"))];
    return el("li", { className: pick && n === state.picked ? "on" : "" }, pick ? el("button", { type: "button", onclick: () => pick(n) }, body) : body);
  }));
}
const unit = a => { const length = Math.sqrt(dot(a, a)); return length > 1e-9 ? a.map(x => x / length) : a.map(() => 0); };

// Corner points of each marker shape (the circle is drawn separately).
const CORNERS = { square: [[-.85, -.85], [.85, -.85], [.85, .85], [-.85, .85]], triangle: [[0, -1.1], [1, .8], [-1, .8]], diamond: [[0, -1.2], [1.1, 0], [0, 1.2], [-1.1, 0]] };
const legend = () => html(`<div class="legend">${Object.entries(TOPICS).map(([name, t]) => `<span><svg viewBox="-1.25 -1.25 2.5 2.5" fill="${t.color}" aria-hidden="true">${t.shape === "circle" ? '<circle r="1"/>' : `<polygon points="${CORNERS[t.shape].join(" ")}"/>`}</svg>${name}</span>`).join("")}</div>`);

function startCloud(canvas) {
  const c = canvas.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let turn = .6, tilt = .35, drag = null, over = false, drawn = [];
  // Two rotation matrices: first about the vertical axis (turn), then the horizontal one (tilt).
  const rotate = ([x, y, z]) => {
    const x1 = Math.cos(turn) * x + Math.sin(turn) * z, z1 = -Math.sin(turn) * x + Math.cos(turn) * z;
    return [x1, Math.cos(tilt) * y - Math.sin(tilt) * z1, Math.sin(tilt) * y + Math.cos(tilt) * z1];
  };
  function frame() {
    if (activeCloud !== canvas || state.step !== 4) return;  // another step is open
    if (!canvas.isConnected) return requestAnimationFrame(frame);  // hidden while a search has no results
    const w = canvas.clientWidth, h = canvas.clientHeight, r = devicePixelRatio || 1, size = Math.min(w, h) * .46;
    if (canvas.width !== Math.round(w * r)) canvas.width = Math.round(w * r);
    if (canvas.height !== Math.round(h * r)) canvas.height = Math.round(h * r);
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
    const screen = a => { const [x, y, z] = rotate(a.concat(0, 0).slice(0, 3)); return [w / 2 + x * size, h / 2 - y * size, z]; };
    c.strokeStyle = "#d3e3d9"; c.lineWidth = 1; c.beginPath(); c.arc(w / 2, h / 2, size, 0, 7); c.stroke();
    c.fillStyle = "#4c6154"; c.font = "13px Vazirmatn, sans-serif";
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((axis, i) => {
      const [ax, ay] = screen(axis.map(x => -x)), [bx, by] = screen(axis);
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.fillText(i + 1, bx + 5, by - 5);
    });
    drawn = cloud.points.map((a, j) => { const [x, y, z] = screen(a); return { j, x, y, z }; }).sort((a, b) => a.z - b.z);
    for (const { j, x, y, z } of drawn) {
      const t = TOPICS[DATA.docs[j].topic], near = cloud.rank.has(j), s = near ? 7 : 4.5;
      c.globalAlpha = near || !cloud.query ? .95 : .28 + .2 * (z + 1); c.fillStyle = t.color; c.beginPath();
      if (t.shape === "circle") c.arc(x, y, s, 0, 7); else CORNERS[t.shape].forEach(([dx, dy]) => c.lineTo(x + dx * s, y + dy * s));
      c.closePath(); c.fill();
      if (near) { c.globalAlpha = 1; c.strokeStyle = "#c22f1c"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 11, 0, 7); c.stroke(); }
    }
    c.globalAlpha = 1;
    if (cloud.query) {
      const [x, y] = screen(cloud.query);
      c.strokeStyle = c.fillStyle = "#c22f1c"; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(x, y); c.stroke();
      c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
    }
    if (!still && !drag && !over) turn += .0015;
    requestAnimationFrame(frame);
  }
  canvas.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, turn, tilt }; canvas.setPointerCapture(e.pointerId); hideTip(); };
  canvas.onpointermove = e => {
    over = true;
    if (drag) { turn = drag.turn + (e.clientX - drag.x) / 150; tilt = drag.tilt + (e.clientY - drag.y) / 150; return; }
    const box = canvas.getBoundingClientRect(), far = a => Math.hypot(a.x - e.clientX + box.left, a.y - e.clientY + box.top);
    const best = drawn.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (far(best) > 14) return hideTip();
    const d = DATA.docs[best.j];
    showTip(e, `${d.id}, ${d.topic}: ${d.text.slice(0, 140)}`);
  };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
  canvas.onpointerleave = () => { over = false; hideTip(); };
  requestAnimationFrame(frame);
}

// ---------- Step 6: results ----------
const hits = (scores, g) => best(scores).filter(r => g.relevant.includes(DATA.docs[r.j].id)).length;
let scored = null;  // hits of every method on the 15 queries, worked out once
function resultsStep() {
  scored ??= DATA.gold.map(g => ({ raw: hits(rawScores(g.query), g), cleaned: hits(cleanedScores(g.query), g), k20: hits(lsaScores(g.query, 20), g), lsa: hits(lsaScores(g.query, DATA.k), g), best: Math.min(5, g.relevant.length) }));
  const sum = m => scored.reduce((t, r) => t + r[m], 0), g = DATA.gold[state.gold];
  const row = (name, m) => [name, sum(m), pct(sum(m) / 75, 1)];
  const line = y => [[0, y], [400, y]], cleaned = sum("cleaned") / 75, limit = sum("best") / 75;
  const judged = scores => el("ol", { className: "results" }, best(scores).map(({ j, score }, n) => {
    const d = DATA.docs[j], good = g.relevant.includes(d.id);
    return el("li", {}, el("p", { className: "text", dir: direction(d.text) }, d.text), el("div", { className: "meta" }, `${n + 1}. ${d.id}`, el("span", {}, f(score, 3)), good && el("span", { className: "hit" }, "✓ relevant")));
  }));
  return [
    el("h2", {}, "Does it work? 15 queries, labelled by hand"),
    el("p", { className: "lead" }, "Precision at 5 is the share of the first five results that are relevant."),
    el("div", { className: "cols even" },
      el("section", {},
        table(["Method", "Relevant, of 75", "Mean precision at 5"], [row("Keywords as typed", "raw"), row("Keywords after cleaning", "cleaned"), row("LSA, k = 20", "k20"), row(`LSA, k = ${DATA.k}`, "lsa"), row("Best possible", "best")], { on: 3 }),
        el("p", { className: "point" }, "Cleaning the text helped most. LSA added a small gain: two more relevant results. The best possible score is 50.7%, because 13 of the 15 queries have fewer than five relevant texts."),
        el("h3", {}, "How we chose k"),
        lineChart({ series: [{ points: DATA.curve, color: "#0f7a43" }, { points: line(cleaned), color: "#4c6154", dash: "5 4" }, { points: line(limit), color: "#4c6154", dash: "2 3" }], xmax: 400, ymax: .6, yticks: [0, .1, .2, .3, .4, .5, .6], yformat: t => pct(t), xlabel: "k, the number of concepts kept", height: 280, mark: [DATA.k, DATA.curve.find(c => c[0] === DATA.k)[1]],
          labels: [{ x: 398, y: limit + .015, text: "Best possible 50.7%", anchor: "end" }, { x: 398, y: cleaned - .045, text: "Cleaned keywords 33.3%", anchor: "end" }, { x: DATA.k, y: .39, text: "k = 150: 36.0%", anchor: "middle", strong: true }], tip: ([k, x]) => `k = ${k}: ${pct(x, 1)}` }),
        el("h3", {}, "What this does not show"),
        p("The same 15 queries were used to choose k, so the gain must be confirmed on new ones. At k = 20 and k = 150, every relevant text that LSA put in its top five also shares a cleaned word with its query.")),
      el("section", {},
        el("h3", {}, "Relevant results for each query"),
        table(["Query", "Cleaned keywords", `LSA, k = ${DATA.k}`, "Possible"], scored.map((r, i) => [DATA.gold[i].id, r.cleaned, r.lsa > r.cleaned ? el("b", {}, `${r.lsa} ▲`) : r.lsa < r.cleaned ? `${r.lsa} ▼` : r.lsa, r.best]), { on: state.gold, pick: i => { state.gold = i; refresh(); } }),
        el("p", { className: "small soft" }, "▲ LSA is better, ▼ worse. Click a query to see both lists below."))),
    el("div", { className: "controls" }, el("label", {}, "Query", (() => {
      const s = el("select", { id: "gold", onchange: () => { state.gold = s.selectedIndex; refresh(); } }, DATA.gold.map((x, i) => el("option", { selected: i === state.gold }, `${x.id} ${x.query}`)));
      return s;
    })())),
    el("div", { className: "cols even" },
      el("section", {}, el("h3", {}, "Cleaned keywords"), judged(cleanedScores(g.query))),
      el("section", {}, el("h3", {}, `LSA, k = ${DATA.k}`), judged(lsaScores(g.query, DATA.k)))),
  ];
}

// ---------- The page ----------
const STEPS = [["The idea", idea], ["The matrix", matrixStep], ["The SVD", svdStep], ["Choosing k", rankStep], ["Search", searchStep], ["Results", resultsStep]];

function refresh() {  // draw the open step again and keep the place on the page
  const y = scrollY, id = document.activeElement?.id;
  hideTip();
  $("main").replaceChildren(...STEPS[state.step][1](), el("div", { className: "next" },
    state.step > 0 && el("button", { type: "button", className: "back", onclick: () => show(state.step - 1) }, "Back: " + STEPS[state.step - 1][0]),
    state.step < STEPS.length - 1 && el("button", { type: "button", className: "go", onclick: () => show(state.step + 1) }, "Next: " + STEPS[state.step + 1][0])));
  scrollTo(0, y);
  if (id) $(id)?.focus({ preventScroll: true });
}
function show(step) {
  state.step = step;
  history.replaceState(null, "", "#" + (step + 1));
  $("tabs").replaceChildren(...STEPS.map(([name], i) => {
    const b = el("button", { type: "button", onclick: () => show(i) }, `${i + 1}. ${name}`);
    if (i === step) b.setAttribute("aria-current", "step");
    return b;
  }));
  refresh();
  $("tabs").scrollLeft = $("tabs").children[step].offsetLeft - 40;  // on a phone, bring the open tab into view
  if (scrollY > $("tabs").offsetTop) scrollTo(0, document.querySelector("header").offsetHeight);
}
const start = () => { const n = +location.hash.slice(1); show(n >= 1 && n <= STEPS.length ? n - 1 : 0); };

$("facts").append(...[["400", "texts, four topics"], [CLEAN.idf.size.toLocaleString("en"), "different words"], ["400", "rank of the matrix"], [String(DATA.k), "concepts kept"], ["36.0%", "precision at 5 (50.7% possible)"]]
  .map(([value, label]) => el("div", {}, el("dt", {}, label), el("dd", {}, value))));
onhashchange = start;
start();
