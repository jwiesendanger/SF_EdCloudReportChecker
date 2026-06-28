# Product Requirements Document
## SF Ed Cloud Report Checker

**Version:** 1.0  
**Date:** 2026-06-27  
**Author:** jwiesendanger@gmail.com  

---

## 1. Problem Statement

Reconciling Salesforce and Tableau CSV exports currently requires manual Excel work using `MATCH`, `VLOOKUP`, and `IF` formulas across two files that can contain up to 250,000 rows each. This process is time-consuming, error-prone, and not easily repeatable by others. The goal is to replace this workflow with a fast, simple web tool that performs the same reconciliation automatically.

---

## 2. Goals

- Automate bidirectional row matching between a Salesforce CSV and a Tableau CSV
- Surface non-matching rows clearly so they can be reviewed and exported
- Generate a random sample of 10 Contact IDs from the Salesforce file for spot-checking in Asana
- Be fast enough to handle files up to 250,000 rows without freezing the browser
- Be shareable via a public URL with no installation required for other users

---

## 3. Users

**Primary:** A single analyst who runs this reconciliation regularly.  
**Secondary:** Teammates who may need to run the same check — accessible via a shared GitHub Pages URL with no setup on their end.

---

## 4. Technical Architecture

### 4.1 Stack

| Layer | Choice | Rationale |
|---|---|---|
| UI | Single-file HTML + CSS + vanilla JS | No build tools, no dependencies, easy to host and maintain |
| CSV Parsing | [Papa Parse](https://www.papaparse.com/) via CDN | Battle-tested, handles large files, streaming support |
| Heavy processing | Web Worker | Keeps UI responsive during matching on large files |
| Hosting | GitHub Pages | Free, public URL, no server required, zero-config sharing |
| Repository | GitHub (`SF_EdCloudReportChecker`) | Version control + Pages deployment source |

### 4.2 File Structure

```
SF_EdCloudReportChecker/
├── index.html        ← entire app (HTML + CSS + JS inline)
├── README.md         ← usage instructions + GitHub Pages URL
└── worker.js         ← Web Worker for CSV parsing and matching logic
```

---

## 5. Functional Requirements

### 5.1 File Upload

- The UI presents two clearly labeled file input areas:
  - **File 1 — Salesforce Export** (CSV)
  - **File 2 — Tableau Export** (CSV)
- Both files must be selected before the user can proceed
- Accepted file type: `.csv` only; show an error if another file type is uploaded

### 5.2 Column Configuration

Below the file inputs, the user enters five column identifiers (letters, e.g. "A", "B") before running:

| Input Label | File | Description |
|---|---|---|
| Match ID Column | Salesforce | Column letter containing the 8-digit ID used for bidirectional reconciliation matching |
| Last Name Column | Salesforce | Column letter containing the last name |
| Export ID Column | Salesforce | Column letter containing the Contact ID to sample and export to Asana (distinct from the Match ID) |
| Match ID Column | Tableau | Column letter containing the 8-digit ID used for bidirectional reconciliation matching |
| Last Name Column | Tableau | Column letter containing the last name |

- Inputs accept a single letter (A–ZZ) — case-insensitive
- Column letters are converted to zero-based column indices internally (A=0, B=1, etc.)
- No defaults; user must enter values each session (columns vary per export)
- Inline validation: if a specified column doesn't exist in the parsed file, show a clear error

### 5.3 Run

- A single **"Go"** button triggers processing
- Button is disabled until both files are selected and all five column fields are filled
- While processing, show a progress indicator (e.g., "Processing… X rows loaded") — critical for large files
- Processing runs in a Web Worker so the page stays responsive

### 5.4 Matching Logic

All matching is **exact match only** (no fuzzy matching).

#### 5.4.1 ID Match (bidirectional)

- Find all IDs in the Salesforce file that are **not present** in the Tableau file
- Find all IDs in the Tableau file that are **not present** in the Salesforce file
- IDs are treated as strings (preserving leading zeros if any, though IDs are described as 8-digit numerical)

#### 5.4.2 Last Name Match (bidirectional)

For every ID that **does** exist in both files:
- Compare the last name in the Salesforce row against the last name in the Tableau row
- Flag any pair where the last names do not match exactly (case-insensitive comparison)

#### 5.4.3 Summary Counts

After processing, display a summary banner with:
- Total rows in Salesforce file
- Total rows in Tableau file
- IDs in Salesforce not in Tableau (count)
- IDs in Tableau not in Salesforce (count)
- IDs present in both but with mismatched last names (count)

### 5.5 Non-Match Output

Three separate result sections, each with its own heading, table, and export button:

| Section | Contents |
|---|---|
| **In Salesforce, not in Tableau** | Full rows from the Salesforce file for unmatched IDs, with original Salesforce headers |
| **In Tableau, not in Salesforce** | Full rows from the Tableau file for unmatched IDs, with original Tableau headers |
| **Last Name Mismatches** | Side-by-side: ID, Salesforce last name, Tableau last name |

Each table:
- Is rendered in the page and is selectable/copy-pasteable
- Has a **"Download as CSV"** button that exports that section's data as a `.csv` file
- If the result set is empty, displays a green "✓ All rows matched" message instead of a table
- Large result sets (> 1,000 rows) are paginated to prevent DOM performance issues

### 5.6 Random ID Sample

- After processing, display a separate section: **"10 Random Contact IDs (Salesforce)"**
- Selects 10 IDs at random from the **Export ID column** of the full Salesforce file (not filtered to matches/non-matches; uses the Export ID Column, which is distinct from the Match ID Column)
- IDs are displayed as a plain vertical list in a text area (user can select-all and copy into Asana)
- A **"Resample"** button generates a new random set of 10 without re-running the full process
- If the Salesforce file has fewer than 10 rows, display all available IDs

### 5.7 Error Handling

| Scenario | Behavior |
|---|---|
| Non-CSV file uploaded | Inline error: "Please upload a CSV file." |
| Column letter out of range for the file | Inline error: "Column [X] not found in [File]. That file has [N] columns." |
| Empty file | Inline error: "File appears to be empty." |
| File too large / browser out of memory | Error: "File may be too large for your browser. Try splitting it into smaller files." |
| Go clicked before both files selected | Button remains disabled |

---

## 6. UI / UX Design

### Layout (single scrollable page)

```
┌─────────────────────────────────────────────┐
│  SF Ed Cloud Report Checker                 │
│  ─────────────────────────────────────────  │
│  [ Salesforce CSV ▼ ]  [ Tableau CSV ▼ ]   │
│                                             │
│  SF Match ID: [  ]  SF Last Name: [  ]      │
│  SF Export ID: [  ]                         │
│  TB Match ID: [  ]  TB Last Name: [  ]      │
│                                             │
│              [ GO ]                         │
│  ─────────────────────────────────────────  │
│  Summary Banner                             │
│  ─────────────────────────────────────────  │
│  In Salesforce, not in Tableau    [↓ CSV]  │
│  In Tableau, not in Salesforce    [↓ CSV]  │
│  Last Name Mismatches             [↓ CSV]  │
│  ─────────────────────────────────────────  │
│  10 Random IDs   [Resample]                 │
│  [ text area with IDs ]                     │
└─────────────────────────────────────────────┘
```

- Clean, minimal styling — functional over decorative
- No login, no state persistence between sessions, no cookies
- Works in Chrome, Firefox, Safari, Edge (modern versions)
- Mobile-responsive is nice-to-have but not required

---

## 7. Performance Requirements

| File Size | Target Processing Time |
|---|---|
| ~1,500 rows | < 1 second |
| ~50,000 rows | < 5 seconds |
| ~250,000 rows | < 30 seconds |

- CSV parsing and matching runs in a **Web Worker** to prevent UI thread blocking
- Papa Parse streaming mode used for files > ~10MB
- Result tables for large non-match sets are paginated to keep rendering fast

---

## 8. Deployment

### GitHub Pages Setup (one-time, guided steps)

1. Create a public GitHub repository named `SF_EdCloudReportChecker`
2. Push `index.html`, `worker.js`, and `README.md` to the `main` branch
3. In the repository: **Settings → Pages → Source → Deploy from branch → main / root**
4. GitHub publishes the site at `https://<username>.github.io/SF_EdCloudReportChecker`
5. Share that URL with any teammates who need access

### Updates

Pushing changes to `main` automatically redeploys via GitHub Pages (typically within 1–2 minutes).

---

## 9. Code Quality Requirements

- All functions include JSDoc-style comments explaining purpose, parameters, and return values
- Major logic blocks (parsing, matching, export, sampling) are separated into clearly named functions
- `worker.js` is independently commented
- `README.md` includes: what the tool does, how to use it, column letter reference (A = first column, B = second, etc.), and the live GitHub Pages URL

---

## 10. Out of Scope

- Authentication / access control (GitHub Pages is public; any URL holder can use it)
- Saving or persisting results between sessions
- Fuzzy / approximate name matching
- Support for file formats other than CSV
- Editing or modifying source data
- Automated scheduling or email delivery of results
- Mobile-first design
