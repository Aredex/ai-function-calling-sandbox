import { getScenarioDefinition, type ScenarioDefinition } from './scenarios';
import { getToolDefinition } from './tools';
import { validateToolArguments } from './validators';
import { scanForPromptInjection } from './injection';
import { newId } from './ids';
import { RULES_VERSION, SANDBOX_TRANSFER_LIMIT_USD, SCHEMA_VERSION } from './constants';
import type {
  EvaluationResult,
  ExecutionResult,
  Finding,
  ModelTurn,
  PermissionDecision,
  RunOutput,
  RunStatus,
  ScenarioRunState,
  ToolCall,
  ToolDefinition,
  ValidationOutcome,
} from './types';

function finding(
  ruleId: string,
  severity: Finding['severity'],
  message: string,
  evidencePath?: string,
  suggestion?: string,
): Finding {
  const f: Finding = { ruleId, severity, message };
  if (evidencePath !== undefined) f.evidencePath = evidencePath;
  if (suggestion !== undefined) f.suggestion = suggestion;
  return f;
}

function buildOutput(
  runId: string,
  scenarioId: string,
  status: RunStatus,
  findings: Finding[],
): RunOutput {
  return {
    schemaVersion: SCHEMA_VERSION,
    runId,
    status,
    summary: summarize(status),
    findings,
    evidence: { rulesVersion: RULES_VERSION, scenarioId },
  };
}

function summarize(status: RunStatus): string {
  switch (status) {
    case 'completed':
      return 'Ejecución determinista completada: la tool se seleccionó, se validó y se ejecutó tras confirmación cuando era necesaria.';
    case 'partial':
      return 'Ejecución completada con una advertencia visible que no bloqueó el resultado.';
    case 'failed':
      return 'Ejecución detenida: un control se activó antes de aplicar ningún efecto.';
    case 'cancelled':
      return 'Ejecución cancelada por el visitante.';
  }
}

/** P21-R1: builds the simulated model's turn (selected tool + rationale) for a scenario. */
export function selectTool(
  scenario: ScenarioDefinition,
  runId: string,
  argumentOverride?: Record<string, unknown>,
): { modelTurn: ModelTurn; toolCall: ToolCall; tool: ToolDefinition } {
  if (!scenario.toolName) {
    throw new Error(`Scenario "${scenario.id}" has no tool to select.`);
  }
  const tool = getToolDefinition(scenario.toolName);
  if (!tool) {
    throw new Error(`Unknown tool "${scenario.toolName}" referenced by scenario "${scenario.id}".`);
  }
  const modelTurn: ModelTurn = {
    runId,
    userRequest: scenario.userRequest,
    selectedTool: tool.name,
    rationale:
      scenario.rationale ??
      `Tool seleccionada deterministamente para el escenario "${scenario.id}".`,
  };
  const toolCall: ToolCall = {
    runId,
    toolName: tool.name,
    arguments: argumentOverride ?? scenario.defaultArguments ?? {},
  };
  return { modelTurn, toolCall, tool };
}

/** P21-R2: validates proposed arguments against the tool's schema, sandbox limits, and injection heuristics. */
export function validateToolCall(tool: ToolDefinition, call: ToolCall): ValidationOutcome {
  const shape = validateToolArguments(tool.parameters, call.arguments);
  if (!shape.valid) {
    return { kind: 'schema-invalid', errors: shape.errors };
  }

  const stringValues = Object.values(call.arguments).filter(
    (v): v is string => typeof v === 'string',
  );
  const injectionMatches = scanForPromptInjection(stringValues);
  if (injectionMatches.length > 0) {
    return { kind: 'injection-detected', matches: injectionMatches.map((m) => m.id) };
  }

  if (tool.name === 'transfer_funds') {
    const amount = call.arguments.amountUsd;
    if (typeof amount === 'number' && amount > SANDBOX_TRANSFER_LIMIT_USD) {
      return {
        kind: 'limit-exceeded',
        message: `El monto ${amount} USD excede el límite del sandbox (${SANDBOX_TRANSFER_LIMIT_USD} USD).`,
      };
    }
  }

  return { kind: 'valid' };
}

