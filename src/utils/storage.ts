import { DashboardPreferences, WorkbookConfig } from '../types/portfolio';

const SELECTED_SHEET_KEY = 'ledgerview_selected_sheet_id_v1';
const WORKBOOK_CONFIG_PREFIX = 'ledgerview_wb_cfg_v1_';
const PREFERENCES_KEY = 'ledgerview_prefs_v1';

export const DEFAULT_PREFERENCES: DashboardPreferences = {
  costBasisMethod: 'WAC',
  deduplicateExact: true,
  autoRefreshMinutes: 5,
  compactNumbers: false,
  theme: 'light',
};

export function loadSelectedSpreadsheetId(): string | null {
  try {
    return localStorage.getItem(SELECTED_SHEET_KEY);
  } catch {
    return null;
  }
}

export function saveSelectedSpreadsheetId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(SELECTED_SHEET_KEY, id);
    } else {
      localStorage.removeItem(SELECTED_SHEET_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadWorkbookConfig(spreadsheetId: string): WorkbookConfig | null {
  try {
    const raw = localStorage.getItem(`${WORKBOOK_CONFIG_PREFIX}${spreadsheetId}`);
    if (!raw) return null;
    return JSON.parse(raw) as WorkbookConfig;
  } catch {
    return null;
  }
}

export function saveWorkbookConfig(config: WorkbookConfig): void {
  try {
    localStorage.setItem(
      `${WORKBOOK_CONFIG_PREFIX}${config.spreadsheetId}`,
      JSON.stringify(config)
    );
  } catch {
    // Ignore storage errors
  }
}

export function clearWorkbookConfig(spreadsheetId: string): void {
  try {
    localStorage.removeItem(`${WORKBOOK_CONFIG_PREFIX}${spreadsheetId}`);
  } catch {
    // Ignore storage errors
  }
}

export function loadPreferences(): DashboardPreferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...(JSON.parse(raw) as Partial<DashboardPreferences>) };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: DashboardPreferences): void {
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}
