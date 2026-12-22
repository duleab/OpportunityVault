import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '4000', 10),
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret-change-me',
  jwtAccessExpires: process.env.JWT_ACCESS_EXPIRES ?? '15m',
  jwtRefreshExpires: process.env.JWT_REFRESH_EXPIRES ?? '7d',
  // Optional dedicated secret for encrypting user provider keys (falls back to JWT_REFRESH_SECRET)
  apiKeysEncryptionSecret: process.env.API_KEYS_ENCRYPTION_SECRET ?? '',
  aiProvider: process.env.AI_PROVIDER ?? 'groq',
  groqApiKey: process.env.GROQ_API_KEY ?? '',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  mistralApiKey: process.env.MISTRAL_API_KEY ?? '',
  aionApiKey: process.env.AION_LABS_API_KEY ?? '',
  openrouterApiKey: process.env.OPENROUTER_API_KEY ?? '',
  openrouterModel: process.env.OPENROUTER_MODEL ?? 'openrouter/free',
  llm7ApiKey: process.env.LLM7_API_KEY ?? '',
  llm7Model: process.env.LLM7_MODEL ?? 'default',
  kiloApiKey: process.env.KILO_API_KEY ?? '',
  kiloModel: process.env.KILO_MODEL ?? 'kilo-auto/free',
  huggingfaceApiKey: process.env.HF_TOKEN ?? '',
  huggingfaceModel: process.env.HF_MODEL ?? 'Qwen/Qwen3-32B',
  cloudflareApiKey: process.env.CLOUDFLARE_API_TOKEN ?? '',
  cloudflareAccountId: process.env.CLOUDFLARE_ACCOUNT_ID ?? '',
  cloudflareModel: process.env.CLOUDFLARE_AI_MODEL ?? '@cf/meta/llama-3.1-8b-instruct',
  cohereApiKey: process.env.COHERE_API_KEY ?? '',
  cohereModel: process.env.COHERE_MODEL ?? 'command-a-03-2025',
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
  zhipuApiKey: process.env.ZHIPU_API_KEY ?? '',
  ntfyDefaultServer: process.env.NTFY_DEFAULT_SERVER ?? 'https://ntfy.sh',
  notionApiKey: process.env.NOTION_API_KEY ?? '',
};

if (env.nodeEnv === 'production') {
  const unsafeSecrets = [
    ['JWT_ACCESS_SECRET', env.jwtAccessSecret, 'dev-access-secret-change-me'],
    ['JWT_REFRESH_SECRET', env.jwtRefreshSecret, 'dev-refresh-secret-change-me'],
  ].filter(([, value, fallback]) => value === fallback || value.length < 32);

  if (unsafeSecrets.length > 0) {
    throw new Error(`Missing or unsafe production secrets: ${unsafeSecrets.map(([name]) => name).join(', ')}`);
  }
}
