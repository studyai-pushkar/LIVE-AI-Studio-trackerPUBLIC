import React from 'react';
import {
  LayoutDashboard,
  Briefcase,
  Activity,
  History,
  PieChart,
  FileBarChart2,
  Settings,
  FileSpreadsheet,
  LogOut,
  Sun,
  Moon,
  X,
} from 'lucide-react';
import { NavSection, ThemeMode } from '../types/portfolio';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  workbookTitle: string | null;
  onOpenWorkbookPicker: () => void;
  onSignOut: () => void;
  userEmail: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  issueCount: number;
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'holdings', label: 'Holdings', icon: Briefcase },
  { id: 'recent', label: 'Recent Activities', icon: Activity },
  { id: 'history', label: 'Transaction History', icon: History },
  { id: 'analytics', label: 'Analytics', icon: PieChart },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeSection,
  onSelect,
  workbookTitle,
  onOpenWorkbookPicker,
  onSignOut,
  userEmail,
  mobileOpen,
  onCloseMobile,
  issueCount,
  theme,
  onThemeChange,
}: SidebarProps) {
  const handleNavClick = (id: NavSection) => {
    onSelect(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 w-60 select-none">
      {/* Brand mark */}
      <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 whitespace-nowrap">
          <span className="w-7 h-7 rounded-md bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] flex items-center justify-center text-xs font-semibold tracking-tight">
            LV
          </span>
          <span className="text-base font-semibold tracking-tight text-[#0F172A] dark:text-slate-100">
            LedgerView
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto" aria-label="Portfolio sections">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNavClick(id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/50 font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? 'text-[#0F172A] dark:text-slate-100'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="truncate">{label}</span>
              </span>
              {id === 'settings' && issueCount > 0 && (
                <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {issueCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Theme Switch Tab + Connected Workbook + Account Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
        {/* Light / Dark theme switcher tab */}
        <div
          role="group"
          aria-label="Theme mode"
          className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg border border-transparent dark:border-slate-800"
        >
          <button
            type="button"
            onClick={() => onThemeChange('light')}
            className={`h-8 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              theme === 'light'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Light
          </button>
          <button
            type="button"
            onClick={() => onThemeChange('dark')}
            className={`h-8 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              theme === 'dark'
                ? 'bg-slate-800 text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Dark
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenWorkbookPicker();
            onCloseMobile();
          }}
          className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors"
        >
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
            <span>Connected sheet</span>
          </div>
          <div className="text-xs font-medium text-[#0F172A] dark:text-slate-100 truncate mt-1">
            {workbookTitle || 'Choose workbook'}
          </div>
        </button>

        <div className="flex items-center justify-between gap-2 px-2 pt-0.5">
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate min-w-0">
            {userEmail || 'Signed in'}
          </div>
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="p-1.5 text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 rounded-md transition-colors shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-60">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/45"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