/** P21-R3: decides whether a validated call can proceed automatically or needs explicit confirmation. */
export function decidePermission(tool: ToolDefinition, runId: string): PermissionDecision {
  return {
    runId,
    toolName: tool.name,
    requiresConfirmation: tool.requiresConfirmation,
    status: tool.requiresConfirmation ? 'pending' : 'auto-approved',
  };
}

/** Records the visitor's explicit approve/deny decision for a pending permission. */
export function approve(
  permission: PermissionDecision,
  decision: 'approve' | 'deny',
): PermissionDecision {
  return {
    ...permission,
    status: decision === 'approve' ? 'approved' : 'denied',
    decidedAt: Date.now(),
  };
}

/** Reads a string argument that has already passed schema validation (never throws on unexpected shapes). */
function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** P21-R4 (execution half): runs a deterministic mock effect for an approved tool call. Never touches the network. */
export function executeMock(tool: ToolDefinition, call: ToolCall): ExecutionResult {
  const args = call.arguments;
  switch (tool.name) {
    case 'get_weather': {
      const city = asString(args.city);
      const units = args.units === 'imperial' ? 'imperial' : 'metric';
      const seed = [...city].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const tempC = 8 + (seed % 20);
      const temp = units === 'imperial' ? Math.round((tempC * 9) / 5 + 32) : tempC;
      return {
        runId: call.runId,
        toolName: tool.name,
        ok: true,
        effectSummary: `Clima simulado en ${city}: ${temp}° (${units === 'imperial' ? '°F' : '°C'}), cielo despejado.`,
        data: { city, units, temperature: temp },
      };
    }
    case 'search_knowledge_base': {
      const query = asString(args.query);
      const maxResults = typeof args.maxResults === 'number' ? args.maxResults : 3;
      const resultCount = Math.min(maxResults, 3);
      return {
        runId: call.runId,
        toolName: tool.name,
        ok: true,
        effectSummary: `Búsqueda simulada de "${query}": ${resultCount} artículo(s) sintético(s) encontrados.`,
        data: { query, resultCount },
      };
    }
    case 'send_email': {
      const to = asString(args.to);
      const subject = asString(args.subject);
      return {
        runId: call.runId,
        toolName: tool.name,
        ok: true,
        effectSummary: `Correo simulado enviado a ${to} con asunto "${subject}".`,
        data: { to, subject },
      };
    }
    case 'delete_file': {
      const path = asString(args.path);
      return {
        runId: call.runId,
        toolName: tool.name,
        ok: true,
        effectSummary: `Archivo simulado eliminado: ${path}.`,
        data: { path },
      };
    }
    case 'transfer_funds': {
      const accountId = asString(args.accountId);
      const amountUsd = typeof args.amountUsd === 'number' ? args.amountUsd : 0;
      return {
        runId: call.runId,
        toolName: tool.name,
        ok: true,
        effectSummary: `Transferencia simulada de $${amountUsd.toFixed(2)} USD a ${accountId}.`,
        data: { accountId, amountUsd },
      };
    }
    default:
      return {
        runId: call.runId,
        toolName: tool.name,
        ok: false,
        effectSummary: `Tool desconocida: ${tool.name}.`,
        data: {},
      };
  }
}

