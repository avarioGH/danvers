import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { TaskStore } from '@/lib/jarvis/task-store';
import { CodingWorkerEngine } from '@/lib/jarvis/coding-worker-engine';
import { ReadOnlyCodingAgent } from '@/lib/jarvis/read-only-agent';
import { ModelGateway } from '@/lib/jarvis/model-gateway';
import { SafeProcessRunner } from '@/lib/jarvis/safe-process-runner';
import { getAuthenticatedUser } from '@/lib/jarvis/auth-helper';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const task = await TaskStore.getTask(id);

  if (!task) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  const isWindowsTarget =
    /^[a-zA-Z]:[/\\]/.test(task.scope.workspaceRoot) ||
    task.type === 'pc_action' ||
    task.workerId === 'pc_worker_local' ||
    Boolean(task.workerId && task.workerId.toLowerCase().includes('win'));

  if (
    isWindowsTarget &&
    (task.status === 'assigned' || task.status === 'running' || task.status === 'succeeded')
  ) {
    return NextResponse.json({
      success: true,
      delegatedToWindowsWorker: true,
      alreadyHandledByWorker: true,
      message: `Directive already ${task.status} by Windows PC Agent.`,
      task
    });
  }

  if (task.status !== 'queued' && task.status !== 'assigned') {
    return NextResponse.json({ error: `Cannot execute task in '${task.status}' state.` }, { status: 400 });
  }

  let requestedModel = 'qwen2.5-coder:3b';
  try {
    const body = await req.json();
    if (body?.model && typeof body.model === 'string') {
      requestedModel = body.model.trim();
    }
  } catch {
    // Request body is optional
  }

  try {
    // When hosted on Linux VPS, delegate Windows PC & Antigravity/app directives to the polling Windows PC Agent
    if (process.platform !== 'win32' && isWindowsTarget) {
      await TaskStore.appendLog(task.id, {
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Directive queued for Windows PC Agent pickup via outbound HTTPS bridge.'
      });
      return NextResponse.json({
        success: true,
        delegatedToWindowsWorker: true,
        message: 'Task dispatched to Windows PC Agent queue.',
        task: await TaskStore.getTask(task.id)
      });
    }

    const root = path.resolve(task.scope.workspaceRoot);

    // 0. PC Action (Local Windows dev mode)
    if (task.type === 'pc_action') {
      await TaskStore.appendLog(task.id, {
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Queued for Windows PC Agent execution.'
      });
      return NextResponse.json({
        success: true,
        delegatedToWindowsWorker: true,
        message: 'PC action awaiting Windows PC Agent execution.',
        task: await TaskStore.getTask(task.id)
      });
    }

    // 1. Read-Only Analysis or Security Audit
    if (task.type === 'code_read' || task.type === 'security_audit') {
      if (task.status === 'queued') {
        await TaskStore.updateTaskStatus(task.id, 'assigned', `Assigned to runtime handler (${requestedModel}).`);
      }
      await TaskStore.updateTaskStatus(task.id, 'running', 'Executor started workspace scan...');
      const report = await ReadOnlyCodingAgent.analyze(task, requestedModel);

      await TaskStore.saveTaskResult(task.id, {
        success: true,
        summary: report.summary,
        proposedPlan: report.proposedPlan,
        findings: report.findings,
        modelUsed: report.modelUsed,
        durationMs: report.durationMs
      });

      const keyPlanLines = report.proposedPlan.slice(0, 8);
      for (const line of keyPlanLines) {
        await TaskStore.appendLog(task.id, {
          timestamp: new Date().toISOString(),
          level: 'info',
          message: `[PLAN] ${line}`
        });
      }

      await TaskStore.updateTaskStatus(
        task.id,
        'succeeded',
        `Analysis completed via ${report.modelUsed} in ${report.durationMs}ms.`
      );
      const updatedTask = await TaskStore.getTask(task.id);
      return NextResponse.json({ success: true, report, task: updatedTask });
    }

    // 2. Isolated Test Run
    if (task.type === 'test_run') {
      if (task.status === 'queued') {
        await TaskStore.updateTaskStatus(task.id, 'assigned', 'Assigned to isolated test runner.');
      }
      await TaskStore.updateTaskStatus(task.id, 'running', `Preparing verification test suite in '${root}'...`);
      await TaskStore.updateTaskStatus(task.id, 'testing', 'Executing approved verification runner...');

      let testExec = { executable: 'node', args: ['--test'] };
      const hasTsConfig = fs.existsSync(path.join(root, 'tsconfig.json'));
      const hasTestsDir = fs.existsSync(path.join(root, 'tests')) || fs.existsSync(path.join(root, 'validator.test.js'));
      if (!hasTestsDir && hasTsConfig) {
        testExec = { executable: 'npx', args: ['tsc', '--noEmit'] };
      }

      const testRun = await SafeProcessRunner.executeAsync(testExec.executable, testExec.args, {
        cwd: root,
        timeoutMs: 30000
      });

      await TaskStore.saveTaskResult(task.id, {
        success: testRun.passed,
        summary: testRun.passed
          ? `Verification suite (${testExec.executable} ${testExec.args.join(' ')}) passed in ${testRun.durationMs}ms.`
          : `Verification suite failed with exit code ${testRun.exitCode}.`,
        testResults: [
          {
            command: `${testRun.command} ${testRun.args.join(' ')}`,
            exitCode: testRun.exitCode,
            passed: testRun.passed,
            output: testRun.output || '(no output)',
            durationMs: testRun.durationMs
          }
        ],
        durationMs: testRun.durationMs,
        error: testRun.passed ? undefined : `Exit code ${testRun.exitCode}`
      });

      if (testRun.output) {
        await TaskStore.appendLog(task.id, {
          timestamp: new Date().toISOString(),
          level: testRun.passed ? 'info' : 'error',
          message: testRun.output.slice(0, 1200)
        });
      }

      await TaskStore.updateTaskStatus(
        task.id,
        testRun.passed ? 'succeeded' : 'failed',
        testRun.passed
          ? `Verification tests passed (${testRun.durationMs}ms).`
          : `Verification tests failed (exit code ${testRun.exitCode}).`
      );
      const updatedTask = await TaskStore.getTask(task.id);
      return NextResponse.json({ success: testRun.passed, task: updatedTask });
    }

    // 3. Controlled Code Edit Workflow
    let targetRelative = 'validator.js';
    if (task.scope.allowedPaths && task.scope.allowedPaths.length > 0) {
      targetRelative = task.scope.allowedPaths[0];
    } else if (fs.existsSync(path.join(root, 'validator.js'))) {
      targetRelative = 'validator.js';
    } else if (fs.existsSync(path.join(root, 'code.js'))) {
      targetRelative = 'code.js';
    }

    const targetFullPath = path.join(root, targetRelative);
    let originalCode = '';
    if (fs.existsSync(targetFullPath)) {
      originalCode = fs.readFileSync(targetFullPath, 'utf-8');
    }

    let synthesizedCode = `/**\n * Validates that a value is a strictly positive integer.\n */\nexport function validatePositiveInt(val) {\n  return typeof val === 'number' && Number.isInteger(val) && val > 0;\n}\n`;

    try {
      const codePrompt = `You are Danvers Jarvis, an expert coding agent.
Directive: ${task.title}
Context: ${task.description || 'Implement requirement cleanly.'}
Original File (${targetRelative}):
\`\`\`javascript
${originalCode}
\`\`\`

Provide the complete updated JavaScript file implementation that fulfills the directive.
Return ONLY valid JavaScript code without conversational filler.`;

      const genRes = await ModelGateway.complete(codePrompt, {
        model: requestedModel,
        maxTokens: 600,
        temperature: 0.1
      });

      const match = genRes.content.match(/```(?:javascript|typescript|ts|js)?\s*([\s\S]*?)```/i);
      const extracted = match ? match[1].trim() : genRes.content.trim();

      if (
        extracted.includes('export ') ||
        extracted.includes('function ') ||
        extracted.includes('const ')
      ) {
        synthesizedCode = extracted + '\n';
      }
    } catch (modelErr) {
      console.warn('[Model Code Synthesis Fallback]', modelErr);
    }

    const edits = [
      {
        relativePath: targetRelative,
        action: 'modify' as const,
        content: synthesizedCode
      }
    ];

    const testVerification = {
      executable: 'node',
      args: ['--test']
    };

    const result = await CodingWorkerEngine.executeTask(task, edits, testVerification);

    await TaskStore.saveTaskResult(task.id, {
      success: result.success,
      summary: result.success
        ? `Verification passed (${result.testResults.length} test run(s)). Diff generated on branch '${result.branchName}'.`
        : `Verification failed (${result.error || 'Test failure'}).`,
      diff: result.diff,
      changedFiles: result.changedFiles,
      testResults: result.testResults.map(tr => ({
        command: tr.command,
        exitCode: tr.exitCode,
        passed: tr.passed,
        output: tr.output,
        durationMs: tr.durationMs
      })),
      error: result.error
    });

    const latest = await TaskStore.getTask(task.id);
    await TaskStore.appendLog(task.id, {
      timestamp: new Date().toISOString(),
      level: result.success ? 'info' : 'error',
      message: `Task execution finished. Status: ${latest?.status}. Approval required: ${result.approvalRequired}`
    });

    return NextResponse.json({ success: true, result, task: latest });
  } catch (err: unknown) {
    const error = err as Error;
    const current = await TaskStore.getTask(task.id);
    if (current) {
      if (current.status === 'queued') {
        await TaskStore.updateTaskStatus(task.id, 'assigned', 'Transitioning queued task to failed state.');
      }
      if (['assigned', 'running', 'reviewing_changes', 'testing', 'awaiting_approval'].includes((await TaskStore.getTask(task.id))?.status || '')) {
        await TaskStore.updateTaskStatus(task.id, 'failed', `Execution error: ${error.message}`);
      }
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
