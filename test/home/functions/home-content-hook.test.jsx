/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const { getHomeContent } = vi.hoisted(() => ({ getHomeContent: vi.fn() }));
vi.mock("../../../src/services/home/content.js", () => ({ getHomeContent }));

const { useHomeContent } =
  await import("../../../src/pages/home/use-home-content.js");

beforeEach(() => getHomeContent.mockReset());

it("reports Home load errors and retries until content arrives", async () => {
  const content = { hero: { vehicleName: "Live vehicle" } };
  getHomeContent
    .mockRejectedValueOnce(new Error("network"))
    .mockResolvedValueOnce(content);
  const { result } = renderHook(useHomeContent);

  await waitFor(() =>
    expect(result.current.error).toHaveProperty("message", "network"),
  );
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.content).toEqual(content));
  expect(result.current.error).toBeNull();
  expect(getHomeContent).toHaveBeenCalledTimes(2);
  expect(getHomeContent.mock.calls[0][0].signal.aborted).toBe(true);
});
