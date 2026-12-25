/**
 * Why a call that starts or reconfigures an agent breaks the model list in
 * docs/guides/orchestrator.md, or null when it keeps to it. Read by the PreToolUse hook in
 * .claude/settings.json (scripts/modelChoiceHook.mts), so the limit holds whatever a prompt says.
 */
const ALLOWED_MODELS = [
  'claude-haiku-5-5',
  'claude-sonnet-5-6',
  'claude-opus-5-6',
  'haiku',
  'sonnet',
  'opus',
];
const ALLOWED_EFFORTS = ['low', 'medium'];
const OPUS_MODELS = ['claude-opus-5-6', 'opus'];
const OPUS_EFFORTS = [...ALLOWED_EFFORTS, 'high'];
const FORBIDDEN_SWITCHES = ['ultracode', 'fastMode'];
const T3_DELEGATE = 'mcp__t3-code__delegate_task';
const T3_CONFIGURE = 'mcp__t3-code__t3_thread_configure';
const T3_LAUNCH = 'mcp__t3-code__t3_thread_launch';
const T3_CREATE = 'mcp__t3-code__create_threads';

interface Effort {
  level: string;
  model: string | undefined;
}

interface ModelChoice {
  models: string[];
  efforts: Effort[];
  switchesOn: string[];
}

export function checkModelChoice(toolName: string, toolInput: unknown): string | null {
  if (toolName === T3_CONFIGURE && !hasKey(toolInput, 'modelSelection')) return null;

  const choice: ModelChoice = { models: [], efforts: [], switchesOn: [] };
  collectChoice(toolInput, choice);
  const mustNameBoth = toolName === T3_DELEGATE || toolName === T3_LAUNCH;
  const problem =
    findSharedCheckout(toolName, toolInput) ??
    findProblem(choice, mustNameBoth) ??
    findUnnamedThread(toolName, toolInput) ??
    findUnnamed(toolName, toolInput);
  if (!problem) return null;

  return `${problem} Allowed: Haiku, Sonnet, Opus (Opus only after the user agreed), effort low or medium (Opus also high, when the user asks for it); nothing past the list runs (docs/guides/orchestrator.md).`;
}

/** A delegated worker left in the parent's checkout can overwrite the user's files. */
function findSharedCheckout(toolName: string, toolInput: unknown): string | null {
  if (toolName !== T3_DELEGATE) return null;
  if ((toolInput as { isolation?: unknown } | null)?.isolation === 'worktree') return null;

  return 'Set isolation: "worktree": without it the worker edits this checkout.';
}

/** Each thread of create_threads names its own model and effort. */
function findUnnamedThread(toolName: string, toolInput: unknown): string | null {
  if (toolName !== T3_CREATE) return null;
  const { threads } = toolInput as { threads?: unknown[] };

  for (const thread of threads ?? []) {
    const choice: ModelChoice = { models: [], efforts: [], switchesOn: [] };
    collectChoice(thread, choice);
    const problem = findProblem(choice, true);
    if (problem) return problem;
  }

  return null;
}

/** A native subagent left without a model inherits this thread's; a fork always does. */
function findUnnamed(toolName: string, toolInput: unknown): string | null {
  if (toolName !== 'Agent' || hasKey(toolInput, 'model')) return null;
  if ((toolInput as { subagent_type?: unknown } | null)?.subagent_type === 'fork') return null;

  return 'Name the model: left out, the subagent inherits this thread’s model (Haiku for a lookup).';
}

function findProblem(choice: ModelChoice, mustNameBoth: boolean): string | null {
  const badModel = choice.models.find((model) => !ALLOWED_MODELS.includes(model));
  if (badModel) return `Model ${badModel} is not on the list.`;
  const badEffort = choice.efforts.find(isAboveCeiling);
  if (badEffort) return describeAboveCeiling(badEffort);
  if (choice.switchesOn.length) {
    return `${choice.switchesOn.join(', ')} are never used: they burn tokens fast.`;
  }
  if (mustNameBoth && !choice.models.length) {
    return 'Name the model in target.model: left out, the child inherits this thread’s model.';
  }
  if (mustNameBoth && !choice.efforts.length) {
    return 'Name the effort in target.options: left out, the child runs at its model’s own default.';
  }

  return null;
}

function isAboveCeiling({ level, model }: Effort): boolean {
  const ceiling = model && OPUS_MODELS.includes(model) ? OPUS_EFFORTS : ALLOWED_EFFORTS;
  return !ceiling.includes(level);
}

function describeAboveCeiling({ level, model }: Effort): string {
  return `Effort ${level} is above the ceiling for ${model ?? 'a model the call does not name'}.`;
}

/**
 * An effort counts for the model named in its own object, or in the object holding its `options`:
 * a model named anywhere else in the call never raises its ceiling.
 */
function collectChoice(value: unknown, choice: ModelChoice, optionsModel?: string): void {
  if (Array.isArray(value)) {
    for (const item of value) collectChoice(item, choice, optionsModel);
    return;
  }
  if (!value || typeof value !== 'object') return;

  const record = value as Record<string, unknown>;
  const model = typeof record.model === 'string' ? record.model : optionsModel;
  if (typeof record.id === 'string' && 'value' in record) {
    recordOption(record.id, record.value, model, choice);
  }
  for (const [key, entry] of Object.entries(record)) {
    if (key === 'model' && typeof entry === 'string') choice.models.push(entry);
    else recordOption(key, entry, model, choice);
    collectChoice(entry, choice, key === 'options' ? model : undefined);
  }
}

function recordOption(
  name: string,
  value: unknown,
  model: string | undefined,
  choice: ModelChoice,
): void {
  if (name === 'effort' && typeof value === 'string') choice.efforts.push({ level: value, model });
  if (FORBIDDEN_SWITCHES.includes(name) && value === true) choice.switchesOn.push(name);
}

function hasKey(value: unknown, key: string): boolean {
  return Boolean(value && typeof value === 'object' && key in value);
}
