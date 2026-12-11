# @manovaspace/versioning

## 0.4.0

### Minor Changes

- 3dcb896: The update notice now compares web builds through `/api/web-version` instead of checking the API build. Set `endpoint` for a custom web URL. The hook and toast still accept `apiEndpoint` but ignore it. The hook also accepts `snoozeMs` to change the one-hour dismissal period.

## 0.3.0

### Minor Changes

- 7517d3c: Require `@manovaspace/ui` 1.0. The `@manovaspace/ui` peer range is now `^1.0.0`,
  dropping the 0.x lines. Consumers on 0.x must upgrade `@manovaspace/ui` and
  check the 1.0 migration notes; the moved names now live in
  `@manovaspace/ui/experimental`.

## 0.2.0

### Minor Changes

- 8ce3008: Add `@manovaspace/versioning` open commons package providing build identity, runtime update detection hooks, system version diagnostics, and floating update notification components.
