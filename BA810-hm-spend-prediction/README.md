# Predicting Next-30-Day Customer Spend at H&M

**Who will spend next month, and how much?**

---

## Objective

For every H&M customer who bought in the past year, we predict total spend over the next 30 days (zero if they buy nothing). CRM teams can use the ranking to decide who gets an offer, finance to forecast revenue, and retention teams to spot customers who are slipping.

The benchmark is a simple rule of thumb: *a customer will spend next month what they spent last month*.

**Why it is hard:** 78% of active customers spend nothing in a 30-day window, while the top 10% of spenders account for 81% of revenue.

![Revenue concentration, share of customers who buy nothing, and monthly buying rate](images/why-it-matters.png)

## Key results

Measured on a held-out test month (49,282 customers):

- The 10% of customers the model ranks highest bring in **44.8% of next-month revenue**, against 31.1% for the rule of thumb and 10% for a random pick.
- Test RMSE is **18% lower** than the rule of thumb (0.0997 vs 0.1220).
- The final model is **LightGBM with a Tweedie loss**, but tuned Random Forest and XGBoost are effectively tied with it.
- Predicting an individual's exact spend is still hard: test R² is **0.20**. The model is more useful for ranking customers than for forecasting each one.

![Share of test-month revenue captured by the top 10% of customers, by model](images/revenue-capture.png)

## Repository contents

```
.
├── README.md
├── BA810-B1-05-HM-Spend-Prediction.ipynb   # Final notebook: code, outputs, conclusions
└── images/                                 # Notebook charts and selected slides
```

## Approach

![Project workflow from data preparation to test-set evaluation](images/approach.png)

1. **Sample and snapshots.** We kept the full histories of a random 5% of customers (68,599) and scored each active customer at six monthly cutoffs, giving 294,642 snapshots. Features use only purchases up to the cutoff; the target is the 30 days after it.
2. **Features.** 387 features describe recency, frequency and spend overall and by department, garment group, channel and month, plus timing habits, purchase gaps, discounts and product variety.
3. **Time-based split.** Five cutoffs (Mar–Jul 2020) are used for training and the last (23 Aug 2020) for testing. Cross-validation is grouped by customer.
4. **Feature selection.** A correlation filter cut 378 numeric features to 194. We kept the 126 chosen by at least two of four methods: SelectKBest, Lasso, LightGBM importance and RFECV.
5. **Modeling.** We compared 13 models and baselines, then tuned six with random, halving or Bayesian search. The final model was chosen on cross-validation RMSE, not test error.

**How the snapshots and time-based split work**

![Customer sampling, six monthly cutoffs and the train/test split](images/snapshots.png)

**What the features describe**

![Features grouped by who the customer is, what they buy and how they shop](images/features.png)

## Results

### Test set

| Model | MAE | RMSE | R² | Revenue captured by top 10% |
|---|---:|---:|---:|---:|
| **LightGBM (Tweedie), chosen** | 0.0428 | **0.0997** | **0.201** | **44.8%** |
| Random Forest | 0.0430 | 0.0998 | 0.200 | 44.7% |
| XGBoost | 0.0436 | 0.1002 | 0.194 | 44.6% |
| Lasso (log target) | 0.0348 | 0.1074 | 0.073 | 42.8% |
| Ridge (log target) | **0.0347** | 0.1075 | 0.072 | 42.8% |
| SVR (5,000-row sample) | 0.0374 | 0.1097 | 0.034 | 40.5% |
| Training mean | 0.0523 | 0.1116 | 0.000 | n/a |
| Rule of thumb (last 30 days) | 0.0458 | 0.1220 | −0.195 | 31.1% |

The log-target models have the lowest MAE because they fit typical customers well, but they miss big spenders, which raises RMSE.

![Predicted vs actual spend, calibration by decile, and revenue capture curve](images/test-evaluation.png)

The middle chart shows that the model under-predicts its top decile (about 0.12 predicted vs 0.15 actual), so a revenue forecast built on raw predictions would run low.

**Is the gain real?** Across 30 bootstrap refits, LightGBM beat the rule of thumb every time. LightGBM and XGBoost were indistinguishable (p = 0.62). The bootstrap covers variation in the training sample, not in the test month.

### What drives next-month spend

- **For the final model, total spend over the past 12 months matters most** by a wide margin, followed by lifetime items bought (permutation importance, below).
- **In a simple linear model, recent visits stand out.** Visits in the last 180 days have the largest coefficient, and variety (colours, departments, days of the week) also adds to spend.
- **Channel adds little.** Online share is not significant at the 5% level once purchase history is included.

![Permutation importance by feature and by feature family](images/permutation-importance.png)

### Extensions

- **Two-part model** (chance of buying × spend if they buy): slightly worse than the single model on every metric (RMSE 0.1000 vs 0.0997).
- **Cost-based targeting:** if an offer costs 1 and missing a buyer costs 5, lowering the cut-off from 0.50 to 0.17 cuts expected campaign cost by 35%. These costs are illustrative, not H&M figures.

<details>
<summary><b>Cross-validation comparison of all 13 models, before tuning</b></summary>

![Cross-validated RMSE and MAE for all 13 models](images/cv-model-comparison.png)

</details>

## How to run

1. Download the [notebook](BA810-B1-05-HM-Spend-Prediction.ipynb) and open it in Google Colab.
2. Download the three CSV files from [Kaggle](https://www.kaggle.com/competitions/h-and-m-personalized-fashion-recommendations/data) (you need to accept the competition rules) and place them in the working directory. Skip the `gdown` lines in the Section 3 load cell.
3. Choose **Runtime → Run all**.

The tuning searches are slow (the Random Forest search alone took about 35 minutes), and the free Colab runtime disconnected before they finished. We used Colab Enterprise. For a quicker run, lower `SAMPLE_FRAC`, `MODEL_N` and `N_ITER` in the configuration cell.

```bash
pip install pandas numpy scipy matplotlib seaborn "scikit-learn>=1.5" scikit-optimize lightgbm xgboost statsmodels gdown
```

## Limitations

- **One unusual test month.** August 2020 falls in the COVID-19 period, so results in a normal season may differ.
- **Sampled data.** We used 5% of customers, and a 40,000-row training subsample for model comparison and tuning.
- **Cross-validation mixes months.** Its scores may be slightly optimistic; the later test month is the fairer estimate.
- **Customer profile fields are a single snapshot** taken at the end of the data, so a few may reflect changes after a cutoff.
- **Prediction is not uplift.** The model says who is likely to spend, not who will respond to an offer. The next step is a pilot campaign with a control group.

## Data

[H&M Personalized Fashion Recommendations](https://www.kaggle.com/competitions/h-and-m-personalized-fashion-recommendations) (Kaggle, 2022): real online and in-store purchases from 20 Sep 2018 to 22 Sep 2020. The data is not included in this repository.

| Table | Rows | Columns |
|---|---:|---:|
| `transactions_train.csv` | 31,788,324 | 5 |
| `customers.csv` | 1,371,980 | 7 |
| `articles.csv` | 105,542 | 25 |

H&M rescaled the prices, so spend and error figures are not in a currency.

## Team

BA810 Supervised Machine Learning, Boston University Questrom School of Business, Team B1-05.

- Aashna Soni
- Saleha Hassan Alvi
- Ricardo Huang
- Vicky Ye

## GenAI disclosure

We used Claude (Anthropic) to help draft and structure code and text in the notebook. The team checked the outputs and is responsible for the analysis and conclusions.
