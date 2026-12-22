/**
 * Optional production error monitoring.
 *
 * When NEXT_PUBLIC_SENTRY_DSN is set, logger.error and unhandled client
 * errors are forwarded to Sentry's store endpoint. With no DSN the reporter
 * is a no-op so local/mock runs stay unchanged.
 */

type SentryDsn = {
  storeUrl: string;
  publicKey: string;
};

function parseDsn(dsn: string): SentryDsn | null {
  try {
    const url = new URL(dsn);
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\//, "");
    if (!publicKey || !projectId) return null;
    return {
      publicKey,
      storeUrl: `${url.protocol}//${url.host}/api/${projectId}/store/`,
    };
  } catch {
    return null;
  }
}

function getDsn(): SentryDsn | null {
  const raw = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!raw) return null;
  return parseDsn(raw);
}

export function isErrorMonitoringEnabled(): boolean {
  return getDsn() !== null;
}

export function captureException(message: string, context?: unknown): void {
  const dsn = getDsn();
  if (!dsn) return;

  const payload = {
    message,
    level: "error",
    platform: "javascript",
    timestamp: Date.now() / 1000,
    extra: context ?? {},
  };

  const headers = {
    "Content-Type": "application/json",
    "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=neurowealth-frontend/0.0.0, sentry_key=${dsn.publicKey}`,
  };

  void fetch(dsn.storeUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Monitoring must never break the app.
  });
}
