# Cursor Enterprise usage for Paseo

Adds a Cursor Enterprise usage source to Paseo. It reads the signed-in user's individual
allowance and shows it as a percentage window plus a matching USD balance.

You can pin the percentage from Paseo's existing Usage section. The plugin does not change
your pin preferences or replace the built-in Cursor usage source; both cards can appear.

## What it reads

Some Cursor Enterprise accounts omit `planUsage` from the period usage endpoint. After a
successful response without it, the plugin reads `individualUsage.overall` from Cursor's
usage summary endpoint. An enabled Enterprise personal allowance is required.

- Percentage used and remaining for the personal allowance.
- Used, remaining, and total dollars for that same allowance.
- The billing cycle reset time from Cursor; no fixed cycle length is assumed.

Other Cursor plans retain the official percentage pools or dollar-only report returned by
the period endpoint. Team on-demand spend is never presented as personal quota.

## Setup

Use Paseo 0.19.3 or later for both the daemon and app, with an existing Cursor login on the
daemon host. The plugin reads the same local login stores as the built-in Cursor source:

- Cursor desktop's `state.vscdb` on macOS, Windows, or Linux.
- A platform-specific `cursor-agent` `auth.json`, or its macOS Keychain entry.
- The daemon's `CURSOR_ACCESS_TOKEN` / `CURSOR_TOKEN` environment variables.

SQLite discovery requires a Node runtime with `node:sqlite` support. There is no sign-in
screen or credential refresh. Encrypted `cursor-safe-storage:` tokens are skipped; the
plugin cannot decrypt them. A readable, valid local login is required to show usage.

## Install

Directly from Git:

```bash
paseo plugin add git:BoYanZh/paseo-cursor-enterprise-usage
```

Pin a specific revision for an initial install:

```bash
paseo plugin add git:BoYanZh/paseo-cursor-enterprise-usage --ref <commit>
```

Version 0.1.0 is the first public revision. The plugin is not published on npm.

## Data access

This is trusted, unsandboxed server code. It runs in a daemon-managed subprocess with the
daemon user's permissions, including access to files, processes, credentials, and network
services. Install it only if you trust the code with your local Cursor login.

The implementation reads existing Cursor credentials and makes usage requests to:

- `POST https://api2.cursor.sh/aiserver.v1.DashboardService/GetCurrentPeriodUsage`
- `GET https://cursor.com/api/usage-summary`

The second request uses a dashboard session cookie derived from the existing access token
and its user ID. The summary may include team fields; the plugin ignores them and does not
request a separate team endpoint. It does not write or refresh login stores, persist tokens,
or send credentials to a plugin-operated service. Reports are returned to Paseo for display.

## Development

```bash
npm ci --ignore-scripts
npm run typecheck
npm run lint
npm run format:check
npm run test -- server/usage-reported-pools.test.ts --bail=1
```

Tests use synthetic usage responses and credentials, not a live Cursor account.

## License and provenance

Apache-2.0. Derived from Paseo's built-in Cursor usage source at commit
`a9a803be528e84971cfd31ea960f9bd9c1ee2c6d`. The original copyright and license are retained
in [LICENSE](LICENSE).

- Original copyright: Mohamed Boudra.
- Modifications by BoYanZh: Enterprise individual allowance, percentage window, shared request
  deadline, token-subject helper, and a separate plugin registration.

The implementation is based on Paseo's source and Cursor's official endpoints. No Magpie code
was copied.
