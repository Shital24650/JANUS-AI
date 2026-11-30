import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { parseFirestoreErrorInfo } from '../services/firebase/errorHandler';

interface ErrorBoundaryState {
  hasError: boolean;
  error: unknown;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: unknown) {
    console.error('JANUS AI ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const firestoreInfo = parseFirestoreErrorInfo(this.state.error);
    const message = firestoreInfo
      ? `Firestore ${firestoreInfo.operationType} failed at "${firestoreInfo.path ?? 'unknown'}": ${firestoreInfo.error}`
      : this.state.error instanceof Error
        ? this.state.error.message
        : 'An unexpected runtime error occurred.';

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#060A14] dark:text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Application Recovery Required
            </h1>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {message}
          </p>
          {firestoreInfo && (
            <div className="bg-slate-100 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-xs font-mono text-slate-600 dark:text-slate-400 space-y-1">
              <div>Operation: {firestoreInfo.operationType}</div>
              <div>Path: {firestoreInfo.path ?? 'n/a'}</div>
              <div>User: {firestoreInfo.authInfo.userId ?? 'signed-out'}</div>
            </div>
          )}
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Workspace View
          </button>
        </div>
      </div>
    );
  }
}
