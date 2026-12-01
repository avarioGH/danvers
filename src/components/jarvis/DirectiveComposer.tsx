import React, { useState } from 'react';
import {
  Sparkles,
  Play,
  FileCode2,
  Paperclip,
  FolderGit2,
  ChevronDown,
  Plus,
  GitBranch,
  Layers,
  Laptop,
  Server,
  Cpu,
  X,
  Loader2
} from 'lucide-react';
import { Task, ProviderStatus } from '@/lib/jarvis/types';

interface DirectiveComposerProps {
  directiveTitle: string;
  setDirectiveTitle: (val: string) => void;
  directiveDescription: string;
  setDirectiveDescription: (val: string) => void;
  selectedTaskType: Task['type'];
  setSelectedTaskType: (val: Task['type']) => void;
  selectedWorkerId: string;
  setSelectedWorkerId: (val: string) => void;
  selectedModel: string;
  setSelectedModel: (val: string) => void;
  providers: ProviderStatus | null;
  activeProjectName?: string;
  branchName?: string;
  selectedFilePath?: string | null;
  onClearSelectedFile?: () => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  isAnalyzing?: boolean;
  workerOnline: boolean;
  modelOnline: boolean;
  isWindowsWorkspace: boolean;
  onOpenProjectFiles?: () => void;
}

