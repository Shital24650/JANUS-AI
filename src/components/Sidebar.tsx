import {
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  MessageSquareCode,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useJanus } from '../context/JanusContext';
import type { AppView } from '../types/janus';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  Icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'vault', label: 'Knowledge Vault', Icon: BookOpen },
  { id: 'assistant', label: 'AI Assistant', Icon: MessageSquareCode },
  { id: 'studio', label: 'Learning Studio', Icon: GraduationCap },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const {
    activeView,
    setActiveView,
    theme,
    toggleTheme,
    configStatus,
    user,
    isCloudSynced,
  } = useJanus();

  const handleSelect = (view: AppView) => {
    setActiveView(view);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#080D1A] border-r border-slate-200 dark:border-slate-800/70 w-64 select-none transition-colors duration-150">
      {/* Brand Wordmark */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/60">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded"
        >
          <span className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
            JANUS AI
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Workspace sections" className="flex-1 px-3 py-5 space-y-1">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                active
                  ? 'bg-violet-600/12 text-violet-950 dark:bg-violet-600/15 dark:text-slate-50 border border-violet-500/35 dark:border-violet-500/30'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active
                    ? 'text-violet-600 dark:text-violet-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Theme Toggle & Honest Storage Summary */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800/60 space-y-3 text-xs">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 hover:bg-slate-100 dark:bg-[#0C1324] dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300 transition-colors"
        >
          <span className="font-medium">
            {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
          </span>
          {theme === 'dark' ? (
            <Moon className="w-3.5 h-3.5 text-violet-400" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-amber-500" />
          )}
        </button>

        <div className="space-y-1">
          <div className="text-slate-800 dark:text-slate-300 font-medium">
            {isCloudSynced
              ? 'Cloud Firestore Synced'
              : configStatus.isConfigured
                ? 'Sign-In Required for Sync'
                : 'Firebase Not Configured'}
          </div>
          <p className="text-slate-500 leading-relaxed">
            {isCloudSynced && user
              ? `Isolated workspace (${user.email ?? user.uid.slice(0, 8)})`
              : configStatus.isConfigured
                ? 'Sign in with Google to persist materials to Firestore.'
                : 'Running local browser session until Firebase env vars are provided.'}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0">{navContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 dark:bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
