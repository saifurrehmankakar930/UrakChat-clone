function normalizeSecret(raw: string | undefined, varName: string): string | null {
  if (!raw) return null;
  let cleaned = raw.trim();
  if (cleaned.startsWith(`${varName}=`)) {
    cleaned = cleaned.slice(varName.length + 1).trim();
  }
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  if (/^bearer\s+/i.test(cleaned)) {
    cleaned = cleaned.replace(/^bearer\s+/i, '').trim();
  }
  return cleaned || null;
}

export function getEnvConfig() {
  const portRaw = Number(process.env.PORT || 3000);
  const port = Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 3000;

  const rateRaw = Number(process.env.RATE_LIMIT_MAX || 30);
  const rateLimitMax = Number.isFinite(rateRaw) && rateRaw > 0 ? rateRaw : 30;

  return {
    port,
    geminiApiKey: normalizeSecret(process.env.GEMINI_API_KEY, 'GEMINI_API_KEY'),
    mongodbUri: process.env.MONGODB_URI?.trim() || null,
    corsOrigins: (process.env.CORS_ORIGIN || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    appUrl: process.env.APP_URL?.trim() || null,
    rateLimitMax,
    isProduction: process.env.NODE_ENV === 'production',
  };
}
