# Evaluation kit

Compares four ways of ranking candidates on a labelled set of 28 synthetic CVs and 4 real job posts
from the portal database (jobs 14, 2, 3, 16).

## Install
Unzip into `cv-matching/` (same level as `src/`) and **allow overwriting** these 5 files:
`src/skills.js`, `src/parseCv.js`, `src/parseJob.js`, `src/embeddings.js`, `data/skills.csv`.
No new npm packages are needed. The database is **not** used by the evaluation.

## Run
```
node eval/eval.js                    # embeddings if the model loads, otherwise lexical only
node eval/eval.js --no-embeddings    # lexical only
node eval/eval.js --verbose          # full ranking of every job
node eval/eval.js --labels eval/annotator2.csv
```
Results are also saved to `eval/results/results.json` and `eval/results/report.md`.

## Data
| File | Content |
|---|---|
| `jobs/`, `jobs.json` | the 4 job posts (HTML from `jobposts.jobSummary`) + position, education, location. Job 16 asks for a PhD in the database, set to `masters` here (data-entry oddity for a lawyer). |
| `cvs/` | 28 CVs, 7 per job: dev_*, dent_*, web_*, law_* |
| `ground_truth.csv` | relevance of every CV for every job (112 rows) |
| `cvs.csv` | what kind of test each CV is |

Each group of 7 contains: 2 strong matches (one written with synonyms instead of the usual keywords),
2 partial matches, 1 adjacent field, 1 keyword-stuffing CV (skills copied from the job, no real experience)
and 1 irrelevant CV that shares city and degree level with the job. Every CV is also a distractor for the other 3 jobs.
Two cross-field pairs are labelled 1 (web administrators vs. the developer job and the reverse).

Relevance scale: 3 = excellent fit, 2 = good fit (would interview), 1 = weak fit, 0 = not relevant.
"Relevant" in P@k, MRR and thresholds means 2 or 3.

## Second annotator (recommended for the thesis)
1. Give someone `annotator_template.csv`, the `cvs/` folder and `jobs/` (not `ground_truth.csv`).
2. They fill the `relevance` column (0-3).
3. `node eval/agreement.js eval/ground_truth.csv eval/annotator2.csv` prints agreement and weighted kappa.
4. Resolve disagreements of 2+ points, then use the agreed file with `--labels`.

## Known limitations (put them in the thesis)
- Small set (28 CVs, 4 jobs) and synthetic CVs written by one person: differences of a few points are not significant.
- The skills dictionary contains vocabulary of these 4 domains, so skills results are somewhat optimistic.
- CVs are plain text. Candidate job titles are not available, so the title part of the experience score is unused here.
- Numeric dates such as `03/2018 - 06/2021` are not parsed (month names and years are).
- Ties are resolved both ways (worst and best case) and averaged.
