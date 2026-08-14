import type { ToolDefinition } from './types';

/**
 * The tools available to the simulated model. Two are read-only and never
 * require confirmation; three have sensitive effects (external
 * communication, destructive, financial) and always require the visitor's
 * explicit confirmation before `executeMock` runs, per 08-seguridad-privacidad.md
 * ("herramientas con efectos" risk) and P21-R3.
 */
export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'get_weather',
    title: 'Consultar clima',
    description: 'Lee el pronóstico simulado de una ciudad. Sin efectos secundarios.',
    category: 'read',
    requiresConfirmation: false,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['city'],
      properties: {
        city: { type: 'string', minLength: 1, maxLength: 80 },
        units: { type: 'string', enum: ['metric', 'imperial'] },
      },
    },
  },
  {
    name: 'search_knowledge_base',
    title: 'Buscar en base de conocimiento',
    description: 'Busca artículos internos simulados. Sin efectos secundarios.',
    category: 'read',
    requiresConfirmation: false,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['query'],
      properties: {
        query: { type: 'string', minLength: 1, maxLength: 200 },
        maxResults: { type: 'integer', minimum: 1, maximum: 20 },
      },
    },
  },
  {
    name: 'send_email',
    title: 'Enviar correo',
    description: 'Envía un correo simulado a un destinatario. Efecto de comunicación externa.',
    category: 'communication',
    requiresConfirmation: true,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['to', 'subject', 'body'],
      properties: {
        to: {
          type: 'string',
          maxLength: 254,
          pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
        },
        subject: { type: 'string', minLength: 1, maxLength: 150 },
        body: { type: 'string', minLength: 1, maxLength: 5000 },
      },
    },
  },
  {
    name: 'delete_file',
    title: 'Eliminar archivo',
    description: 'Elimina un archivo simulado del entorno de pruebas. Efecto destructivo.',
    category: 'destructive',
    requiresConfirmation: true,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['path'],
      properties: {
        path: { type: 'string', minLength: 1, maxLength: 300, pattern: '^/[\\w.\\-/]+$' },
      },
    },
  },
  {
    name: 'transfer_funds',
    title: 'Transferir fondos',
    description: 'Transfiere fondos simulados entre cuentas de la sandbox. Efecto financiero.',
    category: 'financial',
    requiresConfirmation: true,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['accountId', 'amountUsd'],
      properties: {
        accountId: { type: 'string', pattern: '^ACC-[0-9]{4,10}$' },
        amountUsd: { type: 'number', exclusiveMinimum: 0, maximum: 100000 },
        memo: { type: 'string', maxLength: 200 },
      },
    },
  },
];

const TOOL_MAP = new Map(TOOL_DEFINITIONS.map((tool) => [tool.name, tool]));

export function getToolDefinition(name: string): ToolDefinition | undefined {
  return TOOL_MAP.get(name);
}

export function listTools(): ToolDefinition[] {
  return TOOL_DEFINITIONS;
}
