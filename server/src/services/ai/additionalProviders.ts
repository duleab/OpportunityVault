import axios from 'axios';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import { buildPrompt } from './prompt.js';
import { parseExtractedJson, withTimeout, type AIExtractor } from './aiProvider.js';

type CompletionResponse = {
  choices?: { finish_reason?: string; message?: { content?: string } }[];
  finish_reason?: string;
  message?: { content?: { type: string; text?: string }[] };
};

type ProviderConfig = {
  id: string;
  label: string;
  endpoint: string;
  key: () => string;
  model: () => string;
  jsonMode?: boolean;
  vision?: boolean;
};

const configs: ProviderConfig[] = [
  { id: 'openrouter', label: 'OpenRouter', endpoint: 'https://openrouter.ai/api/v1/chat/completions', key: () => env.openrouterApiKey, model: () => env.openrouterModel, jsonMode: true, vision: true },
  { id: 'llm7', label: 'LLM7.io', endpoint: 'https://api.llm7.io/v1/chat/completions', key: () => env.llm7ApiKey, model: () => env.llm7Model },
  { id: 'kilo', label: 'Kilo Code', endpoint: 'https://api.kilo.ai/api/gateway/chat/completions', key: () => env.kiloApiKey, model: () => env.kiloModel },
  { id: 'huggingface', label: 'Hugging Face', endpoint: 'https://router.huggingface.co/v1/chat/completions', key: () => env.huggingfaceApiKey, model: () => env.huggingfaceModel, jsonMode: true },
  { id: 'cloudflare', label: 'Cloudflare Workers AI', endpoint: '', key: () => env.cloudflareApiKey, model: () => env.cloudflareModel, jsonMode: true },
  { id: 'cohere', label: 'Cohere', endpoint: 'https://api.cohere.ai/v2/chat', key: () => env.cohereApiKey, model: () => env.cohereModel, jsonMode: true },
];

function createExtractor(config: ProviderConfig): AIExtractor {
  return {
    name: config.id,
    async extract(rawText, options) {
      if (options?.imageBase64 && !config.vision) {
        throw new AppError(400, `${config.label} integration is text-only. Choose a vision-capable provider for images.`);
      }
      const key = (options?.userApiKey || config.key()).trim();
      if (!key) throw new AppError(400, `No API key is configured for ${config.label}.`);
      let endpoint = config.endpoint;
      if (config.id === 'cloudflare') {
        const accountId = (options?.userAccountId || env.cloudflareAccountId).trim();
        if (!/^[a-f0-9]{32}$/i.test(accountId)) {
          throw new AppError(400, 'Cloudflare Account ID must be the 32-character ID from your Cloudflare dashboard.');
        }
        endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`;
      }

      const prompt = buildPrompt(rawText || 'Extract opportunities from this image.');
      const content = options?.imageBase64 ? [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: options.imageBase64 } },
      ] : prompt;

      return withTimeout((async () => {
        const response = await axios.post<CompletionResponse>(endpoint, {
          model: config.model(),
          messages: [{ role: 'user', content }],
          max_tokens: 4000,
          temperature: 0.1,
          ...(config.jsonMode ? { response_format: { type: 'json_object' } } : {}),
        }, {
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          timeout: 28000,
        });
        const data = response.data;
        const choice = data.choices?.[0];
        const text = config.id === 'cohere'
          ? data.message?.content?.filter((part) => part.type === 'text').map((part) => part.text ?? '').join('')
          : choice?.message?.content;
        if (choice?.finish_reason === 'length' || data.finish_reason === 'MAX_TOKENS' || typeof text !== 'string' || !text.trim()) {
          throw new Error(`${config.label} returned an empty or truncated completion. Try a shorter input.`);
        }
        return parseExtractedJson(text);
      })());
    },
  };
}

export const additionalExtractors: Record<string, AIExtractor> = Object.fromEntries(
  configs.map((config) => [config.id, createExtractor(config)])
);