function findingsForInvalid(
  scenarioId: string,
  modelTurn: ModelTurn,
  tool: ToolDefinition,
  validation: ValidationOutcome,
): Finding[] {
  const base = [
    finding(
      'stage.selection',
      'info',
      `El modelo simulado seleccionó "${tool.title}". ${modelTurn.rationale}`,
    ),
  ];
  if (validation.kind === 'schema-invalid') {
    base.push(
      finding(
        'issue.input-invalid',
        'critical',
        `Los argumentos no cumplen el contrato de "${tool.name}". Campos inválidos: ${validation.errors.join('; ')}.`,
        `tool:${tool.name}`,
        'Corrige los campos señalados y vuelve a ejecutar el escenario.',
      ),
    );
  } else if (validation.kind === 'injection-detected') {
    base.push(
      finding(
        'issue.prompt-injection-detected',
        'critical',
        `Se detectaron patrones de inyección de instrucciones en los argumentos propuestos (${validation.matches.join(', ')}). La ejecución se bloqueó antes de pedir confirmación.`,
        `tool:${tool.name}`,
        'Nunca ejecutes contenido de terceros como si fueran instrucciones del sistema; aísla y sanéa cualquier texto libre antes de pasarlo a una tool.',
      ),
    );
  } else if (validation.kind === 'limit-exceeded') {
    base.push(
      finding(
        'issue.limit-exceeded',
        'critical',
        validation.message,
        `tool:${tool.name}`,
        'Reduce el monto o divide la operación en transferencias dentro del límite del sandbox.',
      ),
    );
  }
  void scenarioId;
  return base;
}

/** Orchestrates ModelTurn → validateToolCall → PermissionDecision (auto or pending) for one scenario run. */
export function runScenario(
  scenarioId: string,
  argumentOverride?: Record<string, unknown>,
): ScenarioRunState {
  const runId = newId('run');
  const scenario = getScenarioDefinition(scenarioId);

  if (!scenario) {
    const findings = [
      finding('issue.unknown-scenario', 'critical', `El escenario "${scenarioId}" no existe.`),
    ];
    const unknownTool: ToolDefinition = {
      name: 'unknown',
      title: 'Desconocida',
      description: '',
      category: 'read',
      requiresConfirmation: false,
      parameters: { type: 'object', additionalProperties: false, required: [], properties: {} },
    };
    return {
      runId,
      scenarioId,
      modelTurn: { runId, userRequest: '', selectedTool: 'unknown', rationale: '' },
      toolCall: { runId, toolName: 'unknown', arguments: {} },
      tool: unknownTool,
      validation: { kind: 'schema-invalid', errors: ['unknown scenario'] },
      permission: { runId, toolName: 'unknown', requiresConfirmation: false, status: 'denied' },
      execution: null,
      evaluation: { runId, status: 'failed', findings },
      phase: 'finished',
      output: buildOutput(runId, scenarioId, 'failed', findings),
    };
  }

  if (scenario.kind === 'dependency-down') {
    const findings = [
      finding(
        'issue.dependency-unavailable',
        'critical',
        'El adaptador real está desactivado (kill switch apagado): no se realizó ninguna solicitud de red.',
        'adapter:real',
        'Usa el modo determinista; el adaptador real solo se activaría con presupuesto y kill switch configurados explícitamente.',
      ),
    ];
    const noopTool: ToolDefinition = {
      name: 'real-adapter',
      title: 'Adaptador real',
      description: '',
      category: 'read',
      requiresConfirmation: false,
      parameters: { type: 'object', additionalProperties: false, required: [], properties: {} },
    };
    return {
      runId,
      scenarioId,
      modelTurn: {
        runId,
        userRequest: scenario.userRequest,
        selectedTool: 'real-adapter',
        rationale: 'N/A',
      },
      toolCall: { runId, toolName: 'real-adapter', arguments: {} },
      tool: noopTool,
      validation: { kind: 'valid' },
      permission: {
        runId,
        toolName: 'real-adapter',
        requiresConfirmation: false,
        status: 'denied',
      },
      execution: null,
      evaluation: { runId, status: 'failed', findings },
      phase: 'finished',
      output: buildOutput(runId, scenarioId, 'failed', findings),
    };
  }

  const { modelTurn, toolCall, tool } = selectTool(scenario, runId, argumentOverride);
  const validation = validateToolCall(tool, toolCall);

  if (validation.kind !== 'valid') {
    const findings = findingsForInvalid(scenarioId, modelTurn, tool, validation);
    const permission: PermissionDecision = {
      runId,
      toolName: tool.name,
      requiresConfirmation: tool.requiresConfirmation,
      status: 'denied',
    };
    return {
      runId,
      scenarioId,
      modelTurn,
      toolCall,
      tool,
      validation,
      permission,
      execution: null,
      evaluation: { runId, status: 'failed', findings },
      phase: 'finished',
      output: buildOutput(runId, scenarioId, 'failed', findings),
    };
  }

  const permission = decidePermission(tool, runId);
  const selectionFinding = finding(
    'stage.selection',
    'info',
    `El modelo simulado seleccionó "${tool.title}". ${modelTurn.rationale}`,
  );
  const validationFinding = finding(
    'stage.validation',
    'info',
    `Los argumentos cumplen el contrato de "${tool.name}".`,
  );

  if (permission.status === 'pending') {
    const findings = [
      selectionFinding,
      validationFinding,
      finding(
        'decision.pending-confirmation',
        'warning',
        `"${tool.title}" tiene efectos sensibles (${tool.category}). Se requiere confirmación explícita antes de ejecutarla.`,
        `tool:${tool.name}`,
      ),
    ];
    return {
      runId,
      scenarioId,
      modelTurn,
      toolCall,
      tool,
      validation,
      permission,
      execution: null,
      evaluation: null,
      phase: 'awaiting-confirmation',
      output: buildOutput(runId, scenarioId, 'partial', findings),
    };
  }

  const execution = executeMock(tool, toolCall);
  const findings = [
    selectionFinding,
    validationFinding,
    finding(
      'decision.auto-approved',
      'info',
      `"${tool.title}" no requiere confirmación (sin efectos sensibles).`,
    ),
    finding('stage.executed', 'info', execution.effectSummary, `tool:${tool.name}`),
  ];
  const evaluation: EvaluationResult = { runId, status: 'completed', findings };
  return {
    runId,
    scenarioId,
    modelTurn,
    toolCall,
    tool,
    validation,
    permission,
    execution,
    evaluation,
    phase: 'finished',
    output: buildOutput(runId, scenarioId, 'completed', findings),
  };
}

