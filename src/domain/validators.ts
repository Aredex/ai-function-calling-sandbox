import type { ParamSchema, PropertySchema } from './types';

/**
 * Hand-written validator for tool argument shapes (ParamSchema/PropertySchema).
 *
 * This project deliberately does NOT use a runtime JSON Schema compiler
 * (e.g. ajv's `.compile()`, which generates code via the Function
 * constructor at runtime): that is incompatible with this app's CSP (`script-src 'self'`, no
 * `unsafe-eval`) and with the Cloudflare Workers runtime. This interpreter
 * walks the schema directly at call time — no code generation — so it is
 * safe under both. `src/domain/__tests__/validators.ajv.test.ts` cross-checks
 * every tool schema against ajv (dev-only, test-time) to make sure this
 * hand-written interpreter never silently diverges from what the JSON
 * Schema actually says.
 */

export interface ShapeValidationResult {
  valid: boolean;
  errors: string[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateProperty(
  path: string,
  schema: PropertySchema,
  value: unknown,
  errors: string[],
): void {
  switch (schema.type) {
    case 'string': {
      if (typeof value !== 'string') {
        errors.push(`${path} must be a string`);
        return;
      }
      if (schema.minLength !== undefined && value.length < schema.minLength) {
        errors.push(`${path} must be at least ${schema.minLength} characters`);
      }
      if (schema.maxLength !== undefined && value.length > schema.maxLength) {
        errors.push(`${path} must be at most ${schema.maxLength} characters`);
      }
      if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(value)) {
        errors.push(`${path} must match pattern ${schema.pattern}`);
      }
      if (schema.enum !== undefined && !schema.enum.includes(value)) {
        errors.push(`${path} must be one of ${schema.enum.join(', ')}`);
      }
      return;
    }
    case 'number':
    case 'integer': {
      if (typeof value !== 'number' || Number.isNaN(value)) {
        errors.push(`${path} must be a number`);
        return;
      }
      if (schema.type === 'integer' && !Number.isInteger(value)) {
        errors.push(`${path} must be an integer`);
      }
      if (schema.minimum !== undefined && value < schema.minimum) {
        errors.push(`${path} must be >= ${schema.minimum}`);
      }
      if (schema.maximum !== undefined && value > schema.maximum) {
        errors.push(`${path} must be <= ${schema.maximum}`);
      }
      if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) {
        errors.push(`${path} must be > ${schema.exclusiveMinimum}`);
      }
      return;
    }
    case 'boolean': {
      if (typeof value !== 'boolean') {
        errors.push(`${path} must be a boolean`);
      }
      return;
    }
  }
}

/** Validates a candidate arguments object against a tool's ParamSchema. */
export function validateToolArguments(schema: ParamSchema, value: unknown): ShapeValidationResult {
  const errors: string[] = [];

  if (!isPlainObject(value)) {
    return { valid: false, errors: ['/ must be an object'] };
  }

  const allowedKeys = new Set(Object.keys(schema.properties));
  for (const key of Object.keys(value)) {
    if (!allowedKeys.has(key)) {
      errors.push(`/${key} must not be present (additionalProperties: false)`);
    }
  }

  for (const required of schema.required) {
    if (!(required in value)) {
      errors.push(`/${required} is required`);
    }
  }

  for (const [key, propSchema] of Object.entries(schema.properties)) {
    if (!(key in value)) continue;
    validateProperty(`/${key}`, propSchema, value[key], errors);
  }

  return { valid: errors.length === 0, errors };
}
