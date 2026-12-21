const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const TELEMETRY_URL = `${API_BASE_URL}/telemetry/frontend/`;

export type FrontendTelemetryKind =
  | 'js_error'
  | 'unhandled_rejection'
  | 'route_error'
  | 'api_error'
  | 'page_load';

interface FrontendTelemetryEvent {
  kind: FrontendTelemetryKind;
  route: string;
  status_code?: number;
  duration_ms?: number;
  message?: string;
}

const UUID_SEGMENT_RE =
  /\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}(?=\/|$)/g;

export function sanitizeTelemetryRoute(rawPath: string): string {
  const withoutQuery = (rawPath || '/').split('?')[0].split('#')[0];
  return withoutQuery.replace(UUID_SEGMENT_RE, '/{uuid}').slice(0, 120) || '/';
}

function redactMessage(raw: string): string {
  return (raw || '')
    .replace(/\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]')
    .slice(0, 240);
}

export function reportFrontendTelemetry(event: FrontendTelemetryEvent): void {
  if (import.meta.env.VITE_DEMO_MODE === 'true') return;

  const payload = JSON.stringify({
    kind: event.kind,
    route: sanitizeTelemetryRoute(event.route),
    status_code: event.status_code ?? null,
    duration_ms: event.duration_ms ?? null,
    message: event.message ? redactMessage(event.message) : '',
  });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon(TELEMETRY_URL, blob)) return;
    }
    void fetch(TELEMETRY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Telemetry must never disrupt user flows
  }
}

let telemetryInitialized = false;

export function initFrontendTelemetry(): void {
  if (telemetryInitialized || typeof window === 'undefined') return;
  telemetryInitialized = true;

  window.addEventListener('error', (event) => {
    reportFrontendTelemetry({
      kind: 'js_error',
      route: window.location.pathname,
      message: event.error?.name || event.message || 'Unhandled window error',
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error ? `${reason.name}: ${reason.message}` : 'Unhandled promise rejection';
    reportFrontendTelemetry({
      kind: 'unhandled_rejection',
      route: window.location.pathname,
      message: msg,
    });
  });

  window.addEventListener('load', () => {
    window.setTimeout(() => {
      const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      const nav = navEntries[0];
      if (nav && nav.loadEventEnd > 0) {
        reportFrontendTelemetry({
          kind: 'page_load',
          route: window.location.pathname,
          duration_ms: Math.round(nav.loadEventEnd - nav.startTime),
        });
      }
    }, 0);
  });
}
