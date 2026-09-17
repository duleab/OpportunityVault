import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AIProviderSettings } from '../components/settings/AIProviderSettings';

describe('AI Provider section', () => {
  it('lists all requested services with their own credential fields', () => {
    const html = renderToStaticMarkup(createElement(AIProviderSettings));
    for (const label of ['OpenRouter', 'LLM7.io', 'Kilo Code', 'Hugging Face', 'Cloudflare Workers AI', 'Cohere', 'Aion Labs', 'Groq', 'Z.ai', 'Mistral']) {
      expect(html).toContain(label);
    }
    expect(html).toContain('Cloudflare Account ID');
    expect(html).toContain('confidential');
  });
});
