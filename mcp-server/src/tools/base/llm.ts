import { MCPError } from '../../types/index.js';

interface CatalogModel {
  metadata?: { is_llm?: boolean };
  openapi?: string;
}

const baseUrl = 'https://api-llm.sunra.ai/v1';

// Predictions use per-revision OpenAPI files. LLMs use shared, direct APIs.
export function describeModel(model: CatalogModel) {
  if (model.metadata?.is_llm !== true) return model;
  const { openapi, ...details } = model;
  return { ...details, queueSupported: false, apiBaseUrl: baseUrl };
}

export function describeLlmEndpoint(model: string, endpoint: string) {
  const messages = [{ role: 'user', content: 'Hello' }];
  let example: object;
  switch (endpoint) {
    case 'chat/completions':
      example = { model, messages, max_completion_tokens: 128 };
      break;
    case 'responses':
      example = { model, input: 'Hello', max_output_tokens: 128 };
      break;
    case 'messages':
      example = { model, messages, max_tokens: 128 };
      break;
    case 'embeddings':
      example = { model, input: 'Hello' };
      break;
    default:
      throw new MCPError('UNSUPPORTED_LLM_ENDPOINT', `No request example for '${endpoint}'. See https://docs.sunra.ai/llm`);
  }

  return {
    inputSchema: null,
    outputSchema: null,
    queueSupported: false,
    instructions: 'Example only. Send JSON with Content-Type: application/json and Authorization: Bearer <SUNRA_KEY> to the direct API. MCP submit and subscribe are for queued predictions.',
    method: 'POST',
    url: `${baseUrl}/${endpoint}`,
    documentation: `https://docs.sunra.ai/llm/${endpoint === 'chat/completions' ? 'chat' : endpoint}`,
    example,
  };
}
