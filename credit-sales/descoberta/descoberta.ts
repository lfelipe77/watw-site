// Descoberta antes do fechamento (Felipe + Ana, 20/12). Módulo puro do lead-drafter: sem rede, sem banco.
// Trava 1: a carta e a parcela só vão ao modelo depois de 3 respostas (exp, valor, urg).
// Trava 2: a coleta de CPF/e-mail só abre depois de parcela mostrada + "cabe" + decisor + resumo confirmado.
// Nada de profissão, renda, estado civil. Uma pergunta por mensagem.

export type Disc = {
  exp?: "ouviu" | "nunca";
  bem?: string; // modelo/tipo: "moto", "Z900", "carro", "imovel"
  valor?: number; // crédito que ele precisa
  urg?: string;
  decisor?: string;
  cabe?: boolean;
  resumo_ok?: boolean;
  parcela_flag_at?: string; // rascunho com parcela gravado; só vale se já houve envio depois
};
export type Key = "exp" | "bem" | "valor" | "urg" | "cabe" | "decisor" | "resumo";
export type Msg = { direction: string; body: string | null; sent_at?: string };
export type DState = {
  disc: Disc;
  parcelaOk: boolean; // pode citar carta e parcela neste reply
  coletaOk: boolean; // pode pedir CPF, e-mail, documento
  next: Key | null; // próxima pergunta (null = nada a perguntar)
  shown: boolean; // parcela já foi mostrada nesta conversa
  priceAsk: boolean;
};

const brl = (n: number) => "R$ " + n.toLocaleString("pt-BR");
const NEG = /\b(n[aã]o|nunca|nem)\b/i;
const YES = /\b(sim|cabe|caber|fica bom|tranquilo|beleza|pode|consigo|ok|certo|isso|exato|combinado|vamos|bora|quero|perfeito|show|fechado)\b/i;

// qual pergunta nossa foi a última (pelo texto, vale para texto da Ana, do job de abertura e do robô)
export function lastAsked(lastOut: string): Key | null {
  const t = lastOut || "";
  if (/(ouviu|ouvir) falar|j[aá] conhece a carta/i.test(t)) return "exp";
  if (/certo\?\s*$|confere\?\s*$/i.test(t.trim()) && /carta de/i.test(t) && /parcela/i.test(t)) return "resumo";
  if (/decide sozinh|conversa com algu[eé]m/i.test(t)) return "decisor";
  if (/cabe (pra|para) (voc[eê]|ti)|cabe no (seu )?bolso|parcela cabe/i.test(t)) return "cabe";
  if (/pra quando|para quando/i.test(t)) return "urg";
  if (/quanto (voc[eê] )?(precisa|pretende)/i.test(t)) return "valor";
  if (/qual (moto|carro|modelo)|que (moto|carro)/i.test(t)) return "bem";
  return null;
}

const URG = /urgen|pra ontem|o quanto antes|logo|r[aá]pido|essa semana|esse m[eê]s|m[eê]s que vem|pr[oó]ximo m[eê]s|ano que vem|\d+\s*(dias?|semanas?|meses|m[eê]s)|janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|natal|ainda n[aã]o sei|sem pressa|sem urg[eê]ncia|n[aã]o tenho pressa|hoje|amanh[aã]|agora/i;
const DEC = /sozinh|eu (decido|mesm[oa])|s[oó] eu|minha (esposa|mulher|namorada|m[aã]e)|meu (marido|pai|namorado|s[oó]cio)|fam[ií]lia|esposa|marido|conversar com|falar com/i;
const MOTO = /\b(moto|motos|kawasaki|ninja|z ?(500|800|900|1000)|honda|yamaha|suzuki|bmw|harley|triumph|ducati|cg ?160|bros|xre|pcx|biz|twister|hornet|fazer|lander|mt-?0?[3579]|cb ?\d|hayabusa|gsx|nmax|factor)\b/i;
const CARRO = /\b(carro|carros|van|vans|kombi|caminhonete|caminh[aã]o|autom[oó]vel|sedan|suv|picape|hilux|onix|hb20|corolla|civic|gol|polo|uno)\b/i;
const IMOVEL = /\b(casa|im[oó]vel|apartamento|ap[eê]|terreno|lote)\b/i;

