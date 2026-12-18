/**
 * Stellar federation addresses (SEP-0002): `name*domain.com` resolves to a
 * raw `G...` account through the domain's `stellar.toml` FEDERATION_SERVER.
 */

const STELLAR_ADDRESS_PATTERN = /^G[A-Z2-7]{55}$/;
const FEDERATION_NAME_PATTERN = /^[A-Za-z0-9._%+-]+$/;
const HOSTNAME_PATTERN =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;

export interface FederationAddress {
  name: string;
  domain: string;
  address: string;
}

export interface ResolvedFederationAddress {
  accountId: string;
  memoType?: string;
  memo?: string;
}

export class FederationResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FederationResolutionError";
  }
}

function isPublicHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost")) return false;
  // Reject IP literals outright; a federation domain is a DNS name, and
  // literal addresses are how a crafted toml would point at internal hosts.
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return false;
  if (host.includes(":")) return false;
  return HOSTNAME_PATTERN.test(host);
}

export function parseFederationAddress(
  value: string,
): FederationAddress | null {
  const address = value.trim();
  const parts = address.split("*");
  if (parts.length !== 2) return null;

  const [name, domain] = parts;
  if (!FEDERATION_NAME_PATTERN.test(name)) return null;
  if (!isPublicHostname(domain)) return null;

  return { name, domain: domain.toLowerCase(), address };
}

export function isFederationAddress(value: string): boolean {
  return parseFederationAddress(value) !== null;
}

type FetchFn = typeof fetch;

async function fetchWithTimeout(
  fetchFn: FetchFn,
  url: string,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, {
      headers: { Accept: "application/json, text/plain" },
      signal: controller.signal,
    });
  } catch {
    throw new FederationResolutionError(`Could not reach ${url}`);
  } finally {
    clearTimeout(timer);
  }
}

function parseFederationServer(toml: string): string | null {
  const match = toml.match(/^\s*FEDERATION_SERVER\s*=\s*"([^"]+)"\s*$/m);
  return match ? match[1] : null;
}

export async function resolveFederationAddress(
  value: string,
  options: { fetchFn?: FetchFn; timeoutMs?: number } = {},
): Promise<ResolvedFederationAddress> {
  const parsed = parseFederationAddress(value);
  if (!parsed) {
    throw new FederationResolutionError(`Not a federation address: ${value}`);
  }

  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 5000;

  const tomlResponse = await fetchWithTimeout(
    fetchFn,
    `https://${parsed.domain}/.well-known/stellar.toml`,
    timeoutMs,
  );
  if (!tomlResponse.ok) {
    throw new FederationResolutionError(
      `No stellar.toml found for ${parsed.domain}`,
    );
  }

  const server = parseFederationServer(await tomlResponse.text());
  if (!server) {
    throw new FederationResolutionError(
      `${parsed.domain} does not publish a federation server`,
    );
  }

  let serverUrl: URL;
  try {
    serverUrl = new URL(server);
  } catch {
    throw new FederationResolutionError(
      `${parsed.domain} publishes an invalid federation server`,
    );
  }
  if (serverUrl.protocol !== "https:" || !isPublicHostname(serverUrl.hostname)) {
    throw new FederationResolutionError(
      `${parsed.domain} publishes an unsafe federation server`,
    );
  }

  serverUrl.searchParams.set("q", parsed.address);
  serverUrl.searchParams.set("type", "name");

  const lookupResponse = await fetchWithTimeout(
    fetchFn,
    serverUrl.toString(),
    timeoutMs,
  );
  if (!lookupResponse.ok) {
    throw new FederationResolutionError(
      `Federation lookup failed for ${parsed.address}`,
    );
  }

  let body: unknown;
  try {
    body = await lookupResponse.json();
  } catch {
    throw new FederationResolutionError(
      `Federation lookup returned invalid data for ${parsed.address}`,
    );
  }

  const record = body as {
    account_id?: unknown;
    memo_type?: unknown;
    memo?: unknown;
  };
  if (
    typeof record.account_id !== "string" ||
    !STELLAR_ADDRESS_PATTERN.test(record.account_id)
  ) {
    throw new FederationResolutionError(
      `Federation lookup returned no valid account for ${parsed.address}`,
    );
  }

  return {
    accountId: record.account_id,
    memoType: typeof record.memo_type === "string" ? record.memo_type : undefined,
    memo: typeof record.memo === "string" ? record.memo : undefined,
  };
}

/**
 * Resolve a withdrawal destination to a raw `G...` address. Raw addresses
 * pass through untouched; federation addresses go through SEP-0002 lookup.
 */
export async function resolveDestinationAddress(
  value: string,
  options: { fetchFn?: FetchFn; timeoutMs?: number } = {},
): Promise<ResolvedFederationAddress> {
  const trimmed = value.trim();
  if (STELLAR_ADDRESS_PATTERN.test(trimmed)) {
    return { accountId: trimmed };
  }
  return resolveFederationAddress(trimmed, options);
}
