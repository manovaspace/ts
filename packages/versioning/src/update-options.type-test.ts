import type { AppVersionToastProps, UseAppVersionUpdateOptions } from "./react";

// Both public types must accept existing callers and custom web URLs.
export const toastOptions = [
  { apiEndpoint: "/api/v1/meta/version" },
  { endpoint: "/custom/web-version" },
] satisfies AppVersionToastProps[];

export const hookOptions = [
  { apiEndpoint: "/api/v1/meta/version" },
  { endpoint: "/custom/web-version", snoozeMs: 60_000 },
] satisfies UseAppVersionUpdateOptions[];
