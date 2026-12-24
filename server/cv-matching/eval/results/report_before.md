# Evaluation results

Generated 2026-10-23T20:46:20.355Z | CVs: 28 | jobs: 4 | embeddings: yes

## Method comparison (mean over jobs)

| Method | P@3 | P@5 | nDCG@10 | MRR | Spearman |
|---|---|---|---|---|---|
| TF-IDF keyword baseline | 0.667 | 0.65 | 0.889 | 1 | 0.647 |
| Skill match only | 0.667 | 0.55 | 0.616 | 0.563 | 0.585 |
| Embeddings only | 0.833 | 0.75 | 0.88 | 1 | 0.659 |
| Hybrid (lexical similarity) | 0.667 | 0.65 | 0.825 | 0.875 | 0.677 |
| Hybrid (embeddings) | 0.667 | 0.75 | 0.782 | 0.75 | 0.628 |

## Ablation (mean nDCG@10)

| Variant | nDCG@10 |
|---|---|
| Full model | 0.782 |
| without semantic | 0.715 |
| without skills | 0.857 |
| without experience | 0.785 |
| without education | 0.786 |
| without location | 0.78 |
| only semantic | 0.88 |
| only skills | 0.616 |
| only experience | 0.761 |
| only education | 0.548 |
| only location | 0.693 |

## Weight tuning, leave-one-job-out

Mean held-out nDCG@10: default 0.782 vs tuned 0.846.

## Suggested thresholds

Green >= 56 (precision 0.75, recall 0.75), yellow >= 51 (F1 0.811).
