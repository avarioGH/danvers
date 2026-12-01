import { NextRequest, NextResponse } from 'next/server';
import { WorkerRegistry } from '@/lib/jarvis/worker-registry';
import { TaskStore } from '@/lib/jarvis/task-store';
import { TaskStateMachine } from '@/lib/jarvis/state-machine';
import { TaskLogEntry, TaskStatus } from '@/lib/jarvis/types';

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const worker = await WorkerRegistry.authenticateWorker(authHeader);

  if (!worker) {
    return NextResponse.json({ error: 'Unauthorized: Invalid or revoked worker credentials.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { taskId, status, logMessage, logLevel, logs, result } = body as {
      taskId?: string;
      status?: TaskStatus;
      logMessage?: string;
      logLevel?: TaskLogEntry['level'];
      logs?: Array<{ timestamp?: string; level?: TaskLogEntry['level']; message: string }>;
      result?: Parameters<typeof TaskStore.saveTaskResult>[1];
    };

    if (!taskId) {
      return NextResponse.json({ error: 'Field taskId is required.' }, { status: 400 });
    }

    let task = await TaskStore.getTask(taskId);
    if (!task) {
      return NextResponse.json({ error: `Task '${taskId}' not found.` }, { status: 404 });
    }

    if (Array.isArray(logs)) {
      for (const entry of logs) {
        if (entry?.message) {
          await TaskStore.appendLog(taskId, {
            timestamp: entry.timestamp || new Date().toISOString(),
            level: entry.level || 'info',
            message: entry.message
          });
        }
      }
    }

    if (result) {
      await TaskStore.saveTaskResult(taskId, result);
    }

    if (status && status !== task.status) {
      task = (await TaskStore.getTask(taskId))!;
      if (task.status === 'queued' && (status === 'running' || status === 'succeeded' || status === 'failed')) {
        await TaskStore.updateTaskStatus(taskId, 'assigned', `Claimed by Windows PC Agent '${worker.name}'.`);
        task = (await TaskStore.getTask(taskId))!;
      }
      if (task.status === 'assigned' && (status === 'succeeded' || status === 'failed')) {
        await TaskStore.updateTaskStatus(taskId, 'running', 'Executing on Windows PC...');
        task = (await TaskStore.getTask(taskId))!;
      }

      if (task.status !== status && TaskStateMachine.canTransition(task.status, status)) {
        await TaskStore.updateTaskStatus(taskId, status, logMessage);
      } else if (logMessage) {
        await TaskStore.appendLog(taskId, {
          timestamp: new Date().toISOString(),
          level: logLevel || 'info',
          message: logMessage
        });
      }
    } else if (logMessage) {
      await TaskStore.appendLog(taskId, {
        timestamp: new Date().toISOString(),
        level: logLevel || 'info',
        message: logMessage
      });
    }

    if (status === 'succeeded' || status === 'failed' || status === 'cancelled') {
      WorkerRegistry.releaseLease(taskId, worker.id);
    }

    await WorkerRegistry.recordHeartbeat(worker.id);
    const updatedTask = await TaskStore.getTask(taskId);
    return NextResponse.json({ success: true, task: updatedTask });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
