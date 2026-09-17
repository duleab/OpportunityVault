# Aion Labs

OpportunityVault supports Aion Labs for text extraction using `aion-labs/aion-3.0-mini`.

After deploying both client and server:

1. Open Settings → AI Provider → Aion Labs.
2. Enter your Aion Labs key in the password field, then click Test. Test securely saves a newly entered key before making a direct Aion extraction request; it does not use another provider as a fallback.
3. Select Aion Labs as your primary provider or choose it on the Add page.

Personal keys use the existing encrypted server-side storage and are never returned to the browser. Alternatively, configure `AION_LABS_API_KEY` on the server. Do not configure secrets with a `VITE_` prefix or commit them.

Aion's documented models are text-only. Image extraction skips Aion and uses the existing vision-capable fallbacks. Aion participates in text fallback only when a personal or server-managed key is configured. Account quota, rate limits, or billing restrictions can still prevent requests.

Official documentation: https://www.aionlabs.ai/docs/api-reference/ and https://www.aionlabs.ai/docs/models/
