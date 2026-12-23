import { FileSpreadsheet, ShieldCheck, BarChart3, RefreshCw, Download, Sun, Moon } from 'lucide-react';
import { ThemeMode } from '../types/portfolio';
import { downloadSampleWorkbookXlsx } from '../utils/sampleWorkbook';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
}

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
  theme,
  onThemeChange,
}: SignedOutLandingProps) {
  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex flex-col">
      {/* Minimal single-row header */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-7 h-7 rounded-md bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] flex items-center justify-center text-xs font-semibold tracking-tight">
              LV
            </span>
            <span className="text-base font-semibold tracking-tight text-[#0F172A] dark:text-slate-100">
              LedgerView
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Read-only Google Sheets sync
            </span>
            <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-transparent dark:border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => onThemeChange('light')}
                aria-label="Light theme"
                className={`p-1.5 rounded-md transition-colors ${
                  theme === 'light'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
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
                    : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main centered connect experience */}
      <main className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tracking-wide">
              Personal Investment Portfolio Dashboard
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#0F172A] dark:text-slate-100 leading-[1.15] text-balance">
              Your multi-Demat equity portfolio, directly from Google Sheets.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Connect your Google account to pick your existing portfolio workbook.
              LedgerView inspects your tabs and column headings automatically, computes
              weighted average or FIFO returns, and keeps your original sheet untouched.
            </p>

            <div className="pt-2 space-y-3">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isSigningIn ? 'Connecting to Google...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>

              {notice && (
                <p
                  role="status"
                  className="text-sm text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-lg px-3.5 py-2.5 max-w-md"
                >
                  {notice}
                </p>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Requests read-only access to Google Sheets and spreadsheet names in Google Drive.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
              What connecting unlocks
            </h2>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="w-4 h-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                    Adaptive workbook inspection
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                    Detects your transaction, price, and summary tabs automatically without forcing you to redesign columns.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <BarChart3 className="w-4 h-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                    Verified P&amp;L and allocation
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                    Separates realised and unrealised gains across Demat accounts using Weighted Average Cost or FIFO.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <RefreshCw className="w-4 h-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                    Automatic background sync
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                    Reflects new Buy and Sell rows on a schedule or with a single manual refresh.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                    Strictly read-only
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                    Never modifies, deletes, or overwrites your spreadsheet records. Zero dummy or hardcoded figures.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">Auto-updating sheet template?</span>
              <button
                type="button"
                onClick={downloadSampleWorkbookXlsx}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Sample workbook (.xlsx)
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-5 px-6 text-center text-xs text-slate-400 dark:text-slate-500">
        Access tokens stay in memory for your active session only.
      </footer>
    </div>
  );
}
