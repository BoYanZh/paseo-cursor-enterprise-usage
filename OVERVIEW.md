# Cursor Enterprise usage

Reads a Cursor Enterprise account's personal individual allowance and shows it in Paseo as a
usage percentage and a matching dollar balance.

## What it does

Cursor Enterprise accounts return no `planUsage` from Cursor's period usage endpoint. The
plugin reads Cursor's usage summary endpoint and reports `individualUsage.overall`, the
personal allowance:

- Percentage used, percentage remaining, and the billing cycle reset time.
- Dollars used, remaining, and the allowance limit.

The percentage is a normal usage window. You can pin it from Paseo's Usage section, but the
plugin does not pin anything itself. It adds a separate Cursor Enterprise source; the built-in
Cursor source is unchanged, and accounts on other Cursor plans keep the normal percentage
pools.

## How it works

The plugin reuses Paseo's Cursor credential discovery. It reads the access token from the
local Cursor desktop database, a `cursor-agent` credential file or macOS Keychain entry, or
the `CURSOR_ACCESS_TOKEN` / `CURSOR_TOKEN` environment variable on the daemon host. It calls
Cursor's period usage endpoint first and falls back to the usage summary endpoint when the
account returns no plan usage.

## Setup

Use Paseo 0.19.3 or later with an existing Cursor login on the daemon host. There is no sign-in
screen, no login refresh, and no credential write. Encrypted Cursor tokens are skipped.

## Data access and limitations

The token is sent only to Cursor's official period usage endpoint at
`https://api2.cursor.sh` and the usage summary endpoint at `https://cursor.com`. The plugin
does not query team usage, contact other hosts, or store the token elsewhere. It reports
personal quota only; team on-demand spend is excluded. The reset time is Cursor's reported
cycle end, so no fixed monthly cycle is assumed.
