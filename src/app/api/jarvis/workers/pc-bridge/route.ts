import { NextRequest, NextResponse } from 'next/server';
import { WorkerRegistry } from '@/lib/jarvis/worker-registry';
import { TaskStore } from '@/lib/jarvis/task-store';
import { PcBridgeStore, PcTelemetrySnapshot } from '@/lib/jarvis/pc-bridge';

function isWindowsQueuedTask(workspaceRoot: string, taskType: string, taskWorkerId?: string, authenticatedWorkerId?: string): boolean {
  if (taskType === 'pc_action') return true;
  if (taskWorkerId && (taskWorkerId === 'pc_worker_local' || taskWorkerId === authenticatedWorkerId || taskWorkerId.toLowerCase().includes('win'))) {
    return true;
  }
  return /^[a-zA-Z]:[/\\]/.test(workspaceRoot || '');
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const worker = await WorkerRegistry.authenticateWorker(authHeader);

  if (!worker) {
    return NextResponse.json({ error: 'Unauthorized: Invalid or revoked worker credentials.' }, { status: 401 });
  }

  await WorkerRegistry.recordHeartbeat(worker.id);

  const pendingCommands = PcBridgeStore.claimPendingCommands();
  const allQueued = await TaskStore.listTasks({ status: 'queued', limit: 15 });
  const queuedTasks = allQueued.filter(t =>
    isWindowsQueuedTask(t.scope.workspaceRoot, t.type, t.workerId, worker.id)
  );

  return NextResponse.json({
    status: 'ok',
    workerId: worker.id,
    pendingCommands,
    queuedTasks
  });
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const worker = await WorkerRegistry.authenticateWorker(authHeader);

  if (!worker) {
    return NextResponse.json({ error: 'Unauthorized: Invalid or revoked worker credentials.' }, { status: 401 });
  }

  try {
    const body = await req.json();

    if (body?.telemetry && typeof body.telemetry === 'object') {
      const incoming = body.telemetry as Omit<PcTelemetrySnapshot, 'workerId' | 'updatedAt'>;
      PcBridgeStore.updateTelemetry({
        ...incoming,
        workerId: worker.id,
        updatedAt: new Date().toISOString()
      });
    }

    if (Array.isArray(body?.commandResponses)) {
      for (const resp of body.commandResponses) {
        if (resp && typeof resp.id === 'string') {
          PcBridgeStore.resolveCommand(resp.id, Boolean(resp.ok), resp.data, resp.error);
        }
      }
    }

    const hb = await WorkerRegistry.recordHeartbeat(worker.id);
    return NextResponse.json({
      status: 'ok',
      workerId: worker.id,
      timestamp: new Date().toISOString(),
      leaseExtended: hb.leaseExtended
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
