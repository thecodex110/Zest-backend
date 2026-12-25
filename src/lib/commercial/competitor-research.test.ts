import { describe, expect, it } from "vitest";
import {
  COMPETITOR_DOSSIERS,
  getCompetitorDossierBySlug,
  RESEARCH_VERIFIED_DATE,
} from "./competitor-research";
import { SOLUTIONS_CATALOG } from "./catalogs";

const ALLOWED_STATUSES = new Set([
  "Available",
  "Limited",
  "Add-on",
  "Not available",
  "Not verified",
]);

describe("competitor-research dossiers", () => {
  it("covers all 6 primary direct competitors with official HTTPS sources and verified date", () => {
    const slugs = COMPETITOR_DOSSIERS.map((d) => d.slug);
    expect(slugs).toEqual([
      "wati",
      "interakt",
      "aisensy",
      "gallabox",
      "respond-io",
      "kommo",
    ]);

    for (const d of COMPETITOR_DOSSIERS) {
      expect(d.sourceUrl.startsWith("https://")).toBe(true);
      expect(d.lastVerified).toBe(RESEARCH_VERIFIED_DATE);
      expect(d.dimensions.length).toBeGreaterThanOrEqual(10);
      for (const dim of d.dimensions) {
        expect(ALLOWED_STATUSES.has(dim.zestStatus)).toBe(true);
        expect(ALLOWED_STATUSES.has(dim.competitorStatus)).toBe(true);
      }
    }
  });

  it("does not falsely claim native Shopify/Instagram/mobile-app availability for Zest", () => {
    const wati = getCompetitorDossierBySlug("wati")!;
    const storefront = wati.dimensions.find((d) => d.label === "Storefront integrations")!;
    expect(storefront.zestStatus).toBe("Not available");

    const interakt = getCompetitorDossierBySlug("interakt")!;
    const ig = interakt.dimensions.find((d) => d.label === "Instagram inbox")!;
    expect(ig.zestStatus).toBe("Not available");

    const respond = getCompetitorDossierBySlug("respond-io")!;
    const omni = respond.dimensions.find((d) => d.label === "Omnichannel & mobile apps")!;
    expect(omni.zestStatus).toBe("Not available");
  });

  it("includes all 6 supported industry solutions", () => {
    expect(SOLUTIONS_CATALOG.map((s) => s.slug)).toEqual([
      "real-estate",
      "coaching",
      "agencies",
      "ecommerce",
      "local-businesses",
      "service-businesses",
    ]);
  });
});
