import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2,
  Check,
  Copy,
  Terminal,
  Sparkles
} from 'lucide-react';
import { Task } from '@/lib/jarvis/types';

interface ExecutionLogPanelProps {
  task: Task;
  fillHeight?: boolean;
}

export const ExecutionLogPanel: React.FC<ExecutionLogPanelProps> = ({
  task,
  fillHeight = true
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [expandedModal, setExpandedModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const logs = task.logs || [];

  const handleCopyLogs = () => {
    const text = logs
      .map(l => `[${l.timestamp}] [${l.level.toUpperCase()}] ${l.message}`)
      .join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      const ss = String(d.getSeconds()).padStart(2, '0');
      const ms = String(d.getMilliseconds()).padStart(3, '0');
      return `${hh}:${mm}:${ss}.${ms}`;
    } catch {
      return iso;
    }
  };

  const proposedPlan = task.result?.proposedPlan;

  const panelBody = (
    <div
      className={`rounded-2xl border border-[#262E5E] bg-[#0B0E24] overflow-hidden shadow-xl flex flex-col ${
        expandedModal
          ? 'w-full max-w-5xl h-[82vh]'
          : fillHeight && !collapsed
          ? 'flex-1 min-h-[240px]'
          : ''
      }`}
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#111536] border-b border-[#232954] shrink-0">
        <button
          type="button"
          onClick={() => !expandedModal && setCollapsed(!collapsed)}
          className="flex items-center gap-2 text-[13px] font-semibold text-white hover:text-[#C4B5FD] transition cursor-pointer"
        >
          {!expandedModal &&
            (collapsed ? (
              <ChevronRight className="w-4 h-4 text-[#7E88B8]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#7E88B8]" />
            ))}
          <Terminal className="w-4 h-4 text-[#818CF8]" />
          <span>Execution Log</span>
          <span className="text-xs font-mono font-normal text-[#7E88B8]">
            ({logs.length})
          </span>
        </button>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[11px] font-mono font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Live</span>
          </span>

          <button
            type="button"
            onClick={handleCopyLogs}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#171C45] hover:bg-[#222961] border border-[#2C356E] text-xs text-[#CBD5E1] hover:text-white transition cursor-pointer"
            title="Copy execution logs"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#818CF8]" />
                <span className="hidden sm:inline">Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpandedModal(!expandedModal)}
            className="p-1.5 rounded-lg bg-[#171C45] hover:bg-[#222961] border border-[#2C356E] text-[#8B97C7] hover:text-white transition cursor-pointer"
            title={expandedModal ? 'Restore log viewer' : 'Maximize log viewer'}
            aria-label="Toggle maximized log viewer"
          >
            {expandedModal ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Log Body */}
      {(!collapsed || expandedModal) && (
        <div className="flex-1 overflow-y-auto p-4 font-mono text-xs bg-[#090B1E] space-y-2 leading-relaxed select-text">
          {task.result?.summary && (
            <div className="mb-3 p-3.5 rounded-xl bg-[#13183C] border border-[#2D366E] space-y-2 font-sans">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#C4B5FD]">
                  <Sparkles className="w-3.5 h-3.5 text-[#818CF8]" />
                  <span>Agent Analysis & Output Summary</span>
                </div>
                {task.result.modelUsed && (
                  <span className="text-[11px] font-mono text-[#7E88B8]">
                    {task.result.modelUsed} {task.result.durationMs ? `• ${task.result.durationMs}ms` : ''}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#E2E8F0]">{task.result.summary}</p>
              {proposedPlan && proposedPlan.length > 0 && (
                <ul className="space-y-1 pt-1 border-t border-[#232954] text-xs text-[#B4BFE8] list-disc list-inside">
                  {proposedPlan.slice(0, 10).map((line, i) => (
                    <li key={i} className="leading-relaxed">
                      {line}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {logs.length === 0 ? (
            <div className="text-[#7E88B8] py-8 text-center font-sans text-xs">
              No execution logs recorded yet. Click Run analysis or wait for worker pickup.
            </div>
          ) : (
            logs.map((log, idx) => {
              const isWarn = log.level === 'warn';
              const isError = log.level === 'error';
              const isDebug = log.level === 'debug';

              return (
                <div key={idx} className="flex items-start gap-3">
                  <span className="text-[#6772A4] shrink-0 select-none">
                    {formatTimestamp(log.timestamp)}
                  </span>
                  <span
                    className={`shrink-0 font-bold select-none ${
                      isError
                        ? 'text-rose-400'
                        : isWarn
                        ? 'text-amber-400'
                        : isDebug
                        ? 'text-[#7E88B8]'
                        : 'text-[#38BDF8]'
                    }`}
                  >
                    [{log.level.toUpperCase()}]
                  </span>
                  <span className="text-[#E2E8F0] break-words flex-1">{log.message}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );

  if (expandedModal) {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
        {panelBody}
      </div>
    );
  }

  return panelBody;
};
