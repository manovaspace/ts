export type ObservabilityConfig = {
  serviceName: string;
  environment?: string;
  sentryDsn?: string;
  tracesSampleRate?: number;
};

const SENSITIVE_KEYS = [
  "otp",
  "password",
  "token",
  "authorization",
  "secret",
  "code",
  "cookie",
  "set-cookie",
  "api-key",
  "apikey",
  "credential",
];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  return SENSITIVE_KEYS.some((k) => lower.includes(k));
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function scrubUnknown(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => scrubUnknown(item));
  }
  if (isPlainObject(value)) {
    return scrubObject(value);
  }
  return value;
}

function scrubValue(key: string, value: unknown): unknown {
  if (isSensitiveKey(key)) {
    return "[Redacted]";
  }
  return scrubUnknown(value);
}

function scrubObject(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = scrubValue(k, v);
  }
  return out;
}

function scrubCookies(cookies: unknown): unknown {
  if (cookies === null || cookies === undefined) {
    return cookies;
  }
  if (isPlainObject(cookies)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(cookies)) {
      out[key] = "[Redacted]";
    }
    return out;
  }
  return "[Redacted]";
}

function scrubQueryString(queryString: unknown): unknown {
  if (queryString === null || queryString === undefined) {
    return queryString;
  }
  if (typeof queryString === "string") {
    if (!queryString) {
      return queryString;
    }
    const hasLeadingQuestion = queryString.startsWith("?");
    const body = hasLeadingQuestion ? queryString.slice(1) : queryString;
    if (!body) {
      return queryString;
    }
    const scrubbed = body
      .split("&")
      .map((part) => {
        const eqIdx = part.indexOf("=");
        if (eqIdx === -1) {
          return part;
        }
        const rawKey = part.slice(0, eqIdx);
        const decodedKey = safeDecodeURIComponent(rawKey);
        if (isSensitiveKey(decodedKey) || isSensitiveKey(rawKey)) {
          return `${rawKey}=[Redacted]`;
        }
        return part;
      })
      .join("&");
    return hasLeadingQuestion ? `?${scrubbed}` : scrubbed;
  }
  if (Array.isArray(queryString)) {
    return queryString.map((item) => {
      if (
        Array.isArray(item) &&
        item.length === 2 &&
        typeof item[0] === "string"
      ) {
        return [item[0], scrubValue(item[0], item[1])];
      }
      return scrubUnknown(item);
    });
  }
  if (isPlainObject(queryString)) {
    return scrubObject(queryString);
  }
  return queryString;
}

let initialized = false;

export type SentryEvent = {
  request?: {
    headers?: Record<string, unknown>;
    cookies?: unknown;
    data?: unknown;
    query_string?: unknown;
  };
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
  breadcrumbs?: Array<Record<string, unknown>>;
  user?: Record<string, unknown>;
};

export function scrubSentryEvent<T extends SentryEvent>(event: T): T {
  if (!event || typeof event !== "object") {
    return event;
  }

  const out: SentryEvent = { ...event };

  if (isPlainObject(event.request)) {
    const req: Record<string, unknown> = { ...event.request };
    if (isPlainObject(req.headers)) {
      req.headers = scrubObject(req.headers);
    }
    if (req.cookies !== undefined) {
      req.cookies = scrubCookies(req.cookies);
    }
    if (req.data !== undefined) {
      req.data = scrubUnknown(req.data);
    }
    if (req.query_string !== undefined) {
      req.query_string = scrubQueryString(req.query_string);
    }
    out.request = req as SentryEvent["request"];
  }

  if (isPlainObject(event.extra)) {
    out.extra = scrubObject(event.extra);
  }

  if (isPlainObject(event.contexts)) {
    out.contexts = scrubObject(event.contexts);
  }

  if (Array.isArray(event.breadcrumbs)) {
    out.breadcrumbs = event.breadcrumbs.map(
      (crumb) => scrubUnknown(crumb) as Record<string, unknown>,
    );
  }

  if (isPlainObject(event.user)) {
    out.user = scrubObject(event.user);
  }

  return out as T;
}

/**
 * Initialize client-side observability (Sentry). No-op when DSN is missing.
 * Call from Next.js instrumentation.ts via @manovaspace/observability/next.
 */
export async function initObservability(
  config: ObservabilityConfig,
): Promise<void> {
  if (initialized || !config.sentryDsn) {
    return;
  }

  try {
    const Sentry = (await import("@sentry/nextjs")) as unknown as {
      init: (opts: {
        dsn: string;
        environment?: string;
        tracesSampleRate?: number;
        beforeSend?: (event: SentryEvent) => SentryEvent;
      }) => void;
    };
    Sentry.init({
      dsn: config.sentryDsn,
      environment: config.environment ?? "development",
      tracesSampleRate: config.tracesSampleRate ?? 0.1,
      beforeSend(event: SentryEvent) {
        return scrubSentryEvent(event);
      },
    });
    initialized = true;
  } catch {
    // @sentry/nextjs optional — apps without peer dep skip silently
  }
}

export { scrubObject, scrubValue };
