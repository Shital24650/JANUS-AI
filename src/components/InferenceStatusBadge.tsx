import { AlertCircle, Cloud, Cpu, Slash } from 'lucide-react';
import type { InferenceRouteStatus } from '../types/janus';

interface InferenceStatusBadgeProps {
  status: InferenceRouteStatus | 'standby';
  modelName?: string;
  latencyMs?: number;
  compact?: boolean;
}

const ROUTE_CONFIG: Record<
  InferenceRouteStatus | 'standby',
  {
    label: string;
    detail: string;
    textClass: string;
    iconBgClass: string;
    Icon: typeof Cpu;
  }
> = {
  on_device: {
    label: 'On-Device Inference',
    detail: 'Verified local execution via Chrome Prompt API',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    iconBgClass:
      'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-400',
    Icon: Cpu,
  },
  in_cloud: {
    label: 'Cloud Inference',
    detail: 'Verified execution via Firebase AI Logic cloud backend',
    textClass: 'text-blue-700 dark:text-blue-400',
    iconBgClass:
      'bg-blue-500/12 border-blue-500/30 text-blue-700 dark:text-blue-400',
    Icon: Cloud,
  },
  unavailable: {
    label: 'Model Unavailable',
    detail: 'Firebase or on-device runtime unavailable for this mode',
    textClass: 'text-amber-700 dark:text-amber-400',
    iconBgClass:
      'bg-amber-500/12 border-amber-500/30 text-amber-700 dark:text-amber-400',
    Icon: Slash,
  },
  failed: {
    label: 'Request Failed',
    detail: 'SDK request returned an execution error',
    textClass: 'text-rose-700 dark:text-rose-400',
    iconBgClass:
      'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-400',
    Icon: AlertCircle,
  },
  standby: {
    label: 'Awaiting Execution',
    detail: 'Route is verified only after a real Firebase AI Logic call',
    textClass: 'text-slate-600 dark:text-slate-400',
    iconBgClass:
      'bg-slate-200/80 border-slate-300 text-slate-600 dark:bg-slate-800/60 dark:border-slate-700/70 dark:text-slate-400',
    Icon: Cpu,
  },
};

export function InferenceStatusBadge({
  status,
  modelName,
  latencyMs,
  compact = false,
}: InferenceStatusBadgeProps) {
  const cfg = ROUTE_CONFIG[status];
  const { Icon } = cfg;

  if (compact) {
    return (
      <div className="inline-flex flex-wrap items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
        <span
          className={`inline-flex items-center justify-center w-5 h-5 rounded border ${cfg.iconBgClass}`}
          aria-hidden="true"
        >
          <Icon className="w-3 h-3" />
        </span>
        <span className={`font-medium ${cfg.textClass}`}>{cfg.label}</span>
        {modelName && (
          <>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
              ·
            </span>
            <span className="text-slate-600 dark:text-slate-400 font-mono truncate max-w-[180px]">
              {modelName}
            </span>
          </>
        )}
        {typeof latencyMs === 'number' && latencyMs > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
              ·
            </span>
            <span className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              {latencyMs} ms
            </span>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      <div
        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${cfg.iconBgClass}`}
        aria-hidden="true"
      >
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-sm font-semibold ${cfg.textClass}`}>
            {cfg.label}
          </span>
          {modelName && (
            <>
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                ·
              </span>
              <span className="text-xs font-mono text-slate-700 dark:text-slate-300">
                {modelName}
              </span>
            </>
          )}
          {typeof latencyMs === 'number' && latencyMs > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                ·
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                {latencyMs} ms
              </span>
            </>
          )}
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          {cfg.detail}
        </p>
      </div>
    </div>
  );
}
