import { describe, expect, it } from "vitest";
import {
  GA_USER_PROPERTY_VALUE_MAX,
  capGaDimensionValue,
  experimentLabels,
  gaVariantLabel,
} from "../src/index";

describe("GA4 experiment label list", () => {
  const experiments = [
    { id: "a", sequence_number: 12 },
    { id: "b", sequence_number: 15 },
    { id: "c", sequence_number: 18 },
    { id: "d", sequence_number: 21 },
    { id: "unnamed", sequence_number: null },
  ];

  it("joins every assigned experiment in assignment order", () => {
    const assignments = new Map<string, { index: number }>([
      ["a", { index: 1 }],
      ["b", { index: 2 }],
      ["unnamed", { index: 1 }],
    ]);
    expect(experimentLabels(assignments, experiments)).toEqual(["EXP-12-1", "EXP-15-2"]);
  });

  it("drops the oldest labels once the list exceeds the GA4 user-property cap", () => {
    const labels = ["EXP-12-1", "EXP-15-2", "EXP-18-1", "EXP-21-2", "EXP-24-1"];
    const value = capGaDimensionValue(labels);
    expect(value.length).toBeLessThanOrEqual(GA_USER_PROPERTY_VALUE_MAX);
    expect(value.startsWith("EXP-12-1")).toBe(false);
    expect(value.endsWith("EXP-24-1")).toBe(true);
    expect(value.split(",").every((label) => labels.includes(label))).toBe(true);
  });

  it("keeps a short list unchanged", () => {
    expect(capGaDimensionValue(["EXP-12-1", "EXP-15-2"])).toBe("EXP-12-1,EXP-15-2");
  });

  it("uses ROLL labels for rolling_out experiments and EXP labels for running tests", () => {
    const mixed = [
      { id: "running", sequence_number: 12, status: "running" },
      { id: "rollout", sequence_number: 32, status: "rolling_out" },
    ];
    const assignments = new Map<string, { index: number }>([
      ["running", { index: 1 }],
      ["rollout", { index: 2 }],
    ]);
    expect(experimentLabels(assignments, mixed)).toEqual(["EXP-12-1", "ROLL-32-2"]);
  });

  it("does not treat ROLL-32-1 as EXP-32-1", () => {
    expect(gaVariantLabel(32, 1, "rolling_out")).toBe("ROLL-32-1");
    expect(gaVariantLabel(32, 1, "running")).toBe("EXP-32-1");
    expect("ROLL-32-1".includes("EXP-32-1")).toBe(false);
  });
});
