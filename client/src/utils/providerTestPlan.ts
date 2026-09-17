export function getProviderTestPlan(
  provider: string,
  pendingKeys: Record<string, string>,
  _isConfigured: boolean
): { canTest: boolean; keyToSave?: string; additionalKeysToSave?: Record<string, string> } {
  const keyToSave = pendingKeys[provider]?.trim();
  const accountId = provider === 'cloudflare' ? pendingKeys.cloudflareAccountId?.trim() : undefined;
  return {
    canTest: true,
    ...(keyToSave ? { keyToSave } : {}),
    ...(accountId ? { additionalKeysToSave: { cloudflareAccountId: accountId } } : {}),
  };
}
