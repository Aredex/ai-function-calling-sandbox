export const SCHEMA_VERSION = '1.0.0' as const;
export const RULES_VERSION = '1.0.0';

/**
 * Hard limit enforced by the domain engine itself (not just the schema):
 * `transfer_funds` amounts above this are rejected with LIMIT_EXCEEDED even
 * once arguments are otherwise schema-valid. Documented per
 * 08-seguridad-privacidad.md ("límites de profundidad, tamaño, cantidad y
 * tiempo") and mirrored as a hard limit for the (disabled) real-mode budget
 * in wrangler.toml.
 */
export const SANDBOX_TRANSFER_LIMIT_USD = 1000;

/** Artificial delay so "processing" and "cancel" are visible and testable, per 05-arquitectura-tecnica.md budgets. */
export const SIMULATED_PROCESSING_MS = 700;

export const MAX_PAYLOAD_PROPERTIES = 200;
