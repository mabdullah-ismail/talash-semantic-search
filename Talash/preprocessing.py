"""Talash. Run explicitly to rebuild. Import and load_index() never write files."""
from pathlib import Path
import csv
import json
import re
import unicodedata

import numpy as np
from scipy import sparse
from sklearn.feature_extraction.text import TfidfVectorizer

ROOT = Path(__file__).resolve().parent
STOP = set((ROOT/'stopwords.txt').read_text(encoding='utf8').split())
MAP = json.loads((ROOT/'spelling_variants.json').read_text(encoding='utf8'))
MAX_WORDS = max(len(k.split()) for k in MAP)
LETTERS = str.maketrans({'ي':'ی','ى':'ی','ك':'ک','ه':'ہ','ـ':'','\u200d':'','\u200c':' '})
TOKEN = re.compile(r'(?<!\w)-?\d+(?:[.,]\d+)+(?:[a-z]+)?|(?<!\w)-\d+|[^\W_]+')

def literal_tokens(text):
    """Minimal tokens for the keyword control. No mapping or stopword list."""
    text = unicodedata.normalize('NFKC', text).lower().translate(LETTERS)
    text = ''.join(str(unicodedata.decimal(c)) if c.isdecimal() else c
                   for c in text if unicodedata.category(c) != 'Mn')
    text = re.sub(r"(?<=[a-z])['’]s\b", '', text)
    text = re.sub(r"(?<=\w)['’](?=\w)", '', text)
    text = re.sub(r'(?<=[\u0620-\u06ff])ے(?=[\u0620-\u06ff])', 'ی', text)
    text = text.replace('اسوسی_ایشن','اسوسیایشن').replace('_',' ')
    return TOKEN.findall(text)

def clean(text):
    """Longest phrase first. One pass, with the same rules for documents and queries."""
    words = literal_tokens(text)
    out = []
    i = 0
    while i < len(words):
        for size in range(min(MAX_WORDS, len(words)-i), 0, -1):
            key = ' '.join(words[i:i+size])
            if key in MAP or size == 1:
                break
        # Roman "app" in address forms is a pronoun. Preserve mobile app.
        if key == 'app' and words[i+1:i+2] in (['kay'],['ki'],['ka'],['ke']):
            if not i or words[i-1] not in ('mobile','software','android'):
                key = 'aap'
        if key == 'ہوا':
            if len(words)==1 or words[i+1:i+2] in (['چلی'],['چلنے'],['چلتی']):
                out.append('hawa')
        elif key not in STOP:
            out.extend(MAP.get(key,key).split())
        i += size
    return ' '.join(out)

def read(name):
    with (ROOT/name).open(encoding='utf-8-sig',newline='') as h:
        return list(csv.DictReader(h))

def write(name,header,rows):
    with (ROOT/name).open('w',encoding='utf-8-sig',newline='') as h:
        writer=csv.writer(h)
        writer.writerow(header)
        writer.writerows(rows)

def fit(docs,min_df=1):
    v=TfidfVectorizer(tokenizer=str.split,token_pattern=None,lowercase=False,
                      norm='l2',smooth_idf=True,min_df=min_df)
    return v.fit_transform(docs).T.tocsc(),v

def query_vector(text,vectorizer):
    """Return sparse terms x 1. If nnz == 0, stop before ranking."""
    return vectorizer.transform([clean(text)]).T.tocsc()

def known_query(text,vectorizer):
    """Raise on an unrepresentable query so the caller can avoid arbitrary rankings."""
    q=query_vector(text,vectorizer)
    if not q.nnz:
        raise ValueError("No known terms. Please rephrase the query.")
    return q

def load_index():
    """Restore the saved feature order and IDF, without fitting on queries."""
    vocab=read('vocabulary.csv')
    names=[x['term'] for x in vocab]
    v=TfidfVectorizer(tokenizer=str.split,token_pattern=None,lowercase=False,
                      norm='l2',smooth_idf=True,vocabulary=dict(zip(names,range(len(names)))))
    v.idf_=np.array([float(row['idf']) for row in vocab])
    A=sparse.load_npz(ROOT/'tfidf_matrix.npz')
    records=read('Talash_400.csv')
    ids=[r['id'] for r in records]
    if any(int(row['row_0'])!=i for i,row in enumerate(vocab)) or any(
            int(row['matrix_column_0'])!=j for j,row in enumerate(records)):
        raise ValueError('Unexpected vocabulary or document order')
    if A.shape != (len(names),len(ids)):
        raise ValueError('Index and data have incompatible dimensions')
    return A,v,ids

def build():
    rows=read('Talash_400.csv')
    for j,row in enumerate(rows):
        row['clean_text']=clean(row['text'])
        row['matrix_column_0']=j
    docs=[r['clean_text'] for r in rows]
    ids=[r['id'] for r in rows]
    if not all(docs) or len(set(docs))!=len(rows) or len(set(ids))!=len(rows):
        raise ValueError('Empty or repeated document or ID')
    A,v=fit(docs)
    terms=v.get_feature_names_out()
    write('Talash_400.csv',rows[0].keys(),(r.values() for r in rows))
    write('vocabulary.csv',['row_0','term','df','idf'],zip(range(len(terms)),terms,A.getnnz(axis=1),v.idf_))
    sparse.save_npz(ROOT/'tfidf_matrix.npz',A)
    return A,v,ids

if __name__=='__main__':
    print('Loaded index',load_index()[0].shape)