// o que o lead falou desde a nossa última resposta (said) + conversa -> estado da descoberta
export function discState(a: {
  stored: Disc | null | undefined;
  conv: Msg[];
  said: string; // mensagens do lead desde a última nossa, juntas
  facts: { valor: number | null; budget: number | null; any: boolean };
  hasOpenJob: boolean; // credit_jobs coletando/ficha/...: lead já em coleta (grandfathering)
  hasFicha: boolean;
  model?: Partial<Record<string, string>> | null; // campo descoberta do modelo; só preenche lacunas
  allowPriceAsk?: boolean;
}): DState {
  const d: Disc = { ...(a.stored || {}) };
  const said = a.said || "";
  const outs = a.conv.filter((m) => m.direction === "out");
  const lastOut = outs.length ? String(outs[outs.length - 1].body || "") : "";
  const asked = lastAsked(lastOut);
  const isQuestion = /\?/.test(said) && !YES.test(said.split("?")[0]);

  // espontâneo
  if (a.facts.valor) d.valor = a.facts.valor;
  if (!d.bem) { if (MOTO.test(said)) d.bem = (said.match(MOTO) || [""])[0].toLowerCase(); else if (CARRO.test(said)) d.bem = "carro"; else if (IMOVEL.test(said)) d.bem = "imovel"; }
  if (!d.exp) { if (/nunca (ouvi|escutei|vi)|n[aã]o (conhe[cç]o|ouvi|sei o que)|n[aã]o sei (o que )?(é|e)/i.test(said)) d.exp = "nunca"; else if (/j[aá] (ouvi|escutei|conhe[cç]o|participei|fiz)|(ouvi|conhe[cç]o) (sim|bem|um pouco)/i.test(said)) d.exp = "ouviu"; }
  if (!d.urg && URG.test(said) && asked === "urg") d.urg = said.slice(0, 80);
  if (!d.decisor && DEC.test(said)) d.decisor = said.slice(0, 80);

  // resposta direta à pergunta que fizemos
  const answered = said.trim().length > 0 && !isQuestion;
  if (asked === "exp" && answered && !d.exp) d.exp = NEG.test(said) && !/\bj[aá]\b/i.test(said) ? "nunca" : "ouviu";
  if (asked === "urg" && answered && !d.urg) d.urg = said.slice(0, 80);
  if (asked === "decisor" && answered && !d.decisor) d.decisor = said.slice(0, 80);
  if (asked === "bem" && answered && !d.bem) d.bem = said.slice(0, 40);
  if (asked === "cabe" && answered) d.cabe = YES.test(said) && !/(n[aã]o cabe|alta|cara|pesad|apertad)/i.test(said);
  if (asked === "resumo" && answered) d.resumo_ok = YES.test(said) && !NEG.test(said.replace(/n[aã]o tem problema/i, ""));
  // modelo só completa o que o código não leu
  const m = a.model || {};
  if (!d.exp && (m.exp === "ouviu" || m.exp === "nunca")) d.exp = m.exp;
  if (!d.bem && m.bem) d.bem = String(m.bem).slice(0, 40);
  if (!d.urg && m.urg) d.urg = String(m.urg).slice(0, 80);
  if (!d.decisor && m.decisor) d.decisor = String(m.decisor).slice(0, 80);

  // parcela já mostrada? (conversa antiga ou rascunho nosso que já saiu)
  const shownInConv = outs.some((m) => /R\$\s?\d{3}/.test(m.body || "") && /parcela/i.test(m.body || ""));
  const flagged = !!d.parcela_flag_at && outs.some((m) => !!m.sent_at && new Date(m.sent_at) > new Date(d.parcela_flag_at as string));
  const shown = shownInConv || flagged;

  const priceAsk = !!a.allowPriceAsk && /quanto (fica|custa|é|e|sai|pago)|qual (o )?(valor|pre[cç]o)|pre[cç]o|mensalidade|parcela|valor d[ao]/i.test(said) && (!!d.valor || !!a.facts.budget);
  const legacy = a.hasOpenJob || a.hasFicha;
  const parcelaOk = legacy || shown || priceAsk || (!!d.exp && !!d.valor && !!d.urg);
  const coletaOk = legacy || (shown && d.cabe === true && !!d.decisor && d.resumo_ok === true);

  let next: Key | null = null;
  if (!parcelaOk) next = !d.exp ? "exp" : !d.bem && !d.valor ? "bem" : !d.valor ? "valor" : "urg";
  else if (!coletaOk) next = !shown ? null : d.cabe !== true ? "cabe" : !d.decisor ? "decisor" : "resumo";
  return { disc: d, parcelaOk, coletaOk, next, shown, priceAsk };
}

