# Service usage dashboard

A small operations dashboard for the 30 daily usage records across eight services.

## Deploy on Render

Create a Render web service from this repository using the included `render.yaml` blueprint. After deployment, replace this placeholder with the service URL:

**Live app:** `https://<your-render-service>.onrender.com`

On the free plan, the first load after the service has been idle can take about a minute while it wakes up.

## Run

Requires Node.js 18 or newer. From this directory, run:

```sh
npm start
```

Then open [http://localhost:3000](http://localhost:3000). To use another port, set the `PORT` environment variable before starting, for example `PORT=4000 npm start`.

Run the data cleanup test with `npm test`.

## API

`GET /api/usage` returns the cleaned daily records, service names, and available date range. Optional query parameters filter the records:

- `service=search`
- `from=2026-10-01`
- `to=2026-10-30`

For example: `/api/usage?service=search&from=2026-10-20&to=2026-10-30`.

## Dashboard numbers

- **Error rate:** total errors divided by total requests in the selected service and date range. It helps decide whether to investigate failed requests.
- **Recorded spend:** sum of valid daily costs in that selection. It helps decide where to focus cost review; the negative source cost is omitted.
- **Slowest p95:** the largest daily p95 latency in that selection, with its service and date. It helps decide which service to check for slowness. The table also shows each service’s largest observed daily p95.

The trend comparison is independent of the current filters: it compares per-service averages for October 24–30 (last 7 days) with October 1–7 (first 7 days). A service is “getting worse” when its request-weighted error rate **or** average daily p95 latency increases by more than 20%. The relative threshold keeps small changes from being flagged while surfacing meaningful deterioration.

## Data problems and handling

- `payments-api` on October 12 is duplicated exactly; the duplicate is dropped. Cleanup removes exact duplicate records only, so distinct values for the same service-day are retained.
- The October 19 row labeled `Payments-API` has 588,035 requests and 46 ms p95. Those values closely match the missing `web-gateway` daily record (October 18 and 20 are 346,739/43 ms and 583,390/45 ms), while the valid October 19 `payments-api` row is 95,398/183 ms. The anomalous row is relabeled `web-gateway` and the valid payments-api row is kept. This yields 240 records, 30 per service.
- Two rows have null p95 latency. They remain in the dataset and are excluded from latency calculations.
- `search` has a negative cost (−$130.28) on October 9. The record remains, but its cost is set to null and excluded from spend totals.

The input JSON is left unchanged; cleanup happens when the API loads the data.
