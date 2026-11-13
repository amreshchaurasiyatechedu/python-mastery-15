const developmentOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];

export function getCorsOrigins(
  configuredOrigins: string | undefined,
  legacyOrigin: string | undefined,
  isDevelopment: boolean,
) {
  const configured = configuredOrigins?.split(",").map((origin) => origin.trim()).filter(Boolean) ?? [];
  const fallback = configured.length
    ? configured
    : legacyOrigin
      ? [legacyOrigin]
      : [];
  const origins = [...new Set([...fallback, ...(isDevelopment ? developmentOrigins : [])])];

  if (!origins.length) {
    throw new Error("CORS_ORIGIN must be set outside development.");
  }

  for (const origin of origins) {
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new Error("CORS_ORIGIN must contain valid origin URLs.");
    }
    if (parsedOrigin.origin !== origin) {
      throw new Error("CORS_ORIGIN entries must be origins without paths or trailing slashes.");
    }
  }

  return origins;
}
