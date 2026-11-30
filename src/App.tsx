import { lazy, Suspense, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MaterialModal } from './components/MaterialModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { JanusProvider, useJanus } from './context/JanusContext';

const DashboardView = lazy(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const KnowledgeVaultView = lazy(() =>
  import('./components/KnowledgeVaultView').then((m) => ({
    default: m.KnowledgeVaultView,
  }))
);
const AiAssistantView = lazy(() =>
  import('./components/AiAssistantView').then((m) => ({ default: m.AiAssistantView }))
);
const LearningStudioView = lazy(() =>
  import('./components/LearningStudioView').then((m) => ({
    default: m.LearningStudioView,
  }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function ViewFallback() {
  return (
    <div className="max-w-6xl mx-auto py-12 flex items-center justify-center">
      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
        Loading workspace view...
      </div>
    </div>
  );
}

function JanusShell() {
  const { activeView, isCreateMaterialOpen, setIsCreateMaterialOpen } = useJanus();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#060A14] dark:text-slate-100 flex transition-colors duration-150">
      <Sidebar
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <Suspense fallback={<ViewFallback />}>
            {activeView === 'dashboard' && <DashboardView />}
            {activeView === 'vault' && <KnowledgeVaultView />}
            {activeView === 'assistant' && <AiAssistantView />}
            {activeView === 'studio' && <LearningStudioView />}
            {activeView === 'settings' && <SettingsView />}
          </Suspense>
        </main>
      </div>

      <MaterialModal
        open={isCreateMaterialOpen}
        editingMaterial={null}
        onClose={() => setIsCreateMaterialOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <JanusProvider>
        <JanusShell />
      </JanusProvider>
    </ErrorBoundary>
  );
}
