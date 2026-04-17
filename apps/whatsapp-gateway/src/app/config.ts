export interface WhatsAppGatewayConfig {
  vaultRootPath: string;
  host: string;
  port: number;
  baileysEnabled: boolean;
  baileysAutoStart: boolean;
  baileysAuthDir: string;
  baileysVersion: [number, number, number] | undefined;
  restrictedMode: boolean;
  allowedSenders: string[];
  rateLimitWindowMs: number;
  rateLimitMaxMessages: number;
  sessionFilePath: string;
  messageStoreFilePath: string;
  messageStoreMaxRecords: number;
}

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): WhatsAppGatewayConfig {
  return {
    vaultRootPath: env["VAULT_ROOT"] ?? "examples/sample-vault",
    host: env["HOST"] ?? "127.0.0.1",
    port: parsePositiveInteger(env["WHATSAPP_GATEWAY_PORT"], 3088),
    baileysEnabled: env["WHATSAPP_BAILEYS_ENABLED"] === "true",
    baileysAutoStart: env["WHATSAPP_BAILEYS_AUTO_START"] !== "false",
    baileysAuthDir:
      env["WHATSAPP_BAILEYS_AUTH_DIR"] ??
      ".local/whatsapp-gateway/baileys-auth",
    baileysVersion: parseBaileysVersion(env["WHATSAPP_BAILEYS_VERSION"]),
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
    messageStoreFilePath:
      env["WHATSAPP_MESSAGE_STORE_FILE"] ??
      ".local/whatsapp-gateway/messages.json",
    messageStoreMaxRecords: parsePositiveInteger(
      env["WHATSAPP_MESSAGE_STORE_MAX_RECORDS"],
      500,
    ),
  };
}

function parseBaileysVersion(
  value: string | undefined,
): [number, number, number] | undefined {
  if (value === undefined || value.trim().length === 0) {
    return undefined;
  }

  const parts = value.split(/[,.]/u).map((part) => Number(part.trim()));
  if (
    parts.length !== 3 ||
    parts.some((part) => !Number.isInteger(part) || part < 0)
  ) {
    throw new Error(
      'WHATSAPP_BAILEYS_VERSION must use the format "2.3000.1029560485".',
    );
  }

  return [parts[0]!, parts[1]!, parts[2]!];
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
