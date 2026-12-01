'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Terminal,
  ShieldAlert,
  Cpu,
  ListTodo,
  FolderGit2,
  Play,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Check,
  X,
  Server,
  GitBranch,
  FileCode2,
  Search,
  ChevronRight,
  PanelRightClose,
  PanelRight,
  Activity,
  Copy,
  ShieldCheck,
  FolderPlus,
  Trash2,
  Menu,
  ArrowLeft,
  Home,
  Moon,
  Sparkles,
  Bell,
  GitCommit,
  FlaskConical,
  RotateCcw,
  Ban,
  Loader2,
  Laptop,
  HardDrive,
  ExternalLink,
  Folder,
  ArrowUp,
  AppWindow
} from 'lucide-react';
import Link from 'next/link';

import { getWorkerState } from '@/components/jarvis/WorkerStatusBadge';
import { SidebarNavigation, JarvisNavTab } from '@/components/jarvis/SidebarNavigation';
import { DirectiveComposer } from '@/components/jarvis/DirectiveComposer';
import { TaskLifecycle } from '@/components/jarvis/TaskLifecycle';
import { ExecutionLogPanel } from '@/components/jarvis/ExecutionLogPanel';
import { ProjectContextInspector } from '@/components/jarvis/ProjectContextInspector';
import { ResponsiveNavigationDrawer } from '@/components/jarvis/ResponsiveNavigationDrawer';
import { Task, Project, WorkerTelemetry, ProviderStatus, FileTreeItem } from '@/lib/jarvis/types';
import type { PcTelemetrySnapshot } from '@/lib/jarvis/pc-bridge';

type WorkspaceSubTab = 'tasks' | 'diff' | 'tests' | 'security';
type ThemeAccent = 'violet' | 'midnight';

