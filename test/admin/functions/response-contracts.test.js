import { expect, it } from "vitest";
import {
  requireCollectionResponse,
  requireFinanceResponse,
} from "../../../src/services/admin/response-contracts.js";

it("validates collection and finance pagination independently", () => {
  const valid = {
    data: [],
    pagination: { total: 0, totalPages: 0 },
    history: {},
  };
  expect(requireCollectionResponse(valid, "records", { history: true })).toBe(
    valid,
  );
  for (const pagination of [
    null,
    { total: -1 },
    { total: 1, totalPages: -1 },
    { total: 1, totalPages: "1" },
  ]) {
    expect(() =>
      requireCollectionResponse({ ...valid, pagination }, "records"),
    ).toThrow();
    expect(() =>
      requireFinanceResponse({ data: { transactions: [] }, pagination }, true),
    ).toThrow();
  }
  expect(() =>
    requireCollectionResponse({ ...valid, history: null }, "records", {
      history: true,
    }),
  ).toThrow();
  expect(
    requireFinanceResponse(
      { data: { transactions: [] }, pagination: { total: 0 } },
      true,
    ),
  ).toBeTruthy();
});
