# Additional AI providers

Deploy both client and server before testing these integrations. In Settings → AI Provider, enter your key privately, click Test, then select the provider. Test saves only that provider's newly entered credentials and calls it directly without fallback. Keys use the existing encrypted storage and are not returned to the browser.

| Provider | Default model | Requirements |
| --- | --- | --- |
| OpenRouter | `openrouter/free` | OpenRouter key. Free router selects models supporting requested features; text and images supported. |
| LLM7.io | `default` | LLM7 token. Text-only integration. |
| Kilo Code | `kilo-auto/free` | Kilo Gateway API key from your personal profile, not another provider's key. Text-only integration. Free routing may send data to providers that log or train on prompts; do not submit confidential data. |
| Hugging Face | `Qwen/Qwen3-32B` | HF token with Make calls to Inference Providers permission. Text-only integration; inference credits/model access may be needed. |
| Cloudflare Workers AI | `@cf/meta/llama-3.1-8b-instruct` | Workers AI API token plus 32-character Account ID. Both can be entered in Settings. Text-only integration. |
| Cohere | `command-a-03-2025` | Cohere trial or production key with model access. Text-only integration. |
| Aion Labs | `aion-labs/aion-3.0-mini` | Aion Labs key. Text-only integration; see AION_LABS.md. |

Groq, Z.ai, Gemini, Mistral, and Ollama remain available. Free tiers are not unlimited and may change. The six newly added services above are called when selected explicitly; they are not automatically added to the existing fallback chain. Text-only integrations reject image requests before transmission; Add can then use the existing vision-capable fallbacks. Aion participates in text fallback only with a configured key.

Optional server-managed credentials and model overrides are listed in `.env.example`. Set them on the backend, never as `VITE_` variables. Model overrides let you select an available model without changing code. Keep overrides consistent with the integration's supported capabilities and output format. Do not commit real keys.

## Official references

- OpenRouter: https://openrouter.ai/openrouter/free
- LLM7.io: https://docs.llm7.io/quickstart
- Kilo: https://kilo.ai/docs/gateway
- Hugging Face: https://huggingface.co/docs/inference-providers/index
- Cloudflare: https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/
- Cohere: https://docs.cohere.com/v2/reference/chat
- Aion Labs: https://www.aionlabs.ai/docs/api-reference/
