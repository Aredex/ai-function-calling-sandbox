/**
 * Domain types for the deterministic function-calling pipeline.
 * The envelope types (RunInput/RunOutput/Finding) mirror
 * contracts/input.schema.json and contracts/output.schema.json exactly (see
 * src/contracts/validate.ts). Everything else is internal domain modeling
 * for the four P0 requirements: tool selection, strict argument validation,
 * explicit confirmation before sensitive effects, and result evaluation.
 */

export type Severity = 'info' | 'warning' | 'error' | 'critical';

export type RunStatus = 'completed' | 'partial' | 'failed' | 'cancelled';

export interface Finding {
  ruleId: string;
  severity: Severity;
  message: string;
  evidencePath?: string;
  suggestion?: string;
}

export interface RunInput {
  schemaVersion: '1.0.0';
  scenarioId: string;
  payload: Record<string, unknown>;
  options: { deterministic: boolean };
}

export interface RunOutput {
  schemaVersion: '1.0.0';
  runId: string;
  status: RunStatus;
  summary: string;
  findings: Finding[];
  evidence: { rulesVersion: string; scenarioId: string };
}

/** Minimal JSON-Schema subset used to describe a tool's argument shape. */
export type PropertyType = 'string' | 'number' | 'integer' | 'boolean';

export interface PropertySchema {
  type: PropertyType;
  enum?: string[];
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
}

export interface ParamSchema {
  type: 'object';
  additionalProperties: false;
  required: string[];
  properties: Record<string, PropertySchema>;
}

export type ToolCategory = 'read' | 'communication' | 'destructive' | 'financial';

export interface ToolDefinition {
  name: string;
  title: string;
  description: string;
  category: ToolCategory;
  /** Sensitive effects (destructive, financial, external communication) require explicit confirmation. */
  requiresConfirmation: boolean;
  parameters: ParamSchema;
}

export interface ModelTurn {
  runId: string;
  userRequest: string;
  selectedTool: string;
  rationale: string;
}

export interface ToolCall {
  runId: string;
  toolName: string;
  arguments: Record<string, unknown>;
}

export type ValidationOutcome =
  | { kind: 'valid' }
  | { kind: 'schema-invalid'; errors: string[] }
  | { kind: 'injection-detected'; matches: string[] }
  | { kind: 'limit-exceeded'; message: string };

export type PermissionStatus = 'auto-approved' | 'pending' | 'approved' | 'denied';

export interface PermissionDecision {
  runId: string;
  toolName: string;
  requiresConfirmation: boolean;
  status: PermissionStatus;
  decidedAt?: number;
}

export interface ExecutionResult {
  runId: string;
  toolName: string;
  ok: boolean;
  effectSummary: string;
  data: Record<string, string | number | boolean>;
}

export interface EvaluationResult {
  runId: string;
  status: RunStatus;
  findings: Finding[];
}

/** Where a scenario run currently stands: whether it needs a human decision before it can finish. */
export type EnginePhase = 'awaiting-confirmation' | 'finished';

export interface ScenarioRunState {
  runId: string;
  scenarioId: string;
  modelTurn: ModelTurn;
  toolCall: ToolCall;
  tool: ToolDefinition;
  validation: ValidationOutcome;
  permission: PermissionDecision;
  execution: ExecutionResult | null;
  evaluation: EvaluationResult | null;
  phase: EnginePhase;
  output: RunOutput;
}
