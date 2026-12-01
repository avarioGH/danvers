import React from 'react';
import {
  Sparkles,
  Terminal,
  FolderGit2,
  FileCode2,
  ListTodo,
  ShieldAlert,
  Server,
  ShieldCheck,
  PanelLeftClose,
  PanelLeft,
  ChevronDown,
  Monitor,
  Laptop,
  Plus,
  Layers
} from 'lucide-react';
import { Project } from '@/lib/jarvis/types';

export type JarvisNavTab = 'workspace' | 'pc' | 'files' | 'tasks' | 'approvals' | 'workers' | 'projects' | 'ops';

interface SidebarNavigationProps {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  activeNav: JarvisNavTab;
  setActiveNav: (nav: JarvisNavTab) => void;
  tasksCount: number;
  pendingApprovalsCount: number;
  workersCount: number;
  projects: Project[];
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  activeProject?: Project | null;
  onOpenAddProjectModal: () => void;
  windowsWorkerStatus?: 'online' | 'stale' | 'offline' | 'revoked';
  windowsWorkerId?: string;
  vpsWorkerCount?: number;
}

export const SidebarNavigation: React.FC<SidebarNavigationProps> = ({
  sidebarOpen,
  setSidebarOpen,
  activeNav,
  setActiveNav,
  tasksCount,
  pendingApprovalsCount,
  workersCount,
  projects,
  selectedProjectId,
  setSelectedProjectId,
  activeProject,
  onOpenAddProjectModal,
  windowsWorkerStatus = 'offline',
  windowsWorkerId,
  vpsWorkerCount = 1
}) => {
  const navItems: Array<{
    id: JarvisNavTab;
    label: string;
    desc?: string;
    badge?: boolean;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'workspace',
      label: 'Agent Workspace',
      icon: Sparkles
    },
    {
      id: 'pc',
      label: 'PC & Antigravity',
      desc: 'Drives, files & desktop apps',
      icon: Laptop
    },
    {
      id: 'files',
      label: 'File Explorer',
      icon: FileCode2
    },
    {
      id: 'tasks',
      label: `Directives (${tasksCount})`,
      icon: ListTodo
    },
    {
      id: 'approvals',
      label: `Approvals (${pendingApprovalsCount})`,
      badge: pendingApprovalsCount > 0,
      icon: ShieldAlert
    },
    {
      id: 'workers',
      label: `Workers (${workersCount})`,
      icon: Server
    },
    {
      id: 'projects',
      label: `Sandbox Repos (${projects.length})`,
      icon: Layers
    },
    {
      id: 'ops',
      label: 'Ops & Security Audit',
      desc: 'System logs, access, and scans',
      icon: ShieldCheck
    }
  ];

  const allOperational = windowsWorkerStatus === 'online';

  return (
    <aside
      className={`hidden md:flex flex-col justify-between shrink-0 border-r border-[#232954] bg-[#0D1028] text-[#A5B4FC] transition-all duration-200 z-30 select-none relative overflow-hidden ${
        sidebarOpen ? 'w-[260px] min-w-[260px]' : 'w-[68px] min-w-[68px]'
      }`}
    >
      {/* Top Brand + Workspace + Nav */}
      <div className="flex flex-col flex-1 min-h-0 relative z-10">
        {/* Brand Header */}
        <div className="flex items-center justify-between h-14 px-3.5 border-b border-[#1E244D] shrink-0">
          {sidebarOpen ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6D5DFB] to-[#4338CA] border border-[#818CF8]/40 flex items-center justify-center text-white shadow-[0_0_16px_rgba(109,93,251,0.4)] shrink-0">
                <Terminal className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs text-white tracking-wide font-sans truncate">
                    DANVERS JARVIS
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-[#2E2B6B] text-[#C4B5FD] border border-[#4F46E5]/50 font-semibold leading-none">
                    v2.4
                  </span>
                </div>
                <span className="text-[11px] text-[#7E88B8] truncate leading-tight mt-0.5">
                  Virtual AI Operating System
                </span>
              </div>
            </div>
          ) : (
            <div className="mx-auto w-8 h-8 rounded-xl bg-gradient-to-br from-[#6D5DFB] to-[#4338CA] border border-[#818CF8]/40 flex items-center justify-center text-white">
              <Terminal className="w-4 h-4" />
            </div>
          )}

          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-lg text-[#7E88B8] hover:text-white hover:bg-[#19204A] transition cursor-pointer shrink-0"
            title={sidebarOpen ? 'Collapse Sidebar' : 'Expand Sidebar'}
            aria-label="Toggle Sidebar"
          >
            {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Active Workspace Selector Card */}
        {sidebarOpen && (
          <div className="px-3 pt-3 pb-2 shrink-0">
            <div className="flex items-center gap-1.5 p-2 rounded-xl bg-[#151A3E] border border-[#2C356E] hover:border-[#4F46E5]/70 transition">
              <div className="relative flex-1 flex items-center gap-2.5 min-w-0 cursor-pointer group">
                <div className="w-8 h-8 rounded-lg bg-[#232A63] border border-[#3E4A96] flex items-center justify-center text-[#A5B4FC] shrink-0">
                  <FolderGit2 className="w-4 h-4 text-[#818CF8]" />
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-xs font-semibold text-white truncate font-sans">
                    {activeProject?.name || 'Disposable E2E Test Project'}
                  </span>
                  <span
                    className="text-[11px] text-[#7E88B8] truncate"
                    title={activeProject?.rootPath}
                  >
                    {activeProject?.description || activeProject?.rootPath || 'Isolated agent sandbox'}
                  </span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#7E88B8] group-hover:text-white shrink-0" />
                <select
                  value={selectedProjectId}
                  onChange={e => setSelectedProjectId(e.target.value)}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  title="Switch active project workspace"
                  aria-label="Active workspace selector"
                >
                  {projects.map(p => (
                    <option key={p.id} value={p.rootPath} className="bg-[#111536] text-white">
                      {p.name} ({p.rootPath})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={onOpenAddProjectModal}
                className="p-1.5 rounded-lg text-[#9CA3D8] hover:text-white hover:bg-[#242C66] border border-transparent hover:border-[#3E4A96] transition cursor-pointer shrink-0"
                title="Register local workspace"
                aria-label="Register new workspace"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="px-3 py-1.5 space-y-1 flex-1 overflow-y-auto">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition cursor-pointer relative ${
                  isActive
                    ? 'bg-gradient-to-r from-[#5B54F1] via-[#635BFF] to-[#4F46E5] text-white font-semibold shadow-[0_4px_18px_rgba(99,91,255,0.35)] border border-[#818CF8]/40'
                    : 'text-[#9CA3D8] hover:text-white hover:bg-[#161C42] border border-transparent'
                }`}
                title={!sidebarOpen ? item.label : undefined}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-[#7E88B8]'
                  }`}
                />
                {sidebarOpen && (
                  <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] truncate">{item.label}</span>
                      {item.badge && (
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                      )}
                    </div>
                    {item.desc && (
                      <span
                        className={`text-[11px] truncate leading-tight mt-0.5 ${
                          isActive ? 'text-indigo-100/80' : 'text-[#6772A4]'
                        }`}
                      >
                        {item.desc}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Cosmic Horizon Artwork + System Status */}
      <div className="relative shrink-0 mt-auto">
        {sidebarOpen && (
          <div className="relative h-28 w-full overflow-hidden pointer-events-none select-none -mb-3">
            <img
              src="/jarvis/sidebar-horizon.png"
              alt=""
              className="w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0D1028] via-transparent to-[#0D1028]" />
          </div>
        )}

        <div className="p-3 relative z-10 bg-[#0D1028]/90 border-t border-[#1E244D]">
          {sidebarOpen ? (
            <div className="rounded-xl bg-[#111536]/95 border border-[#252D5C] p-3 space-y-2.5 shadow-lg">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-white">System Status</div>
                <div
                  className={`flex items-center gap-1.5 text-[11px] font-medium ${
                    allOperational ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      allOperational ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  <span>
                    {allOperational ? 'All Systems Operational' : 'Check Worker Connectivity'}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 pt-1 border-t border-[#1E2550]">
                {/* Windows Local Row */}
                <div
                  className="flex items-center justify-between text-xs py-1"
                  title={windowsWorkerId ? `Worker ID: ${windowsWorkerId}` : 'Windows Local Worker'}
                >
                  <div className="flex items-center gap-2 min-w-0 text-[#CBD5E1]">
                    <Laptop className="w-3.5 h-3.5 text-[#818CF8] shrink-0" />
                    <span className="truncate font-medium">Windows Local</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase tracking-wide ${
                      windowsWorkerStatus === 'online'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                        : windowsWorkerStatus === 'stale'
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                        : 'bg-red-500/15 text-red-400 border border-red-500/35'
                    }`}
                  >
                    {windowsWorkerStatus === 'online'
                      ? 'ONLINE'
                      : windowsWorkerStatus === 'stale'
                      ? 'STALE'
                      : 'OFFLINE'}
                  </span>
                </div>

                {/* VPS Row */}
                <div className="flex items-center justify-between text-xs py-1">
                  <div className="flex items-center gap-2 min-w-0 text-[#CBD5E1]">
                    <Server className="w-3.5 h-3.5 text-[#818CF8] shrink-0" />
                    <span className="truncate font-medium">VPS (Control Core)</span>
                  </div>
                  <span
                    className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 uppercase tracking-wide"
                    title={`${vpsWorkerCount} registered node(s)`}
                  >
                    ONLINE
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5 py-1">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  windowsWorkerStatus === 'online' ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'
                }`}
                title={`Windows Local: ${windowsWorkerStatus}`}
              />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" title="VPS: ONLINE" />
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
