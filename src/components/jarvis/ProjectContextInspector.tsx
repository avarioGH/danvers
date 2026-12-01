import React, { useState, useMemo } from 'react';
import {
  Folder,
  FolderOpen,
  GitBranch,
  Monitor,
  Laptop,
  Server,
  AlertTriangle,
  Cpu,
  Activity,
  Copy,
  Check,
  PanelRightClose,
  ChevronUp,
  ChevronDown,
  Info
} from 'lucide-react';
import { Project, Task, WorkerTelemetry, FileTreeItem } from '@/lib/jarvis/types';

interface ProjectContextInspectorProps {
  activeProject?: Project | null;
  selectedTask?: Task | null;
  workers: WorkerTelemetry[];
  tasks?: Task[];
  fileTree?: FileTreeItem[];
  loadingFiles?: boolean;
  selectedFilePath?: string | null;
  selectedModel: string;
  onClose: () => void;
  onSelectFile?: (relativePath: string) => void;
  onSelectTask?: (taskId: string) => void;
  onViewAllFiles?: () => void;
  onViewAllActivity?: () => void;
}

function formatBytes(bytes?: number): string {
  if (bytes === undefined || bytes === null) return '';
  if (bytes < 1024) return `${Math.max(1, Math.round(bytes))} B`;
  const kb = bytes / 1024;
  return `${kb >= 10 ? Math.round(kb) : kb.toFixed(1)} KB`;
}

