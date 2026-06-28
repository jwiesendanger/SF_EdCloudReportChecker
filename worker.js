/**
 * worker.js — Web Worker for SF Ed Cloud Report Checker
 *
 * Receives a message from the main thread with parsed CSV data and column indices,
 * runs bidirectional ID matching and last-name comparison, then posts results back.
 *
 * Message protocol (incoming):
 *   {
 *     sfRows:      string[][]   — all data rows from Salesforce CSV (excluding header)
 *     sfHeaders:   string[]     — header row from Salesforce CSV
 *     tbRows:      string[][]   — all data rows from Tableau CSV (excluding header)
 *     tbHeaders:   string[]     — header row from Tableau CSV
 *     sfMatchCol:  number       — 0-based index of SF Match ID column
 *     sfLastCol:   number       — 0-based index of SF Last Name column
 *     sfExportCol: number       — 0-based index of SF Export ID (Contact ID) column
 *     tbMatchCol:  number       — 0-based index of TB Match ID column
 *     tbLastCol:   number       — 0-based index of TB Last Name column
 *   }
 *
 * Message protocol (outgoing):
 *   {
 *     type:             'result' | 'error'
 *     sfTotal:          number       — total SF rows processed
 *     tbTotal:          number       — total TB rows processed
 *     sfNotInTb:        string[][]   — full SF rows whose Match ID is absent from TB
 *     tbNotInSf:        string[][]   — full TB rows whose Match ID is absent from SF
 *     lastNameMismatches: {id, sfName, tbName}[]  — IDs present in both with differing names
 *     sfExportIds:      string[]     — all Export ID values from the full SF file
 *     error?:           string       — populated when type === 'error'
 *   }
 */

self.onmessage = function (e) {
  try {
    const {
      sfRows,
      sfHeaders,
      tbRows,
      tbHeaders,
      sfMatchCol,
      sfLastCol,
      sfExportCol,
      tbMatchCol,
      tbLastCol,
    } = e.data;

    const results = runMatching({
      sfRows,
      sfHeaders,
      tbRows,
      tbHeaders,
      sfMatchCol,
      sfLastCol,
      sfExportCol,
      tbMatchCol,
      tbLastCol,
    });

    self.postMessage({ type: 'result', ...results });
  } catch (err) {
    self.postMessage({ type: 'error', error: err.message });
  }
};

/**
 * runMatching — core reconciliation function.
 *
 * @param {Object} params
 * @param {string[][]} params.sfRows
 * @param {string[]}   params.sfHeaders
 * @param {string[][]} params.tbRows
 * @param {string[]}   params.tbHeaders
 * @param {number}     params.sfMatchCol
 * @param {number}     params.sfLastCol
 * @param {number}     params.sfExportCol
 * @param {number}     params.tbMatchCol
 * @param {number}     params.tbLastCol
 * @returns {Object}   result payload (see message protocol above)
 */
function runMatching({
  sfRows,
  sfHeaders,
  tbRows,
  tbHeaders,
  sfMatchCol,
  sfLastCol,
  sfExportCol,
  tbMatchCol,
  tbLastCol,
}) {
  // --- Build lookup maps ---

  /**
   * sfMap: Match ID → { row: string[], lastName: string, exportId: string }
   * If duplicates exist, last one wins (consistent with VLOOKUP behavior).
   */
  const sfMap = new Map();
  for (const row of sfRows) {
    const id = (row[sfMatchCol] ?? '').trim();
    if (id === '') continue;
    sfMap.set(id, {
      row,
      lastName: (row[sfLastCol] ?? '').trim(),
      exportId: (row[sfExportCol] ?? '').trim(),
    });
  }

  /**
   * tbMap: Match ID → { row: string[], lastName: string }
   */
  const tbMap = new Map();
  for (const row of tbRows) {
    const id = (row[tbMatchCol] ?? '').trim();
    if (id === '') continue;
    tbMap.set(id, {
      row,
      lastName: (row[tbLastCol] ?? '').trim(),
    });
  }

  // --- Bidirectional ID matching ---

  /** Full SF rows whose Match ID does not appear in the TB file */
  const sfNotInTb = [];
  /** Full TB rows whose Match ID does not appear in the SF file */
  const tbNotInSf = [];
  /** IDs present in both files where last names differ (case-insensitive) */
  const lastNameMismatches = [];

  for (const [id, sfEntry] of sfMap) {
    if (!tbMap.has(id)) {
      sfNotInTb.push(sfEntry.row);
    } else {
      // ID exists in both — compare last names
      const tbEntry = tbMap.get(id);
      if (sfEntry.lastName.toLowerCase() !== tbEntry.lastName.toLowerCase()) {
        lastNameMismatches.push({
          id,
          sfName: sfEntry.lastName,
          tbName: tbEntry.lastName,
        });
      }
    }
  }

  for (const [id, tbEntry] of tbMap) {
    if (!sfMap.has(id)) {
      tbNotInSf.push(tbEntry.row);
    }
  }

  // --- Collect all Export IDs from the full SF file ---
  const sfExportIds = [];
  for (const row of sfRows) {
    const exportId = (row[sfExportCol] ?? '').trim();
    if (exportId !== '') sfExportIds.push(exportId);
  }

  return {
    sfTotal: sfRows.length,
    tbTotal: tbRows.length,
    sfNotInTb,
    tbNotInSf,
    lastNameMismatches,
    sfExportIds,
  };
}
