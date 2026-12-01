/**
 * Shared client + server intent detector for desktop application & Windows PC control directives.
 * Prevents coding/audit/test directives from being misrouted while ensuring desktop launch commands
 * ("open my roblox studio on my pc", "tolong bukain chrome", "buka folder X di antigravity")
 * automatically route to the Windows PC Agent even from older clients or default UI mode.
 */

const CODE_OR_AUDIT_GUARD_RE =
  /\b(bug|error|issue|audit|refactor|fix|unit test|pull request|\bpr\b|commit|branch|merge|function|component|endpoint|database|schema|typescript|tailwind|validator|\.ts\b|\.tsx\b|\.js\b|\.json\b|\.py\b)\b/i;

const EXPLICIT_PC_APP_TARGET_RE =
  /\b(on my pc|di pc|di komputer|di laptop|aplikasi|app|antigravity|roblox|chrome|brave|opera|edge|firefox|telegram|whatsapp|discord|spotify|steam|notion|cursor|vscode|vs code|blender|capcut|photoshop|premiere|dbeaver|calculator|kalkulator|notepad|terminal|explorer)\b/i;

const LAUNCH_VERB_RE =
  /\b(buka|bukain|bukakan|jalankan|jalanin|nyalakan|nyalain|hidupkan|tampilkan|open|launch|start)\b/i;

const LEADING_LAUNCH_RE =
  /^(?:(?:tolong|minta\s+tolong|minta|coba|mohon|please|pls|bisa|bantu|aku\s+mau|saya\s+mau|mau|can\s+you|could\s+you|would\s+you|dong)\s+)*(buka|bukain|bukakan|jalankan|jalanin|nyalakan|nyalain|hidupkan|tampilkan|open|launch|start)\b/i;

export function detectPcLaunchIntent(
  title: string,
  description = '',
  requestedType = ''
): boolean {
  if (requestedType === 'pc_action') {
    return true;
  }

  const cleanTitle = (title || '').trim();
  const full = `${cleanTitle} ${(description || '').trim()}`.trim();
  if (!full) {
    return false;
  }

  // Never hijack code/engineering tasks unless explicit PC/app launch is requested
  if (CODE_OR_AUDIT_GUARD_RE.test(full)) {
    return false;
  }

  if (
    requestedType === 'code_edit' ||
    requestedType === 'test_run' ||
    requestedType === 'security_audit'
  ) {
    return LAUNCH_VERB_RE.test(full) && /\b(on my pc|di pc|di komputer|di laptop|antigravity|roblox)\b/i.test(full);
  }

  if (LEADING_LAUNCH_RE.test(cleanTitle)) {
    return true;
  }

  return LAUNCH_VERB_RE.test(full) && EXPLICIT_PC_APP_TARGET_RE.test(full);
}
