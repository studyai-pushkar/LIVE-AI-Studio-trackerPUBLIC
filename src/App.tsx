import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { RefreshCw, Menu, AlertCircle, FileSpreadsheet, Sun, Moon } from 'lucide-react';
import {
  clearAccessToken,
  getAuthErrorMessage,
  googleSignIn,
  initAuth,
  logout,
} from './services/auth';
import { fetchWorkbookSnapshot, SheetsApiError } from './services/googleSheets';
import {
  DashboardPreferences,
  NavSection,
  SheetTabRawData,
  ThemeMode,
  WorkbookConfig,
} from './types/portfolio';
import {
  buildAutoWorkbookConfig,
  mergeWorkbookConfig,
} from './utils/schemaDetector';
import { computePortfolio } from './utils/portfolioEngine';
import {
  clearWorkbookConfig,
  loadPreferences,
  loadSelectedSpreadsheetId,
  loadWorkbookConfig,
  savePreferences,
  saveSelectedSpreadsheetId,
  saveWorkbookConfig,
} from './utils/storage';
import { formatSyncTime } from './utils/formatters';
import { SignedOutLanding } from './components/SignedOutLanding';
import { WorkbookPicker } from './components/WorkbookPicker';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { HoldingsView } from './components/HoldingsView';
import { RecentActivitiesView } from './components/RecentActivitiesView';
import { TransactionHistoryView } from './components/TransactionHistoryView';
import { AnalyticsView } from './components/AnalyticsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { StockDetailDrawer } from './components/StockDetailDrawer';

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  holdings: 'Holdings',
  recent: 'Recent Activities',
  history: 'Transaction History',
  analytics: 'Analytics',
  reports: 'Reports',
  settings: 'Settings',
};

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(() =>
    loadSelectedSpreadsheetId()
  );
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [tabs, setTabs] = useState<SheetTabRawData[]>([]);
  const [workbookConfig, setWorkbookConfig] = useState<WorkbookConfig | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isOfficeFileError, setIsOfficeFileError] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [selectedStock, setSelectedStock] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [prefs, setPrefs] = useState<DashboardPreferences>(() => loadPreferences());

  const initialLoadDoneRef = useRef<string | null>(null);

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [prefs.theme]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearAccessToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setAuthNotice('Your Google session expired. Please sign in again to continue syncing.');
  }, []);

  const syncWorkbook = useCallback(
    async (targetId: string, token: string, showSpinner = true) => {
      if (showSpinner) setIsSyncing(true);
      setSyncError(null);
      setIsOfficeFileError(false);
      try {
        const snapshot = await fetchWorkbookSnapshot(token, targetId);
        const savedCfg = loadWorkbookConfig(targetId);
        const mergedCfg = mergeWorkbookConfig(
          savedCfg,
          targetId,
          snapshot.title,
          snapshot.tabs
        );
        setTabs(snapshot.tabs);
        setWorkbookConfig(mergedCfg);
        setLastSyncedAt(snapshot.syncedAt);
        saveSelectedSpreadsheetId(targetId);
        saveWorkbookConfig(mergedCfg);

        const hasTxTab = Object.values(mergedCfg.tabMappings).some(
          (m) => m.role === 'transactions'
        );
        if (!hasTxTab && snapshot.tabs.length > 0) {
          setActiveSection('settings');
        }
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        if (err instanceof SheetsApiError && err.isOfficeFile) {
          setIsOfficeFileError(true);
        }
        setSyncError(
          err instanceof Error
            ? err.message
            : 'Unable to fetch data from Google Sheets. Please check permissions and retry.'
        );
      } finally {
        setIsSyncing(false);
      }
    },
    [handleUnauthorized]
  );

  useEffect(() => {
    if (needsAuth || !accessToken || !spreadsheetId) return;
    const key = `${spreadsheetId}`;
    if (initialLoadDoneRef.current === key && tabs.length > 0) return;
    initialLoadDoneRef.current = key;
    syncWorkbook(spreadsheetId, accessToken, true);
  }, [needsAuth, accessToken, spreadsheetId, syncWorkbook, tabs.length]);

  useEffect(() => {
    if (needsAuth || !accessToken || !spreadsheetId || prefs.autoRefreshMinutes <= 0) {
      return;
    }
    const ms = prefs.autoRefreshMinutes * 60 * 1000;
    const timer = window.setInterval(() => {
      syncWorkbook(spreadsheetId, accessToken, true);
    }, ms);
    return () => window.clearInterval(timer);
  }, [needsAuth, accessToken, spreadsheetId, prefs.autoRefreshMinutes, syncWorkbook]);

  const handleLogin = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setAccessToken(result.accessToken);
        setNeedsAuth(false);
      }
    } catch (err) {
      const { message, isCancellation } = getAuthErrorMessage(err);
      if (!isCancellation) {
        console.warn('Google sign-in interrupted:', err);
      }
      setAuthNotice(message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setTabs([]);
    setWorkbookConfig(null);
    setLastSyncedAt(null);
    setSelectedStock(null);
    initialLoadDoneRef.current = null;
  };

  const handleSelectWorkbook = (id: string) => {
    setSpreadsheetId(id);
    setShowPickerModal(false);
    setSelectedStock(null);
    initialLoadDoneRef.current = id;
    if (accessToken) {
      syncWorkbook(id, accessToken, true);
    }
  };

  const handleUpdatePrefs = (next: DashboardPreferences) => {
    setPrefs(next);
    savePreferences(next);
  };

  const handleThemeChange = (mode: ThemeMode) => {
    handleUpdatePrefs({ ...prefs, theme: mode });
  };

  const handleUpdateWorkbookConfig = (next: WorkbookConfig) => {
    setWorkbookConfig(next);
    saveWorkbookConfig(next);
  };

  const handleResetAutoDetect = () => {
    if (!spreadsheetId || !workbookConfig) return;
    clearWorkbookConfig(spreadsheetId);
    const fresh = buildAutoWorkbookConfig(
      spreadsheetId,
      workbookConfig.spreadsheetTitle,
      tabs
    );
    setWorkbookConfig(fresh);
    saveWorkbookConfig(fresh);
  };

  const portfolio = useMemo(() => {
    if (!workbookConfig || tabs.length === 0) return null;
    return computePortfolio(tabs, workbookConfig, prefs);
  }, [tabs, workbookConfig, prefs]);

  const issueCount = portfolio
    ? portfolio.validation.unpricedSymbols.length +
      portfolio.validation.unmatchedSells.length +
      portfolio.validation.skippedRows.length +
      portfolio.validation.duplicateRows.length
    : 0;

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] flex items-center justify-center text-xs font-semibold">
            LV
          </div>
          <div className="text-sm text-slate-500 dark:text-slate-400">Checking session...</div>
        </div>
      </div>
    );
  }

  if (needsAuth || !accessToken) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
        theme={prefs.theme}
        onThemeChange={handleThemeChange}
      />
    );
  }

  if (!spreadsheetId) {
    return (
      <WorkbookPicker
        accessToken={accessToken}
        userEmail={user?.email || null}
        onSelect={handleSelectWorkbook}
        onUnauthorized={handleUnauthorized}
        onSignOut={handleSignOut}
        theme={prefs.theme}
        onThemeChange={handleThemeChange}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        workbookTitle={workbookConfig?.spreadsheetTitle || null}
        onOpenWorkbookPicker={() => setShowPickerModal(true)}
        onSignOut={handleSignOut}
        userEmail={user?.email || null}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        issueCount={issueCount}
        theme={prefs.theme}
        onThemeChange={handleThemeChange}
      />

      <div className="lg:pl-60 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-16 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-[#0F172A] dark:text-slate-100 truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              {isSyncing
                ? 'Syncing...'
                : lastSyncedAt
                ? `Synced ${formatSyncTime(lastSyncedAt)}`
                : 'Not synced'}
            </span>

            <button
              type="button"
              onClick={() => handleThemeChange(prefs.theme === 'light' ? 'dark' : 'light')}
              aria-label={prefs.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={prefs.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="lg:hidden h-9 w-9 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              {prefs.theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => syncWorkbook(spreadsheetId, accessToken, true)}
              disabled={isSyncing}
              className="h-9 px-3.5 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>
        </header>

        {/* Main workspace content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {syncError && (
            <div
              role="alert"
              className={`mb-5 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm border ${
                isOfficeFileError
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200'
                  : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60 text-[#DC2626] dark:text-red-300'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{syncError}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isOfficeFileError && spreadsheetId && (
                  <a
                    href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8 px-3 bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] rounded-lg text-xs font-medium hover:bg-slate-800 dark:hover:bg-white inline-flex items-center whitespace-nowrap"
                  >
                    Open to convert
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setShowPickerModal(true)}
                  className="h-8 px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Choose another sheet
                </button>
                {!isOfficeFileError && (
                  <button
                    type="button"
                    onClick={() => syncWorkbook(spreadsheetId, accessToken, true)}
                    className="h-8 px-3 bg-[#DC2626] text-white rounded-lg text-xs font-medium hover:bg-red-700 whitespace-nowrap"
                  >
                    Retry
                  </button>
                )}
              </div>
            </div>
          )}

          {isSyncing && !portfolio ? (
            <div className="space-y-6 animate-pulse">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                  >
                    <div className="h-3 w-24 bg-slate-100 dark:bg-slate-800 rounded" />
                    <div className="h-7 w-32 bg-slate-100 dark:bg-slate-800 rounded" />
                    <div className="h-3 w-28 bg-slate-100 dark:bg-slate-800 rounded" />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 h-60"
                  />
                ))}
              </div>
              <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl h-72" />
            </div>
          ) : !portfolio || !workbookConfig ? (
            <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3 max-w-lg mx-auto my-12">
              <FileSpreadsheet className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                No workbook data loaded
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Select a Google Sheet containing your investment transactions to begin.
              </p>
              <button
                type="button"
                onClick={() => setShowPickerModal(true)}
                className="h-9 px-4 bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] rounded-lg text-sm font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors"
              >
                Select workbook
              </button>
            </div>
          ) : (
            <>
              {activeSection !== 'settings' &&
                portfolio.transactions.length === 0 && (
                  <div className="mb-5 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-3">
                    <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                      No transaction rows mapped yet
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      LedgerView read {tabs.length} tab{tabs.length === 1 ? '' : 's'} from{' '}
                      <span className="font-medium text-[#0F172A] dark:text-slate-200">
                        {workbookConfig.spreadsheetTitle}
                      </span>
                      , but could not automatically confirm which tab holds your Buy/Sell records.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveSection('settings')}
                      className="h-9 px-4 bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] rounded-lg text-xs font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors"
                    >
                      Inspect workbook &amp; map columns
                    </button>
                  </div>
                )}

              {activeSection === 'overview' && (
                <OverviewView
                  portfolio={portfolio}
                  prefs={prefs}
                  onSelectStock={setSelectedStock}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'holdings' && (
                <HoldingsView
                  portfolio={portfolio}
                  prefs={prefs}
                  onSelectStock={setSelectedStock}
                />
              )}

              {activeSection === 'recent' && (
                <RecentActivitiesView
                  portfolio={portfolio}
                  prefs={prefs}
                  onSelectStock={setSelectedStock}
                />
              )}

              {activeSection === 'history' && (
                <TransactionHistoryView
                  portfolio={portfolio}
                  prefs={prefs}
                  onSelectStock={setSelectedStock}
                />
              )}

              {activeSection === 'analytics' && (
                <AnalyticsView
                  portfolio={portfolio}
                  prefs={prefs}
                  onSelectStock={setSelectedStock}
                />
              )}

              {activeSection === 'reports' && (
                <ReportsView
                  portfolio={portfolio}
                  prefs={prefs}
                  workbookTitle={workbookConfig.spreadsheetTitle}
                  lastSyncedAt={lastSyncedAt}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsView
                  tabs={tabs}
                  workbookConfig={workbookConfig}
                  portfolio={portfolio}
                  prefs={prefs}
                  lastSyncedAt={lastSyncedAt}
                  userEmail={user?.email || null}
                  onUpdatePrefs={handleUpdatePrefs}
                  onUpdateWorkbookConfig={handleUpdateWorkbookConfig}
                  onResetAutoDetect={handleResetAutoDetect}
                  onOpenWorkbookPicker={() => setShowPickerModal(true)}
                  onSignOut={handleSignOut}
                />
              )}
            </>
          )}
        </main>
      </div>

      {portfolio && selectedStock && (
        <StockDetailDrawer
          symbol={selectedStock}
          portfolio={portfolio}
          prefs={prefs}
          onClose={() => setSelectedStock(null)}
        />
      )}

      {showPickerModal && (
        <WorkbookPicker
          accessToken={accessToken}
          userEmail={user?.email || null}
          currentSpreadsheetId={spreadsheetId}
          onSelect={handleSelectWorkbook}
          onUnauthorized={handleUnauthorized}
          onClose={() => setShowPickerModal(false)}
          isModal
          theme={prefs.theme}
          onThemeChange={handleThemeChange}
        />
      )}
    </div>
  );
}
