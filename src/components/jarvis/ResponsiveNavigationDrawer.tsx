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
  X,
  Layers,
  Laptop
} from 'lucide-react';
import { Project } from '@/lib/jarvis/types';
import type { JarvisNavTab } from './SidebarNavigation';

interface ResponsiveNavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeNav: JarvisNavTab;
  setActiveNav: (nav: JarvisNavTab) => void;
  tasksCount: number;
  pendingApprovalsCount: number;
  workersCount: number;
  projects: Project[];
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
}

export const ResponsiveNavigationDrawer: React.FC<ResponsiveNavigationDrawerProps> = ({
  isOpen,
  onClose,
  activeNav,
  setActiveNav,
  tasksCount,
  pendingApprovalsCount,
  workersCount,
  projects,
  selectedProjectId,
  setSelectedProjectId
}) => {
  if (!isOpen) return null;

  const navItems: Array<{
    id: JarvisNavTab;
    label: string;
    badge?: boolean;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'workspace', label: 'Agent Workspace', icon: Sparkles },
    { id: 'pc', label: 'PC & Antigravity', icon: Laptop },
    { id: 'files', label: 'File Explorer', icon: FileCode2 },
    { id: 'tasks', label: `Directives (${tasksCount})`, icon: ListTodo },
    {
      id: 'approvals',
      label: `Approvals (${pendingApprovalsCount})`,
      badge: pendingApprovalsCount > 0,
      icon: ShieldAlert
    },
    { id: 'workers', label: `Workers (${workersCount})`, icon: Server },
    { id: 'projects', label: `Sandbox Repos (${projects.length})`, icon: Layers },
    { id: 'ops', label: 'Ops & Security Audit', icon: ShieldCheck }
  ];

  return (
    <div className="md:hidden fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="relative w-[280px] max-w-[82vw] bg-[#0D1028] border-r border-[#232954] flex flex-col justify-between h-full p-4 z-50 text-[#CBD5E1]">
        <div className="space-y-4 overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#1E244D]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6D5DFB] to-[#4338CA] border border-[#818CF8]/40 flex items-center justify-center text-white">
                <Terminal className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs text-white">DANVERS JARVIS</span>
                  <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-[#2E2B6B] text-[#C4B5FD]">
                    v2.4
                  </span>
                </div>
                <span className="text-[11px] text-[#7E88B8]">Virtual AI Operating System</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#7E88B8] hover:text-white hover:bg-[#19204A]"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Project Selector */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-mono text-[#7E88B8] uppercase">Active Project</span>
            <div className="relative">
              <FolderGit2 className="w-4 h-4 text-[#818CF8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedProjectId}
                onChange={e => {
                  setSelectedProjectId(e.target.value);
                  onClose();
                }}
                className="w-full bg-[#151A3E] border border-[#2C356E] rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#6D5DFB]"
              >
                {projects.map(p => (
                  <option key={p.id} value={p.rootPath} className="bg-[#111536]">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="space-y-1 pt-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-[13px] transition cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#5B54F1] to-[#4F46E5] text-white font-semibold shadow-md'
                      : 'text-[#9CA3D8] hover:text-white hover:bg-[#161C42]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-[#7E88B8]'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-[#1E244D] text-[11px] text-[#7E88B8] font-mono">
          <span>DANVERS JARVIS v2.4 • Control Core</span>
        </div>
      </div>
    </div>
  );
};
