# Cursor Enterprise usage

Shows a Cursor Enterprise account's personal allowance in Paseo as pinnable usage percentages
and a matching USD balance, including the billing cycle reset time when Cursor supplies it.

It adds a separate Cursor Enterprise source without replacing the built-in Cursor source.
You can pin the percentage from Paseo's existing Usage section. The plugin does not change
your pin preferences. Other Cursor plans retain their official percentage pools or dollar-only
reports.

## How it works

The plugin first requests Cursor's period usage. If a successful response omits `planUsage`,
it reads the enabled Enterprise personal allowance from Cursor's usage summary. It does not
present team on-demand spend as personal quota or assume a fixed monthly cycle.

## Setup

Use Paseo 0.19.3 or later for both the daemon and app, with an existing Cursor login on the
daemon host. The plugin reads the Cursor desktop database, a platform-specific `cursor-agent`
credential file, a macOS Keychain entry, or `CURSOR_ACCESS_TOKEN` / `CURSOR_TOKEN` environment
variables. Discovery covers macOS, Windows, and Linux; SQLite access requires a Node runtime
with `node:sqlite` support.

There is no sign-in screen. The plugin cannot decrypt encrypted Cursor tokens and skips them.
A readable, valid local login is required; credentials are not refreshed or written.

## Data access and limitations

The plugin is trusted, unsandboxed server code running in a daemon-managed subprocess with
the daemon user's permissions. Its implementation reads existing Cursor credentials and
makes usage requests to `https://api2.cursor.sh` and `https://cursor.com`. The summary request
uses a session cookie derived from the existing token and user ID.

The summary may contain team fields, which the plugin ignores; no separate team endpoint is
requested. The plugin does not persist tokens or send them to a plugin-operated service.
Usage reports are returned to Paseo for display. Cursor API changes or an expired login can
prevent reporting.