function getExtBadge(ext?: string, name?: string): { label: string; style: string } {
  const cleanExt = (ext || '').replace(/^\./, '').toLowerCase() || (name?.split('.').pop()?.toLowerCase() ?? '');
  if (cleanExt === 'js' || cleanExt === 'mjs' || cleanExt === 'cjs') {
    return { label: 'JS', style: 'bg-amber-500/15 text-amber-300 border-amber-500/35' };
  }
  if (cleanExt === 'ts' || cleanExt === 'tsx') {
    return { label: 'TS', style: 'bg-sky-500/15 text-sky-300 border-sky-500/35' };
  }
  if (cleanExt === 'json') {
    return { label: '{}', style: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' };
  }
  if (cleanExt === 'md' || cleanExt === 'mdx') {
    return { label: 'M↓', style: 'bg-purple-500/20 text-purple-300 border-purple-500/40' };
  }
  if (cleanExt === 'html' || cleanExt === 'css') {
    return { label: '</>', style: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35' };
  }
  return { label: '•', style: 'bg-[#1D2452] text-[#A5B4FC] border-[#323C7A]' };
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

export const ProjectContextInspector: React.FC<ProjectContextInspectorProps> = ({
  activeProject,
  selectedTask,
  workers,
  tasks = [],
  fileTree = [],
  loadingFiles = false,
  selectedFilePath,
  selectedModel,
  onClose,
  onSelectFile,
  onSelectTask,
  onViewAllFiles,
  onViewAllActivity
}) => {
  const [copiedPath, setCopiedPath] = useState(false);
  const [metadataCollapsed, setMetadataCollapsed] = useState(false);
  const [expandedDirs, setExpandedDirs] = useState<Record<string, boolean>>({});

  // 1. Canonical workspace path resolution (never hardcode platform)
  const canonicalPath = selectedTask?.scope?.workspaceRoot || activeProject?.rootPath || '';
  const isWindowsPath = /^[a-zA-Z]:[/\\]/.test(canonicalPath);
  const isLinuxPath = canonicalPath.startsWith('/');

  // 2. Dynamic target worker telemetry & routing conflict detection
  const assignedWorkerId = selectedTask?.workerId;
  const assignedWorker = assignedWorkerId
    ? workers.find(w => w.id === assignedWorkerId) || null
    : null;

  let targetLabel = 'Unassigned';
  let TargetIcon = Monitor;
  let targetStatusText = 'No worker';
  let targetStatusColor = 'text-[#7E88B8]';
  let targetBorderColor = 'border-[#252D5C]';
  let isRoutingConflict = false;

  if (assignedWorkerId) {
    if (assignedWorker) {
      const isWinWorker =
        assignedWorker.name.toLowerCase().includes('windows') ||
        assignedWorker.id.toLowerCase().includes('win');
      TargetIcon = isWinWorker ? Laptop : Server;
      targetLabel = assignedWorker.name || assignedWorker.id;

      if ((isWindowsPath && !isWinWorker) || (isLinuxPath && isWinWorker)) {
        isRoutingConflict = true;
        targetStatusText = 'Routing Conflict';
        targetStatusColor = 'text-amber-400';
        targetBorderColor = 'border-amber-500/50';
      } else {
        const hbAge = assignedWorker.lastHeartbeat
          ? Date.now() - new Date(assignedWorker.lastHeartbeat).getTime()
          : Infinity;
        if (assignedWorker.status === 'revoked') {
          targetStatusText = 'Revoked';
          targetStatusColor = 'text-rose-400';
        } else if (hbAge <= 60000) {
          targetStatusText = 'Online';
          targetStatusColor = 'text-emerald-400';
        } else if (hbAge <= 300000) {
          targetStatusText = 'Stale';
          targetStatusColor = 'text-amber-400';
        } else {
          targetStatusText = 'Offline';
          targetStatusColor = 'text-[#7E88B8]';
        }
      }
    } else if (assignedWorkerId === 'pc_worker_local' || assignedWorkerId === 'vps_worker_remote') {
      const isWinAlias = assignedWorkerId === 'pc_worker_local';
      TargetIcon = isWinAlias ? Laptop : Server;
      targetLabel = isWinAlias ? 'Windows Local Worker' : 'Linux VPS (Cloud Node)';
      if ((isWindowsPath && !isWinAlias) || (isLinuxPath && isWinAlias)) {
        isRoutingConflict = true;
        targetStatusText = 'Routing Conflict';
        targetStatusColor = 'text-amber-400';
        targetBorderColor = 'border-amber-500/50';
      } else {
        const matchingWorker = workers.find(w =>
          isWinAlias
            ? w.status === 'active' && w.name.toLowerCase().includes('windows')
            : w.status === 'active' && (w.name.toLowerCase().includes('vps') || w.name.toLowerCase().includes('linux'))
        );
        const hbAge = matchingWorker?.lastHeartbeat
          ? Date.now() - new Date(matchingWorker.lastHeartbeat).getTime()
          : Infinity;
        if (matchingWorker && hbAge <= 60000) {
          targetStatusText = 'Online';
          targetStatusColor = 'text-emerald-400';
        } else if (!isWinAlias) {
          targetStatusText = 'Ready';
          targetStatusColor = 'text-emerald-400';
        } else {
          targetStatusText = 'Offline';
          targetStatusColor = 'text-rose-400';
        }
      }
    } else {
      targetLabel = `Worker ${assignedWorkerId.slice(0, 12)}`;
      TargetIcon = isWindowsPath ? Laptop : Server;
      targetStatusText = 'Unknown';
      targetStatusColor = 'text-[#7E88B8]';
    }
  } else if (canonicalPath) {
    if (isWindowsPath) {
      TargetIcon = Laptop;
      targetLabel = 'Windows Local Worker';
      const winWorkers = workers
        .filter(w => w.status === 'active' && w.name.toLowerCase().includes('windows'))
        .sort((a, b) => new Date(b.lastHeartbeat || 0).getTime() - new Date(a.lastHeartbeat || 0).getTime());
      const hbAge = winWorkers[0]?.lastHeartbeat
        ? Date.now() - new Date(winWorkers[0].lastHeartbeat).getTime()
        : Infinity;
      if (winWorkers[0] && hbAge <= 60000) {
        targetStatusText = 'Online';
        targetStatusColor = 'text-emerald-400';
      } else {
        targetStatusText = 'Offline';
        targetStatusColor = 'text-rose-400';
      }
    } else if (isLinuxPath) {
      TargetIcon = Server;
      targetLabel = 'Linux VPS (Control Core)';
      targetStatusText = 'Online';
      targetStatusColor = 'text-emerald-400';
    }
  }

  const handleCopyPath = async () => {
    if (!canonicalPath) return;
    try {
      await navigator.clipboard.writeText(canonicalPath);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 2000);
    } catch {
      setCopiedPath(false);
    }
  };

  // Real flattened/nested preview items from real fileTree
  const visibleTreeItems = useMemo(() => {
    const out: Array<{ item: FileTreeItem; depth: number }> = [];
    const walk = (nodes: FileTreeItem[], depth: number) => {
      for (const n of nodes) {
        if (out.length >= 28) break;
        out.push({ item: n, depth });
        if (n.isDirectory && expandedDirs[n.relativePath] && n.children) {
          walk(n.children, depth + 1);
        }
      }
    };
    walk(fileTree, 0);
    return out;
  }, [fileTree, expandedDirs]);

  // Real recent activity feed built from live tasks + workers
  const realActivities = useMemo(() => {
    const events: Array<{
      id: string;
      title: string;
      subtitle: string;
      meta: string;
      tone: 'indigo' | 'emerald' | 'amber' | 'rose';
      taskId?: string;
    }> = [];

    for (const t of tasks.slice(0, 4)) {
      const tone =
        t.status === 'succeeded'
          ? 'emerald'
          : t.status === 'failed'
          ? 'rose'
          : t.status === 'awaiting_approval'
          ? 'amber'
          : 'indigo';
      events.push({
        id: `act_${t.id}`,
        title: t.title,
        subtitle: `${t.status.replace('_', ' ')} • ${t.type}`,
        meta: formatRelativeTime(t.updatedAt || t.createdAt),
        tone,
        taskId: t.id
      });
    }

    for (const w of workers.slice(0, 2)) {
      const hbAge = w.lastHeartbeat ? Date.now() - new Date(w.lastHeartbeat).getTime() : Infinity;
      events.push({
        id: `act_wkr_${w.id}`,
        title: w.name,
        subtitle: hbAge <= 60000 ? 'Worker heartbeat active' : 'Worker disconnected',
        meta: formatRelativeTime(w.lastHeartbeat),
        tone: hbAge <= 60000 ? 'emerald' : 'amber'
      });
    }

    return events.slice(0, 5);
  }, [tasks, workers]);

  return (
    <aside className="w-[320px] xl:w-[344px] max-w-[88vw] shrink-0 bg-[#0D1028] border-l border-[#232954] flex flex-col h-full overflow-hidden text-[#CBD5E1] select-none">
      {/* Header */}
      <div className="h-14 px-4 border-b border-[#1E244D] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <div className="w-6 h-6 rounded-lg bg-[#232A63] border border-[#3E4A96] flex items-center justify-center text-[#818CF8]">
            <Folder className="w-3.5 h-3.5" />
          </div>
          <span>Project context</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMetadataCollapsed(!metadataCollapsed)}
            className="p-1.5 rounded-lg text-[#7E88B8] hover:text-white hover:bg-[#19204A] transition cursor-pointer"
            title={metadataCollapsed ? 'Expand project info' : 'Collapse project info'}
          >
            {metadataCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#7E88B8] hover:text-white hover:bg-[#19204A] transition cursor-pointer"
            title="Hide inspector panel"
            aria-label="Close inspector"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Project Overview Box */}
        <div className="rounded-xl bg-[#121638] border border-[#262E5E] p-3 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-white truncate" title={activeProject?.name}>
                {activeProject?.name || 'No project selected'}
              </div>
              <div
                className="text-[11px] font-mono text-[#8B97C7] break-all leading-snug mt-0.5"
                title={canonicalPath || 'No canonical path'}
              >
                {canonicalPath || 'No canonical workspace path'}
              </div>
            </div>
            {canonicalPath && (
              <button
                type="button"
                onClick={handleCopyPath}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#1A204D] hover:bg-[#242C66] border border-[#323C7A] text-[11px] font-mono text-[#C4B5FD] shrink-0 transition cursor-pointer"
                title="Copy exact canonical path"
              >
                {copiedPath ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            )}
          </div>

          {!metadataCollapsed && (
            <div className="space-y-2 pt-2 border-t border-[#212854] text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[#A5B4FC] font-mono min-w-0">
                  <GitBranch className="w-3.5 h-3.5 text-[#818CF8] shrink-0" />
                  <span className="truncate">{activeProject?.git?.branch || 'main'}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded ${
                      activeProject?.git?.clean === false
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {activeProject?.git?.clean === false ? 'modified' : 'clean'}
                  </span>
                </div>

                <div className="flex items-center gap-1 text-[#CBD5E1] font-mono text-[11px] truncate">
                  <Cpu className="w-3 h-3 text-[#818CF8] shrink-0" />
                  <span className="truncate max-w-[110px]">{selectedModel}</span>
                </div>
              </div>

              {/* Target Node Row */}
              <div
                className={`flex items-center justify-between gap-2 p-2 rounded-lg bg-[#0D1028] border ${targetBorderColor}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <TargetIcon className="w-3.5 h-3.5 text-[#818CF8] shrink-0" />
                  <span className="text-xs font-medium text-white truncate">{targetLabel}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {isRoutingConflict && (
                    <span title="Worker OS cannot access this workspace OS path">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    </span>
                  )}
                  <span className={`text-[11px] font-mono font-semibold ${targetStatusColor}`}>
                    {targetStatusText}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Real Workspace Files & Folders List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-[#A5B4FC]">Workspace Files</span>
            {onViewAllFiles && (
              <button
                type="button"
                onClick={onViewAllFiles}
                className="text-xs text-[#818CF8] hover:text-white transition font-medium cursor-pointer"
              >
                Open Explorer
              </button>
            )}
          </div>

          <div className="space-y-1">
            {loadingFiles ? (
              <div className="py-6 text-center text-xs text-[#7E88B8] font-mono">
                Loading project tree...
              </div>
            ) : visibleTreeItems.length === 0 ? (
              <div className="py-6 px-3 rounded-xl bg-[#111536] border border-[#212854] text-center text-xs text-[#7E88B8]">
                No files indexed in current workspace root.
              </div>
            ) : (
              visibleTreeItems.map(({ item, depth }) => {
                if (item.isDirectory) {
                  const isOpen = Boolean(expandedDirs[item.relativePath]);
                  return (
                    <button
                      key={item.relativePath}
                      type="button"
                      onClick={() =>
                        setExpandedDirs(prev => ({
                          ...prev,
                          [item.relativePath]: !prev[item.relativePath]
                        }))
                      }
                      style={{ paddingLeft: `${10 + depth * 12}px` }}
                      className="w-full flex items-center justify-between pr-2.5 py-2 rounded-xl bg-[#121638]/70 hover:bg-[#192050] border border-transparent hover:border-[#2E3870] transition text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isOpen ? (
                          <FolderOpen className="w-4 h-4 text-[#60A5FA] shrink-0" />
                        ) : (
                          <Folder className="w-4 h-4 text-[#60A5FA] shrink-0" />
                        )}
                        <span className="text-[13px] font-medium text-[#E2E8F0] truncate">
                          {item.name}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[#6772A4] shrink-0">
                        {item.children ? `${item.children.length}` : ''}
                      </span>
                    </button>
                  );
                }

                const badge = getExtBadge(item.extension, item.name);
                const isSelected = selectedFilePath === item.relativePath;

                return (
                  <button
                    key={item.relativePath}
                    type="button"
                    onClick={() => onSelectFile && onSelectFile(item.relativePath)}
                    style={{ paddingLeft: `${10 + depth * 12}px` }}
                    className={`w-full flex items-center justify-between pr-2.5 py-2 rounded-xl border transition text-left cursor-pointer ${
                      isSelected
                        ? 'bg-[#212863] border-[#6366F1] text-white'
                        : 'bg-[#121638]/70 hover:bg-[#192050] border-transparent hover:border-[#2E3870] text-[#E2E8F0]'
                    }`}
                    title={item.relativePath}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-md border flex items-center justify-center text-[10px] font-mono font-bold shrink-0 ${badge.style}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-[13px] font-medium truncate">{item.name}</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#7E88B8] shrink-0 pl-2">
                      {formatBytes(item.sizeBytes)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Real Activity Stream */}
        <div className="space-y-2 pt-2 border-t border-[#1E244D]">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A5B4FC]">
              <Activity className="w-3.5 h-3.5 text-[#818CF8]" />
              <span>Latest activity</span>
            </div>
            {onViewAllActivity && (
              <button
                type="button"
                onClick={onViewAllActivity}
                className="text-xs text-[#818CF8] hover:text-white transition font-medium cursor-pointer"
              >
                View all
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {realActivities.length === 0 ? (
              <div className="py-4 text-center text-xs text-[#7E88B8]">No recent activity recorded.</div>
            ) : (
              realActivities.map(act => (
                <div
                  key={act.id}
                  onClick={() => act.taskId && onSelectTask && onSelectTask(act.taskId)}
                  className={`flex items-center justify-between p-2 rounded-xl bg-[#121638]/70 border border-[#222954] ${
                    act.taskId ? 'hover:bg-[#192050] cursor-pointer transition' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        act.tone === 'emerald'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : act.tone === 'amber'
                          ? 'bg-amber-500/20 text-amber-300'
                          : act.tone === 'rose'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-indigo-500/20 text-indigo-300'
                      }`}
                    >
                      <Info className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-medium text-white truncate">{act.title}</span>
                      <span className="text-[11px] text-[#7E88B8] truncate">{act.subtitle}</span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-[#7E88B8] shrink-0 pl-2">
                    {act.meta}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
