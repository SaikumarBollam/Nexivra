import { describe, expect, it } from "vitest";
import {
  buildCsvDocument,
  escapeCsvCell,
  slugifyOrganizationName,
} from "@/lib/security/csv";
import {
  createOrganizationSchema,
  createPartnershipSchema,
  createStartupSchema,
  parseOrThrow,
  upsertOrgMemberSchema,
} from "@/lib/validation/schemas";
import { ValidationError } from "@/lib/http/errors";

describe("Phase 4 CSV security, slug helper, and validation schemas", () => {
  it("neutralizes spreadsheet formula injection (CWE-1236) in CSV cells", () => {
    expect(escapeCsvCell("=SUM(A1:A10)")).toBe("\"'=SUM(A1:A10)\"");
    expect(escapeCsvCell("+cmd|'/C calc'!A0")).toBe("\"'+cmd|'/C calc'!A0\"");
    expect(escapeCsvCell("-10")).toBe("\"'-10\"");
    expect(escapeCsvCell("@HYPERLINK(\"http://evil\")")).toBe("\"'@HYPERLINK(\"\"http://evil\"\")\"");
    expect(escapeCsvCell("Normal, value")).toBe("\"Normal, value\"");
    expect(escapeCsvCell(42)).toBe("42");

    const doc = buildCsvDocument(["Metric", "Value"], [["Members", 5]]);
    expect(doc).toBe("Metric,Value\r\nMembers,5");
  });

  it("slugifies organization names cleanly", () => {
    expect(slugifyOrganizationName("Acme FinTech AI, Inc.")).toBe("acme-fintech-ai-inc");
    expect(slugifyOrganizationName("   !!!  ")).toBe("organization");
  });

  it("validates organization creation and rejects unsafe URLs/slugs", () => {
    const org = parseOrThrow(createOrganizationSchema, {
      name: "Nexivra Labs",
      slug: "nexivra-labs",
      industry: "SaaS",
      website: "https://nexivra.example.com",
      sizeBand: "11-50",
      description: "Building intelligent collaboration infrastructure for modern teams.",
      productsServices: ["Analytics", "API Platform"],
    });
    expect(org.sizeBand).toBe("11-50");

    expect(() =>
      parseOrThrow(createOrganizationSchema, {
        name: "Bad",
        slug: "Has Spaces!",
        description: "Valid description longer than ten chars.",
      })
    ).toThrow(ValidationError);

    expect(() =>
      parseOrThrow(createOrganizationSchema, {
        name: "Bad URL",
        website: "javascript:alert(1)",
        description: "Valid description longer than ten chars.",
      })
    ).toThrow(ValidationError);
  });

  it("validates workspace role updates (forbids assigning owner via member endpoint)", () => {
    expect(
      parseOrThrow(upsertOrgMemberSchema, { userId: "usr_1", role: "recruiter" }).role
    ).toBe("recruiter");
    expect(() =>
      parseOrThrow(upsertOrgMemberSchema, { userId: "usr_1", role: "owner" })
    ).toThrow(ValidationError);
  });

  it("validates B2B partnership proposals and startup listings", () => {
    const proposal = parseOrThrow(createPartnershipSchema, {
      targetOrgId: "org_2",
      proposalType: "joint_venture",
      message: "Let us explore a co-marketing partnership for Q2.",
    });
    expect(proposal.proposalType).toBe("joint_venture");

    const startup = parseOrThrow(createStartupSchema, {
      name: "SolarGrid",
      category: "CleanTech",
      stage: "Seed",
      fundingSummary: "$800K",
      summary: "Smart microgrid balancing software for industrial campuses.",
    });
    expect(startup.stage).toBe("Seed");
  });
});
