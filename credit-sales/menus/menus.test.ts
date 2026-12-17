import { test, expect } from "bun:test";
import { MENUS, renderMenu, parseMenuReply, whichMenu, knownForDrafter, deriveKnown, type OfferCtx } from "./menus";

const pick = (t: string, m: any) => { const r = parseMenuReply(t, m); return r.kind === "pick" ? r.options.map((o) => o.n) : r.kind; };

test("número simples e variações", () => {
  expect(pick("2", "A")).toEqual([2]);
  expect(pick("opção 5", "B")).toEqual([5]);
  expect(pick("O 3", "B")).toEqual([3]);
  expect(pick("dois", "A")).toEqual([2]);
  expect(pick("1 e 3", "D")).toEqual([1, 3]);
  expect(pick("5.", "B")).toEqual([5]);
});
test("fora da faixa", () => {
  expect(pick("9", "A")).toBe("out_of_range");
  expect(pick("0", "A")).toBe("out_of_range");
});
test("valor em dinheiro nunca é opção", () => {
  expect(pick("600", "C")).toBe("none");
  expect(pick("20 mil", "C")).toBe("none");
  expect(pick("R$ 500", "C")).toBe("none");
  expect(pick("350 por mês", "C")).toBe("none");
});
test("texto que bate com opção", () => {
  expect(pick("moto", "A")).toEqual([1]);
  expect(pick("Z900", "B")).toEqual([5]);
  expect(pick("pix", "F")).toEqual([1]);
  expect(pick("boleto", "D")).toEqual([5]);
  expect(pick("quero falar com a ana", "A")).toBe("none");
});
test("menus renderizados: sem emoji, sem 'consórcio', numeração 1..N", () => {
  for (const id of Object.keys(MENUS) as any[]) {
    const t = renderMenu(id, { fmt: true });
    expect(t).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(t.toLowerCase()).not.toContain("consórcio");
    expect(t.toLowerCase()).not.toContain("felipe");
    expect(t.toLowerCase()).not.toMatch(/teto|limite|ano da moto/);
    MENUS[id as keyof typeof MENUS].options.forEach((o, i) => expect(o.n).toBe(i + 1));
  }
});
test("fatos das cartas batem com a tabela aprovada", () => {
  const ok: Record<string, string> = { "37500": "367", "45000": "441", "52500": "514", "60000": "588", "67500": "661", "75000": "735" };
  for (const m of [MENUS.B, MENUS.C]) for (const o of m.options) {
    const k = o.known || {};
    if (k.carta) expect(ok[k.carta]).toBe(k.parcela);
  }
});
test("opção 'mais que isso' nunca cita parcela", () => {
  const o = MENUS.C.options[6];
  expect(o.known?.parcela).toBe("acima");
  expect(o.fact).toContain("NÃO citar parcela");
});
const base: OfferCtx = { mode: "live", hourBRT: 14, anaActive: false, objection: false, lastInboundAudio: false, lastInboundLen: 5, pending: false, unanswered: 0, known: {}, wantsCall: false, closeToBuy: false, openQuestion: false };
test("quando oferecer", () => {
  expect(whichMenu(base)).toBe("A");
  expect(whichMenu({ ...base, openQuestion: true })).toBe("D");
  expect(whichMenu({ ...base, known: { bem: "moto" } })).toBe("B");
  expect(whichMenu({ ...base, known: { bem: "carro" } })).toBe("C");
  expect(whichMenu({ ...base, wantsCall: true })).toBe("E");
  expect(whichMenu({ ...base, closeToBuy: true })).toBe("F");
});
test("quando NÃO oferecer", () => {
  expect(whichMenu({ ...base, mode: "off" })).toBeNull();
  expect(whichMenu({ ...base, hourBRT: 22 })).toBeNull();
  expect(whichMenu({ ...base, anaActive: true })).toBeNull();
  expect(whichMenu({ ...base, objection: true })).toBeNull();
  expect(whichMenu({ ...base, lastInboundAudio: true })).toBeNull();
  expect(whichMenu({ ...base, lastInboundLen: 300 })).toBeNull();
  expect(whichMenu({ ...base, pending: true })).toBeNull();
  expect(whichMenu({ ...base, unanswered: 2 })).toBeNull();
  expect(whichMenu({ ...base, known: { bem: "moto", moto: "Z900", parcela: "588" } })).toBeNull();
  expect(whichMenu({ ...base, known: { valor: true } })).toBeNull();
});

test("ponte com o known do drafter", () => {
  const r = parseMenuReply("5", "B");
  if (r.kind !== "pick") throw new Error("esperava pick");
  const k = knownForDrafter(r.options);
  expect(k["Produto"]).toBe("Z900");
  expect(k["Valor da carta"]).toBe("R$ 60.000");
  expect(k["Parcela"]).toBe("R$ 588");
  expect(deriveKnown({})).toEqual({});
  expect(deriveKnown({ Produto: "moto" })).toEqual({ bem: "moto" });
  expect(deriveKnown({ Produto: "Z900", Parcela: "R$ 588" }).moto).toBeTruthy();
  expect(deriveKnown({ Produto: "carro", "Valor da carta": "80 mil" })).toMatchObject({ bem: "carro", valor: true });
  const c = parseMenuReply("7", "C");
  if (c.kind !== "pick") throw new Error("esperava pick");
  expect(knownForDrafter(c.options)["Parcela"]).toContain("Ana passa");
});