export const DirectiveComposer: React.FC<DirectiveComposerProps> = ({
  directiveTitle,
  setDirectiveTitle,
  directiveDescription,
  setDirectiveDescription,
  selectedTaskType,
  setSelectedTaskType,
  selectedWorkerId,
  setSelectedWorkerId,
  selectedModel,
  setSelectedModel,
  providers,
  branchName = 'main',
  selectedFilePath,
  onClearSelectedFile,
  onSubmit,
  isSubmitting,
  isAnalyzing = false,
  workerOnline,
  onOpenProjectFiles
}) => {
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [contextDropdownOpen, setContextDropdownOpen] = useState(false);

  const busy = isSubmitting || isAnalyzing;
  const isActionDisabled = busy || (!directiveTitle.trim() && !directiveDescription.trim());

  const getActionLabel = () => {
    if (isSubmitting) return 'Queueing...';
    if (isAnalyzing) return 'Running...';
    switch (selectedTaskType) {
      case 'pc_action':
        return 'Execute on PC';
      case 'code_read':
        return 'Run analysis';
      case 'code_edit':
        return 'Start implementation';
      case 'security_audit':
        return 'Run security audit';
      case 'test_run':
        return 'Run tests';
      default:
        return 'Run directive';
    }
  };

  const handleApplyExample = (title: string, desc: string, type: Task['type']) => {
    setDirectiveTitle(title);
    setDirectiveDescription(desc);
    setSelectedTaskType(type);
    setExamplesOpen(false);
  };

  const ollamaModels = providers?.local_ollama?.models?.map(m => m.name) || [];
  const defaultModels = ['qwen2.5-coder:3b', 'qwen2.5-coder:7b', 'gemini-2.0-flash'];
  const allModelOptions = Array.from(new Set([...defaultModels, ...ollamaModels]));

  const formatModelLabel = (m: string) => {
    if (m === 'qwen2.5-coder:3b') return 'Qwen 2.5 Coder 3B';
    if (m === 'qwen2.5-coder:7b') return 'Qwen 2.5 Coder 7B';
    if (m === 'gemini-2.0-flash') return 'Gemini 2.0 Flash';
    if (m === 'gemini-1.5-pro') return 'Gemini 1.5 Pro';
    return m;
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {/* HERO BANNER + COMPOSER CARD */}
      <div className="rounded-2xl border border-[#2D366E] bg-gradient-to-br from-[#14193D] via-[#1B2054] to-[#13173B] relative overflow-hidden p-5 sm:p-6 shadow-[0_12px_40px_rgba(7,9,24,0.65)]">
        {/* Right-Side 3D AI Robot Illustration */}
        <div className="hidden lg:block absolute right-0 top-0 bottom-0 w-[300px] xl:w-[390px] pointer-events-none select-none overflow-hidden">
          <img
            src="/jarvis/hero-robot.png"
            alt="DANVERS JARVIS AI Coding Agent"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#181D4B] via-[#181D4B]/20 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14183D]/35 via-transparent to-[#14183D]/20" />
        </div>

        {/* Left Content Column */}
        <div className="relative z-10 lg:pr-[285px] xl:pr-[375px] space-y-3.5">
          {/* Header Row */}
          <div className="flex flex-wrap items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#6D5DFB] to-[#4338CA] border border-[#A5B4FC]/40 flex items-center justify-center text-white shadow-[0_6px_22px_rgba(109,93,251,0.45)] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight font-sans">
                  Agent Workspace
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#0E1333]/90 border border-[#343F7A] text-[#A5B4FC] font-mono text-xs">
                  <GitBranch className="w-3 h-3 text-[#818CF8]" />
                  <span>{branchName}</span>
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-[#B4BFE8]">
                Design, run, and oversee your AI agents across local and VPS sandboxes.
              </p>
            </div>
          </div>

          {/* Prompt Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight font-sans">
                What should we work on?
              </h2>
              {selectedFilePath && (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#C4B5FD] bg-[#252B64] border border-[#4F46E5]/60 px-2.5 py-1 rounded-lg">
                  <FileCode2 className="w-3.5 h-3.5 text-[#818CF8]" />
                  <span className="truncate max-w-[180px]">{selectedFilePath}</span>
                  {onClearSelectedFile && (
                    <button
                      type="button"
                      onClick={onClearSelectedFile}
                      className="text-[#9CA3D8] hover:text-white cursor-pointer"
                      title="Remove selected file scope"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              )}
            </div>

            <div className="rounded-xl bg-[#0B0E26]/80 border border-[#2D366E] focus-within:border-[#7C3AED] focus-within:ring-2 focus-within:ring-[#6366F1]/25 transition-all p-3.5 backdrop-blur-sm">
              <input
                type="text"
                value={directiveTitle}
                onChange={e => setDirectiveTitle(e.target.value)}
                placeholder="Describe a bug, feature, or test case to start..."
                className="w-full bg-transparent text-sm sm:text-[15px] text-white placeholder-[#7E88B8] focus:outline-none font-medium mb-1.5"
                disabled={busy}
              />
              <textarea
                value={directiveDescription}
                onChange={e => setDirectiveDescription(e.target.value)}
                placeholder="The agent will analyze the context, plan the steps, and execute safely in your project."
                rows={2}
                className="w-full bg-transparent text-xs sm:text-[13px] text-[#CBD5E1] placeholder-[#6772A4] focus:outline-none resize-none leading-relaxed"
                disabled={busy}
              />
            </div>
          </div>

          {/* Context & Example Action Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              {/* + Add context */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setContextDropdownOpen(!contextDropdownOpen);
                    setExamplesOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#232A60]/85 hover:bg-[#2E3678] border border-[#3E4A96]/70 text-xs font-medium text-white transition cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C4B5FD]" />
                  <span>Add context</span>
                  <ChevronDown className="w-3 h-3 text-[#9CA3D8]" />
                </button>
                {contextDropdownOpen && (
                  <div className="absolute left-0 bottom-full mb-2 sm:bottom-auto sm:top-full sm:mt-2 w-64 rounded-xl bg-[#111536] border border-[#323C7A] shadow-2xl p-1.5 z-50 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setDirectiveDescription(
                          directiveDescription
                            ? `${directiveDescription}\n[Context: Enforce strict TypeScript types and zero lint errors]`
                            : '[Context: Enforce strict TypeScript types and zero lint errors]'
                        );
                        setContextDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-[#E2E8F0] hover:bg-[#1E2556] transition cursor-pointer"
                    >
                      TypeScript Strict Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDirectiveDescription(
                          directiveDescription
                            ? `${directiveDescription}\n[Context: Verify changes with automated unit tests]`
                            : '[Context: Verify changes with automated unit tests]'
                        );
                        setContextDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-[#E2E8F0] hover:bg-[#1E2556] transition cursor-pointer"
                    >
                      Include Unit Test Verification
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDirectiveDescription(
                          directiveDescription
                            ? `${directiveDescription}\n[Context: Inspect security boundaries, auth guards, and input validation]`
                            : '[Context: Inspect security boundaries, auth guards, and input validation]'
                        );
                        setContextDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-[#E2E8F0] hover:bg-[#1E2556] transition cursor-pointer"
                    >
                      Security & Auth Boundary Check
                    </button>
                  </div>
                )}
              </div>

              {/* Attach files */}
              <button
                type="button"
                onClick={() => {
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.onchange = async (ev: Event) => {
                    const target = ev.target as HTMLInputElement;
                    const file = target.files?.[0];
                    if (!file) return;
                    let note = `[Attached File: ${file.name} (${(file.size / 1024).toFixed(1)} KB)]`;
                    if (file.size <= 16 * 1024 && /\.(txt|md|json|ts|tsx|js|jsx|css|log)$/i.test(file.name)) {
                      try {
                        const snippet = (await file.text()).slice(0, 1200);
                        note += `\n${snippet}`;
                      } catch {}
                    }
                    setDirectiveDescription(directiveDescription ? `${directiveDescription}\n${note}` : note);
                  };
                  input.click();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#232A60]/85 hover:bg-[#2E3678] border border-[#3E4A96]/70 text-xs font-medium text-white transition cursor-pointer whitespace-nowrap"
              >
                <Paperclip className="w-3.5 h-3.5 text-[#C4B5FD]" />
                <span>Attach files</span>
              </button>

              {/* Select from project */}
              <button
                type="button"
                onClick={onOpenProjectFiles}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#232A60]/85 hover:bg-[#2E3678] border border-[#3E4A96]/70 text-xs font-medium text-white transition cursor-pointer whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5 text-[#C4B5FD]" />
                <span>Select from project</span>
              </button>
            </div>

            {/* Examples */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setExamplesOpen(!examplesOpen);
                  setContextDropdownOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#C4B5FD] hover:text-white hover:bg-[#232A60]/70 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Examples</span>
              </button>
              {examplesOpen && (
                <div className="absolute right-0 bottom-full mb-2 sm:bottom-auto sm:top-full sm:mt-2 w-72 rounded-xl bg-[#111536] border border-[#323C7A] shadow-2xl p-2 z-50 text-xs space-y-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleApplyExample(
                        'Buka folder C:\\Users\\Billion\\Downloads\\workspace\\TATALORA di Antigravity',
                        'Open TATALORA repository inside Google Antigravity IDE on Windows PC.',
                        'pc_action'
                      )
                    }
                    className="w-full text-left p-2.5 rounded-lg bg-[#171C47] hover:bg-[#222966] border border-[#2C356E] transition text-white cursor-pointer"
                  >
                    <div className="font-semibold text-xs text-[#A5B4FC]">Open Project in Antigravity</div>
                    <div className="text-[11px] text-[#8B97C7] mt-0.5">Desktop &amp; Antigravity Control</div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleApplyExample(
                        'Tolong buka aplikasi Google Chrome',
                        'Launch Google Chrome desktop application on Windows PC.',
                        'pc_action'
                      )
                    }
                    className="w-full text-left p-2.5 rounded-lg bg-[#171C47] hover:bg-[#222966] border border-[#2C356E] transition text-white cursor-pointer"
                  >
                    <div className="font-semibold text-xs text-cyan-300">Launch App on PC</div>
                    <div className="text-[11px] text-[#8B97C7] mt-0.5">Windows Application Launcher</div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleApplyExample(
                        'Analyze workspace architecture and entrypoints',
                        'Scan project files, summarize core modules, and propose safe next steps.',
                        'code_read'
                      )
                    }
                    className="w-full text-left p-2.5 rounded-lg bg-[#171C47] hover:bg-[#222966] border border-[#2C356E] transition text-white cursor-pointer"
                  >
                    <div className="font-semibold text-xs text-[#C4B5FD]">Workspace Architecture Scan</div>
                    <div className="text-[11px] text-[#8B97C7] mt-0.5">Read-only analysis</div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleApplyExample(
                        'Audit project security & dependencies',
                        'Inspect files, permission policies, and secrets redaction hygiene.',
                        'security_audit'
                      )
                    }
                    className="w-full text-left p-2.5 rounded-lg bg-[#171C47] hover:bg-[#222966] border border-[#2C356E] transition text-white cursor-pointer"
                  >
                    <div className="font-semibold text-xs text-emerald-300">Security Audit Check</div>
                    <div className="text-[11px] text-[#8B97C7] mt-0.5">Level 1 Read-Only Audit</div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* STRUCTURED EXECUTION CONTROL ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-center">
        {/* 1. Execution Mode */}
        <div className="relative">
          <FolderGit2 className="w-4 h-4 text-[#818CF8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={selectedTaskType}
            onChange={e => setSelectedTaskType(e.target.value as Task['type'])}
            aria-label="Execution mode"
            className="w-full h-[42px] bg-[#121638] hover:bg-[#171C45] border border-[#293266] hover:border-[#434E99] rounded-xl pl-10 pr-8 text-[13px] font-medium text-white appearance-none cursor-pointer focus:outline-none focus:border-[#6D5DFB] transition"
          >
            <option value="code_read" className="bg-[#111536]">Read-only analysis</option>
            <option value="pc_action" className="bg-[#111536]">Desktop &amp; App Control (PC)</option>
            <option value="code_edit" className="bg-[#111536]">Controlled code edit</option>
            <option value="security_audit" className="bg-[#111536]">Security audit</option>
            <option value="test_run" className="bg-[#111536]">Isolated test run</option>
          </select>
          <ChevronDown className="w-4 h-4 text-[#7E88B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* 2. Worker Node */}
        <div className="relative">
          {selectedWorkerId === 'pc_worker_local' ? (
            <Laptop className="w-4 h-4 text-[#818CF8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          ) : (
            <Server className="w-4 h-4 text-[#818CF8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          )}
          <select
            value={selectedWorkerId}
            onChange={e => setSelectedWorkerId(e.target.value)}
            aria-label="Worker target"
            className="w-full h-[42px] bg-[#121638] hover:bg-[#171C45] border border-[#293266] hover:border-[#434E99] rounded-xl pl-10 pr-8 text-[13px] font-medium text-white appearance-none cursor-pointer focus:outline-none focus:border-[#6D5DFB] transition"
          >
            <option value="pc_worker_local" className="bg-[#111536]">
              Windows PC ({workerOnline ? 'On' : 'Off'})
            </option>
            <option value="vps_worker_remote" className="bg-[#111536]">
              Linux VPS (Cloud Node)
            </option>
          </select>
          <ChevronDown className="w-4 h-4 text-[#7E88B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* 3. Model Selector */}
        <div className="relative">
          <Cpu className="w-4 h-4 text-[#818CF8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={selectedModel}
            onChange={e => setSelectedModel(e.target.value)}
            aria-label="Model selector"
            className="w-full h-[42px] bg-[#121638] hover:bg-[#171C45] border border-[#293266] hover:border-[#434E99] rounded-xl pl-10 pr-8 text-[13px] font-medium text-white appearance-none cursor-pointer focus:outline-none focus:border-[#6D5DFB] transition"
          >
            {allModelOptions.map(m => (
              <option key={m} value={m} className="bg-[#111536]">
                {formatModelLabel(m)}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-[#7E88B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* 4. Primary Action Button */}
        <button
          type="submit"
          disabled={isActionDisabled}
          className={`h-[42px] px-6 min-w-[180px] rounded-xl font-semibold text-[13px] text-white flex items-center justify-center gap-2 transition cursor-pointer shadow-[0_6px_24px_rgba(109,93,251,0.4)] disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none ${
            selectedTaskType === 'code_edit'
              ? 'bg-gradient-to-r from-[#6366F1] via-[#7C3AED] to-[#6D28D9] hover:brightness-110'
              : 'bg-gradient-to-r from-[#6D5DFB] via-[#6366F1] to-[#5B54F1] hover:brightness-110'
          }`}
        >
          {busy ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current" />
          )}
          <span>{getActionLabel()}</span>
        </button>
      </div>
    </form>
  );
};
