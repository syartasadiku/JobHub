# Evaluation results

Generated 2026-10-26T21:08:34.717Z | CVs: 28 | jobs: 4 | embeddings: yes

## Method comparison (mean over jobs)

| Method | P@3 | P@5 | nDCG@10 | MRR | Spearman |
|---|---|---|---|---|---|
| TF-IDF keyword baseline | 0.667 | 0.65 | 0.889 | 1 | 0.647 |
| Skill match only | 0.708 | 0.6 | 0.787 | 1 | 0.622 |
| Embeddings only | 0.833 | 0.75 | 0.88 | 1 | 0.659 |
| Hybrid (lexical similarity) | 0.833 | 0.7 | 0.908 | 1 | 0.712 |
| Hybrid (embeddings) | 1 | 0.8 | 0.935 | 1 | 0.692 |

## Ablation (mean nDCG@10)

| Variant | nDCG@10 |
|---|---|
| all components (default weights) | 0.935 |
| without semantic | 0.861 |
| without skills | 0.955 |
| without experience | 0.94 |
| without education | 0.94 |
| without location | 0.935 |
| semantic only | 0.905 |
| skills only | 0.787 |
| experience only | 0.916 |
| education only | 0.548 |
| location only | 0.693 |

## Weight tuning, leave-one-job-out

Mean held-out nDCG@10: default 0.936 vs tuned 0.956.

## Suggested thresholds

Green >= 48 (precision 0.8, recall 1), yellow >= 51 (F1 0.909).
