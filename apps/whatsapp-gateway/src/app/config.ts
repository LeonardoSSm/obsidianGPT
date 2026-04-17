export interface WhatsAppGatewayConfig {
  port: number;
  restrictedMode: boolean;
  allowedSenders: string[];
  rateLimitWindowMs: number;
  rateLimitMaxMessages: number;
  sessionFilePath: string;
}

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): WhatsAppGatewayConfig {
  return {
    port: parsePositiveInteger(env["WHATSAPP_GATEWAY_PORT"], 3088),
    restrictedMode: env["WHATSAPP_RESTRICTED_MODE"] !== "false",
    allowedSenders: parseCsv(env["WHATSAPP_ALLOWED_SENDERS"]),
    rateLimitWindowMs: parsePositiveInteger(
      env["WHATSAPP_RATE_LIMIT_WINDOW_MS"],
      60_000,
    ),
    rateLimitMaxMessages: parsePositiveInteger(
      env["WHATSAPP_RATE_LIMIT_MAX_MESSAGES"],
      20,
    ),
    sessionFilePath:
      env["WHATSAPP_SESSION_FILE"] ??
      ".local/whatsapp-gateway/session-state.json",
  };
}

function parseCsv(value: string | undefined): string[] {
  return (
    value
      ?.split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0) ?? []
  );
}

function parsePositiveInteger(
  value: string | undefined,
  fallback: number,
): number {
  if (value === undefined) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}
