# Tell About This (Price of Everything): build log

An interactive atlas of the hidden economics behind everyday products: where the money goes, from raw material to the customer.

## 2026-12-24
- Repo was empty on GitHub. Cloned to `projects/tellaboutthis` on the `main` branch.
- Research done: see `RESEARCH_AND_PRODUCT_DECISIONS.md`.
- Key decisions:
  - Every figure carries one of four labels: Verified data, Calculated estimate, Illustrative scenario or Unavailable. Each also has a confidence level, a source and a date.
  - Static Astro site. Outside data is fetched at build time into dated snapshots. The dataset is checked against a schema, and the build fails if a number has no label or source.
  - 8 launch objects plus 6 category pages for products we don't cover yet.
  - The price simulator always shows a range labelled Illustrative.
