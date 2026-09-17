import axios from 'axios';
import { env } from '../../config/env.js';
import { buildPrompt } from './prompt.js';
import { parseExtractedJson, withTimeout, type AIExtractor } from './aiProvider.js';

export const aionExtractor: AIExtractor = {
  name: 'aion',
  async extract(rawText, options) {
    if (options?.imageBase64) {
      throw new Error('Aion Labs is text-only. Use a vision-capable provider for images.');
    }
    const apiKey = options?.userApiKey || env.aionApiKey;
    if (!apiKey) throw new Error('No API key is configured for Aion Labs.');

    return withTimeout((async () => {
      const response = await axios.post('https://api.aionlabs.ai/v1/chat/completions', {
        model: 'aion-labs/aion-3.0-mini',
        messages: [{ role: 'user', content: buildPrompt(rawText) }],
        temperature: 0.1,
        max_tokens: 4000,
        // Extraction does not need reasoning; avoid spending the output budget on it.
        reasoning_effort: 'none',
      }, {
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        timeout: 28000,
      });
      const choice = response.data.choices?.[0];
      const content = choice?.message?.content;
      if (choice?.finish_reason === 'length' || typeof content !== 'string' || !content.trim()) {
        throw new Error('Aion Labs returned an empty or truncated completion. Try a shorter input.');
      }
      return parseExtractedJson(content);
    })());
  },
};
