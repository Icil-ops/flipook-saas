import { describe, expect, it } from "vitest";
import { buyCost, maxBuyPrice, MIN_MARGIN, OUTLETS, rankOutlets, toIsbn13 } from "@/lib/books";

describe("toIsbn13", () => {
  it("accepte un ISBN-13 avec tirets", () =>
    expect(toIsbn13("978-2-226-25701-7")).toBe("9782226257017"));
  it("convertit un ISBN-10", () => expect(toIsbn13("2226257012")).toBe("9782226257017"));
  it("refuse une clé fausse", () => {
    expect(toIsbn13("9782226257018")).toBeNull();
    expect(toIsbn13("2226257013")).toBeNull();
  });
  it("refuse un autre code-barres", () => expect(toIsbn13("3017620422003")).toBeNull());
});

describe("maxBuyPrice", () => {
  it("en brocante : gain moins marge minimale", () =>
    expect(maxBuyPrice(5, { source: "Brocante / main propre", ship: 0, extraFee: 0 })).toBe(3));
  it("laisse toujours au moins la marge minimale sur Vinted et Leboncoin", () => {
    for (const source of ["Vinted", "Leboncoin"] as const) {
      const price = maxBuyPrice(20, { source, ship: 3, extraFee: 0 });
      const margin = 20 - buyCost({ source, price, ship: 3, extraFee: 0 });
      expect(margin).toBeGreaterThanOrEqual(MIN_MARGIN);
      expect(margin).toBeLessThan(MIN_MARGIN + 0.02);
    }
  });
  it("vaut 0 quand le livre ne rapporte pas assez", () =>
    expect(maxBuyPrice(1.14, { source: "Brocante / main propre", ship: 0, extraFee: 0 })).toBe(0));
});

describe("rankOutlets", () => {
  it("met un prix vérifié avant une estimation plus haute", () => {
    const r = rankOutlets({ Momox: "1.14", Vinted: "8" }, { Vinted: true });
    expect(r.slice(0, 2).map((x) => x.name)).toEqual(["Momox", "Vinted"]);
  });
  it("compare ce qu'il reste après frais, pas le prix affiché", () => {
    const r = rankOutlets({ Amazon: "10", eBay: "8" }, {});
    expect(r[0]!.name).toBe("eBay");
  });
  it("garde toutes les plateformes et accepte la virgule", () => {
    const r = rankOutlets({ Gibert: "2,50" }, {});
    expect(r).toHaveLength(OUTLETS.length);
    expect(r[0]).toMatchObject({ name: "Gibert", received: 2.5 });
  });
});
