import { DriveSpreadsheetFile, SheetTabMeta, SheetTabRawData } from '../types/portfolio';

export class SheetsApiError extends Error {
  status: number;
  isOfficeFile: boolean;
  constructor(message: string, status: number, isOfficeFile = false) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
    this.isOfficeFile = isOfficeFile;
  }
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Match full Google Sheets URL
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];

  // Match raw spreadsheet ID (typically 25-60 chars of alphanumerics, - and _)
  if (/^[a-zA-Z0-9-_]{15,100}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

async function apiFetch(url: string, accessToken: string): Promise<Response> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    let message = `Google API request failed (${res.status}).`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // Keep default message
    }
    const isOfficeFile = /must not be an office file|not supported for this document/i.test(
      message
    );
    if (isOfficeFile) {
      message =
        'This file is still in Excel (.xlsx) format in Google Drive. Open it in Google Sheets, click File → Save as Google Sheets, then connect the new Google Sheet.';
    }
    throw new SheetsApiError(message, res.status, isOfficeFile);
  }

  return res;
}

/**
 * Lists the user's Google Sheets workbooks using drive.metadata.readonly.
 */
export async function listUserSpreadsheets(
  accessToken: string,
  searchQuery?: string
): Promise<DriveSpreadsheetFile[]> {
  const queryParts = [
    "mimeType = 'application/vnd.google-apps.spreadsheet'",
    'trashed = false',
  ];
  if (searchQuery && searchQuery.trim()) {
    const escaped = searchQuery.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    queryParts.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: queryParts.join(' and '),
    pageSize: '40',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,modifiedTime,webViewLink)',
  });

  const res = await apiFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

/**
 * Fetches spreadsheet title and metadata for all tabs, then reads every tab's values in read-only mode.
 */
export async function fetchWorkbookSnapshot(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  title: string;
  tabs: SheetTabRawData[];
  syncedAt: string;
}> {
  const metaParams = new URLSearchParams({
    fields: 'properties.title,sheets(properties(sheetId,title,index,hidden,gridProperties(rowCount,columnCount)))',
  });

  const metaRes = await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?${metaParams.toString()}`,
    accessToken
  );
  const metaData = await metaRes.json();
  const title: string = metaData?.properties?.title || 'Untitled Spreadsheet';

  const sheetMetas: SheetTabMeta[] = (metaData?.sheets || []).map((s: any) => ({
    sheetId: s.properties?.sheetId ?? 0,
    title: s.properties?.title || 'Sheet',
    index: s.properties?.index ?? 0,
    hidden: Boolean(s.properties?.hidden),
    rowCount: s.properties?.gridProperties?.rowCount ?? 0,
    columnCount: s.properties?.gridProperties?.columnCount ?? 0,
  }));

  if (sheetMetas.length === 0) {
    return { title, tabs: [], syncedAt: new Date().toISOString() };
  }

  // Filter out completely empty grids (and skip hidden tabs only if we already have plenty? Better to include non-empty ones so user can inspect all!)
  const tabsToRead = sheetMetas.filter((m) => m.rowCount > 0 && m.columnCount > 0);
  if (tabsToRead.length === 0) {
    return { title, tabs: [], syncedAt: new Date().toISOString() };
  }

  // Batch fetch values using FORMATTED_VALUE so dates, currency symbols, and GOOGLEFINANCE values stay faithful.
  // Cap columns at AZ (52 cols) and rows at 10000 per sheet to stay responsive on large workbooks.
  const valueParams = new URLSearchParams();
  valueParams.set('valueRenderOption', 'FORMATTED_VALUE');
  valueParams.set('dateTimeRenderOption', 'FORMATTED_STRING');
  valueParams.set('majorDimension', 'ROWS');

  const queryRanges = tabsToRead.map((m) => {
    const escapedTitle = m.title.replace(/'/g, "''");
    const maxRow = Math.min(Math.max(m.rowCount, 1), 10000);
    return `ranges=${encodeURIComponent(`'${escapedTitle}'!A1:AZ${maxRow}`)}`;
  });

  const batchUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchGet?${valueParams.toString()}&${queryRanges.join('&')}`;

  const valuesRes = await apiFetch(batchUrl, accessToken);
  const valuesData = await valuesRes.json();
  const valueRanges: Array<{ range?: string; values?: string[][] }> =
    valuesData?.valueRanges || [];

  const tabs: SheetTabRawData[] = tabsToRead.map((meta, idx) => {
    const rawValues = valueRanges[idx]?.values || [];
    return {
      meta,
      values: rawValues.map((row) =>
        Array.isArray(row) ? row.map((cell) => (cell == null ? '' : String(cell))) : []
      ),
    };
  });

  return {
    title,
    tabs,
    syncedAt: new Date().toISOString(),
  };
}
