# Evaluation results

Generated 2026-10-27T22:55:48.668Z | CVs: 74 | jobs: 7 | embeddings: yes

## Method comparison (mean over jobs)

| Method | P@3 | P@5 | nDCG@10 | MRR | Spearman |
|---|---|---|---|---|---|
| TF-IDF keyword baseline | 0.524 | 0.429 | 0.692 | 0.786 | 0.51 |
| Skill match only | 0.548 | 0.5 | 0.574 | 0.756 | 0.458 |
| Embeddings only | 0.429 | 0.429 | 0.545 | 0.573 | 0.446 |
| Hybrid (lexical similarity) | 0.619 | 0.571 | 0.622 | 0.857 | 0.457 |
| Hybrid (embeddings) | 0.619 | 0.486 | 0.639 | 0.893 | 0.459 |

## Ablation (mean nDCG@10)

| Variant | nDCG@10 |
|---|---|
| all components (default weights) | 0.639 |
| without semantic | 0.578 |
| without skills | 0.572 |
| without experience | 0.638 |
| without education | 0.612 |
| without location | 0.638 |
| semantic only | 0.553 |
| skills only | 0.574 |
| experience only | 0.534 |
| education only | 0.455 |
| location only | 0.5 |

## Weight tuning, leave-one-job-out

Mean held-out nDCG@10: default 0.638 vs tuned 0.598.

## Suggested thresholds

Green >= 86 (precision 0.818, recall 0.243), yellow >= 73 (F1 0.563).
