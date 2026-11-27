import { describe, it, expect } from "vitest";
import { sign, verifySignature } from "@/lib/eharari.server";

const now = 1_800_000_000_000;
const ts = String(now / 1000);
describe("eHarari webhook signature", () => {
  it("accepts a correct signature", () => expect(verifySignature("k", ts, sign("k", ts, "{}"), "{}", now)).toBe(true));
  it("rejects a changed body", () => expect(verifySignature("k", ts, sign("k", ts, "{}"), "{ }", now)).toBe(false));
  it("rejects a request older than 5 minutes", () => expect(verifySignature("k", ts, sign("k", ts, "{}"), "{}", now + 301_000)).toBe(false));
});
