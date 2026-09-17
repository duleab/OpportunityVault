export const AI_PROVIDERS = [
  { id: 'groq', label: 'Groq (Qwen 3.6 27B)', shortLabel: 'Groq', desc: 'Fast • Multimodal', keyName: 'Groq API Key', requiresKey: true },
  { id: 'zhipu', label: 'Z.ai GLM-4 Flash', shortLabel: 'GLM (Z.ai)', desc: 'ZhipuAI • Fast', keyName: 'Zhipu API Key', requiresKey: true },
  { id: 'gemini', label: 'Google Gemini 3.6 Flash', shortLabel: 'Gemini', desc: 'Google • Multimodal', keyName: 'Gemini API Key', requiresKey: true },
  { id: 'mistral', label: 'Mistral Small', shortLabel: 'Mistral', desc: 'Mistral AI', keyName: 'Mistral API Key', requiresKey: true },
  { id: 'aion', label: 'Aion Labs (Aion 3.0 Mini)', shortLabel: 'Aion Labs', desc: 'Text only • Account usage limits apply', keyName: 'Aion Labs API Key', requiresKey: true },
  { id: 'openrouter', label: 'OpenRouter', shortLabel: 'OpenRouter', desc: 'Free-model router • Text and images • Rate limits apply', keyName: 'OpenRouter API Key', requiresKey: true },
  { id: 'llm7', label: 'LLM7.io', shortLabel: 'LLM7.io', desc: 'Default model • Text only • Token required', keyName: 'LLM7 API Token', requiresKey: true },
  { id: 'kilo', label: 'Kilo Code', shortLabel: 'Kilo Code', desc: 'Auto Free • Text only • Do not send confidential data; routed providers may use prompts for training', keyName: 'Kilo Gateway API Key', requiresKey: true },
  { id: 'huggingface', label: 'Hugging Face', shortLabel: 'Hugging Face', desc: 'Qwen3 32B • Text only • Token needs Inference Providers permission; credits may be required', keyName: 'Hugging Face Token', requiresKey: true },
  { id: 'cloudflare', label: 'Cloudflare Workers AI', shortLabel: 'Cloudflare AI', desc: 'Llama 3.1 8B • Text only • Workers AI token and Account ID required', keyName: 'Cloudflare API Token', requiresKey: true },
  { id: 'cohere', label: 'Cohere', shortLabel: 'Cohere', desc: 'Command A • Text only • Trial/production limits apply', keyName: 'Cohere API Key', requiresKey: true },
  { id: 'ollama', label: 'Ollama (Local)', shortLabel: 'Ollama', desc: 'Self-hosted • No key', keyName: '', requiresKey: false },
];
