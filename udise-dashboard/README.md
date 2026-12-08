# UDISE+ Dashboard: Uttar Pradesh and neighbouring states

A static dashboard (no server, no build step) for Uttar Pradesh, Madhya Pradesh, Bihar, Jharkhand, Chhattisgarh, Rajasthan and India, using UDISE+ data for 2022-23, 2023-24, 2024-25 and 2025-26.

## Pages
- **Home**: state cards and an "indicators at a glance" table. Each cell is coloured by whether the state is better or behind India. Click any card or number to drill down.
- **Explore**: pick an indicator, then drill down. All states → one state → four-year trend → by level / class group → boys vs girls → by school management, wherever the reports print that split.
- **Compare**: pick any two or more states (for example UP and MP, or UP and Rajasthan), an indicator, a level, gender and management. You get trend, year, level, boys/girls and management charts plus a table. "Copy link" shares the exact view.
- **About & Sources**: the source, the caveats, the drill-down available for each indicator, and a CSV download of all values.

## Data
- `data/udise.json` holds about 10,000 values for 35 indicators. They are taken from the UDISE+ national reports (10+2 structure and NEP 5+3+3+4 structure), Department of School Education and Literacy, Ministry of Education.
- Values are as printed. 1,652 internal consistency checks passed, for example boys + girls = total, levels add up to the total, management adds up to all management, and the same totals match across tables.
- `data/udise_values.csv` has the same values in flat form.

## What the reports do not print
- Single-class values (Class 1, 2, 3 …). The deepest class detail is the level or NEP stage, for example Primary 1–5, Secondary 9–10, or Middle 6–8.
- Rates (GER, NER, dropout, transition, retention, promotion) by school management.
- District-level values.

## Run locally
Open a terminal in this folder and run `python -m http.server`, then open http://localhost:8000. Opening `index.html` directly from disk will not load the data.

## Publish with GitHub Pages
In the repository, go to Settings → Pages. Under "Build and deployment", choose "Deploy from a branch", then the branch and the `/ (root)` folder. The dashboard will be at `https://<user>.github.io/<repo>/udise-dashboard/`.

Chart.js and chartjs-plugin-datalabels (MIT licence) are bundled in `lib/`, so the dashboard also works where CDNs are blocked.
