import { afterEach, describe, expect, it, vi } from 'vitest';
import { listModelsTool } from '../../../src/tools/base/list-models';
import { modelSchemaTool } from '../../../src/tools/base/model-schema';
import { searchModelsTool } from '../../../src/tools/base/search-models';

const astra = {
  owner: { name: 'openai' }, name: 'gpt-6.3-astra', alias: 'openai/gpt-6.3-astra',
  metadata: { is_llm: true }, openapi: 'https://example.com/obsolete.json',
  endpoints: [{ name: 'chat/completions' }, { name: 'responses' }],
};
const media = {
  owner: { name: 'example' }, name: 'image', openapi: 'https://example.com/image.json',
  endpoints: [{ name: 'text-to-image' }],
};

function serve(catalog: unknown) {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => catalog });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe('LLM discovery', () => {
  it.each([
    { catalog: [astra, media], total: 2 },
    { catalog: { data: [astra, media], has_more: false }, total: 2 },
    { catalog: { models: [astra, media], total: 42 }, total: 42 },
  ])('preserves the catalog wrapper, media and count ($total)', async ({ catalog, total }) => {
    serve(catalog);
    const list = JSON.parse((await listModelsTool.execute({})).content[0].text);
    const search = JSON.parse((await searchModelsTool.execute({ keywords: 'astra' })).content[0].text);
    const rows = list.models.data ?? list.models.models ?? list.models;
    expect(Object.keys(list.models)).toEqual(Object.keys(catalog));
    expect(list.total).toBe(total);
    expect(rows[1]).toEqual(media);
    expect(rows[0]).not.toHaveProperty('openapi');
    expect(rows[0]).toMatchObject({ alias: astra.alias, endpoints: astra.endpoints, queueSupported: false });
    expect(search.data).toEqual([rows[0]]);
  });

  it.each([
    ['chat/completions', 'chat', { messages: [{ role: 'user', content: 'Hello' }], max_completion_tokens: 128 }],
    ['responses', 'responses', { input: 'Hello', max_output_tokens: 128 }],
    ['messages', 'messages', { messages: [{ role: 'user', content: 'Hello' }], max_tokens: 128 }],
    ['embeddings', 'embeddings', { input: 'Hello' }],
  ] as const)('uses the direct %s API without fetching prediction schemas', async (endpoint, doc, body) => {
    const model = { ...astra, alias: 'provider/wire-id', endpoints: [{ name: endpoint }] };
    const fetch = serve({ data: [model] });
    const modelSlug = `${astra.alias}/${endpoint}`;
    const result = await modelSchemaTool.execute({ modelSlug });
    expect(JSON.parse(result.content[0].text)).toMatchObject({
      success: true, modelSlug, endpoint, queueSupported: false, method: 'POST',
      url: `https://api-llm.sunra.ai/v1/${endpoint}`, documentation: `https://docs.sunra.ai/llm/${doc}`,
      example: { model: model.alias, ...body }, inputSchema: null, outputSchema: null,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('resolves a nested prediction path using the original OpenAPI workflow', async () => {
    const modelSlug = 'example/image/variant/text-to-image';
    const model = { ...media, endpoints: [{ name: 'variant/text-to-image' }] };
    const schema = { type: 'object', required: ['prompt'] };
    const fetch = serve({ models: [model] });
    fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ models: [model] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ paths: {
        [`/${modelSlug}`]: { post: { requestBody: { content: { 'application/json': { schema } } } } },
      } }) });
    const result = await modelSchemaTool.execute({ modelSlug });
    expect(JSON.parse(result.content[0].text)).toMatchObject({ success: true, inputSchema: schema });
    expect(fetch.mock.calls[1][0]).toBe(media.openapi);
  });

  it.each(['openai//chat/completions', 'a/b/ ', 'a/b/chat//completions', 'a/b/chat/'])('rejects %s before fetching', async modelSlug => {
    const fetch = serve([astra]);
    const result = await modelSchemaTool.execute({ modelSlug });
    expect(JSON.parse(result.content[0].text).code).toBe('INVALID_MODEL_SLUG');
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([['messages', 'ENDPOINT_NOT_FOUND'], ['future/api', 'UNSUPPORTED_LLM_ENDPOINT']])('does not infer a route for %s', async (endpoint, code) => {
    const fetch = serve([{ ...astra, endpoints: [...astra.endpoints, { name: 'future/api' }] }]);
    const result = await modelSchemaTool.execute({ modelSlug: `${astra.alias}/${endpoint}` });
    expect(result.isError).toBe(true);
    expect(JSON.parse(result.content[0].text).code).toBe(code);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
