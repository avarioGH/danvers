import React from 'react';
import { Task } from '@/lib/jarvis/types';
import { Check, Loader2, Circle, XCircle } from 'lucide-react';

interface TaskLifecycleProps {
  task: Task;
}

export const TaskLifecycle: React.FC<TaskLifecycleProps> = ({ task }) => {
  const steps = [
    { key: 'queued', label: 'Queued' },
    { key: 'planning', label: 'Planning' },
    { key: 'executing', label: 'Executing' },
    { key: 'testing', label: 'Testing' },
    { key: 'awaiting_approval', label: 'Awaiting Approval' },
    { key: 'completed', label: 'Completed' }
  ];

  const getStepState = (stepKey: string) => {
    if (task.status === 'failed' || task.status === 'cancelled') {
      if (stepKey === 'queued') return 'done';
      if (stepKey === 'executing') return 'failed';
      return 'inactive';
    }

    const stateMap: Record<string, number> = {
      queued: 0,
      assigned: 1,
      running: 2,
      reviewing_changes: 2,
      testing: 3,
      awaiting_approval: 4,
      succeeded: 5
    };

    const currentIdx = stateMap[task.status] ?? 0;
    const stepIdx = steps.findIndex(s => s.key === stepKey);

    if (task.status === 'succeeded') return 'done';
    if (currentIdx === stepIdx) return 'active';
    if (currentIdx > stepIdx) return 'done';
    return 'inactive';
  };

  return (
    <div className="flex items-center gap-2 overflow-x-auto py-1">
      {steps.map((step, idx) => {
        const state = getStepState(step.key);
        const isDone = state === 'done';
        const isActive = state === 'active';
        const isFailed = state === 'failed';

        return (
          <React.Fragment key={step.key}>
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium shrink-0 border transition ${
                isActive
                  ? 'bg-[#262E69] text-[#E0E7FF] border-[#818CF8]/70 shadow-[0_0_12px_rgba(129,140,248,0.25)]'
                  : isDone
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : isFailed
                  ? 'bg-red-500/10 text-red-300 border-red-500/30'
                  : 'bg-[#121636] text-[#7E88B8] border-[#242B59]'
              }`}
            >
              {isDone ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : isActive ? (
                <Loader2 className="w-3 h-3 text-[#818CF8] animate-spin" />
              ) : isFailed ? (
                <XCircle className="w-3 h-3 text-red-400" />
              ) : (
                <Circle className="w-2.5 h-2.5 text-[#586294]" />
              )}
              <span>{step.label}</span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`w-3 h-[1px] shrink-0 ${
                  isDone ? 'bg-emerald-500/40' : 'bg-[#252D5C]'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
