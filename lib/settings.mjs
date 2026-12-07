// Registers the guard hook in .claude/settings.json without disturbing anything else in that file.
export const SETTINGS_FILE = '.claude/settings.json';
export const HOOK_SCRIPT = '.claude/hooks/agent-playbook-guard.mjs';

// Exec form (command plus args, Claude Code 2.1.139 or later): Claude Code starts node itself, with no
// shell in between, so one entry works on macOS, Linux and Windows, with or without Git Bash. It replaces
// ${CLAUDE_PROJECT_DIR} in each argument. Without Node the hook cannot start, and Claude Code then lets
// the call through instead of blocking every call.
const HOOK = { type: 'command', command: 'node', args: ['${CLAUDE_PROJECT_DIR}/' + HOOK_SCRIPT] };
// PowerShell is the tool Claude Code runs commands with on Windows, instead of or next to Bash. The mcp__
// part covers the tools of a GitHub MCP server that merge a pull request or write to a branch, whatever
// the server is called; the guard decides the same tools. A matcher with characters other than letters,
// digits, _, -, spaces, commas and | is read as an unanchored regular expression, so this one is
// anchored: without ^ and $, Write would also match TodoWrite.
const MATCHER = '^(Bash|PowerShell|Edit|Write|MultiEdit|NotebookEdit|mcp__.+__(merge_pull_request|push_files|create_or_update_file|delete_file))$';

const runsGuard = (hook) =>
  [hook?.command, ...(Array.isArray(hook?.args) ? hook.args : [])].some((part) => typeof part === 'string' && part.includes('agent-playbook-guard'));
const isGuardEntry = (entry) => (entry?.hooks ?? []).some(runsGuard);

/** The settings text with the guard registered. Throws when the existing file is not a JSON object. */
export function withGuard(existingText) {
  const settings = existingText === undefined ? {} : JSON.parse(existingText);
  if (typeof settings !== 'object' || settings === null || Array.isArray(settings)) {
    throw new Error('is not a JSON object');
  }
  settings.hooks ??= {};
  settings.hooks.PreToolUse ??= [];
  const entry = { matcher: MATCHER, hooks: [{ ...HOOK, args: [...HOOK.args] }] };
  const at = settings.hooks.PreToolUse.findIndex(isGuardEntry);
  if (at === -1) settings.hooks.PreToolUse.push(entry);
  else settings.hooks.PreToolUse[at] = entry;
  return `${JSON.stringify(settings, null, 2)}\n`;
}

/** Whether the settings register the guard as installed. Throws when the text is not valid JSON. */
export function hasGuard(text) {
  const entry = JSON.parse(text)?.hooks?.PreToolUse?.find(isGuardEntry);
  const same = (hook) => hook.type === HOOK.type && hook.command === HOOK.command && JSON.stringify(hook.args) === JSON.stringify(HOOK.args);
  return Boolean(entry) && entry.matcher === MATCHER && entry.hooks.some(same);
}
