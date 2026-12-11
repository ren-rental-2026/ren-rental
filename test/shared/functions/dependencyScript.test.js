/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  spawnSync: vi.fn(),
  process: {
    env: { npm_execpath: "npm-cli.js" },
    execPath: "node",
    exitCode: 0,
  },
}));
vi.mock("node:child_process", () => ({ spawnSync: mocks.spawnSync }));
vi.mock("node:process", () => ({ default: mocks.process }));
afterEach(() => vi.restoreAllMocks());
it.each([
  [0, 0, 0],
  [0, 1, 0],
  [1, 0, 1],
  [null, 0, 1],
  ["error", 0, 1],
  [0, "error", 0],
])(
  "checks audit=%s and outdated=%s with exit=%s",
  async (audit, outdated, expected) => {
    vi.resetModules();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.spawnSync.mockReset();
    for (const result of [audit, outdated])
      mocks.spawnSync.mockReturnValueOnce(
        result === "error"
          ? { error: Error("spawn failed") }
          : { status: result },
      );
    await import("../../../scripts/check-dependencies.js");
    expect(mocks.process.exitCode).toBe(expected);
    expect(mocks.spawnSync.mock.calls.map((call) => call[1])).toEqual([
      ["npm-cli.js", "audit"],
      ["npm-cli.js", "outdated"],
    ]);
  },
);
