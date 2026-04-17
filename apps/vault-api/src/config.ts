export interface VaultApiRuntimeConfig {
  vaultRootPath: string;
  host: string;
  port: number;
  gitSnapshotsEnabled: boolean;
}

export function loadVaultApiRuntimeConfig(
  env: Record<string, string | undefined> = process.env,
): VaultApiRuntimeConfig {
  return {
    vaultRootPath: env["VAULT_ROOT"] ?? "examples/sample-vault",
    host: env["HOST"] ?? "127.0.0.1",
    port: parsePositiveInteger(env["PORT"], 3077),
    gitSnapshotsEnabled: env["GIT_SNAPSHOT_ENABLED"] === "true",
  };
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
