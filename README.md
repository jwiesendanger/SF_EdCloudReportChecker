# SF Ed Cloud Report Checker

A single-page web tool that reconciles a Salesforce CSV export against a Tableau CSV export — replacing manual Excel VLOOKUP / MATCH workflows.

**Live URL:** `https://<your-github-username>.github.io/SF_EdCloudReportChecker`
*(update this after deploying to GitHub Pages)*

---

## What it does

1. **Bidirectional ID matching** — finds rows whose 8-digit Match ID appears in one file but not the other.
2. **Last name comparison** — for every ID present in both files, flags rows where the last names differ.
3. **Summary counts** — shows totals and non-match counts at a glance.
4. **CSV export** — download any result section as a `.csv` file.
5. **Random ID sampling** — picks 10 random Contact IDs from the Salesforce file for spot-checking in Asana. Click "Resample" to get a fresh set without re-running.

---

## How to use

1. Open the tool URL in your browser (Chrome, Firefox, Safari, or Edge).
2. **Upload files** — choose your Salesforce CSV and your Tableau CSV.
3. **Enter column letters** — specify which column holds each piece of data (see reference below).
4. Click **GO**.
5. Review the summary banner and the three result tables.
6. Download any section as CSV or copy the random IDs into Asana.

---

## Column letter reference

Columns are identified by letter, the same way Excel labels them.

| Letter | Column index |
|--------|-------------|
| A      | 1st column  |
| B      | 2nd column  |
| C      | 3rd column  |
| …      | …           |
| Z      | 26th column |
| AA     | 27th column |
| AB     | 28th column |

Letters are **case-insensitive** — `a` and `A` are equivalent.

### Five fields you must fill in each session

| Field | File | Meaning |
|---|---|---|
| SF — Match ID Column | Salesforce | Column containing the 8-digit reconciliation ID |
| SF — Last Name Column | Salesforce | Column containing the contact's last name |
| SF — Export ID Column | Salesforce | Column containing the Contact ID used for Asana sampling |
| TB — Match ID Column | Tableau | Column containing the 8-digit reconciliation ID |
| TB — Last Name Column | Tableau | Column containing the contact's last name |

Column letters are not saved between sessions because they can vary per export.

---

## File structure

```
SF_EdCloudReportChecker/
├── index.html    ← entire app (HTML + CSS + JS)
├── worker.js     ← Web Worker: CSV matching logic
└── README.md     ← this file
```

---

## Deploying to GitHub Pages (one-time setup)

1. Create a **public** GitHub repository named `SF_EdCloudReportChecker`.
2. Push `index.html`, `worker.js`, and `README.md` to the `main` branch.
3. In the repository go to **Settings → Pages → Source → Deploy from branch → main / root**.
4. GitHub will publish the site at `https://<username>.github.io/SF_EdCloudReportChecker`.
5. Share that URL with any teammates — no installation needed on their end.

Pushing changes to `main` automatically redeploys (typically within 1–2 minutes).

---

## Performance notes

- Files up to ~250,000 rows are supported.
- CSV parsing runs on the main thread via Papa Parse; matching runs in a Web Worker to keep the page responsive.
- Result tables with more than 1,000 rows are paginated (200 rows per page).
- If the tool feels slow, try Chrome — it tends to have the fastest JS engine for large file operations.
