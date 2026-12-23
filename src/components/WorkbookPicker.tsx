import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Search, Link2, RefreshCw, AlertCircle, X, Download, Sun, Moon } from 'lucide-react';
import { DriveSpreadsheetFile, ThemeMode } from '../types/portfolio';
import { extractSpreadsheetId, listUserSpreadsheets, SheetsApiError } from '../services/googleSheets';
import { formatRelativeDate } from '../utils/formatters';
import { downloadSampleWorkbookXlsx } from '../utils/sampleWorkbook';

interface WorkbookPickerProps {
  accessToken: string;
  userEmail: string | null;
  onSelect: (spreadsheetId: string) => void;
  onUnauthorized: () => void;
  onClose?: () => void;
  onSignOut?: () => void;
  isModal?: boolean;
  currentSpreadsheetId?: string | null;
  theme?: ThemeMode;
  onThemeChange?: (mode: ThemeMode) => void;
}

export function WorkbookPicker({
  accessToken,
  userEmail,
  onSelect,
  onUnauthorized,
  onClose,
  onSignOut,
  isModal = false,
  currentSpreadsheetId,
  theme = 'light',
  onThemeChange,
}: WorkbookPickerProps) {
  const [files, setFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  const loadFiles = async (query = '') => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await listUserSpreadsheets(accessToken, query);
      setFiles(list);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Could not list spreadsheets from Google Drive.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFiles('');
  }, [accessToken]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadFiles(search);
  };

  const handleUrlConnect = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    const id = extractSpreadsheetId(urlInput);
    if (!id) {
      setUrlError('Paste a valid Google Sheets URL or spreadsheet ID.');
      return;
    }
    onSelect(id);
  };

  const filteredFiles = search.trim()
    ? files.filter((f) => f.name.toLowerCase().includes(search.trim().toLowerCase()))
    : files;

  const content = (
    <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#0F172A] dark:text-slate-100">
            Select your portfolio workbook
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Choose an existing Google Sheet{userEmail ? ` from ${userEmail}` : ''} or paste a spreadsheet URL.
          </p>
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workbook picker"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Paste URL directly */}
      <form onSubmit={handleUrlConnect} className="px-6 py-4 bg-slate-50/70 dark:bg-[#0B1120]/60 border-b border-slate-200 dark:border-slate-800">
        <label htmlFor="sheet-url-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
          Connect by Google Sheets URL or ID
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="sheet-url-input"
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (urlError) setUrlError(null);
              }}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full h-10 pl-9 pr-3 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] dark:focus:border-sky-500"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-4 bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
          >
            Inspect workbook
          </button>
        </div>
        {urlError && (
          <p className="text-xs text-[#DC2626] dark:text-red-400 mt-1.5">{urlError}</p>
        )}
      </form>

      {/* Drive Spreadsheet Browser */}
      <div className="px-6 py-4">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter spreadsheets in Google Drive..."
              className="w-full h-9 pl-9 pr-3 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] dark:focus:border-sky-500"
            />
          </div>
          <button
            type="button"
            onClick={() => loadFiles(search)}
            disabled={isLoading}
            className="h-9 px-3 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </form>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between gap-4 animate-pulse">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-800" />
                    <div className="space-y-1.5 flex-1">
                      <div className="h-3.5 w-2/3 bg-slate-100 dark:bg-slate-800 rounded" />
                      <div className="h-3 w-1/3 bg-slate-100 dark:bg-slate-800 rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="p-6 text-center space-y-2">
              <AlertCircle className="w-5 h-5 text-[#DC2626] dark:text-red-400 mx-auto" />
              <p className="text-sm text-[#DC2626] dark:text-red-400">{error}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You can also paste the workbook URL directly in the field above.
              </p>
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="p-8 text-center">
              <FileSpreadsheet className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">No spreadsheets found</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {search.trim()
                  ? 'Try another search term or paste the sheet URL directly above.'
                  : 'Create or share a Google Sheet in your Drive, or paste its URL above.'}
              </p>
            </div>
          ) : (
            filteredFiles.map((file) => {
              const isCurrent = file.id === currentSpreadsheetId;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onSelect(file.id)}
                  className="w-full px-4 py-3 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors focus-visible:outline-none focus-visible:bg-slate-50 dark:focus-visible:bg-slate-800"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileSpreadsheet className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#0F172A] dark:text-slate-100 truncate">
                        {file.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        Modified {formatRelativeDate(file.modifiedTime)}
                        {isCurrent ? ' · Currently connected' : ''}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#1E3A5F] dark:text-sky-400 whitespace-nowrap shrink-0">
                    {isCurrent ? 'Reload' : 'Select'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="px-6 py-3.5 bg-slate-50/70 dark:bg-[#0B1120]/60 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={downloadSampleWorkbookXlsx}
            className="inline-flex items-center gap-1.5 font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download sample workbook (.xlsx)
          </button>
          <span className="text-slate-400 dark:text-slate-600 hidden sm:inline">·</span>
          <span className="text-slate-500 dark:text-slate-400 hidden sm:inline truncate">
            Upload → File → Save as Google Sheets (activates live formulas)
          </span>
        </div>
        {!isModal && onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Sign out
          </button>
        )}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
        {content}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] flex flex-col">
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-7 h-7 rounded-md bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] flex items-center justify-center text-xs font-semibold">
              LV
            </span>
            <span className="text-base font-semibold tracking-tight text-[#0F172A] dark:text-slate-100">
              LedgerView
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {onThemeChange && (
              <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-transparent dark:border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => onThemeChange('light')}
                  aria-label="Light theme"
                  className={`p-1.5 rounded-md transition-colors ${
                    theme === 'light'
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onThemeChange('dark')}
                  aria-label="Dark theme"
                  className={`p-1.5 rounded-md transition-colors ${
                    theme === 'dark'
                      ? 'bg-slate-800 text-slate-100 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="text-sm text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center p-6">{content}</main>
    </div>
  );
}
