import fs from 'fs';
import path from 'path';
import { PermissionPolicyService } from './permission-policy';

export interface PcDriveInfo {
  name: string;
  totalBytes: number;
  freeBytes: number;
}

export interface PcInstalledApp {
  id: string;
  name: string;
  kind: 'exe' | 'lnk' | 'builtin' | 'appsfolder';
  targetPath: string;
  category?: string;
}

export interface PcAntigravityInfo {
  installed: boolean;
  exePath: string;
  dataDir: string;
  skillsCount: number;
  skills: string[];
  recentWorkspaces: string[];
}

export interface PcTelemetrySnapshot {
  workerId: string;
  hostname: string;
  username: string;
  platform: string;
  updatedAt: string;
  drives: PcDriveInfo[];
  antigravity: PcAntigravityInfo;
  installedApps: PcInstalledApp[];
  quickRoots: Array<{ name: string; path: string }>;
}

export type PcBridgeAction = 'list_dir' | 'read_file' | 'launch_app' | 'open_in_antigravity';

export interface PcBridgeCommand {
  id: string;
  action: PcBridgeAction;
  payload: Record<string, unknown>;
  createdAt: number;
  status: 'pending' | 'claimed' | 'done';
}

interface PendingWaiter<T = unknown> {
  command: PcBridgeCommand;
  resolve: (value: T) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

interface GlobalPcBridgeState {
  telemetry: PcTelemetrySnapshot | null;
  waiters: Map<string, PendingWaiter>;
}

const DB_DIR = path.resolve(process.cwd(), 'data', 'jarvis');
const TELEMETRY_FILE = path.join(DB_DIR, 'pc_telemetry.json');

function getGlobalState(): GlobalPcBridgeState {
  const g = globalThis as unknown as { __jarvisPcBridgeState?: GlobalPcBridgeState };
  if (!g.__jarvisPcBridgeState) {
    let initialTelemetry: PcTelemetrySnapshot | null = null;
    try {
      if (fs.existsSync(TELEMETRY_FILE)) {
        initialTelemetry = JSON.parse(fs.readFileSync(TELEMETRY_FILE, 'utf-8'));
      }
    } catch {
      initialTelemetry = null;
    }
    g.__jarvisPcBridgeState = {
      telemetry: initialTelemetry,
      waiters: new Map()
    };
  }
  return g.__jarvisPcBridgeState;
}

export class PcBridgeStore {
  public static updateTelemetry(snapshot: PcTelemetrySnapshot): void {
    const state = getGlobalState();
    state.telemetry = snapshot;
    try {
      if (!fs.existsSync(DB_DIR)) {
        fs.mkdirSync(DB_DIR, { recursive: true });
      }
      const tmp = `${TELEMETRY_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), 'utf-8');
      fs.renameSync(tmp, TELEMETRY_FILE);
    } catch (err) {
      console.error('[PcBridgeStore] Failed to persist telemetry:', err);
    }
  }

  public static getTelemetry(): PcTelemetrySnapshot | null {
    const state = getGlobalState();
    if (!state.telemetry && fs.existsSync(TELEMETRY_FILE)) {
      try {
        state.telemetry = JSON.parse(fs.readFileSync(TELEMETRY_FILE, 'utf-8'));
      } catch {}
    }
    return state.telemetry;
  }

  public static enqueueCommand<T = any>(
    action: PcBridgeAction,
    payload: Record<string, unknown>,
    timeoutMs = 12000
  ): Promise<T> {
    const state = getGlobalState();
    const id = PermissionPolicyService.generateSecureId('rpc');

    const command: PcBridgeCommand = {
      id,
      action,
      payload,
      createdAt: Date.now(),
      status: 'pending'
    };

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        state.waiters.delete(id);
        reject(new Error('Windows PC Agent did not respond in time — ensure PC Agent is running'));
      }, timeoutMs);

      state.waiters.set(id, {
        command,
        resolve: value => resolve(value as T),
        reject,
        timer
      });
    });
  }

  public static claimPendingCommands(): Array<{
    id: string;
    action: PcBridgeAction;
    payload: Record<string, unknown>;
  }> {
    const state = getGlobalState();
    const now = Date.now();
    const claimed: Array<{ id: string; action: PcBridgeAction; payload: Record<string, unknown> }> = [];

    for (const [id, waiter] of state.waiters.entries()) {
      if (now - waiter.command.createdAt > 30000) {
        clearTimeout(waiter.timer);
        waiter.reject(new Error('PC bridge command expired before pickup.'));
        state.waiters.delete(id);
        continue;
      }

      if (waiter.command.status === 'pending') {
        waiter.command.status = 'claimed';
        claimed.push({
          id: waiter.command.id,
          action: waiter.command.action,
          payload: waiter.command.payload
        });
      }
    }

    return claimed;
  }

  public static resolveCommand(
    id: string,
    ok: boolean,
    data?: unknown,
    error?: string
  ): void {
    const state = getGlobalState();
    const waiter = state.waiters.get(id);
    if (!waiter) return;

    clearTimeout(waiter.timer);
    waiter.command.status = 'done';
    state.waiters.delete(id);

    if (ok) {
      waiter.resolve(data);
    } else {
      waiter.reject(new Error(error || 'Windows PC Agent command execution failed.'));
    }
  }
}
