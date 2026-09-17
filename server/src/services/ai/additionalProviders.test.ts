import { afterEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { getExtractor, extractWithFallback } from '../extraction.service.js';

afterEach(() => vi.restoreAllMocks());

const providers = [
  ['openrouter', 'https://openrouter.ai/api/v1/chat/completions', 'openrouter/free'],
  ['llm7', 'https://api.llm7.io/v1/chat/completions', 'default'],
  ['kilo', 'https://api.kilo.ai/api/gateway/chat/completions', 'kilo-auto/free'],
  ['huggingface', 'https://router.huggingface.co/v1/chat/completions', 'Qwen/Qwen3-32B'],
  ['cloudflare', 'https://api.cloudflare.com/client/v4/accounts/0123456789abcdef0123456789abcdef/ai/v1/chat/completions', '@cf/meta/llama-3.1-8b-instruct'],
  ['cohere', 'https://api.cohere.ai/v2/chat', 'command-a-03-2025'],
] as const;
const json = '{"opportunities":[{"name":"Sample fellowship","type":"FELLOWSHIP","countries":[],"deadline":null}]}';

describe.each(providers)('%s provider', (id, endpoint, model) => {
  it('registers the provider and parses its documented response', async () => {
    const extractor = getExtractor(id);
    expect(extractor?.name).toBe(id);
    const data = id === 'cohere'
      ? { id: 'test', finish_reason: 'COMPLETE', message: { role: 'assistant', content: [{ type: 'text', text: json }] }, usage: {} }
      : { id: 'test', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: json }, finish_reason: 'stop' }], usage: {} };
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data });
    const result = await extractor!.extract('Sample fellowship', {
      userApiKey: 'test-key', userAccountId: '0123456789abcdef0123456789abcdef',
    });
    expect(result[0].name).toBe('Sample fellowship');
    expect(post).toHaveBeenCalledWith(endpoint, expect.objectContaining({ model,
      messages: expect.any(Array), max_tokens: 4000 }), expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer test-key' }), timeout: 28000,
    }));
  });

  it('preserves upstream quota failures for safe error reporting', async () => {
    const extractor = getExtractor(id);
    expect(extractor).toBeDefined();
    const error = { response: { status: 429 } };
    vi.spyOn(axios, 'post').mockRejectedValue(error);
    await expect(extractor!.extract('sample', { userApiKey: 'test', userAccountId: '0123456789abcdef0123456789abcdef' })).rejects.toBe(error);
  });

  it('rejects empty responses', async () => {
    const extractor = getExtractor(id);
    expect(extractor).toBeDefined();
    vi.spyOn(axios, 'post').mockResolvedValue({ data: id === 'cohere'
      ? { finish_reason: 'MAX_TOKENS', message: { content: [] } }
      : { choices: [{ finish_reason: 'length', message: { content: '' } }] } });
    await expect(extractor!.extract('sample', { userApiKey: 'test', userAccountId: '0123456789abcdef0123456789abcdef' })).rejects.toThrow('empty or truncated');
  });
});

it('validates the Cloudflare account ID before sending a request', async () => {
  const extractor = getExtractor('cloudflare');
  expect(extractor).toBeDefined();
  const post = vi.spyOn(axios, 'post');
  await expect(extractor!.extract('sample', { userApiKey: 'test', userAccountId: '../other-account' })).rejects.toThrow('Account ID');
  expect(post).not.toHaveBeenCalled();
});

it('forwards the personal Cloudflare account ID through the extraction service', async () => {
  vi.spyOn(axios, 'post').mockResolvedValue({ data: { choices: [{ message: { content: json }, finish_reason: 'stop' }] } });
  const result = await extractWithFallback('sample', 'cloudflare', undefined,
    { cloudflare: 'test', cloudflareAccountId: '0123456789abcdef0123456789abcdef' });
  expect(result.provider).toBe('cloudflare');
});

it.each(['llm7', 'kilo', 'huggingface', 'cloudflare', 'cohere'])('%s does not submit images through a text-only integration', async (id) => {
  const extractor = getExtractor(id);
  expect(extractor).toBeDefined();
  const post = vi.spyOn(axios, 'post');
  await expect(extractor!.extract('sample', { userApiKey: 'test', imageBase64: 'data:image/png;base64,test' })).rejects.toThrow('text-only');
  expect(post).not.toHaveBeenCalled();
});

it('OpenRouter forwards image content to its feature-aware free router', async () => {
  const extractor = getExtractor('openrouter');
  expect(extractor).toBeDefined();
  const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { choices: [{ message: { content: json }, finish_reason: 'stop' }] } });
  await extractor!.extract('sample', { userApiKey: 'test', imageBase64: 'data:image/png;base64,test' });
  expect(post.mock.calls[0][1].messages[0].content).toEqual([
    { type: 'text', text: expect.stringContaining('sample') },
    { type: 'image_url', image_url: { url: 'data:image/png;base64,test' } },
  ]);
});
