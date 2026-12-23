import { describe, expect, it } from "vite-plus/test";
import { createElement } from "react";
import { menuFilter, rankGroups } from "./menu-filter.ts";

const CORAL = ["coral", ["Coral", "shell", "color", "body", "appearance"]] as const;
const RACER = ["costume-racer", ["Racer", "vrc", "helmet", "costume", "dress up"]] as const;
const score = ([value, keywords]: readonly [string, readonly string[]], search: string) =>
  menuFilter(value, search, [...keywords]);

describe("menuFilter", () => {
  it("ranks a costume's own name above a scattered match", () => {
    expect(score(RACER, "racer")).toBeGreaterThan(score(CORAL, "racer"));
    expect(score(RACER, "Racer")).toBeGreaterThan(score(CORAL, "Racer"));
  });

  it("ranks a word that starts with the search above a scattered match", () => {
    expect(score(RACER, "race")).toBeGreaterThan(score(CORAL, "race"));
    expect(score(RACER, "dress")).toBeGreaterThan(0);
  });

  it("keeps fuzzy matches and drops non-matches", () => {
    expect(score(CORAL, "crl")).toBeGreaterThan(0);
    expect(score(CORAL, "zzz")).toBe(0);
  });
});

describe("rankGroups", () => {
  const item = ([value, keywords]: readonly [string, readonly string[]]) =>
    createElement("div", { key: value, value, keywords: [...keywords] });
  const group = (heading: string, items: ReturnType<typeof item>[]) =>
    createElement("section", { key: heading, heading }, items);
  const groups = [group("Shell", [item(CORAL)]), group("Costumes", [item(RACER)])];
  const headings = (search: string) =>
    rankGroups(groups, search).map((g) => (g.props as { heading: string }).heading);

  it("keeps the written order with no search", () => {
    expect(headings("")).toEqual(["Shell", "Costumes"]);
  });

  it("puts the group with the best match first", () => {
    expect(headings("racer")).toEqual(["Costumes", "Shell"]);
    expect(headings("coral")).toEqual(["Shell", "Costumes"]);
  });
});