export default function JarvisAgentWorkspace() {
  // Navigation & Panel States
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<JarvisNavTab>('workspace');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceSubTab>('tasks');

  // Theme & Popover Controls
  const [themeMode, setThemeMode] = useState<ThemeAccent>('violet');
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [showFilePickerModal, setShowFilePickerModal] = useState(false);
  const [filePickerQuery, setFilePickerQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Ops / Security Data
  const [opsData, setOpsData] = useState<any>(null);
  const [loadingOps, setLoadingOps] = useState(false);

  // PC & Antigravity Control Hub States
  const [pcTelemetry, setPcTelemetry] = useState<PcTelemetrySnapshot | null>(null);
  const [pcBrowsePath, setPcBrowsePath] = useState('C:\\');
  const [pcPathInput, setPcPathInput] = useState('C:\\');
  const [pcDirItems, setPcDirItems] = useState<FileTreeItem[]>([]);
  const [pcBrowseLoading, setPcBrowseLoading] = useState(false);
  const [pcBrowseError, setPcBrowseError] = useState<string | null>(null);
  const [pcPreviewFile, setPcPreviewFile] = useState<string | null>(null);
  const [pcPreviewContent, setPcPreviewContent] = useState<string | null>(null);
  const [pcPreviewLoading, setPcPreviewLoading] = useState(false);
  const [pcAppSearch, setPcAppSearch] = useState('');
  const [pcQuickLaunchInput, setPcQuickLaunchInput] = useState('');
  const [pcActionLoading, setPcActionLoading] = useState<string | null>(null);
  const [pcActionFeedback, setPcActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Backend Data States
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [workers, setWorkers] = useState<WorkerTelemetry[]>([]);
  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Active Task & Selection
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Task Creation Form Inputs
  const [directiveTitle, setDirectiveTitle] = useState('');
  const [directiveDescription, setDirectiveDescription] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedTaskType, setSelectedTaskType] = useState<Task['type']>('code_read');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('pc_worker_local');
  const [selectedModel, setSelectedModel] = useState<string>('qwen2.5-coder:3b');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Action States
  const [analyzingTaskId, setAnalyzingTaskId] = useState<string | null>(null);
  const [resolvingApprovalId, setResolvingApprovalId] = useState<string | null>(null);
  const [mutatingTaskId, setMutatingTaskId] = useState<string | null>(null);

  // Filter & Search in Directives Pipeline
  const [taskFilterStatus, setTaskFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // File Explorer State
  const [fileTree, setFileTree] = useState<FileTreeItem[]>([]);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(false);

  // Workspace Registration Modal
  const [showAddProjectModal, setShowAddProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectPath, setNewProjectPath] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');

  // Auto-open inspector on desktop mount + load saved theme
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (window.innerWidth >= 1024) {
        setInspectorOpen(true);
      }
      const savedTheme = window.localStorage.getItem('jarvis_theme_mode');
      if (savedTheme === 'midnight' || savedTheme === 'violet') {
        setThemeMode(savedTheme);
      }
    }
  }, []);

  // Ctrl+K Global Search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotificationsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleThemeMode = () => {
    const next: ThemeAccent = themeMode === 'violet' ? 'midnight' : 'violet';
    setThemeMode(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('jarvis_theme_mode', next);
    }
  };

  // Fetch telemetry & state from backend
  const fetchTelemetry = async () => {
    setIsRefreshing(true);
    try {
      const [resTasks, resProjects, resModels, resWorkers, resPc] = await Promise.all([
        fetch('/api/jarvis/tasks'),
        fetch('/api/jarvis/projects'),
        fetch('/api/jarvis/models'),
        fetch('/api/jarvis/workers'),
        fetch('/api/jarvis/pc?action=telemetry')
      ]);

      if (resTasks.ok) {
        const d = await resTasks.json();
        const incomingTasks: Task[] = d.tasks || [];
        setTasks(incomingTasks);
        setSelectedTaskId(prev => prev || (incomingTasks[0]?.id ?? null));
      }

      if (resProjects.ok) {
        const d = await resProjects.json();
        const incomingProjects: Project[] = d.projects || [];
        setProjects(incomingProjects);
        setSelectedProjectId(prev => prev || (incomingProjects[0]?.rootPath ?? ''));
      }

      if (resModels.ok) {
        const d = await resModels.json();
        setProviders(d.providers || null);
      }

      if (resWorkers.ok) {
        const d = await resWorkers.json();
        setWorkers(d.workers || []);
      }

      if (resPc.ok) {
        const d = await resPc.json();
        if (d.telemetry) {
          setPcTelemetry(d.telemetry);
        }
      }
    } catch (err) {
      console.error('Failed to sync Jarvis workspace data:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const loadPcDirectory = async (dirPath: string) => {
    const target = (dirPath || 'C:\\').trim();
    setPcBrowseLoading(true);
    setPcBrowseError(null);
    setPcBrowsePath(target);
    setPcPathInput(target);
    try {
      const res = await fetch(`/api/jarvis/pc?action=list_dir&path=${encodeURIComponent(target)}&depth=0`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to read Windows directory.');
      }
      setPcDirItems(data.items || []);
      if (data.path) {
        setPcBrowsePath(data.path);
        setPcPathInput(data.path);
      }
    } catch (err: unknown) {
      setPcBrowseError((err as Error).message);
      setPcDirItems([]);
    } finally {
      setPcBrowseLoading(false);
    }
  };

  const readPcFileContent = async (fullPath: string) => {
    setPcPreviewFile(fullPath);
    setPcPreviewLoading(true);
    setPcPreviewContent(null);
    try {
      const res = await fetch(`/api/jarvis/pc?action=read_file&path=${encodeURIComponent(fullPath)}`);
      const data = await res.json();
      if (!res.ok) {
        setPcPreviewContent(`[Error: ${data.error || 'Unable to read file'}]`);
      } else {
        setPcPreviewContent(data.content ?? '');
      }
    } catch (err: unknown) {
      setPcPreviewContent(`[Network Error: ${(err as Error).message}]`);
    } finally {
      setPcPreviewLoading(false);
    }
  };

  const handleLaunchPcAction = async (
    action: 'launch_app' | 'open_in_antigravity',
    payload: { appQuery?: string; targetPath?: string; label?: string }
  ) => {
    const key = `${action}:${payload.appQuery || payload.targetPath || 'default'}`;
    setPcActionLoading(key);
    setPcActionFeedback(null);
    try {
      const res = await fetch('/api/jarvis/pc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          appQuery: payload.appQuery,
          targetPath: payload.targetPath
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Command failed on Windows PC.');
      }
      setPcActionFeedback({
        type: 'success',
        text: data.data?.message || `Executed ${payload.label || action} on Windows PC.`
      });
    } catch (err: unknown) {
      setPcActionFeedback({
        type: 'error',
        text: (err as Error).message
      });
    } finally {
      setPcActionLoading(null);
    }
  };

  const fetchOpsDiagnostics = async () => {
    setLoadingOps(true);
    try {
      const res = await fetch('/api/jarvis/ops');
      if (res.ok) {
        const d = await res.json();
        setOpsData(d);
      }
    } catch (e) {
      console.error('Ops fetch failed:', e);
    } finally {
      setLoadingOps(false);
    }
  };

  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 7000);
    return () => clearInterval(interval);
  }, []);

  // Fetch file tree whenever selected project changes
  useEffect(() => {
    if (!selectedProjectId) return;
    setLoadingFiles(true);
    fetch(`/api/jarvis/files?root=${encodeURIComponent(selectedProjectId)}`)
      .then(res => res.json())
      .then(data => {
        setFileTree(data.items || []);
        setLoadingFiles(false);
      })
      .catch(err => {
        console.error('Failed to load file tree:', err);
        setLoadingFiles(false);
      });
  }, [selectedProjectId]);

  const activeProject = useMemo(() => {
    return projects.find(p => p.rootPath === selectedProjectId) || projects[0] || null;
  }, [projects, selectedProjectId]);

  // Auto-align selected worker with active project OS to prevent routing conflicts
  useEffect(() => {
    const root = activeProject?.rootPath;
    if (!root) return;
    if (root.startsWith('/')) {
      setSelectedWorkerId('vps_worker_remote');
    } else if (/^[a-zA-Z]:[/\\]/.test(root)) {
      setSelectedWorkerId('pc_worker_local');
    }
  }, [activeProject?.rootPath]);

  // Auto-fetch Ops diagnostics when Security Scan tab or Ops page opens
  useEffect(() => {
    if ((activeNav === 'ops' || (activeNav === 'workspace' && workspaceTab === 'security')) && !opsData && !loadingOps) {
      fetchOpsDiagnostics();
    }
    if (activeNav === 'pc' && pcDirItems.length === 0 && !pcBrowseLoading) {
      loadPcDirectory(pcBrowsePath);
    }
  }, [activeNav, workspaceTab]);

  // Select file & read content
  const handleSelectFile = (relPath: string, openExplorer = false) => {
    setSelectedFilePath(relPath);
    setFileContent(null);
    if (openExplorer) {
      setActiveNav('files');
    }
    if (!selectedProjectId) return;
    fetch(`/api/jarvis/files?root=${encodeURIComponent(selectedProjectId)}&file=${encodeURIComponent(relPath)}`)
      .then(res => res.json())
      .then(data => {
        if (data.content !== undefined) {
          setFileContent(data.content);
        } else {
          setFileContent(`[Error reading file: ${data.error || 'Unknown error'}]`);
        }
      })
      .catch(err => setFileContent(`[Fetch error: ${err.message}]`));
  };

  const selectedTask = useMemo(() => {
    return tasks.find(t => t.id === selectedTaskId) || tasks[0] || null;
  }, [tasks, selectedTaskId]);

  const pendingApprovals = useMemo(() => {
    return tasks.filter(t => t.status === 'awaiting_approval' && t.approvalRequest?.status === 'pending');
  }, [tasks]);

  // Identify latest active Windows Local Worker
  const windowsWorker = useMemo(() => {
    const eligible = workers.filter(
      w => w.status === 'active' && w.name.toLowerCase().includes('windows')
    );
    if (eligible.length === 0) return null;
    return eligible.reduce((latest, current) => {
      const latestTime = latest.lastHeartbeat ? new Date(latest.lastHeartbeat).getTime() : 0;
      const currentTime = current.lastHeartbeat ? new Date(current.lastHeartbeat).getTime() : 0;
      if (currentTime > latestTime) return current;
      if (latestTime > currentTime) return latest;
      return new Date(current.registeredAt).getTime() > new Date(latest.registeredAt).getTime()
        ? current
        : latest;
    });
  }, [workers]);

  const windowsWorkerState = useMemo(() => {
    return getWorkerState(windowsWorker?.status, windowsWorker?.lastHeartbeat, 60000);
  }, [windowsWorker]);

  const onlineWorkersCount = useMemo(() => {
    return workers.filter(w => getWorkerState(w.status, w.lastHeartbeat, 60000).state === 'online').length;
  }, [workers]);

  const localOllamaOnline = Boolean(providers?.local_ollama?.reachable);

  // Flattened files for Search & Project File Picker
  const flattenedFiles = useMemo(() => {
    const list: Array<{ name: string; relativePath: string; sizeBytes?: number; extension?: string }> = [];
    const walk = (nodes: FileTreeItem[]) => {
      for (const n of nodes) {
        if (!n.isDirectory) {
          list.push({
            name: n.name,
            relativePath: n.relativePath,
            sizeBytes: n.sizeBytes,
            extension: n.extension
          });
        }
        if (n.children) walk(n.children);
      }
    };
    walk(fileTree);
    return list;
  }, [fileTree]);

  // Trigger real execution/analysis on backend
  const handleTriggerAnalysis = async (taskId: string, modelOverride?: string) => {
    setAnalyzingTaskId(taskId);
    try {
      const res = await fetch(`/api/jarvis/tasks/${taskId}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: modelOverride || selectedModel })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitFeedback({ type: 'error', text: payload.error || 'Task execution failed.' });
      } else if (payload.delegatedToWindowsWorker) {
        setSubmitFeedback({
          type: 'success',
          text: 'Directive sent to Windows PC Agent — executing on your PC...'
        });
        setTimeout(fetchTelemetry, 2000);
        setTimeout(fetchTelemetry, 4500);
      } else {
        setSubmitFeedback({ type: 'success', text: 'Directive executed successfully.' });
      }
      await fetchTelemetry();
    } catch (err: unknown) {
      setSubmitFeedback({ type: 'error', text: `Network error: ${(err as Error).message}` });
    } finally {
      setAnalyzingTaskId(null);
    }
  };

  // Submit & immediately run directive (with automatic Windows PC & Antigravity app intent detection)
  const handleCreateDirective = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle = directiveTitle.trim() || directiveDescription.trim().slice(0, 72);
    if (!resolvedTitle || !selectedProjectId) return;

    const fullText = `${resolvedTitle} ${directiveDescription}`.trim();
    const looksLikeAppOrAntigravityLaunch =
      selectedTaskType === 'pc_action' ||
      (/^(tolong\s+)?(coba\s+)?(mohon\s+)?(buka|bukakan|jalankan|nyalakan|open|launch|start)\b/i.test(resolvedTitle) &&
        !/\b(file|code|bug|error|audit)\b/i.test(resolvedTitle)) ||
      (/\b(antigravity|aplikasi)\b/i.test(fullText) && /\b(buka|bukakan|jalankan|open|launch|start)\b/i.test(fullText));

    const effectiveTaskType: Task['type'] =
      looksLikeAppOrAntigravityLaunch && selectedTaskType === 'code_read' ? 'pc_action' : selectedTaskType;
    const effectiveWorkerId =
      effectiveTaskType === 'pc_action' || /^[a-zA-Z]:[/\\]/.test(selectedProjectId)
        ? 'pc_worker_local'
        : selectedWorkerId;
    const effectiveWorkspaceRoot =
      effectiveTaskType === 'pc_action' && !/^[a-zA-Z]:[/\\]/.test(selectedProjectId)
        ? pcTelemetry?.quickRoots?.[0]?.path || 'C:\\'
        : selectedProjectId;

    setIsSubmitting(true);
    setSubmitFeedback(null);

    try {
      const res = await fetch('/api/jarvis/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: resolvedTitle,
          description: directiveDescription.trim(),
          type: effectiveTaskType,
          permissionLevel: effectiveTaskType === 'security_audit' ? 1 : effectiveTaskType === 'code_edit' ? 2 : 1,
          workerId: effectiveWorkerId,
          scope: {
            workspaceRoot: effectiveWorkspaceRoot,
            allowedPaths: selectedFilePath ? [selectedFilePath] : [],
            readOnly: effectiveTaskType === 'code_read' || effectiveTaskType === 'security_audit'
          }
        })
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to submit directive.');
      }

      const created = await res.json();
      setDirectiveTitle('');
      setDirectiveDescription('');

      if (created.task?.id) {
        setSelectedTaskId(created.task.id);
        setWorkspaceTab('tasks');
        await fetchTelemetry();
        await handleTriggerAnalysis(created.task.id, selectedModel);
      }
    } catch (err: unknown) {
      setSubmitFeedback({ type: 'error', text: (err as Error).message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelTask = async (taskId: string) => {
    setMutatingTaskId(taskId);
    try {
      const res = await fetch(`/api/jarvis/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled', message: 'Cancelled by operator via Workspace UI' })
      });
      if (!res.ok) {
        const err = await res.json();
        setSubmitFeedback({ type: 'error', text: err.error || 'Cancel failed.' });
      }
      await fetchTelemetry();
    } catch (err: unknown) {
      setSubmitFeedback({ type: 'error', text: (err as Error).message });
    } finally {
      setMutatingTaskId(null);
    }
  };

  const handleRetryTask = async (taskId: string) => {
    setMutatingTaskId(taskId);
    try {
      const res = await fetch(`/api/jarvis/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'queued', message: 'Re-queued for retry by operator.' })
      });
      if (!res.ok) {
        const err = await res.json();
        setSubmitFeedback({ type: 'error', text: err.error || 'Retry transition failed.' });
        return;
      }
      await fetchTelemetry();
      await handleTriggerAnalysis(taskId, selectedModel);
    } catch (err: unknown) {
      setSubmitFeedback({ type: 'error', text: (err as Error).message });
    } finally {
      setMutatingTaskId(null);
    }
  };

  const handleResolveApproval = async (taskId: string, approved: boolean) => {
    setResolvingApprovalId(taskId);
    try {
      const res = await fetch(`/api/jarvis/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'resolve_approval',
          approved,
          reason: approved ? 'Authorized by Operator via Workspace UI' : 'Rejected by Operator via Workspace UI'
        })
      });

      if (!res.ok) {
        const err = await res.json();
        setSubmitFeedback({ type: 'error', text: `Approval Failed: ${err.error}` });
      } else {
        setSubmitFeedback({
          type: 'success',
          text: approved ? 'Approval authorized and promoted.' : 'Approval rejected and task cancelled.'
        });
        await fetchTelemetry();
      }
    } catch (err: unknown) {
      setSubmitFeedback({ type: 'error', text: `Network error: ${(err as Error).message}` });
    } finally {
      setResolvingApprovalId(null);
    }
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim() || !newProjectPath.trim()) return;

    try {
      const res = await fetch('/api/jarvis/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newProjectName.trim(),
          rootPath: newProjectPath.trim(),
          description: newProjectDesc.trim()
        })
      });

      if (!res.ok) {
        const err = await res.json();
        alert(`Failed to add project: ${err.error}`);
        return;
      }

      const d = await res.json();
      setShowAddProjectModal(false);
      setNewProjectName('');
      setNewProjectPath('');
      setNewProjectDesc('');
      await fetchTelemetry();
      setSelectedProjectId(d.workspace.rootPath);
    } catch (err) {
      alert(`Network error: ${(err as Error).message}`);
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!confirm('Remove workspace from Jarvis? (Files on disk will remain untouched)')) return;
    try {
      const res = await fetch(`/api/jarvis/projects?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        await fetchTelemetry();
      }
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      const matchesStatus = taskFilterStatus === 'all' || t.status === taskFilterStatus;
      const matchesSearch =
        !searchQuery ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.id.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [tasks, taskFilterStatus, searchQuery]);

  // Search results for top header Search bar
  const searchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { files: [], tasks: [] };
    return {
      files: flattenedFiles.filter(f => f.relativePath.toLowerCase().includes(q)).slice(0, 5),
      tasks: tasks.filter(t => t.title.toLowerCase().includes(q)).slice(0, 5)
    };
  }, [globalSearch, flattenedFiles, tasks]);

  // Recursive file tree renderer
  const renderTree = (items: FileTreeItem[]) => {
    return (
      <div className="space-y-0.5 font-mono text-xs">
        {items.map(item => (
          <div key={item.relativePath}>
            {item.isDirectory ? (
              <details className="group">
                <summary className="flex items-center gap-1.5 py-1.5 px-2 rounded-lg hover:bg-[#19204A] cursor-pointer text-[#CBD5E1]">
                  <ChevronRight className="w-3.5 h-3.5 text-[#7E88B8] group-open:rotate-90 transition-transform" />
                  <FolderGit2 className="w-3.5 h-3.5 text-[#818CF8]" />
                  <span className="truncate">{item.name}</span>
                </summary>
                <div className="pl-4 border-l border-[#252D5C] ml-2">
                  {item.children && renderTree(item.children)}
                </div>
              </details>
            ) : (
              <button
                type="button"
                onClick={() => handleSelectFile(item.relativePath)}
                className={`w-full flex items-center justify-between py-1.5 px-2 rounded-lg text-left transition cursor-pointer ${
                  selectedFilePath === item.relativePath
                    ? 'bg-[#282F70] text-white border border-[#6366F1]/60'
                    : 'text-[#9CA3D8] hover:text-white hover:bg-[#19204A]'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <FileCode2 className="w-3.5 h-3.5 text-[#7E88B8] shrink-0" />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="text-[10px] text-[#6772A4] shrink-0">
                  {item.sizeBytes ? `${(item.sizeBytes / 1024).toFixed(1)}k` : ''}
                </span>
              </button>
            )}
          </div>
        ))}
      </div>
    );
  };

  // Diff viewer text for selected task
  const activeDiffText = selectedTask?.approvalRequest?.diffSnapshot || selectedTask?.result?.diff || '';

  const rootBgClass =
    themeMode === 'midnight'
      ? 'bg-[#060914]'
      : 'bg-[#090B1E]';

  return (
    <div
      className={`flex h-screen w-screen overflow-hidden ${rootBgClass} text-[#E2E8F0] font-sans antialiased selection:bg-[#6366F1]/30 selection:text-white`}
    >
      {/* MOBILE TOP BAR */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-12 bg-[#0D1028]/95 border-b border-[#232954] px-3 flex items-center justify-between z-30 backdrop-blur-md">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 rounded-lg text-[#A5B4FC] hover:text-white hover:bg-[#19204A] transition cursor-pointer"
            aria-label="Open Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-xs tracking-wide text-white flex items-center gap-1.5 truncate">
            DANVERS JARVIS
            <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-[#2E2B6B] text-[#C4B5FD]">
              v2.4
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            href="/dashboard"
            className="px-2 py-1 rounded-lg text-[11px] font-mono text-[#CBD5E1] hover:text-white bg-[#151A3E] border border-[#2C356E] flex items-center gap-1"
          >
            <ArrowLeft className="w-3 h-3" /> OS
          </Link>
          <button
            type="button"
            onClick={() => setInspectorOpen(!inspectorOpen)}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              inspectorOpen
                ? 'text-white bg-[#5B54F1] border border-[#818CF8]'
                : 'text-[#A5B4FC] hover:text-white bg-[#151A3E] border border-[#2C356E]'
            }`}
            title="Toggle Project Context Inspector"
            aria-label="Toggle Inspector"
          >
            <Activity className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* MOBILE NAVIGATION DRAWER */}
      <ResponsiveNavigationDrawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        activeNav={activeNav}
        setActiveNav={setActiveNav}
        tasksCount={tasks.length}
        pendingApprovalsCount={pendingApprovals.length}
        workersCount={workers.length}
        projects={projects}
        selectedProjectId={selectedProjectId}
        setSelectedProjectId={setSelectedProjectId}
      />

      {/* COLUMN A: LEFT SIDEBAR (DESKTOP) */}
      <SidebarNavigation
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        activeNav={activeNav}
        setActiveNav={setActiveNav}
        tasksCount={tasks.length}
        pendingApprovalsCount={pendingApprovals.length}
        workersCount={workers.length}
        projects={projects}
        selectedProjectId={selectedProjectId}
        setSelectedProjectId={setSelectedProjectId}
        activeProject={activeProject}
        onOpenAddProjectModal={() => setShowAddProjectModal(true)}
        windowsWorkerStatus={windowsWorkerState.state}
        windowsWorkerId={windowsWorker?.id}
        vpsWorkerCount={onlineWorkersCount || 1}
      />

      {/* COLUMN B: CENTRAL AGENT WORKSPACE */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden pt-12 md:pt-0">
        {/* TOP NAVIGATION & SEARCH BAR */}
        <header className="hidden md:flex h-14 border-b border-[#1E244D] bg-[#0B0E24]/80 px-5 lg:px-6 items-center justify-between shrink-0 gap-4 relative z-30">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-[13px] min-w-0">
            <button
              type="button"
              onClick={() => setActiveNav('workspace')}
              className="text-[#8B97C7] hover:text-white transition cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <Home className="w-3.5 h-3.5 text-[#818CF8]" />
              <span>Workspace</span>
            </button>
            <span className="text-[#4F5A8E]">/</span>
            <span className="text-white font-semibold truncate">
              {activeProject?.name || 'Disposable E2E Test Project'}
            </span>
          </div>

          {/* Search + Theme + Notifications + Inspector Toggle + Avatar */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Search Box with Dropdown */}
            <div className="relative">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#7E88B8] absolute left-3 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={globalSearch}
                  onFocus={() => setSearchFocused(true)}
                  onChange={e => {
                    setGlobalSearch(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder="Search files, tasks, or actions..."
                  className="w-64 lg:w-80 bg-[#121638] hover:bg-[#161B44] focus:bg-[#161B44] border border-[#283166] focus:border-[#6D5DFB] rounded-xl pl-9 pr-14 py-1.5 text-xs text-white placeholder-[#7E88B8] focus:outline-none transition"
                />
                <span className="text-[10px] font-mono text-[#8B97C7] bg-[#1A204D] border border-[#2E3870] px-1.5 py-0.5 rounded absolute right-2 pointer-events-none">
                  Ctrl + K
                </span>
              </div>

              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute right-0 top-full mt-2 w-96 rounded-xl bg-[#111536] border border-[#323C7A] shadow-2xl p-2 z-50 space-y-2 text-xs">
                  <div className="flex items-center justify-between px-2 py-1 text-[11px] font-mono text-[#7E88B8]">
                    <span>Search Results</span>
                    <button
                      type="button"
                      onClick={() => {
                        setGlobalSearch('');
                        setSearchFocused(false);
                      }}
                      className="hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>

                  {searchMatches.files.length === 0 && searchMatches.tasks.length === 0 ? (
                    <div className="py-4 text-center text-[#7E88B8]">No matching files or tasks.</div>
                  ) : (
                    <>
                      {searchMatches.files.map(f => (
                        <button
                          key={f.relativePath}
                          type="button"
                          onClick={() => {
                            handleSelectFile(f.relativePath, true);
                            setSearchFocused(false);
                          }}
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[#1E2556] text-left cursor-pointer"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <FileCode2 className="w-3.5 h-3.5 text-[#818CF8]" />
                            <span className="text-white truncate">{f.relativePath}</span>
                          </span>
                          <span className="text-[10px] font-mono text-[#7E88B8]">File</span>
                        </button>
                      ))}
                      {searchMatches.tasks.map(t => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelectedTaskId(t.id);
                            setActiveNav('workspace');
                            setWorkspaceTab('tasks');
                            setSearchFocused(false);
                          }}
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[#1E2556] text-left cursor-pointer"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <ListTodo className="w-3.5 h-3.5 text-[#C4B5FD]" />
                            <span className="text-white truncate">{t.title}</span>
                          </span>
                          <span className="text-[10px] font-mono text-[#8B97C7]">{t.status}</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Theme Accent Toggle */}
            <button
              type="button"
              onClick={toggleThemeMode}
              className="p-2 text-[#A5B4FC] hover:text-white transition rounded-xl bg-[#121638] hover:bg-[#1A204D] border border-[#262E5E] cursor-pointer"
              title={`Theme: ${themeMode === 'violet' ? 'Cosmic Violet' : 'Midnight Blue'} (click to toggle)`}
              aria-label="Toggle theme accent"
            >
              {themeMode === 'violet' ? <Sparkles className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="p-2 text-[#A5B4FC] hover:text-white transition rounded-xl bg-[#121638] hover:bg-[#1A204D] border border-[#262E5E] relative cursor-pointer"
                title="Task & approval notifications"
                aria-label="Notifications"
              >
                <Bell className="w-3.5 h-3.5" />
                {pendingApprovals.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-amber-400 absolute top-1.5 right-1.5 animate-pulse" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 rounded-xl bg-[#111536] border border-[#323C7A] shadow-2xl p-3 z-50 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-white pb-1.5 border-b border-[#232954]">
                    <span>Notifications ({pendingApprovals.length} pending)</span>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-[#7E88B8] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-1.5">
                    {pendingApprovals.length === 0 && tasks.length === 0 ? (
                      <div className="py-4 text-center text-xs text-[#7E88B8]">No alerts.</div>
                    ) : (
                      <>
                        {pendingApprovals.map(t => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setSelectedTaskId(t.id);
                              setActiveNav('approvals');
                              setNotificationsOpen(false);
                            }}
                            className="w-full text-left p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 text-xs cursor-pointer"
                          >
                            <div className="font-semibold text-amber-300 truncate">
                              Approval Required: {t.title}
                            </div>
                            <div className="text-[11px] text-amber-200/75 truncate">
                              {t.approvalRequest?.action}
                            </div>
                          </button>
                        ))}
                        {tasks.slice(0, 4).map(t => (
                          <button
                            key={`n_${t.id}`}
                            type="button"
                            onClick={() => {
                              setSelectedTaskId(t.id);
                              setActiveNav('workspace');
                              setNotificationsOpen(false);
                            }}
                            className="w-full text-left p-2 rounded-lg bg-[#161B42] hover:bg-[#1E2556] text-xs cursor-pointer"
                          >
                            <div className="font-medium text-white truncate">{t.title}</div>
                            <div className="text-[11px] text-[#7E88B8] font-mono">
                              {t.status} • {new Date(t.updatedAt || t.createdAt).toLocaleTimeString()}
                            </div>
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Toggle Right Inspector */}
            <button
              type="button"
              onClick={() => setInspectorOpen(!inspectorOpen)}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                inspectorOpen
                  ? 'bg-[#262E69] text-white border-[#6366F1]'
                  : 'text-[#A5B4FC] hover:text-white bg-[#121638] border-[#262E5E] hover:bg-[#1A204D]'
              }`}
              title={inspectorOpen ? 'Hide Project Context Inspector' : 'Show Project Context Inspector'}
              aria-label="Toggle Project Inspector"
            >
              {inspectorOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRight className="w-4 h-4" />}
            </button>

            {/* User Avatar */}
            <div
              className="w-8 h-8 rounded-full bg-gradient-to-br from-[#6D5DFB] to-[#4F46E5] text-white border border-[#A5B4FC]/40 flex items-center justify-center font-bold text-xs select-none shadow-sm"
              title="Operator Session Active"
            >
              D
            </div>
          </div>
        </header>

        {/* CENTRAL WORKSPACE CONTENT */}
        <div className="flex-1 overflow-y-auto p-4 md:p-5 lg:p-6 flex flex-col min-h-0">
          {activeNav === 'workspace' && (
            <div className="w-full flex-1 flex flex-col gap-4 min-h-0">
              {/* Hero Banner + Composer + Execution Row */}
              <DirectiveComposer
                directiveTitle={directiveTitle}
                setDirectiveTitle={setDirectiveTitle}
                directiveDescription={directiveDescription}
                setDirectiveDescription={setDirectiveDescription}
                selectedTaskType={selectedTaskType}
                setSelectedTaskType={setSelectedTaskType}
                selectedWorkerId={selectedWorkerId}
                setSelectedWorkerId={setSelectedWorkerId}
                selectedModel={selectedModel}
                setSelectedModel={setSelectedModel}
                providers={providers}
                activeProjectName={activeProject?.name}
                branchName={activeProject?.git?.branch || 'main'}
                selectedFilePath={selectedFilePath}
                onClearSelectedFile={() => setSelectedFilePath(null)}
                onSubmit={handleCreateDirective}
                isSubmitting={isSubmitting}
                isAnalyzing={Boolean(analyzingTaskId)}
                workerOnline={windowsWorkerState.state === 'online'}
                modelOnline={localOllamaOnline}
                isWindowsWorkspace={Boolean(activeProject?.rootPath && /^[a-zA-Z]:[/\\]/.test(activeProject.rootPath))}
                onOpenProjectFiles={() => setShowFilePickerModal(true)}
              />

              {submitFeedback && (
                <div
                  className={`px-3.5 py-2.5 rounded-xl text-xs border flex items-center justify-between shrink-0 ${
                    submitFeedback.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                  }`}
                >
                  <span>{submitFeedback.text}</span>
                  <button
                    type="button"
                    onClick={() => setSubmitFeedback(null)}
                    className="text-current opacity-70 hover:opacity-100 ml-2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* SUB-TABS BAR + TASK SELECTOR */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E244D] shrink-0">
                <div className="flex items-center gap-6 text-[13px] font-medium overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setWorkspaceTab('tasks')}
                    className={`inline-flex items-center gap-2 pb-2.5 border-b-2 transition cursor-pointer shrink-0 ${
                      workspaceTab === 'tasks'
                        ? 'text-white border-[#7C3AED] font-semibold'
                        : 'text-[#8B97C7] border-transparent hover:text-white'
                    }`}
                  >
                    <ListTodo className="w-4 h-4 text-[#818CF8]" />
                    <span>Tasks</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWorkspaceTab('diff')}
                    className={`inline-flex items-center gap-2 pb-2.5 border-b-2 transition cursor-pointer shrink-0 ${
                      workspaceTab === 'diff'
                        ? 'text-white border-[#7C3AED] font-semibold'
                        : 'text-[#8B97C7] border-transparent hover:text-white'
                    }`}
                  >
                    <GitCommit className="w-4 h-4 text-[#818CF8]" />
                    <span>Diff &amp; Changes</span>
                    {activeDiffText && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-[#2E2B6B] text-[#C4B5FD]">
                        diff
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setWorkspaceTab('tests')}
                    className={`inline-flex items-center gap-2 pb-2.5 border-b-2 transition cursor-pointer shrink-0 ${
                      workspaceTab === 'tests'
                        ? 'text-white border-[#7C3AED] font-semibold'
                        : 'text-[#8B97C7] border-transparent hover:text-white'
                    }`}
                  >
                    <FlaskConical className="w-4 h-4 text-[#818CF8]" />
                    <span>Tests</span>
                    {selectedTask?.result?.testResults && selectedTask.result.testResults.length > 0 && (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                          selectedTask.result.testResults.every(r => r.passed)
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {selectedTask.result.testResults.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setWorkspaceTab('security')}
                    className={`inline-flex items-center gap-2 pb-2.5 border-b-2 transition cursor-pointer shrink-0 ${
                      workspaceTab === 'security'
                        ? 'text-white border-[#7C3AED] font-semibold'
                        : 'text-[#8B97C7] border-transparent hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 text-[#818CF8]" />
                    <span>Security Scan</span>
                  </button>
                </div>

                {/* Quick Task Picker + Sync */}
                <div className="flex items-center gap-2 pb-2">
                  <select
                    value={selectedTaskId || ''}
                    onChange={e => setSelectedTaskId(e.target.value)}
                    aria-label="Select task"
                    className="bg-[#121638] border border-[#262E5E] rounded-lg px-2.5 py-1.5 text-xs text-white cursor-pointer focus:outline-none focus:border-[#6D5DFB] max-w-[220px] truncate"
                  >
                    {tasks.length === 0 ? (
                      <option value="">No tasks queued</option>
                    ) : (
                      tasks.map(t => (
                        <option key={t.id} value={t.id} className="bg-[#111536]">
                          [{t.status}] {t.title}
                        </option>
                      ))
                    )}
                  </select>
                  <button
                    type="button"
                    onClick={fetchTelemetry}
                    className="p-1.5 rounded-lg bg-[#121638] border border-[#262E5E] text-[#9CA3D8] hover:text-white cursor-pointer transition"
                    title="Refresh telemetry"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* SUB-TAB PANEL AREA (FILLS REMAINING VIEWPORT) */}
              {workspaceTab === 'tasks' && (
                <div className="flex-1 flex flex-col gap-3.5 min-h-[300px]">
                  {selectedTask ? (
                    <>
                      {/* Selected Task Card + Lifecycle Strip */}
                      <div className="rounded-2xl border border-[#262E5E] bg-[#111536] p-4 shadow-lg space-y-3 shrink-0">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center border shrink-0 ${
                                selectedTask.status === 'succeeded'
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                                  : selectedTask.status === 'failed' || selectedTask.status === 'cancelled'
                                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                                  : 'bg-[#232A63] border-[#6366F1]/50 text-[#A5B4FC]'
                              }`}
                            >
                              {selectedTask.status === 'succeeded' ? (
                                <CheckCircle2 className="w-5 h-5" />
                              ) : selectedTask.status === 'failed' || selectedTask.status === 'cancelled' ? (
                                <XCircle className="w-5 h-5" />
                              ) : (
                                <Activity className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-sm sm:text-[15px] font-semibold text-white truncate">
                                {selectedTask.title}
                              </h3>
                              <p className="text-xs text-[#8B97C7] truncate">
                                {selectedTask.description || 'Execute directive against active sandbox workspace.'}
                              </p>
                            </div>
                          </div>

                          {/* Status Badge + Timestamps + Quick Actions */}
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {selectedTask.status === 'queued' && (
                              <button
                                type="button"
                                onClick={() => handleTriggerAnalysis(selectedTask.id)}
                                disabled={analyzingTaskId === selectedTask.id}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#5B54F1] hover:bg-[#4F46E5] text-white text-xs font-medium cursor-pointer transition disabled:opacity-50"
                              >
                                {analyzingTaskId === selectedTask.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Play className="w-3 h-3 fill-current" />
                                )}
                                <span>Run Now</span>
                              </button>
                            )}

                            {selectedTask.status === 'failed' && (
                              <button
                                type="button"
                                onClick={() => handleRetryTask(selectedTask.id)}
                                disabled={mutatingTaskId === selectedTask.id}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#232A63] hover:bg-[#2F3882] border border-[#4F46E5]/50 text-white text-xs font-medium cursor-pointer transition"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Retry</span>
                              </button>
                            )}

                            {(selectedTask.status === 'queued' ||
                              selectedTask.status === 'assigned' ||
                              selectedTask.status === 'running') && (
                              <button
                                type="button"
                                onClick={() => handleCancelTask(selectedTask.id)}
                                disabled={mutatingTaskId === selectedTask.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-medium cursor-pointer transition"
                              >
                                <Ban className="w-3 h-3" />
                                <span>Cancel</span>
                              </button>
                            )}

                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium border ${
                                selectedTask.status === 'succeeded'
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                  : selectedTask.status === 'awaiting_approval'
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35 animate-pulse'
                                  : selectedTask.status === 'running' || selectedTask.status === 'assigned'
                                  ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50'
                                  : selectedTask.status === 'failed'
                                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                                  : 'bg-[#1D2452] text-[#A5B4FC] border-[#323C7A]'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-current" />
                              <span className="capitalize">{selectedTask.status.replace('_', ' ')}</span>
                            </span>

                            <span className="text-xs font-mono text-[#7E88B8]">
                              {new Date(selectedTask.createdAt).toLocaleDateString()} {new Date(selectedTask.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[#1E2550]">
                          <TaskLifecycle task={selectedTask} />
                        </div>

                        {selectedTask.status === 'awaiting_approval' && selectedTask.approvalRequest && (
                          <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
                                <ShieldAlert className="w-4 h-4" />
                                <span>Operator Signoff Required — Code Promotion Gate</span>
                              </div>
                              <span className="text-[11px] font-mono text-amber-200/70">
                                {selectedTask.approvalRequest.id}
                              </span>
                            </div>
                            <p className="text-xs text-amber-100/90 font-mono">
                              {selectedTask.approvalRequest.description}
                            </p>
                            <div className="flex flex-wrap justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setWorkspaceTab('diff')}
                                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1A204D] text-white border border-[#323C7A] hover:bg-[#242C66] cursor-pointer"
                              >
                                Inspect Diff
                              </button>
                              <button
                                type="button"
                                onClick={() => handleResolveApproval(selectedTask.id, false)}
                                disabled={resolvingApprovalId === selectedTask.id}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" /> Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => handleResolveApproval(selectedTask.id, true)}
                                disabled={resolvingApprovalId === selectedTask.id}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600/30 text-emerald-200 border border-emerald-500/50 hover:bg-emerald-600/40 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" /> Authorize &amp; Promote
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Execution Log Panel (expands to fill remaining viewport) */}
                      <ExecutionLogPanel task={selectedTask} fillHeight />
                    </>
                  ) : (
                    <div className="flex-1 rounded-2xl border border-[#262E5E] bg-[#111536] p-10 flex flex-col items-center justify-center text-center gap-3">
                      <Sparkles className="w-8 h-8 text-[#818CF8]" />
                      <div className="text-sm font-semibold text-white">Ready to run your first directive</div>
                      <p className="text-xs text-[#8B97C7] max-w-md">
                        Enter a task in the composer above or choose an Example preset, then click Run analysis to inspect logs, diffs, and test results.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {workspaceTab === 'diff' && (
                <div className="flex-1 rounded-2xl border border-[#262E5E] bg-[#0D1028] flex flex-col overflow-hidden min-h-[280px]">
                  <div className="px-4 py-3 bg-[#111536] border-b border-[#232954] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <GitCommit className="w-4 h-4 text-[#818CF8]" />
                      <span>Diff &amp; Code Changes</span>
                      {selectedTask?.approvalRequest?.diffHash && (
                        <span className="text-[11px] font-mono text-[#7E88B8]">
                          SHA256: {selectedTask.approvalRequest.diffHash.slice(0, 12)}...
                        </span>
                      )}
                    </div>
                    {selectedTask?.result?.changedFiles && selectedTask.result.changedFiles.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTask.result.changedFiles.map((f, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded-md bg-[#1D2452] border border-[#323C7A] text-[11px] font-mono text-[#C4B5FD]"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 font-mono text-xs bg-[#090B1E]">
                    {activeDiffText ? (
                      <div className="space-y-0.5 leading-relaxed">
                        {activeDiffText.split('\n').map((line, i) => {
                          const cls = line.startsWith('+') && !line.startsWith('+++')
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : line.startsWith('-') && !line.startsWith('---')
                            ? 'bg-rose-500/15 text-rose-300'
                            : line.startsWith('@@')
                            ? 'text-[#818CF8] bg-[#181F4A]/60'
                            : 'text-[#CBD5E1]';
                          return (
                            <div key={i} className={`px-2 py-0.5 rounded whitespace-pre-wrap break-all ${cls}`}>
                              {line || ' '}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2 font-sans">
                        <GitCommit className="w-7 h-7 text-[#4F5A8E]" />
                        <div className="text-sm font-medium text-white">No code diff for selected task</div>
                        <p className="text-xs text-[#8B97C7] max-w-md">
                          Read-only analysis tasks do not modify files. Select Controlled code edit mode to generate an isolated Git worktree diff.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {workspaceTab === 'tests' && (
                <div className="flex-1 rounded-2xl border border-[#262E5E] bg-[#0D1028] flex flex-col overflow-hidden min-h-[280px]">
                  <div className="px-4 py-3 bg-[#111536] border-b border-[#232954] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <FlaskConical className="w-4 h-4 text-[#818CF8]" />
                      <span>Automated Verification Results</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTaskType('test_run');
                        setDirectiveTitle(`Run verification suite on ${activeProject?.name || 'workspace'}`);
                        setDirectiveDescription('Execute isolated verification checks and record test exit status.');
                      }}
                      className="px-3 py-1 rounded-lg bg-[#232A63] hover:bg-[#2F3882] border border-[#4F46E5]/50 text-xs font-medium text-white cursor-pointer"
                    >
                      Prepare Test Run
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#090B1E]">
                    {selectedTask?.result?.testResults && selectedTask.result.testResults.length > 0 ? (
                      selectedTask.result.testResults.map((tr, i) => (
                        <div key={i} className="rounded-xl border border-[#262E5E] bg-[#111536] p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs text-white font-semibold">{tr.command}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono text-[#7E88B8]">{tr.durationMs}ms</span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                                  tr.passed
                                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/35'
                                }`}
                              >
                                {tr.passed ? 'PASSED' : `FAILED (${tr.exitCode})`}
                              </span>
                            </div>
                          </div>
                          <pre className="p-3 rounded-lg bg-[#090B1E] border border-[#1E244D] font-mono text-xs text-[#CBD5E1] whitespace-pre-wrap overflow-x-auto max-h-60">
                            {tr.output}
                          </pre>
                        </div>
                      ))
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2">
                        <FlaskConical className="w-7 h-7 text-[#4F5A8E]" />
                        <div className="text-sm font-medium text-white">No test runs attached to this task</div>
                        <p className="text-xs text-[#8B97C7] max-w-md">
                          Run an Isolated test run or Controlled code edit directive to inspect stdout, exit codes, and timings here.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {workspaceTab === 'security' && (
                <div className="flex-1 rounded-2xl border border-[#262E5E] bg-[#0D1028] flex flex-col overflow-hidden min-h-[280px]">
                  <div className="px-4 py-3 bg-[#111536] border-b border-[#232954] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <ShieldCheck className="w-4 h-4 text-[#818CF8]" />
                      <span>Live Security &amp; Infrastructure Scan</span>
                    </div>
                    <button
                      type="button"
                      onClick={fetchOpsDiagnostics}
                      disabled={loadingOps}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#5B54F1] hover:bg-[#4F46E5] text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingOps ? 'animate-spin' : ''}`} />
                      <span>{loadingOps ? 'Scanning...' : 'Scan Now'}</span>
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#090B1E]">
                    {opsData ? (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="p-3 rounded-xl bg-[#111536] border border-[#262E5E]">
                            <div className="text-[11px] font-mono text-[#7E88B8]">HOST</div>
                            <div className="text-sm font-bold text-white mt-0.5 truncate">
                              {opsData.host?.hostname || 'Control Core'}
                            </div>
                            <div className="text-xs text-[#8B97C7] font-mono">
                              {opsData.host?.platform} • {opsData.host?.cpuCount || 4} vCPU
                            </div>
                          </div>
                          <div className="p-3 rounded-xl bg-[#111536] border border-[#262E5E]">
                            <div className="text-[11px] font-mono text-[#7E88B8]">MEMORY</div>
                            <div className="text-sm font-bold text-white mt-0.5">
                              {opsData.host?.memory?.usedPercentage ?? 0}% used
                            </div>
                            <div className="text-xs text-[#8B97C7] font-mono">
                              Free: {((opsData.host?.memory?.freeBytes || 0) / 1024 ** 3).toFixed(2)} GB
                            </div>
                          </div>
                          <div className="p-3 rounded-xl bg-[#111536] border border-[#262E5E]">
                            <div className="text-[11px] font-mono text-[#7E88B8]">WORKERS</div>
                            <div className="text-sm font-bold text-[#C4B5FD] mt-0.5">
                              {opsData.workers?.activeCount ?? 0} / {opsData.workers?.totalRegistered ?? workers.length} Online
                            </div>
                            <div className="text-xs text-[#8B97C7] font-mono">Heartbeat verified</div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {(opsData.findings || []).map((f: any) => (
                            <div key={f.id} className="p-3.5 rounded-xl bg-[#111536] border border-[#262E5E] space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-white">{f.title}</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-[#232A63] text-[#C4B5FD]">
                                  {f.severity}
                                </span>
                              </div>
                              <p className="text-xs text-[#9CA3D8]">{f.evidence}</p>
                              <p className="text-xs text-[#7E88B8]">Recommendation: {f.recommendation}</p>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className="py-10 text-center text-xs text-[#7E88B8]">
                        {loadingOps ? 'Running infrastructure diagnostics...' : 'Click Scan Now to inspect security telemetry.'}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: PC & ANTIGRAVITY CONTROL HUB */}
          {activeNav === 'pc' && (
            <div className="w-full space-y-5">
              {/* Top Hero Header */}
              <div className="rounded-2xl border border-[#2D366E] bg-gradient-to-br from-[#14193D] via-[#1B2054] to-[#111536] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xl">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#6D5DFB] to-[#4338CA] border border-[#A5B4FC]/40 flex items-center justify-center text-white shrink-0">
                    <Laptop className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-lg sm:text-xl font-bold text-white">
                        PC &amp; Antigravity Control Hub
                      </h1>
                      <span
                        className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                          windowsWorkerState.state === 'online'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                        }`}
                      >
                        {windowsWorkerState.state === 'online' ? 'PC AGENT ONLINE' : 'PC AGENT OFFLINE'}
                      </span>
                    </div>
                    <p className="text-xs text-[#B4BFE8] mt-1">
                      {pcTelemetry
                        ? `Connected to ${pcTelemetry.hostname} (${pcTelemetry.username}) • ${pcTelemetry.drives.length} drives & ${pcTelemetry.installedApps.length} desktop apps indexed`
                        : 'Waiting for Windows PC Agent telemetry sync (scripts/run-windows-worker.mjs)...'}
                    </p>
                  </div>
                </div>

                {/* Quick Natural Command Input */}
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    if (!pcQuickLaunchInput.trim()) return;
                    handleLaunchPcAction('launch_app', {
                      appQuery: pcQuickLaunchInput.trim(),
                      label: pcQuickLaunchInput.trim()
                    });
                    setPcQuickLaunchInput('');
                  }}
                  className="flex items-center gap-2 w-full lg:w-auto"
                >
                  <input
                    type="text"
                    value={pcQuickLaunchInput}
                    onChange={e => setPcQuickLaunchInput(e.target.value)}
                    placeholder="Ketik aplikasi / folder (e.g. Chrome, TATALORA)..."
                    className="flex-1 lg:w-72 px-3.5 py-2 rounded-xl bg-[#0B0E26] border border-[#2D366E] focus:border-[#7C3AED] text-xs text-white placeholder-[#7E88B8] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!pcQuickLaunchInput.trim() || Boolean(pcActionLoading)}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6D5DFB] to-[#7C3AED] hover:brightness-110 text-white text-xs font-semibold cursor-pointer disabled:opacity-45 shrink-0"
                  >
                    Buka di PC
                  </button>
                </form>
              </div>

              {pcActionFeedback && (
                <div
                  className={`px-4 py-3 rounded-xl text-xs border flex items-center justify-between ${
                    pcActionFeedback.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                  }`}
                >
                  <span>{pcActionFeedback.text}</span>
                  <button
                    type="button"
                    onClick={() => setPcActionFeedback(null)}
                    className="opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* CARD 1: GOOGLE ANTIGRAVITY INTEGRATION */}
              <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#232A63] border border-[#4F46E5]/50 flex items-center justify-center text-[#C4B5FD]">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-white">Google Antigravity IDE Bridge</h2>
                      <p className="text-xs font-mono text-[#7E88B8]">
                        {pcTelemetry?.antigravity?.exePath || 'C:\\Users\\Billion\\AppData\\Local\\Programs\\Antigravity\\Antigravity.exe'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleLaunchPcAction('open_in_antigravity', {
                        targetPath: '',
                        label: 'Google Antigravity'
                      })
                    }
                    disabled={Boolean(pcActionLoading)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#5B54F1] to-[#7C3AED] hover:brightness-110 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Launch Antigravity</span>
                  </button>
                </div>

                {/* Quick Open Workspaces in Antigravity */}
                <div className="space-y-2">
                  <div className="text-[11px] font-mono text-[#8B97C7] uppercase">
                    Open Workspace Directly in Antigravity
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {(pcTelemetry?.antigravity?.recentWorkspaces || []).map(wsPath => (
                      <div
                        key={wsPath}
                        className="p-3 rounded-xl bg-[#121638] border border-[#262E5E] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {wsPath.split('\\').pop() || wsPath}
                          </div>
                          <div className="text-[11px] font-mono text-[#7E88B8] truncate" title={wsPath}>
                            {wsPath}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleLaunchPcAction('open_in_antigravity', {
                              targetPath: wsPath,
                              label: `Antigravity (${wsPath})`
                            })
                          }
                          disabled={Boolean(pcActionLoading)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#232A63] hover:bg-[#313A85] border border-[#4F46E5]/50 text-[11px] font-medium text-white shrink-0 cursor-pointer transition"
                        >
                          Open
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Discovered Antigravity Skills */}
                {pcTelemetry?.antigravity?.skills && pcTelemetry.antigravity.skills.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#1E244D]">
                    <div className="text-[11px] font-mono text-[#8B97C7] uppercase">
                      Antigravity Built-in Skills ({pcTelemetry.antigravity.skills.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {pcTelemetry.antigravity.skills.map(skill => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-lg bg-[#161B42] border border-[#293266] text-[11px] font-mono text-[#C4B5FD]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* CARD 2: INSTALLED DESKTOP APPLICATIONS LAUNCHER */}
              <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <AppWindow className="w-4 h-4 text-[#818CF8]" />
                    <h2 className="text-sm font-bold text-white">
                      Installed PC Applications ({pcTelemetry?.installedApps?.length || 0})
                    </h2>
                  </div>

                  <div className="relative w-full sm:w-72">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#7E88B8]" />
                    <input
                      type="text"
                      value={pcAppSearch}
                      onChange={e => setPcAppSearch(e.target.value)}
                      placeholder="Filter apps (Chrome, Telegram, Notion...)"
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#121638] border border-[#262E5E] text-xs text-white focus:outline-none focus:border-[#6D5DFB]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-72 overflow-y-auto pr-1">
                  {(pcTelemetry?.installedApps || [])
                    .filter(
                      app =>
                        !pcAppSearch.trim() ||
                        app.name.toLowerCase().includes(pcAppSearch.toLowerCase()) ||
                        (app.category || '').toLowerCase().includes(pcAppSearch.toLowerCase())
                    )
                    .map(app => (
                      <div
                        key={app.id}
                        className="p-3 rounded-xl bg-[#121638] border border-[#262E5E] hover:border-[#434E99] flex items-center justify-between gap-2 transition"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate" title={app.name}>
                            {app.name}
                          </div>
                          <div className="text-[10px] font-mono text-[#7E88B8] truncate">
                            {app.category || app.kind}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleLaunchPcAction('launch_app', {
                              appQuery: app.name,
                              label: app.name
                            })
                          }
                          disabled={Boolean(pcActionLoading)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#232A63] hover:bg-[#5B54F1] border border-[#3E4A96] text-[11px] font-medium text-white shrink-0 cursor-pointer transition"
                        >
                          Buka di PC
                        </button>
                      </div>
                    ))}
                </div>
              </div>

              {/* CARD 3: FULL WINDOWS PC FILE & DRIVE EXPLORER */}
              <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <HardDrive className="w-4 h-4 text-[#818CF8]" />
                    <h2 className="text-sm font-bold text-white">Full Windows PC Drive &amp; File Explorer</h2>
                  </div>

                  {/* Drive Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(pcTelemetry?.drives || [{ name: 'C:\\', totalBytes: 0, freeBytes: 0 }, { name: 'D:\\', totalBytes: 0, freeBytes: 0 }]).map(drv => (
                      <button
                        key={drv.name}
                        type="button"
                        onClick={() => loadPcDirectory(drv.name)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-mono transition cursor-pointer ${
                          pcBrowsePath.toUpperCase().startsWith(drv.name.toUpperCase())
                            ? 'bg-[#282F70] border-[#6366F1] text-white font-semibold'
                            : 'bg-[#121638] border-[#262E5E] text-[#A5B4FC] hover:text-white'
                        }`}
                      >
                        {drv.name}
                        {drv.totalBytes > 0 && (
                          <span className="ml-1.5 text-[10px] text-[#7E88B8]">
                            ({Math.round(drv.freeBytes / 1024 ** 3)} GB free)
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Path Bar */}
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    loadPcDirectory(pcPathInput);
                  }}
                  className="flex flex-wrap items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      const clean = pcBrowsePath.replace(/\\+$/, '');
                      const idx = clean.lastIndexOf('\\');
                      const parent = idx > 2 ? clean.slice(0, idx) : `${clean.slice(0, 2)}\\`;
                      loadPcDirectory(parent);
                    }}
                    className="px-3 py-2 rounded-xl bg-[#121638] border border-[#262E5E] hover:border-[#434E99] text-xs text-white flex items-center gap-1 cursor-pointer"
                    title="Go up one folder"
                  >
                    <ArrowUp className="w-3.5 h-3.5" /> Up
                  </button>

                  <input
                    type="text"
                    value={pcPathInput}
                    onChange={e => setPcPathInput(e.target.value)}
                    className="flex-1 min-w-[220px] px-3.5 py-2 rounded-xl bg-[#090B1E] border border-[#262E5E] focus:border-[#6D5DFB] font-mono text-xs text-white focus:outline-none"
                  />

                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#232A63] hover:bg-[#2F3882] border border-[#4F46E5]/50 text-xs font-medium text-white cursor-pointer"
                  >
                    Browse
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleLaunchPcAction('open_in_antigravity', {
                        targetPath: pcBrowsePath,
                        label: `Antigravity (${pcBrowsePath})`
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#5B54F1] to-[#7C3AED] hover:brightness-110 text-xs font-semibold text-white cursor-pointer"
                  >
                    Open Folder in Antigravity
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProjectId(pcBrowsePath);
                      setActiveNav('workspace');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#161B42] hover:bg-[#1E2556] border border-[#2E3870] text-xs font-medium text-[#C4B5FD] cursor-pointer"
                  >
                    Use in Workspace
                  </button>
                </form>

                {pcBrowseError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-300 font-mono">
                    {pcBrowseError}
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Directory Entries */}
                  <div className="rounded-xl bg-[#090B1E] border border-[#1E244D] p-3 h-80 overflow-y-auto space-y-1">
                    {pcBrowseLoading ? (
                      <div className="py-12 text-center text-xs font-mono text-[#7E88B8]">
                        Reading directory on Windows PC...
                      </div>
                    ) : pcDirItems.length === 0 ? (
                      <div className="py-12 text-center text-xs font-mono text-[#7E88B8]">
                        Folder is empty or unavailable.
                      </div>
                    ) : (
                      pcDirItems.map(item => {
                        const base = pcBrowsePath.replace(/[\\/]+$/, '');
                        const fullItemPath = `${base}\\${item.name}`;
                        return (
                          <button
                            key={fullItemPath}
                            type="button"
                            onClick={() =>
                              item.isDirectory ? loadPcDirectory(fullItemPath) : readPcFileContent(fullItemPath)
                            }
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-left transition cursor-pointer ${
                              pcPreviewFile === fullItemPath
                                ? 'bg-[#282F70] text-white'
                                : 'hover:bg-[#151A3E] text-[#CBD5E1]'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {item.isDirectory ? (
                                <Folder className="w-4 h-4 text-[#60A5FA] shrink-0" />
                              ) : (
                                <FileCode2 className="w-4 h-4 text-[#818CF8] shrink-0" />
                              )}
                              <span className="truncate font-mono">{item.name}</span>
                            </span>
                            <span className="text-[10px] font-mono text-[#7E88B8] shrink-0 pl-2">
                              {item.isDirectory
                                ? 'DIR'
                                : item.sizeBytes !== undefined
                                ? `${item.sizeBytes < 1024 ? `${item.sizeBytes} B` : `${(item.sizeBytes / 1024).toFixed(1)} KB`}`
                                : ''}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Inline Redacted File Preview */}
                  <div className="rounded-xl bg-[#090B1E] border border-[#1E244D] p-3 h-80 flex flex-col">
                    <div className="flex items-center justify-between pb-2 border-b border-[#1E244D] mb-2 shrink-0">
                      <span className="text-xs font-mono text-white truncate">
                        {pcPreviewFile || 'Click any file to preview safely'}
                      </span>
                      {pcPreviewContent && (
                        <button
                          type="button"
                          onClick={() => navigator.clipboard.writeText(pcPreviewContent)}
                          className="p-1 rounded text-[#9CA3D8] hover:text-white cursor-pointer"
                          title="Copy redacted file content"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex-1 overflow-auto font-mono text-xs text-[#CBD5E1]">
                      {pcPreviewLoading ? (
                        <div className="py-12 text-center text-[#7E88B8]">Reading file from PC...</div>
                      ) : pcPreviewContent !== null ? (
                        <pre className="whitespace-pre-wrap break-words">{pcPreviewContent}</pre>
                      ) : (
                        <div className="py-12 text-center text-[#7E88B8] font-sans">
                          Select a file on the left to inspect its contents (SSH keys blocked &amp; secrets redacted).
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FILE EXPLORER */}
          {activeNav === 'files' && (
            <div className="w-full flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 min-h-0">
              <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-4 flex flex-col min-h-[420px]">
                <div className="flex items-center justify-between pb-3 border-b border-[#1E244D] mb-2">
                  <span className="text-xs font-mono font-semibold text-white flex items-center gap-1.5">
                    <FolderGit2 className="w-4 h-4 text-[#818CF8]" />
                    Project Tree
                  </span>
                  <div className="flex items-center gap-2">
                    {selectedProjectId && /^[a-zA-Z]:[/\\]/.test(selectedProjectId) && (
                      <button
                        type="button"
                        onClick={() =>
                          handleLaunchPcAction('open_in_antigravity', {
                            targetPath: selectedProjectId,
                            label: selectedProjectId
                          })
                        }
                        className="px-2 py-0.5 rounded-md bg-[#232A63] hover:bg-[#313A85] border border-[#4F46E5]/50 text-[10px] font-medium text-white cursor-pointer"
                        title="Open this Windows folder in Google Antigravity"
                      >
                        Antigravity
                      </button>
                    )}
                    <span className="text-[11px] font-mono text-[#7E88B8]">
                      {loadingFiles ? 'Scanning...' : `${fileTree.length} roots`}
                    </span>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto">
                  {loadingFiles ? (
                    <div className="text-[#7E88B8] text-xs text-center py-8 font-mono">Scanning directory...</div>
                  ) : fileTree.length > 0 ? (
                    renderTree(fileTree)
                  ) : (
                    <div className="text-[#7E88B8] text-xs text-center py-8 font-mono">
                      No files found in workspace root.
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-2 bg-[#0D1028] border border-[#232954] rounded-2xl p-4 flex flex-col min-h-[420px]">
                <div className="flex items-center justify-between pb-3 border-b border-[#1E244D] mb-2">
                  <span className="text-xs font-mono text-white flex items-center gap-1.5 truncate">
                    <FileCode2 className="w-4 h-4 text-[#818CF8] shrink-0" />
                    <span className="truncate">{selectedFilePath || 'Select a file to inspect'}</span>
                  </span>
                  {fileContent && (
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(fileContent)}
                      className="p-1.5 rounded-lg text-[#9CA3D8] hover:text-white hover:bg-[#19204A] cursor-pointer"
                      title="Copy file content"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex-1 bg-[#090B1E] border border-[#1E244D] rounded-xl p-3.5 font-mono text-xs overflow-auto text-[#CBD5E1]">
                  {fileContent ? (
                    <pre className="whitespace-pre-wrap">{fileContent}</pre>
                  ) : (
                    <div className="text-[#7E88B8] text-center py-12 font-sans">
                      Click any file in the tree to read its contents.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DIRECTIVES PIPELINE */}
          {activeNav === 'tasks' && (
            <div className="w-full space-y-4">
              <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-center gap-2">
                  <ListTodo className="w-4 h-4 text-[#818CF8]" />
                  <span className="text-sm font-semibold text-white">Directives Pipeline</span>
                  <span className="text-xs font-mono text-[#7E88B8]">({tasks.length} total)</span>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#7E88B8]" />
                    <input
                      type="text"
                      placeholder="Search tasks..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-[#121638] border border-[#262E5E] rounded-lg text-xs text-white focus:outline-none focus:border-[#6D5DFB] font-mono"
                    />
                  </div>

                  <select
                    value={taskFilterStatus}
                    onChange={e => setTaskFilterStatus(e.target.value)}
                    className="px-2.5 py-1.5 bg-[#121638] border border-[#262E5E] rounded-lg text-xs text-white focus:outline-none focus:border-[#6D5DFB] font-mono"
                  >
                    <option value="all">All States</option>
                    <option value="queued">Queued</option>
                    <option value="running">Running</option>
                    <option value="awaiting_approval">Awaiting Approval</option>
                    <option value="succeeded">Succeeded</option>
                    <option value="failed">Failed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="bg-[#0D1028] border border-[#232954] rounded-2xl overflow-hidden divide-y divide-[#1E244D]">
                {filteredTasks.length === 0 ? (
                  <div className="p-12 text-center text-[#7E88B8] text-xs font-mono">
                    No directives found matching current filter.
                  </div>
                ) : (
                  filteredTasks.map(t => (
                    <div
                      key={t.id}
                      onClick={() => {
                        setSelectedTaskId(t.id);
                        setActiveNav('workspace');
                        setWorkspaceTab('tasks');
                      }}
                      className={`p-4 flex items-center justify-between hover:bg-[#151A3E] transition cursor-pointer ${
                        selectedTaskId === t.id ? 'bg-[#1B2052]' : ''
                      }`}
                    >
                      <div className="space-y-1 min-w-0 pr-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                              t.status === 'succeeded'
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                                : t.status === 'awaiting_approval'
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35 animate-pulse'
                                : t.status === 'running'
                                ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/50'
                                : t.status === 'failed'
                                ? 'bg-rose-500/15 text-rose-300 border border-rose-500/35'
                                : 'bg-[#1D2452] text-[#A5B4FC]'
                            }`}
                          >
                            {t.status}
                          </span>
                          <span className="text-xs font-mono text-[#7E88B8] truncate">{t.id}</span>
                          <span className="text-xs text-[#7E88B8] font-mono">
                            {new Date(t.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <h4 className="text-sm font-medium text-white truncate">{t.title}</h4>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[11px] font-mono text-[#A5B4FC] px-2.5 py-1 rounded-lg bg-[#121638] border border-[#262E5E]">
                          {t.workerId || 'pc_worker_local'}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#7E88B8]" />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: OPERATOR APPROVALS */}
          {activeNav === 'approvals' && (
            <div className="w-full space-y-4">
              <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-5">
                <div className="flex items-center gap-2 text-amber-300 mb-1">
                  <ShieldAlert className="w-5 h-5" />
                  <h2 className="text-sm font-bold">Operator Authorization Queue</h2>
                </div>
                <p className="text-xs text-[#8B97C7]">
                  Level 3 directives (branch promotions, production changes) require operator review and SHA-256 diff verification before promotion.
                </p>
              </div>

              {pendingApprovals.length === 0 ? (
                <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-12 text-center text-[#7E88B8] text-xs font-mono">
                  No actions currently pending operator authorization.
                </div>
              ) : (
                pendingApprovals.map(t => (
                  <div key={t.id} className="bg-[#0D1028] border border-amber-500/40 rounded-2xl p-5 space-y-4">
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/35 font-bold">
                          SENSITIVE LEVEL 3 DIRECTIVE
                        </span>
                        <h3 className="text-sm font-bold text-white mt-2">{t.approvalRequest?.action || t.title}</h3>
                        <p className="text-xs text-[#9CA3D8]">{t.approvalRequest?.description}</p>
                      </div>
                      <span className="text-xs font-mono text-[#7E88B8]">{t.id}</span>
                    </div>

                    <div className="p-3 bg-[#090B1E] rounded-xl border border-[#232954] font-mono text-xs text-[#CBD5E1]">
                      Target Entity: <span className="text-amber-300">{t.approvalRequest?.target || t.scope.workspaceRoot}</span>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => handleResolveApproval(t.id, false)}
                        className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-xl bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30 transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveApproval(t.id, true)}
                        className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-xl bg-emerald-600/30 text-emerald-200 border border-emerald-500/50 hover:bg-emerald-600/40 transition cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Authorize Execution
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 5: WORKERS TELEMETRY */}
          {activeNav === 'workers' && (
            <div className="w-full space-y-4">
              <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-4 flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4 text-[#818CF8]" />
                  <span className="text-sm font-semibold text-white">Registered Worker Daemons</span>
                </div>
                <span className="text-xs font-mono text-[#A5B4FC]">
                  {onlineWorkersCount} active daemon(s)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {workers.map(w => {
                  const state = getWorkerState(w.status, w.lastHeartbeat, 60000);
                  return (
                    <div key={w.id} className="bg-[#0D1028] border border-[#232954] rounded-2xl p-4 space-y-3 font-mono text-xs">
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{w.name}</div>
                          <div className="text-[11px] text-[#7E88B8] truncate">{w.id}</div>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                            state.state === 'online'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                              : state.state === 'stale'
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                              : 'bg-[#1D2452] text-[#8B97C7] border border-[#323C7A]'
                          }`}
                        >
                          {state.label}
                        </span>
                      </div>

                      <div className="text-[11px] space-y-1 text-[#8B97C7] border-t border-[#1E244D] pt-2">
                        <div className="flex justify-between">
                          <span>Last Heartbeat:</span>
                          <span className="text-white">
                            {w.lastHeartbeat ? new Date(w.lastHeartbeat).toLocaleTimeString() : 'Never'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Current Lease:</span>
                          <span className="text-[#C4B5FD]">{w.currentTaskId || 'Idle'}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {w.capabilities.map((cap: string, i: number) => (
                          <span key={i} className="px-2 py-0.5 bg-[#121638] border border-[#262E5E] rounded-md text-[10px] text-[#A5B4FC]">
                            {cap}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 6: SANDBOX REPOS */}
          {activeNav === 'projects' && (
            <div className="w-full space-y-4">
              <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-4 flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <FolderGit2 className="w-4 h-4 text-[#818CF8]" />
                  <span className="text-sm font-semibold text-white">Registered Sandbox Workspaces</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddProjectModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-[#5B54F1] to-[#4F46E5] text-white rounded-xl text-xs font-semibold hover:brightness-110 transition cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" /> Add Project
                </button>
              </div>

              <div className="space-y-3">
                {projects.map(p => (
                  <div key={p.id} className="bg-[#0D1028] border border-[#232954] rounded-2xl p-4 space-y-2">
                    <div className="flex justify-between items-center gap-2">
                      <h4 className="text-sm font-semibold text-white">{p.name}</h4>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono px-2.5 py-0.5 rounded-lg bg-[#121638] border border-[#262E5E] text-[#A5B4FC] flex items-center gap-1">
                          <GitBranch className="w-3 h-3" />
                          {p.git?.branch || 'main'}
                        </span>
                        {p.custom && (
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(p.id)}
                            className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 rounded-lg transition cursor-pointer"
                            title="Remove project registration"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs font-mono text-[#A5B4FC]">{p.rootPath}</p>
                    <p className="text-xs text-[#7E88B8]">{p.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 7: OPS & SECURITY AUDIT */}
          {activeNav === 'ops' && (
            <div className="w-full space-y-5">
              <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#818CF8]" />
                    JARVIS Operations &amp; Security Audit
                  </h2>
                  <p className="text-xs text-[#8B97C7] mt-1">
                    Live inspection of VPS host resources, connected worker daemons, and security posture.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={fetchOpsDiagnostics}
                  disabled={loadingOps}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#5B54F1] to-[#7C3AED] hover:brightness-110 text-white rounded-xl text-xs font-semibold transition shadow-lg disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingOps ? 'animate-spin' : ''}`} />
                  {loadingOps ? 'Scanning Infrastructure...' : 'Run Diagnostics'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-4 space-y-1.5">
                  <div className="text-[11px] font-mono text-[#7E88B8] uppercase">Host Infrastructure</div>
                  <div className="text-sm font-bold text-white">{opsData?.host?.hostname || '194.233.85.181 (VPS)'}</div>
                  <div className="text-xs text-[#9CA3D8] font-mono">
                    Platform: {opsData?.host?.platform || 'linux'} ({opsData?.host?.cpuCount || 4} vCPU)
                  </div>
                </div>

                <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-4 space-y-1.5">
                  <div className="text-[11px] font-mono text-[#7E88B8] uppercase">Host Memory Utilization</div>
                  <div className="text-sm font-bold text-white">
                    {opsData?.host?.memory?.usedPercentage !== undefined
                      ? `${opsData.host.memory.usedPercentage}%`
                      : 'Normal'}
                  </div>
                  <div className="text-xs text-[#9CA3D8] font-mono">
                    Free RAM:{' '}
                    {opsData?.host?.memory?.freeBytes
                      ? `${(opsData.host.memory.freeBytes / 1024 ** 3).toFixed(2)} GB`
                      : 'Healthy'}
                  </div>
                </div>

                <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-4 space-y-1.5">
                  <div className="text-[11px] font-mono text-[#7E88B8] uppercase">Connected Worker Nodes</div>
                  <div className="text-sm font-bold text-[#C4B5FD]">
                    {opsData?.workers?.activeCount ?? onlineWorkersCount} Online /{' '}
                    {opsData?.workers?.totalRegistered ?? workers.length} Registered
                  </div>
                  <div className="text-xs text-[#9CA3D8] font-mono">Status: Continuous Heartbeat</div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#A5B4FC] flex items-center gap-1.5 font-semibold">
                  <Activity className="w-3.5 h-3.5 text-[#818CF8]" />
                  Security &amp; Health Findings ({opsData?.findings?.length || 0})
                </h3>

                {!opsData || !opsData.findings || opsData.findings.length === 0 ? (
                  <div className="bg-[#0D1028] border border-[#232954] rounded-2xl p-8 text-center text-[#7E88B8] font-mono text-xs">
                    Click &apos;Run Diagnostics&apos; above to initiate live asset telemetry check.
                  </div>
                ) : (
                  opsData.findings.map((f: any) => (
                    <div key={f.id} className="bg-[#0D1028] border border-[#232954] rounded-2xl p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold ${
                              f.severity === 'critical'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                : f.severity === 'high'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-[#232A63] text-[#C4B5FD] border border-[#3E4A96]'
                            }`}
                          >
                            {f.severity}
                          </span>
                          <span className="text-xs font-bold text-white">{f.title}</span>
                        </div>
                        <span className="text-xs font-mono text-[#7E88B8]">{f.asset}</span>
                      </div>

                      <div className="p-3 bg-[#090B1E] rounded-xl border border-[#1E244D] font-mono text-xs text-[#CBD5E1]">
                        <span className="text-[#7E88B8] block mb-1">EVIDENCE:</span>
                        {f.evidence}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-[10px] font-mono text-[#7E88B8] uppercase block mb-0.5">Impact:</span>
                          <p className="text-[#CBD5E1]">{f.impact}</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono text-[#7E88B8] uppercase block mb-0.5">
                            Recommendation:
                          </span>
                          <p className="text-[#CBD5E1]">{f.recommendation}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* COLUMN C: RIGHT-SIDE PROJECT CONTEXT INSPECTOR */}
      {inspectorOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 bg-black/65 backdrop-blur-sm z-40"
            onClick={() => setInspectorOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 md:static z-50 md:z-20 flex">
            <ProjectContextInspector
              activeProject={activeProject}
              selectedTask={selectedTask}
              workers={workers}
              tasks={tasks}
              fileTree={fileTree}
              loadingFiles={loadingFiles}
              selectedFilePath={selectedFilePath}
              selectedModel={selectedModel}
              onClose={() => setInspectorOpen(false)}
              onSelectFile={rel => handleSelectFile(rel, false)}
              onSelectTask={taskId => {
                setSelectedTaskId(taskId);
                setActiveNav('workspace');
                setWorkspaceTab('tasks');
              }}
              onViewAllFiles={() => setActiveNav('files')}
              onViewAllActivity={() => setActiveNav('tasks')}
            />
          </div>
        </>
      )}

      {/* MODAL: PROJECT FILE PICKER (FOR COMPOSER SCOPE) */}
      {showFilePickerModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#0D1028] border border-[#323C7A] rounded-2xl p-5 max-w-lg w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#232954]">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FileCode2 className="w-4 h-4 text-[#818CF8]" />
                <span>Select Target File from Project</span>
              </div>
              <button
                type="button"
                onClick={() => setShowFilePickerModal(false)}
                className="text-[#7E88B8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#7E88B8]" />
              <input
                type="text"
                value={filePickerQuery}
                onChange={e => setFilePickerQuery(e.target.value)}
                placeholder="Filter project files..."
                className="w-full pl-9 pr-3 py-2 bg-[#121638] border border-[#262E5E] rounded-xl text-xs text-white focus:outline-none focus:border-[#6D5DFB]"
              />
            </div>

            <div className="max-h-72 overflow-y-auto space-y-1">
              {flattenedFiles
                .filter(f => !filePickerQuery || f.relativePath.toLowerCase().includes(filePickerQuery.toLowerCase()))
                .map(f => (
                  <button
                    key={f.relativePath}
                    type="button"
                    onClick={() => {
                      handleSelectFile(f.relativePath, false);
                      setShowFilePickerModal(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#121638] hover:bg-[#1E2556] border border-transparent hover:border-[#3E4A96] text-xs text-left transition cursor-pointer"
                  >
                    <span className="font-mono text-white truncate">{f.relativePath}</span>
                    <span className="text-[11px] font-mono text-[#7E88B8] shrink-0 pl-2">
                      {f.sizeBytes ? `${(f.sizeBytes / 1024).toFixed(1)} KB` : ''}
                    </span>
                  </button>
                ))}
              {flattenedFiles.length === 0 && (
                <div className="py-6 text-center text-xs text-[#7E88B8]">No project files indexed.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REGISTER NEW PROJECT WORKSPACE */}
      {showAddProjectModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#0D1028] border border-[#323C7A] rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#232954]">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-[#818CF8]" /> Register Local Project Folder
              </h3>
              <button
                type="button"
                onClick={() => setShowAddProjectModal(false)}
                className="text-[#7E88B8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddProject} className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-[#A5B4FC] mb-1">PROJECT NAME</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ERP Kayu"
                  value={newProjectName}
                  onChange={e => setNewProjectName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#121638] border border-[#262E5E] rounded-xl text-white focus:outline-none focus:border-[#6D5DFB]"
                />
              </div>

              <div>
                <label className="block text-[#A5B4FC] mb-1">CANONICAL FOLDER PATH</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. D:\Projects\ERP-Kayu"
                  value={newProjectPath}
                  onChange={e => setNewProjectPath(e.target.value)}
                  className="w-full px-3 py-2 bg-[#121638] border border-[#262E5E] rounded-xl text-white focus:outline-none focus:border-[#6D5DFB]"
                />
              </div>

              <div>
                <label className="block text-[#A5B4FC] mb-1">DESCRIPTION (OPTIONAL)</label>
                <input
                  type="text"
                  placeholder="e.g. Core manufacturing inventory module"
                  value={newProjectDesc}
                  onChange={e => setNewProjectDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-[#121638] border border-[#262E5E] rounded-xl text-white focus:outline-none focus:border-[#6D5DFB]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddProjectModal(false)}
                  className="px-4 py-1.5 text-[#8B97C7] hover:text-white text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-gradient-to-r from-[#5B54F1] to-[#7C3AED] hover:brightness-110 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  Register Workspace
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
