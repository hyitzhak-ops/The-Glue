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

/** Status values treated as finished (Jira + common variants). */
const DONE_STATUS = new Set(
  [
    "done",
    "closed",
    "resolved",
    "cancelled",
    "canceled",
    "complete",
    "completed",
    "released",
    "obsolete",
    "duplicate",
    "won't do",
    "wont do",
    "won't fix",
    "wont fix",
  ].map((s) => s.toLowerCase())
);

function isDoneStatus(status: string): boolean {
  const s = status.trim().toLowerCase();
  if (!s) return false;
  return DONE_STATUS.has(s);
}

/** Jira "Status Category" (To Do / In Progress / Done) — only Done counts as finished. */
function isDoneCategory(category: string): boolean {
  return category.trim().toLowerCase() === "done";
}

const ISSUE_KEY_RE = /^[A-Z][A-Z0-9]*-\d+$/i;

export type JiraCsvOpenStats = {
  /** Rows with a valid issue key and a non-done status */
  nonDoneCount: number;
  /** True if we found a Status column and at least one data row */
  parsed: boolean;
};

/**
 * Counts non-done issues from a Jira "Export CSV" (Issue Navigator / board export).
 */
export function countOpenIssuesFromJiraCsv(csvText: string): JiraCsvOpenStats {
  const trimmed = csvText.trim();
  if (!trimmed) {
    return { nonDoneCount: 0, parsed: false };
  }
  const rows = parseCsv(trimmed);
  if (rows.length < 2) {
    return { nonDoneCount: 0, parsed: false };
  }
  const header = rows[0].map((h) => h.trim());
  const statusIdx = findColumnIndex(header, ["Status", "status"]);
  const categoryIdx = findColumnIndex(header, ["Status Category", "status category"]);
  const keyIdx = findColumnIndex(header, ["Issue key", "Key", "Issue Key"]);

  const useCategory = statusIdx < 0 && categoryIdx >= 0;
  if (statusIdx < 0 && !useCategory) {
    return { nonDoneCount: 0, parsed: false };
  }

  const idx = useCategory ? categoryIdx : statusIdx;
  let nonDoneCount = 0;
  let dataRows = 0;

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.length <= idx) continue;

    const raw = (row[idx] ?? "").trim();
    if (!raw) continue;

    if (keyIdx >= 0) {
      const key = (row[keyIdx] ?? "").trim();
      if (!ISSUE_KEY_RE.test(key)) continue;
    }

    dataRows++;
    if (useCategory) {
      if (!isDoneCategory(raw)) {
        nonDoneCount++;
      }
    } else if (!isDoneStatus(raw)) {
      nonDoneCount++;
    }
  }

  return {
    nonDoneCount,
    parsed: dataRows > 0,
  };
}
