import { describe, expect, it } from "vitest";

import { buyerProfileSchema, isValidIban, packageSchema, providerProfileSchema } from "./onboarding";

describe("onboarding validation", () => {
  it("validates IBANs with mod-97", () => {
    expect(isValidIban("AL47 2121 1009 0000 0002 3569 8741")).toBe(true);
    expect(isValidIban("AL47212110090000000235698742")).toBe(false);
    expect(isValidIban("DE89370400440532013000")).toBe(true);
  });

  it("validates NIPT/NUIS and allows it to be empty", () => {
    expect(buyerProfileSchema.safeParse({ niptNuis: "l91234567a" }).success).toBe(true);
    expect(buyerProfileSchema.safeParse({ niptNuis: "" }).success).toBe(true);
    expect(buyerProfileSchema.safeParse({ niptNuis: "123" }).success).toBe(false);
  });

  it("parses packages into cents and deliverable lines", () => {
    const p = packageSchema.parse({ title: "Story pack", deliverables: "3 Stories\n\n1 link", turnaroundDays: "2", revisionCap: "1", price: "150,50" });
    expect(p.price).toBe(15_050);
    expect(p.deliverables).toEqual(["3 Stories", "1 link"]);
  });

  it("needs at least one audience tag", () => {
    const base = { slug: "klea", headline: "Hello there", category: "influencer", published: "on" };
    expect(providerProfileSchema.safeParse({ ...base, audienceTags: ["AL"] }).success).toBe(true);
    expect(providerProfileSchema.safeParse({ ...base, audienceTags: [] }).success).toBe(false);
  });
});
