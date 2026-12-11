---
"@manovaspace/versioning": minor
---

The update notice now compares web builds through `/api/web-version` instead of checking the API build. Set `endpoint` for a custom web URL. The hook and toast still accept `apiEndpoint` but ignore it. The hook also accepts `snoozeMs` to change the one-hour dismissal period.
