## MODIFIED Requirements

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
