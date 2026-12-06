import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { RESOURCES } from "../../src/data/resources";

const require = createRequire(import.meta.url);
const bff = require("../../api/_lib/mihwar-data.js").RESOURCES as Record<string, Record<string, unknown>>;

describe("resource descriptor parity with the current BFF", () => {
  it("covers exactly the same resource names", () => {
    expect(Object.keys(RESOURCES).sort()).toEqual(Object.keys(bff).sort());
  });

  it("mirrors table, mode, scope, ordering and read filters", () => {
    for (const [name, descriptor] of Object.entries(RESOURCES)) {
      const source = bff[name];
      expect(descriptor.table, name).toBe(source.table ?? source.rpc);
      expect(descriptor.mode, name).toBe(source.mode);
      expect(descriptor.journeyScoped, name).toBe(Boolean(source.journeyScoped));
      expect(descriptor.order, name).toBe((source.order as string) ?? "id.desc");
      expect(descriptor.hasId, name).toBe(source.hasId !== false);
      expect(descriptor.ownerKeyed, name).toBe(Boolean(source.ownerKeyed));
      expect(descriptor.excludeDeleted, name).toBe(source.excludeDeleted);
      expect(descriptor.readyOnly, name).toBe(source.readyOnly);
      expect(descriptor.range, name).toEqual(source.range);
      expect(descriptor.updateFields, name).toEqual(source.updateFields);
      expect(descriptor.cursorFields, name).toEqual(source.cursorFields);
      expect(descriptor.parentJourney, name).toBe(source.parentJourney);
      expect(descriptor.rpc, name).toBe(source.rpc);
    }
  });
});
