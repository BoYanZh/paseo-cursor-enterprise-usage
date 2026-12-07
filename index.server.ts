// Copyright (c) 2025-present Mohamed Boudra. Apache-2.0; see LICENSE.
// Modified by BoYanZh: register the derived reader as a separate Cursor Enterprise source.
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { inputSchema } from "./shared/input.js";
import { fetchUsage, discover, discoverSession } from "./server/usage.js";

export default function contribute(server: PluginServerContext) {
  server.registerUsageSource({
    id: "cursor-enterprise",
    label: "Cursor Enterprise",
    icon: "icon.svg",
    providers: ["cursor"],
    input: inputSchema,
    discover: (scope) => (scope.kind === "global" ? discover() : discoverSession(scope)),
    fetch: fetchUsage,
  });
  return () => {};
}
