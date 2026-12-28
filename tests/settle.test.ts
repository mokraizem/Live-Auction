import { expect, test } from "vitest";
import { settle } from "../lib/settle.ts";

const results = (youAt: number, youCents: number, themAt: number, themCents: number) =>
  settle([{ who: "you", at: youAt, cents: youCents }, { who: "them", at: themAt, cents: themCents }]).map((v) => `${v.who} ${v.result}`);

test("the first of two equal bids counts, and the other is too low", () => {
  expect(results(200, 31000, 201, 31000)).toEqual(["you counts", "them too-low"]);
  expect(results(201, 31000, 200, 31000)).toEqual(["them counts", "you too-low"]);
  expect(results(200, 31000, 200, 31000)).toEqual(["you counts", "them too-low"]);
});

test("a higher second bid also counts", () => {
  expect(results(200, 31000, 201, 32000)).toEqual(["you counts", "them counts"]);
});

test("a bid after the close is refused, unless an earlier one moved the close", () => {
  expect(results(600, 31000, 700, 32000)).toEqual(["you closed", "them closed"]);
  expect(results(599, 31000, 700, 32000)).toEqual(["you counts", "them counts"]);
});
