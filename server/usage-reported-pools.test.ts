// Copyright (c) 2025-present Mohamed Boudra. Apache-2.0; see LICENSE.
// Modified by BoYanZh: standalone copy covering the Enterprise percentage window and USD balance.
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { fetchUsage } from "./usage.js";

it("shows the reported Pro percentage pools without treating bonus spend as an overage", async () => {
  const directory = await mkdtemp(join(tmpdir(), "cursor-reported-pools-"));
  const locator = join(directory, "auth.json");
  try {
    await writeFile(locator, JSON.stringify({ accessToken: "fixture-token" }));
    const report = await fetchUsage({ store: "file", locator }, async () =>
      Response.json({
        billingCycleStart: "2026-09-25T07:10:08.000Z",
        billingCycleEnd: "2026-10-25T07:10:08.000Z",
        planUsage: {
          totalSpend: 5717,
          includedSpend: 2000,
          bonusSpend: 3717,
          limit: 2000,
          autoPercentUsed: 9.157777777777778,
          apiPercentUsed: 35.46666666666667,
          totalPercentUsed: 11.54949494949495,
        },
        spendLimitUsage: { individualLimit: 100, individualRemaining: 100, limitType: "user" },
      }),
    );
    expect(report).toMatchObject({
      status: "available",
      windows: [
        { id: "plan_usage", usedPct: 11.54949494949495 },
        { id: "cursor_usage", usedPct: 9.157777777777778 },
        { id: "third_party_usage", usedPct: 35.46666666666667 },
      ],
      balances: [],
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it.each([
  ["Pro+", 42015, 7000, 34.583333333333336, 4.6818181818181825, 32.07251908396947],
  ["Teams", 77145, 2000, 61.8352380952381, 61.09, 61.716],
] as const)(
  "preserves the reported %s pools separately from bonus-inclusive dollars",
  async (_plan, totalSpend, limit, autoPercentUsed, apiPercentUsed, totalPercentUsed) => {
    const report = await reportFor({
      totalSpend,
      limit,
      autoPercentUsed,
      apiPercentUsed,
      totalPercentUsed,
    });
    expect(report).toMatchObject({
      status: "available",
      windows: [
        { id: "plan_usage", usedPct: totalPercentUsed, summary: true },
        { id: "cursor_usage", usedPct: autoPercentUsed },
        { id: "third_party_usage", usedPct: apiPercentUsed },
      ],
      balances: [],
    });
  },
);

it("retains a zero percentage without inventing absent breakdowns", async () => {
  expect(await reportFor({ totalPercentUsed: "0", autoPercentUsed: null })).toMatchObject({
    status: "available",
    windows: [{ id: "plan_usage", usedPct: 0, remainingPct: 100 }],
    balances: [],
  });
});

it("keeps dollar-only reports when the response has no percentages", async () => {
  expect(await reportFor({ totalSpend: 1500, remaining: 2500, limit: 4000 })).toMatchObject({
    status: "available",
    windows: [],
    balances: [{ id: "plan_usage", used: 15, remaining: 25, limit: 40, unit: "usd" }],
  });
});

const periodUsageUrl = "https://api2.cursor.sh/aiserver.v1.DashboardService/GetCurrentPeriodUsage";
const usageSummaryUrl = "https://cursor.com/api/usage-summary";
const enterpriseToken = `e30.${Buffer.from(JSON.stringify({ sub: "auth0|user_fixture" })).toString("base64url")}.signature`;

it("exposes a pinnable Enterprise personal allowance while retaining dollars when planUsage is absent", async () => {
  const fetchApi = summaryFetch({
    membershipType: "enterprise",
    billingCycleStart: "2026-12-01T00:00:00Z",
    billingCycleEnd: "2027-01-01T00:00:00Z",
    individualUsage: { overall: { enabled: true, used: 30000, limit: 120000 } },
    teamUsage: { onDemand: { enabled: true, used: 500000, limit: 1000000 } },
  });

  const report = await fetchUsage({ store: "env", locator: "CURSOR_TOKEN" }, fetchApi, {
    env: { CURSOR_TOKEN: enterpriseToken },
  });

  expect(report).toEqual({
    status: "available",
    planLabel: "Enterprise",
    windows: [
      {
        id: "enterprise_usage",
        label: "Individual usage",
        shortLabel: "",
        usedPct: 25,
        remainingPct: 75,
        resetsAt: "2027-01-01T00:00:00.000Z",
        summary: true,
        tone: "ok",
      },
    ],
    balances: [
      {
        id: "enterprise_usage",
        label: "Individual usage",
        used: 300,
        remaining: 900,
        limit: 1200,
        unit: "usd",
        resetsAt: "2027-01-01T00:00:00.000Z",
        tone: "ok",
      },
    ],
    details: [],
  });
  expect(fetchApi).toHaveBeenCalledTimes(2);
  const request = fetchApi.mock.calls[1]!;
  expect(request[0]).toBe(usageSummaryUrl);
  expect(request[1]).toMatchObject({ method: "GET", redirect: "error" });
  const headers = new Headers(request[1]?.headers);
  expect(headers.get("Cookie")).toBe(
    `WorkosCursorSessionToken=${encodeURIComponent(`user_fixture::${enterpriseToken}`)}`,
  );
  expect(headers.get("Authorization")).toBeNull();
  expect(headers.get("x-cursor-team-id")).toBeNull();
  // Both HTTP requests must fit inside the daemon's single login-fetch deadline.
  expect(request[1]?.signal).toBe(fetchApi.mock.calls[0]![1]?.signal);
  expect(request[1]?.signal).toBeInstanceOf(AbortSignal);
});

it.each([
  [0, 1200, 0, "ok"],
  [30001, 899.99, 25.000833333333333, "ok"],
  [120000, 0, 100, "danger"],
  [125050, 0, 104.20833333333333, "danger"],
] as const)(
  "preserves Enterprise spend of %i cents and clamps remaining at zero",
  async (used, remaining, usedPct, tone) => {
    const report = await enterpriseReportFor({ enabled: true, used, limit: 120000 });
    expect(report).toEqual({
      status: "available",
      planLabel: "Enterprise",
      windows: [
        {
          id: "enterprise_usage",
          label: "Individual usage",
          shortLabel: "",
          usedPct: expect.closeTo(usedPct, 10),
          remainingPct: expect.closeTo(Math.max(0, 100 - usedPct), 10),
          resetsAt: null,
          summary: true,
          tone,
        },
      ],
      balances: [
        {
          id: "enterprise_usage",
          label: "Individual usage",
          used: used / 100,
          remaining,
          limit: 1200,
          unit: "usd",
          resetsAt: null,
          tone,
        },
      ],
      details: [],
    });
  },
);

it.each([
  ["missing", undefined],
  ["null", null],
  ["disabled", { enabled: false, used: 30000, limit: 120000 }],
  ["zero limit", { enabled: true, used: 0, limit: 0 }],
  ["unknown limit", { enabled: true, used: 0, limit: null }],
  ["unknown spend", { enabled: true, used: null, limit: 120000 }],
] as const)(
  "explains an unavailable Enterprise individual allowance: %s",
  async (_name, overall) => {
    expect(await enterpriseReportFor(overall)).toEqual({
      status: "unavailable",
      problem: {
        kind: "no_quota",
        detail: "Cursor did not return an enabled Enterprise individual usage allowance.",
      },
    });
  },
);

it.each([
  {},
  {
    membershipType: "pro",
    individualUsage: { overall: { enabled: true, used: 0, limit: 120000 } },
  },
  {
    membershipType: "enterprise",
    teamUsage: { onDemand: { enabled: true, used: 0, limit: 1000000 } },
  },
])("does not present an empty or team-only summary as personal quota: %j", async (summary) => {
  expect(await fetchEnterpriseSummary(summaryFetch(summary))).toEqual({
    status: "unavailable",
    problem: {
      kind: "no_quota",
      detail: "Cursor did not return an enabled Enterprise individual usage allowance.",
    },
  });
});

it.each([
  { enabled: true, used: -1, limit: 120000 },
  { enabled: true, used: "30000", limit: 120000 },
  { enabled: true, used: 0, limit: "120000" },
])("rejects malformed Enterprise amounts instead of inventing quota: %j", async (overall) => {
  await expect(enterpriseReportFor(overall)).rejects.toThrow();
});

it.each([401, 403])("reports an Enterprise summary rejection with HTTP %i", async (status) => {
  const fetchApi = summaryFetch({});
  fetchApi
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(new Response(null, { status }));
  expect(await fetchEnterpriseSummary(fetchApi)).toEqual({
    status: "unavailable",
    problem: { kind: "rejected", status },
  });
});

it.each([429, 500])("reports an Enterprise summary failure with HTTP %i", async (status) => {
  const fetchApi = summaryFetch({});
  fetchApi
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(new Response(null, { status }));
  expect(await fetchEnterpriseSummary(fetchApi)).toEqual({
    status: "error",
    error: `Cursor usage summary API returned ${status}`,
  });
});

it("does not request the Enterprise summary when reported percentages exist", async () => {
  const fetchApi = summaryFetch({});
  fetchApi.mockResolvedValueOnce(Response.json({ planUsage: { totalPercentUsed: 0 } }));
  expect(await fetchEnterpriseSummary(fetchApi)).toMatchObject({
    status: "available",
    windows: [{ id: "plan_usage", usedPct: 0, remainingPct: 100 }],
    balances: [],
  });
  expect(fetchApi).toHaveBeenCalledTimes(1);
});

it.each([401, 403])(
  "does not try the dashboard after the period API rejects the login with HTTP %i",
  async (status) => {
    const fetchApi = summaryFetch({});
    fetchApi.mockResolvedValueOnce(new Response(null, { status }));
    expect(await fetchEnterpriseSummary(fetchApi)).toEqual({
      status: "unavailable",
      problem: { kind: "rejected", status },
    });
    expect(fetchApi).toHaveBeenCalledTimes(1);
  },
);

it.each([
  "opaque-token",
  "e30.invalid-json.signature",
  "e30.e30.signature",
  `e30.${Buffer.from(JSON.stringify({ sub: "auth0|invalid;user" })).toString("base64url")}.signature`,
])("explains missing dashboard identity without making a cookie request: %s", async (token) => {
  const fetchApi = summaryFetch({});
  const report = await fetchUsage({ store: "env", locator: "CURSOR_TOKEN" }, fetchApi, {
    env: { CURSOR_TOKEN: token },
  });
  expect(report).toEqual({
    status: "unavailable",
    problem: {
      kind: "no_quota",
      detail: "Cursor did not return plan usage, and this login cannot read Enterprise usage.",
    },
  });
  expect(fetchApi).toHaveBeenCalledTimes(1);
});

it.each([
  ["not-a-date", null],
  [null, null],
  [1798761600, "2027-01-01T00:00:00.000Z"],
  ["1798761600000", "2027-01-01T00:00:00.000Z"],
] as const)(
  "normalizes Enterprise reset time %s without losing amounts",
  async (billingCycleEnd, resetsAt) => {
    const fetchApi = summaryFetch({
      membershipType: "Enterprise",
      billingCycleEnd,
      individualUsage: { overall: { enabled: true, used: 0, limit: 120000 } },
    });
    expect(await fetchEnterpriseSummary(fetchApi)).toMatchObject({
      status: "available",
      windows: [{ id: "enterprise_usage", usedPct: 0, remainingPct: 100, resetsAt, summary: true }],
      balances: [{ used: 0, limit: 1200, remaining: 1200, resetsAt }],
    });
  },
);

function enterpriseReportFor(overall: unknown) {
  return fetchEnterpriseSummary(
    summaryFetch({ membershipType: "enterprise", individualUsage: { overall } }),
  );
}

function fetchEnterpriseSummary(fetchApi: typeof fetch) {
  return fetchUsage({ store: "env", locator: "CURSOR_TOKEN" }, fetchApi, {
    env: { CURSOR_TOKEN: enterpriseToken },
  });
}

function summaryFetch(summary: unknown) {
  return vi.fn<typeof fetch>(async (url) => {
    if (url.toString() === periodUsageUrl) return Response.json({});
    if (url.toString() === usageSummaryUrl) return Response.json(summary);
    throw new Error(`Unexpected usage URL: ${url}`);
  });
}

async function reportFor(planUsage: Record<string, unknown>) {
  const directory = await mkdtemp(join(tmpdir(), "cursor-usage-pools-"));
  const locator = join(directory, "auth.json");
  try {
    await writeFile(locator, JSON.stringify({ accessToken: "fixture-token" }));
    return await fetchUsage({ store: "file", locator }, async () => Response.json({ planUsage }));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
