import { describe, expect, test } from "bun:test";
import { fileMatchesAccept } from "../../src/lib/components/file-drop-zone.js";

describe("fileMatchesAccept", () => {
  test("matches a listed extension in any letter case", () => {
    expect(fileMatchesAccept("Contacts.VCF", ".vcf")).toBe(true);
    expect(fileMatchesAccept("contacts.csv", ".vcf, .CSV")).toBe(true);
  });

  test("rejects other names", () => {
    expect(fileMatchesAccept("friends.json", ".vcf,.csv")).toBe(false);
    expect(fileMatchesAccept("contacts.vcf.txt", ".vcf")).toBe(false);
    // The dot is part of the extension.
    expect(fileMatchesAccept("notvcf", ".vcf")).toBe(false);
    expect(fileMatchesAccept("contacts.notcsv", ".vcf,csv")).toBe(false);
  });

  test("ignores empty entries rather than matching every name", () => {
    expect(fileMatchesAccept("notes.txt", ".vcf,")).toBe(false);
    expect(fileMatchesAccept("notes.txt", "")).toBe(false);
  });
});
