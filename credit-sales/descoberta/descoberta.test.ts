import { discState, discGuard, discNote, lastAsked } from "./descoberta.ts";
import assert from "node:assert/strict";
const out = (b: string) => ({ direction: "out", body: b, sent_at: "2026-12-20T10:00:00Z" });
const run = (o: any) => discState({ stored: null, conv: [], said: "", facts: { valor: null, budget: null, any: false }, hasOpenJob: false, hasFicha: false, allowPriceAsk: true, ...o });

// 1. lead novo respondendo à abertura: ainda sem parcela, próxima = valor (disse moto sem valor? bem lido) 
let s = run({ conv: [out("Oi! Você já ouviu falar da oportunidade da carta de crédito com o lance embutido?")], said: "já ouvi sim" });
assert.equal(s.disc.exp, "ouviu"); assert.equal(s.parcelaOk, false); assert.equal(s.next, "bem");
// 2. disse moto e valor, falta exp
s = run({ said: "quero uma Z900, preciso de 60 mil", facts: { valor: 60000, budget: null, any: true } });
assert.equal(s.next, "exp"); assert.equal(s.parcelaOk, false);
// 3. exp+valor, falta urgência
s = run({ stored: { exp: "ouviu", valor: 60000, bem: "z900" }, conv: [], said: "ok" });
assert.equal(s.next, "urg");
// 4. urgência respondida libera parcela
s = run({ stored: { exp: "ouviu", valor: 60000, bem: "z900" }, conv: [out("E você quer pegar pra quando?")], said: "mês que vem" });
assert.equal(s.parcelaOk, true); assert.equal(s.next, null); assert.equal(s.coletaOk, false);
// 5. pergunta de preço libera parcela só se valor conhecido
s = run({ stored: { exp: "ouviu" }, said: "quanto fica a parcela?", facts: { valor: 45000, budget: null, any: true } });
assert.equal(s.parcelaOk, true); assert.equal(s.coletaOk, false);
s = run({ said: "quanto fica?" }); assert.equal(s.parcelaOk, false);
// 6. fluxo pós-parcela: cabe -> decisor -> resumo -> coleta
const base = { exp: "ouviu", valor: 60000, urg: "mês que vem", bem: "z900" } as const;
const parc = out("A carta de R$ 60.000 fica com parcela de R$ 588. Essa parcela cabe pra você?");
s = run({ stored: base, conv: [parc], said: "cabe sim" }); assert.equal(s.disc.cabe, true); assert.equal(s.next, "decisor");
s = run({ stored: { ...base, cabe: true }, conv: [parc, out("Você decide sozinho ou conversa com alguém antes de fechar?")], said: "minha esposa também" });
assert.equal(s.next, "resumo");
s = run({ stored: { ...base, cabe: true, decisor: "x" }, conv: [parc, out("Então a z900, carta de R$ 60.000, parcela R$ 588 por mês, certo?")], said: "certo" });
assert.equal(s.coletaOk, true); assert.equal(s.next, null);
// 7. grandfathering: coleta já aberta
s = run({ hasOpenJob: true }); assert.equal(s.coletaOk, true); assert.equal(s.parcelaOk, true);
// 8. guard: modelo cita R$ antes da hora
s = run({ stored: { exp: "ouviu" }, said: "oi" });
let g = discGuard("A carta de R$ 60.000 tem parcela de R$ 588.", "resp-parcela-60000", s); assert.ok(g); assert.equal(g!.audio, ""); assert.match(g!.reply, /quanto você precisa|qual moto/i);
g = discGuard("Me manda seu CPF.", "", s); assert.ok(g && g.hits.includes("coleta_antes_da_descoberta"));
assert.equal(discGuard("Que legal! Qual moto você tem em mente?", "", s), null);
// 9. coleta fechada mas parcela aberta: CPF barrado
s = run({ stored: base, conv: [parc], said: "cabe" });
g = discGuard("Me manda CPF e e-mail.", "", s); assert.ok(g && g.hits.length);
// 10. pergunta nunca profissão
assert.doesNotMatch(discNote(run({}), null), /profiss[aã]o\?|renda\?/i);
// 11. lastAsked
assert.equal(lastAsked("Oi! Aqui é a Ana. Você já ouviu falar da oportunidade da carta"), "exp");
console.log("ok");
