# calibration Specification

## Purpose
Calibration re-prices reviewed past jobs under a chosen profile version, measures and stores the gap with their actual cost and price, and suggests profile adjustments that the user may add to the profile draft.

## Requirements

### Requirement: Re-pricing past jobs
The engine SHALL re-price a set of past jobs under a company profile, deterministically. For each job it SHALL give the production cost by category (material, edge banding, machine time, hardware, fixed costs) and in total, and the net price, in the job's currency (cost × the market's explicit rate), with the market, channel and coefficient used. The market SHALL be the job's own when the profile still has it in the job's currency, else the first market in the job's currency; the channel SHALL be the job's own when it still exists, else the default channel. A job that cannot be priced SHALL be reported with its reason (invalid design, not manufacturable, no market in its currency) and left out of the comparisons.

#### Scenario: Same profile, no gap
- **WHEN** jobs whose actual cost and price were produced by the profile itself are re-priced under that profile
- **THEN** every computed cost and net equals the actual one and the mean absolute % error is 0

#### Scenario: Job in a currency without market
- **WHEN** a job in USD is re-priced under a profile whose markets are in CHF and EUR
- **THEN** the job is reported as "no market" and counts in no metric

### Requirement: Gap metrics and outliers
For computed and actual amounts of one measure (cost or price), the engine SHALL compute the number of jobs, the mean and median gap in money (gap = computed − actual), the bias (mean % gap), the median % gap, the mean absolute % error, the spread (sample standard deviation of the % gap) and the range. Jobs whose % gap lies outside Tukey's fences (1.5 interquartile ranges beyond the quartiles) SHALL be flagged as outliers when there are at least five jobs (fences at least 2 points from the quartiles).

#### Scenario: Known gaps
- **WHEN** four jobs with an actual cost of 100 are computed at 110, 90, 100 and 130
- **THEN** the mean gap is 7.5, the median gap 5, the bias +7.5 %, the mean absolute % error 12.5 % and the spread 17.1 %

#### Scenario: One job far from the others
- **WHEN** five jobs have % gaps of 0, +1, −1, +2 and +50 %
- **THEN** only the last one is flagged as an outlier

### Requirement: Stored calibration runs
Each calibration run SHALL be stored with its date, the profile used (published version number, or the draft with the version it is based on, and a snapshot of the profile), the engine version, the jobs as they were priced (design, actual amounts, tags, date, market, channel) and the per-job results. Runs SHALL never change once stored; the user MAY delete a run. The desktop app SHALL store runs in SQLite; the browser preview SHALL keep them in the browser.

#### Scenario: Run kept across restarts
- **WHEN** the user runs a calibration under published version 3 and restarts the app
- **THEN** the run is listed with its date, "v3", the engine version and its jobs, with the same results

#### Scenario: Runs are immutable
- **WHEN** the stored run is updated through the store
- **THEN** the update is refused and the run is unchanged

### Requirement: Calibration view
The Library SHALL offer a Calibration view when pricing is in the interface; while pricing is out of the interface (remove-pricing-ui), the view and its entries (Library top bar, command palette) SHALL NOT be offered, because calibration compares engine costs and prices with actual ones and suggests rate and price changes. It SHALL let the user choose the profile to run with (any published version, or the current draft when the engine accepts it) and run a calibration over the library's calibration set. For the chosen run, measure (cost or price) and filters (tag, date, cabinet type: open, doors, drawers, mixed), it SHALL show: the summary statistics; a per-job table (job, date, type, computed, actual, gap in money and in %) sortable by every column, with outliers flagged neutrally; a scatter of computed against actual with the y = x line; and the trend of the mean absolute % error and the bias across all runs under the same filters. The charts SHALL work in light and dark themes and have a table equivalent. With fewer than 5 jobs the view SHALL warn that the results are not reliable.

#### Scenario: First run
- **WHEN** the library has 15 reviewed synthetic jobs with an actual cost and price and the user runs a calibration under the published profile
- **THEN** the view shows 15 jobs, the statistics, the scatter and the table, and the run is listed with its date and version

#### Scenario: Few jobs
- **WHEN** a filter leaves 3 jobs
- **THEN** a note says that results from fewer than 5 jobs are not reliable

#### Scenario: Trend after a profile change
- **WHEN** the user runs again after publishing a calibrated version
- **THEN** the trend chart shows both runs, the second with a lower error

### Requirement: Suggested profile adjustments
From a run (and its filters) the application SHALL propose adjustments with a transparent method: one factor per cost category fitted by least squares on the relative residuals against the actual costs (at least 3 jobs; categories under 5 % of the cost keep factor 1; factors differing from 1 by less than 2 % are not proposed), and one factor per sales channel on the coefficient fitted on the actual prices given the selected cost factors. Each suggestion SHALL state the parameters it changes. The expected effect SHALL be measured by re-pricing the same jobs with the selected suggestions applied in memory and shown as before / after metrics. Nothing SHALL be applied automatically: the user selects suggestions and adds them to the profile draft (created from the latest published version when there is none); the published version SHALL never change. With fewer than 3 jobs no suggestion SHALL be made.

#### Scenario: Known change recovered
- **WHEN** the synthetic jobs' actual amounts come from a profile whose machine times are 25 % longer, material 10 % dearer and the pro coefficient 1.7 (with ± 2 % noise), and the calibration runs under the sample profile
- **THEN** the suggestions include machine time between × 1.15 and × 1.30, material between × 1.05 and × 1.15 and a pro coefficient between 1.65 and 1.75, and applying them brings the mean absolute % error of cost and price under 2.5 %

#### Scenario: Into the draft only
- **WHEN** the user adds the selected suggestions to the profile draft
- **THEN** the draft holds the changed values, the Company profile shows them as changes from the published version, and the published version is unchanged

#### Scenario: Too few jobs
- **WHEN** only 2 jobs have an actual cost
- **THEN** no cost suggestion is made and the view says why
