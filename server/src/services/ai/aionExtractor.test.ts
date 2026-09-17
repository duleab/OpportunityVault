import { afterEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { getExtractor, extractWithFallback } from '../extraction.service.js';
import { env } from '../../config/env.js';

afterEach(() => vi.restoreAllMocks());

describe('Aion Labs extraction', () => {
  it('registers an Aion provider', () => {
    expect(getExtractor('aion')?.name).toBe('aion');
  });

  it('uses the personal key and documented text completion format', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: {
      id: 'chatcmpl-test', object: 'chat.completion', created: 1,
      model: 'aion-labs/aion-3.0-mini',
      choices: [{ index: 0, message: { role: 'assistant', reasoning: 'private reasoning',
        content: '{"opportunities":[{"name":"Test fellowship","type":"FELLOWSHIP"}]}' }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
    } });
    const extractor = getExtractor('aion');
    expect(extractor).toBeDefined();
    const result = await extractor!.extract('Test fellowship', { userApiKey: 'test-personal-key' });
    expect(result[0].name).toBe('Test fellowship');
    expect(post).toHaveBeenCalledWith('https://api.aionlabs.ai/v1/chat/completions',
      expect.objectContaining({ model: 'aion-labs/aion-3.0-mini', reasoning_effort: 'none',
        messages: [{ role: 'user', content: expect.stringContaining('Test fellowship') }], max_tokens: 4000 }),
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-personal-key' }), timeout: 28000 }));
    expect(post.mock.calls[0][1]).not.toHaveProperty('response_format');
  });

  it('uses a server-managed key when no personal key is supplied', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: {
      choices: [{ message: { content: '{"opportunities":[]}' }, finish_reason: 'stop' }],
    } });
    const extractor = getExtractor('aion');
    expect(extractor).toBeDefined();
    const originalKey = env.aionApiKey;
    env.aionApiKey = 'test-server-key';
    try {
      await extractor!.extract('sample');
      expect(post.mock.calls[0][2]?.headers.Authorization).toBe('Bearer test-server-key');
    } finally {
      env.aionApiKey = originalKey;
    }
  });

  it('does not send an image to a text-only provider', async () => {
    const post = vi.spyOn(axios, 'post');
    const extractor = getExtractor('aion');
    expect(extractor).toBeDefined();
    await expect(extractor!.extract('sample', { imageBase64: 'data:image/png;base64,test', userApiKey: 'test' }))
      .rejects.toThrow('text-only');
    expect(post).not.toHaveBeenCalled();
  });

  it('rejects an empty completion rather than returning a false success', async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({ data: {
      choices: [{ message: { content: '', reasoning: 'reasoning only' }, finish_reason: 'length' }],
    } });
    const extractor = getExtractor('aion');
    expect(extractor).toBeDefined();
    await expect(extractor!.extract('sample', { userApiKey: 'test' })).rejects.toThrow('empty or truncated');
  });

  it('can be selected as the primary extraction provider', async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({ data: { choices: [{ message: {
      content: '{"opportunities":[{"name":"Test fellowship","type":"FELLOWSHIP","countries":[],"deadline":null}]}'
    }, finish_reason: 'stop' }] } });
    const result = await extractWithFallback('Test fellowship', 'aion', undefined, { aion: 'test' });
    expect(result.provider).toBe('aion');
  });
});