export function question(k: Key, d: Disc, carta?: { c: number; p: string } | null): string {
  switch (k) {
    case "exp": return "Você já ouviu falar da oportunidade da carta de crédito com o lance embutido?";
    case "bem": return d.bem === "carro" ? "Qual carro você tem em mente?" : "Qual moto você tem em mente?";
    case "valor": return "E quanto você precisa pra realizar esse sonho?";
    case "urg": return "E você quer pegar pra quando?";
    case "cabe": return "Essa parcela cabe pra você?";
    case "decisor": return "Você decide sozinho ou conversa com alguém antes de fechar?";
    case "resumo": return carta ? `Então ${d.bem && d.bem !== "moto" && d.bem !== "imovel" && d.bem !== "carro" ? "a " + d.bem : "o que combinamos"}, carta de ${brl(carta.c)}, parcela ${carta.p}, certo?` : "";
  }
}

export function discNote(s: DState, carta?: { c: number; p: string } | null): string {
  const f = s.disc;
  const known = [f.exp ? "já ouviu: " + (f.exp === "ouviu" ? "sim" : "nunca") : "", f.bem ? "bem: " + f.bem : "", f.valor ? "precisa de " + brl(f.valor) : "", f.urg ? "urgência: " + f.urg : "", f.decisor ? "decide: " + f.decisor : ""].filter(Boolean).join("; ");
  let n = `\n\nDESCOBERTA ANTES DE FECHAR (Ana e Felipe, 20/12): o robô vinha rápido demais para o fechamento. Já sabemos: ${known || "nada ainda"}.`;
  if (s.next && s.next !== "resumo") {
    n += ` Faça SÓ esta pergunta agora, curta, no jeito da Ana: "${question(s.next, s.disc)}". Responda antes, em meia frase, o que o lead acabou de dizer, mas não cite carta, parcela nem valor em R$ e não peça CPF, e-mail nem documento. Nunca pergunte profissão, renda nem estado civil.`;
  } else if (s.next === "resumo") {
    n += ` Mande SÓ este resumo, sem nada além dele: "${question("resumo", s.disc, carta)}". Não peça dados ainda.`;
  } else if (s.parcelaOk && !s.shown) {
    n += " Pode apresentar a carta e a parcela (use só os números do código) e termine com UMA pergunta: se a parcela cabe.";
  }
  if (!s.coletaOk) n += " NÃO inicie a coleta de dados (CPF, e-mail, documento, CEP) nem fale de pagamento: faltam respostas da descoberta.";
  return n;
}

// trava em código: o modelo escorregou -> troca pela pergunta fixa. Devolve null se está tudo certo.
export function discGuard(reply: string, audio: string, s: DState): { reply: string; audio: string; hits: string[] } | null {
  const hits: string[] = [];
  let r = reply, au = audio;
  if (!s.parcelaOk && s.next) {
    if (/R\$\s?\d|\d+\s?mil\b|\bparcelas? de\b/i.test(r)) hits.push("parcela_antes_da_descoberta");
    if (/^resp-(parcela-|tabela)/.test(au)) { hits.push("audio_parcela_antes_da_descoberta"); au = ""; }
  }
  if (!s.coletaOk && /\bcpf\b|e-?mail|\b(cnh|rg)\b|\bcep\b|seguro|pix|cart[aã]o|qr ?code/i.test(r)) hits.push("coleta_antes_da_descoberta");
  if (!hits.length && au === audio) return null;
  if (hits.some((h) => h !== "audio_parcela_antes_da_descoberta") && s.next && s.next !== "resumo") r = question(s.next, s.disc);
  else if (hits.some((h) => h === "coleta_antes_da_descoberta" || h === "parcela_antes_da_descoberta")) r = ""; // sem pergunta segura: vazio, vira "sem certeza" para a Ana
  return { reply: r, audio: au, hits };
}
