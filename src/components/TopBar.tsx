import { LogIn, LogOut, Menu, Plus } from 'lucide-react';
import { useJanus } from '../context/JanusContext';
import type { AppView } from '../types/janus';

interface TopBarProps {
  onOpenMobileNav: () => void;
}

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Workspace / Overview',
  vault: 'Workspace / Knowledge Vault',
  assistant: 'Workspace / AI Assistant',
  studio: 'Workspace / Learning Studio',
  settings: 'Workspace / Settings & Diagnostics',
};

export function TopBar({ onOpenMobileNav }: TopBarProps) {
  const {
    activeView,
    configStatus,
    user,
    userProfile,
    isSigningIn,
    signInWithGoogle,
    signOutUser,
    setIsCreateMaterialOpen,
    setActiveView,
  } = useJanus();

  return (
    <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800/70 bg-white/90 dark:bg-[#070B16]/90 backdrop-blur-md flex items-center justify-between gap-4 shrink-0 transition-colors duration-150">
      {/* Left: Mobile trigger + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">
          {VIEW_TITLES[activeView]}
        </div>
      </div>

      {/* Right: Account + Primary Workspace Action */}
      <div className="flex items-center gap-3 shrink-0">
        {configStatus.isConfigured ? (
          user ? (
            <div className="flex items-center gap-2.5">
              <span className="hidden md:inline text-xs font-medium text-slate-600 dark:text-slate-300 truncate max-w-[140px]">
                {userProfile?.displayName || user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-slate-100 border border-slate-300 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={isSigningIn}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:border-violet-500/60 bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/70 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
              <span>{isSigningIn ? 'Signing In...' : 'Sign In'}</span>
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => setActiveView('settings')}
            className="hidden sm:inline-flex items-center px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-300 border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/15 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Configure Firebase
          </button>
        )}

        <button
          type="button"
          onClick={() => setIsCreateMaterialOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
        >
          <Plus className="w-4 h-4" />
          <span>New Material</span>
        </button>
      </div>
    </header>
  );
}
