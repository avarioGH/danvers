import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import { getAuthenticatedUser } from '@/lib/jarvis/auth-helper';
import { PcBridgeStore } from '@/lib/jarvis/pc-bridge';
import { PermissionPolicyService } from '@/lib/jarvis/permission-policy';

const FORBIDDEN_SECRET_FILES = new Set(['id_rsa', 'id_ed25519', 'id_ecdsa']);

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized: Authentication required.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action') || 'telemetry';

  if (action === 'telemetry') {
    const telemetry = PcBridgeStore.getTelemetry();
    const online = telemetry
      ? Date.now() - new Date(telemetry.updatedAt).getTime() < 120000
      : false;
    return NextResponse.json({ online, telemetry });
  }

  if (action === 'list_dir') {
    const targetPath = searchParams.get('path') || 'C:\\';
    const depthParam = searchParams.get('depth');
    const parsedDepth = depthParam === null ? 1 : Number(depthParam);
    const depth = Math.min(3, Math.max(0, Number.isFinite(parsedDepth) ? parsedDepth : 1));
    try {
      const data = await PcBridgeStore.enqueueCommand('list_dir', { path: targetPath, depth });
      return NextResponse.json({ success: true, ...data });
    } catch (err: unknown) {
      return NextResponse.json({ error: (err as Error).message }, { status: 503 });
    }
  }

  if (action === 'read_file') {
    const targetPath = searchParams.get('path');
    if (!targetPath) {
      return NextResponse.json({ error: 'Query parameter `path` is required.' }, { status: 400 });
    }
    const baseName = path.basename(targetPath).toLowerCase();
    if (FORBIDDEN_SECRET_FILES.has(baseName)) {
      return NextResponse.json({ error: 'Security restriction: Reading SSH private keys is denied.' }, { status: 403 });
    }

    try {
      const data = await PcBridgeStore.enqueueCommand<{
        content: string;
        sizeBytes: number;
        modifiedAt: string;
      }>('read_file', { path: targetPath });

      return NextResponse.json({
        success: true,
        file: targetPath,
        sizeBytes: data.sizeBytes,
        modifiedAt: data.modifiedAt,
        content: PermissionPolicyService.redactSecrets(data.content || '')
      });
    } catch (err: unknown) {
      return NextResponse.json({ error: (err as Error).message }, { status: 503 });
    }
  }

  return NextResponse.json({ error: `Unknown PC action '${action}'.` }, { status: 400 });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized: Authentication required.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { action, appQuery, args, targetPath } = body as {
      action?: 'launch_app' | 'open_in_antigravity';
      appQuery?: string;
      args?: string[];
      targetPath?: string;
    };

    if (action !== 'launch_app' && action !== 'open_in_antigravity') {
      return NextResponse.json(
        { error: 'Valid POST actions: launch_app, open_in_antigravity.' },
        { status: 400 }
      );
    }

    if (action === 'launch_app' && !appQuery?.trim()) {
      return NextResponse.json({ error: 'Field `appQuery` is required.' }, { status: 400 });
    }

    const data = await PcBridgeStore.enqueueCommand(action, {
      appQuery: appQuery?.trim(),
      args: Array.isArray(args) ? args : [],
      targetPath: targetPath?.trim()
    });

    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 503 });
  }
}
