# Sources and redistribution notes

Preserve the credits, licence links, upstream notices and changes below with distributed data. This collection is assembled for noncommercial study. Each source retains its own terms. Apply the relevant ShareAlike terms when sharing adapted material. No blanket software licence is granted over the corpus. Review source terms before any other use.

## Dakshina v1.0 • 223 texts and lexicon evidence

Brian Roark, Lawrence Wolf-Sonkin, Christo Kirov, Sabrina J. Mielke, Cibu Johny, Isin Demirsahin and Keith Hall (2020). [Processing South Asian Languages Written in the Latin Script: the Dakshina Dataset](https://aclanthology.org/2020.lrec-1.294/), LREC, pp. 2413–2423. [Google Research release](https://github.com/google-research-datasets/dakshina) · [archive](https://storage.googleapis.com/gresearch/dakshina/dakshina_dataset_v1.0.tar) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Credit [Urdu Wikipedia contributors](https://ur.wikipedia.org/) for underlying text and Dakshina annotators for human romanizations. Follow the release's third-party notices and provenance tables. The CSV locator refers to the distributed dataset sentence, not a verified Wikipedia permalink.

- 82 Urdu sentences from ur/native_script_wikipedia/ur.wiki-filt.train.text.shuf.txt.gz. Count from line 1 after decompression.
- 141 Roman Urdu sentences from ur/romanized/ur.romanized.rejoined.{dev,test}.roman.txt. Count from line 1. These source filenames have no role in Talash evaluation splits.
- ur/lexicons/ur.translit.sampled.train.tsv provides attested pairs. Project canonical tokens and translations are separate editorial decisions. Uncited project rules do not claim lexicon support.

## Universal Dependencies Urdu UDTB r2.15 • 118 Urdu news texts

Riyaz Ahmad Bhat and Daniel Zeman, contributors. [Release files and notices](https://github.com/UniversalDependencies/UD_Urdu-UDTB/tree/r2.15) · [treebank description](https://universaldependencies.org/treebanks/ur_udtb/index.html) · [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

The record is the one-based physical line in the specified CoNLL-U file. Remove only the annotation prefix `# text = `. Original underscores and publisher spellings are preserved in text. Use for noncommercial purposes.

## UCI • 59 Roman Urdu texts

Sharf, Z. (2017). [Roman Urdu Data Set](https://doi.org/10.24432/C58325), UCI Machine Learning Repository. [Publisher record](https://archive.ics.uci.edu/dataset/458/roman+urdu+data+set) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The record is the one-based CSV record counted with Python csv.reader, including the first record. Use the first field exactly, including surrounding spaces. Sentiment annotations and other columns are excluded. The texts vary in style and are not all comments.

## Changes and limitations

The selected text fields match the source strings. The project added IDs, topics, review notes, source metadata, normalized derivatives and numerical weights. No publisher endorsement is implied. Verification checks recorded strings, not factual accuracy or topic relevance.
