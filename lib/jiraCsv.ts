/**
 * Minimal RFC 4180-style CSV parse (quoted fields, commas, newlines in quotes).
 */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || (c === "\r" && text[i + 1] === "\n")) {
      row.push(field);
      field = "";
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      if (c === "\r") i++;
    } else if (c === "\r") {
      row.push(field);
      field = "";
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
    } else {
      field += c;
    }
  }
  row.push(field);
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function normalizeHeader(h: string): string {
  return h.trim().replace(/^\ufeff/, "").toLowerCase();
}

function findColumnIndex(headers: string[], names: string[]): number {
  const norm = headers.map(normalizeHeader);
  for (const name of names) {
    const n = name.toLowerCase().trim();
    const i = norm.indexOf(n);
    if (i >= 0) return i;
  }
  return -1;
}

const ISSUE_KEY_RE = /^[A-Z][A-Z0-9]*-\d+$/i;

export type JiraCsvIssueStats = {
  /** All issue rows in the export (every status: Done, In Progress, Blocked, etc.) */
  issueCount: number;
  /** True if we found a Status (or Status Category) column and at least one data row */
  parsed: boolean;
};

/**
 * Counts all issues from a Jira "Export CSV" (Issue Navigator / board export).
 * Includes Done / Closed / etc. — full sprint picture for KPIs and analysis.
 */
export function countIssuesFromJiraCsv(csvText: string): JiraCsvIssueStats {
  const trimmed = csvText.trim();
  if (!trimmed) {
    return { issueCount: 0, parsed: false };
  }
  const rows = parseCsv(trimmed);
  if (rows.length < 2) {
    return { issueCount: 0, parsed: false };
  }
  const header = rows[0].map((h) => h.trim());
  const statusIdx = findColumnIndex(header, ["Status", "status"]);
  const categoryIdx = findColumnIndex(header, ["Status Category", "status category"]);
  const keyIdx = findColumnIndex(header, ["Issue key", "Key", "Issue Key"]);

  const useCategory = statusIdx < 0 && categoryIdx >= 0;
  if (statusIdx < 0 && !useCategory) {
    return { issueCount: 0, parsed: false };
  }

  const idx = useCategory ? categoryIdx : statusIdx;
  let issueCount = 0;

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.length <= idx) continue;

    const raw = (row[idx] ?? "").trim();
    if (!raw) continue;

    if (keyIdx >= 0) {
      const key = (row[keyIdx] ?? "").trim();
      if (!ISSUE_KEY_RE.test(key)) continue;
    }

    issueCount++;
  }

  return {
    issueCount,
    parsed: issueCount > 0,
  };
}
