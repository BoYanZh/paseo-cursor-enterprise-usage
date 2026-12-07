# Cursor Enterprise usage for Paseo

Adds a Cursor Enterprise usage source to Paseo. It reads the signed-in user's individual
allowance and shows it as a percentage window plus a matching USD balance.

The percentage window is a normal usage window, so you can pin it from the existing Usage
section of Paseo's sidebar. The plugin does not pin anything for you, and it does not replace
the built-in Cursor usage source; both cards can appear.

## What it reads

Cursor Enterprise accounts do not return `planUsage` from the period usage endpoint. The
plugin then calls Cursor's usage summary endpoint and reads `individualUsage.overall`, the
personal allowance. Team on-demand spend is a different pool and is not reported as personal
usage.

- Percentage used, remaining, and the billing cycle reset time.
- Used, remaining, and total dollars for the same personal allowance.
- The reset time comes from Cursor's `billingCycleEnd`; no fixed cycle length is assumed.

Accounts on other Cursor plans keep the normal behavior: the plugin reports the percentage
pools that the period endpoint returns.

## Setup

Requirements:

- Paseo 0.19.3 or later, on the daemon host.
- An existing Cursor login on that host. The plugin reads the same local credentials the
  built-in Cursor source reads: the Cursor desktop `state.vscdb`, a `cursor-agent`
  `auth.json` or macOS Keychain entry, or the `CURSOR_ACCESS_TOKEN` / `CURSOR_TOKEN`
  environment variable.

There is no sign-in screen. The plugin does not refresh, write, or replace your login. When
Cursor stores the token as encrypted `cursor-safe-storage:` data, the plugin skips it instead
of reading the app-private key.

## Install

Directly from Git:

```bash
paseo plugin add git:BoYanZh/paseo-cursor-enterprise-usage
```

Pin the reviewed revision for an initial install:

```bash
paseo plugin add git:BoYanZh/paseo-cursor-enterprise-usage --ref <commit>
```

Version 0.1.0 is the first public revision. The plugin is not published on npm.

## Data access

The plugin runs as a server plugin inside the Paseo daemon and has the same local file access
as the daemon process. It reads Cursor credential stores only to obtain the access token. The
token is sent only to two Cursor endpoints:

- `POST https://api2.cursor.sh/aiserver.v1.DashboardService/GetCurrentPeriodUsage`
- `GET https://cursor.com/api/usage-summary`

The second request uses the dashboard session cookie derived from the token's user ID. The
plugin does not query team data, does not contact other hosts, and does not store or transmit
the token anywhere else.

Install only if you trust this code with your local Cursor login.

## License and provenance

Apache-2.0. The reader is derived from Paseo's built-in Cursor usage source at Paseo commit
`a9a803be528e84971cfd31ea960f9bd9c1ee2c6d`:

- Original copyright: Mohamed Boudra.
- Modifications by BoYanZh: Enterprise individual allowance, percentage window, and account
  identity from the token subject.

The implementation is based on Paseo's source and Cursor's official endpoints. No Magpie code
was copied.
