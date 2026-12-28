"""Create the slide 9 comparison plot from talash_summary.csv using Python 3."""
import csv
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parent
with (root / "talash_summary.csv").open(encoding="utf-8-sig", newline="") as f:
    scores = {r["method"]: 100 * float(r["mean_P_at_5"]) for r in csv.DictReader(f)}
methods = [("raw_keyword", "Raw keywords"), ("clean_keyword", "Cleaned keywords"),
           ("lsa_k20", "LSA k=20"), ("lsa_k150", "LSA k=150"), ("lsa_k200", "LSA k=200")]
parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="850" height="420" viewBox="0 0 850 420">',
         '<rect width="850" height="420" fill="#f5f8f7"/>',
         '<g font-family="Calibri,Arial,sans-serif" fill="#173447">',
         '<text x="28" y="39" font-size="25" font-weight="bold">Mean Precision at 5 (%)</text>']
for i, (key, label) in enumerate(methods):
    y = 68 + 65 * i
    value = scores[key]
    width = value * 13
    parts += [f'<text x="200" y="{y+24}" text-anchor="end" font-size="19">{escape(label)}</text>',
              f'<rect x="220" y="{y}" width="{width:.2f}" height="35" fill="#007e79"/>',
              f'<text x="{230+width:.2f}" y="{y+24}" font-size="19" font-weight="bold">{value:.1f}%</text>']
parts.append("</g></svg>")
(root / "talash_comparison.svg").write_text("\n".join(parts), encoding="utf-8")