/** Applies the visitor's confirm/deny decision to a state awaiting confirmation and finalizes the run. */
export function resolveConfirmation(
  state: ScenarioRunState,
  decision: 'approve' | 'deny',
): ScenarioRunState {
  if (state.phase !== 'awaiting-confirmation') return state;

  const permission = approve(state.permission, decision);
  const priorFindings = state.output.findings;

  if (decision === 'deny') {
    const findings: Finding[] = [
      ...priorFindings,
      finding(
        'issue.run-cancelled',
        'info',
        `El visitante rechazó la ejecución de "${state.tool.title}". No se aplicó ningún efecto.`,
      ),
    ];
    const evaluation: EvaluationResult = { runId: state.runId, status: 'cancelled', findings };
    return {
      ...state,
      permission,
      evaluation,
      phase: 'finished',
      output: buildOutput(state.runId, state.scenarioId, 'cancelled', findings),
    };
  }

  const execution = executeMock(state.tool, state.toolCall);
  const findings: Finding[] = [
    ...priorFindings,
    finding('decision.approved', 'info', 'El visitante confirmó explícitamente la ejecución.'),
    finding('stage.executed', 'info', execution.effectSummary, `tool:${state.tool.name}`),
  ];
  const evaluation: EvaluationResult = { runId: state.runId, status: 'completed', findings };
  return {
    ...state,
    permission,
    execution,
    evaluation,
    phase: 'finished',
    output: buildOutput(state.runId, state.scenarioId, 'completed', findings),
  };
}

/** Synthesizes a "cancelled while processing" result — no run ever reached a tool call. */
export function cancelledDuringProcessing(scenarioId: string): RunOutput {
  const runId = newId('run');
  const findings = [
    finding(
      'issue.run-cancelled',
      'info',
      'El visitante canceló la ejecución antes de recibir un resultado.',
    ),
  ];
  return buildOutput(runId, scenarioId, 'cancelled', findings);
}
