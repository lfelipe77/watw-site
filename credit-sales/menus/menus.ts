// Menus numerados da Ana (texto de WhatsApp, sem botão real). Fonte única dos textos, do parser e das regras.
// Usado pelo lead-drafter (copiar este arquivo para a edge function) e para gerar menus-seed.sql (gen-sql.ts).
// Só fatos aprovados: cartas 37,5k/367, 45k/441, 52,5k/514, 60k/588, 67,5k/661, 75k/735. Sem emoji, sem teto, sem ano da moto.

export type MenuId = "A" | "B" | "C" | "D" | "E" | "F";

export interface MenuOption {
  n: number;
  label: string;
  /** palavras que, escritas pelo lead, valem como esta opção (já sem acento, minúsculas) */
  words: string[];
  /** fato que o drafter recebe quando a opção é escolhida */
  fact: string;
  /** próximo menu a oferecer, quando houver */
  next?: MenuId;
  /** áudio de resposta já aprovado (media_assets) */
  audio?: string;
  /** vídeo de moto (bucket "motos") */
  video?: string;
  /** campo gravado em leads.qual.known */
  known?: Record<string, string>;
}

export interface Menu {
  id: MenuId;
  intro: string; // frase anunciando o menu
  question: string; // pergunta (vai em negrito)
  options: MenuOption[];
  outro: string; // fecho
}

const FECHO = "Responde só com o número.";

export const MENUS: Record<MenuId, Menu> = {
  A: {
    id: "A",
    intro: "Vou te mandar umas opções rápidas pra você escolher, assim eu já monto a melhor opção pra você.",
    question: "O que você quer conquistar com a carta de crédito?",
    options: [
      { n: 1, label: "Moto", words: ["moto", "motocicleta"], fact: "Quer uma moto.", next: "B", known: { bem: "moto" } },
      { n: 2, label: "Carro", words: ["carro", "automovel", "veiculo"], fact: "Quer um carro.", next: "C", known: { bem: "carro" } },
      { n: 3, label: "Casa ou terreno", words: ["casa", "terreno", "imovel", "apartamento"], fact: "Quer casa ou terreno.", next: "C", known: { bem: "casa" } },
      { n: 4, label: "Outra coisa", words: ["outra", "outro"], fact: "Quer outra coisa; perguntar o que em texto livre.", known: { bem: "outro" } },
    ],
    outro: FECHO,
  },
  B: {
    id: "B",
    intro: "",
    question: "Qual dessas motos mais te chama atenção?",
    options: [
      { n: 1, label: "CG 160", words: ["cg", "cg160", "cg 160"], fact: "Escolheu a CG 160: carta de R$ 37.500, parcela de R$ 367.", video: "cg160.mp4", known: { moto: "CG 160", carta: "37500", parcela: "367" } },
      { n: 2, label: "Lander", words: ["lander"], fact: "Escolheu a Lander: carta de R$ 37.500, parcela de R$ 367.", video: "lander.mp4", known: { moto: "Lander", carta: "37500", parcela: "367" } },
      { n: 3, label: "Z500", words: ["z500", "z 500"], fact: "Escolheu a Z500: carta de R$ 45.000, parcela de R$ 441.", video: "z500.mp4", known: { moto: "Z500", carta: "45000", parcela: "441" } },
      { n: 4, label: "Z800", words: ["z800", "z 800"], fact: "Escolheu a Z800: carta de R$ 52.500, parcela de R$ 514.", video: "z800.mp4", known: { moto: "Z800", carta: "52500", parcela: "514" } },
      { n: 5, label: "Z900", words: ["z900", "z 900"], fact: "Escolheu a Z900: carta de R$ 60.000, parcela de R$ 588.", video: "z900.mp4", known: { moto: "Z900", carta: "60000", parcela: "588" } },
      { n: 6, label: "Z1000", words: ["z1000", "z 1000", "z100"], fact: "Escolheu a Z1000: carta de R$ 75.000, parcela de R$ 735.", video: "z100.mp4", known: { moto: "Z1000", carta: "75000", parcela: "735" } },
      { n: 7, label: "Outra, vou te dizer qual", words: ["outra", "outro"], fact: "Quer outra moto; perguntar o modelo em texto livre. Nunca perguntar o ano.", known: { moto: "outra" } },
    ],
    outro: "Responde só com o número. Quando você escolher, eu te mando o vídeo e já te passo a carta e a parcela.",
  },
  C: {
    id: "C",
    intro: "Vou te mandar umas opções pra você ver qual parcela fica confortável no mês.",
    question: "Quanto você consegue pagar de parcela?",
    options: [
      { n: 1, label: "Até 400 reais (carta de 37,5 mil)", words: [], fact: "Parcela confortável até R$ 400: carta de R$ 37.500, parcela de R$ 367.", known: { carta: "37500", parcela: "367" } },
      { n: 2, label: "Até 450 reais (carta de 45 mil)", words: [], fact: "Parcela confortável até R$ 450: carta de R$ 45.000, parcela de R$ 441.", known: { carta: "45000", parcela: "441" } },
      { n: 3, label: "Até 550 reais (carta de 52,5 mil)", words: [], fact: "Parcela confortável até R$ 550: carta de R$ 52.500, parcela de R$ 514.", known: { carta: "52500", parcela: "514" } },
      { n: 4, label: "Até 600 reais (carta de 60 mil)", words: [], fact: "Parcela confortável até R$ 600: carta de R$ 60.000, parcela de R$ 588.", known: { carta: "60000", parcela: "588" } },
      { n: 5, label: "Até 700 reais (carta de 67,5 mil)", words: [], fact: "Parcela confortável até R$ 700: carta de R$ 67.500, parcela de R$ 661.", known: { carta: "67500", parcela: "661" } },
      { n: 6, label: "Até 750 reais (carta de 75 mil)", words: [], fact: "Parcela confortável até R$ 750: carta de R$ 75.000, parcela de R$ 735.", known: { carta: "75000", parcela: "735" } },
      { n: 7, label: "Mais que isso, ou prefiro conversar", words: ["mais", "conversar"], fact: "Quer valor maior ou conversar: NÃO citar parcela nem teto; dizer que a Ana passa a parcela exata.", next: "E", known: { parcela: "acima" } },
    ],
    outro: FECHO,
  },
  D: {
    id: "D",
    intro: "Posso te explicar do jeito que ficar mais fácil. Vou te mandar as opções.",
    question: "O que você quer entender primeiro?",
    options: [
      { n: 1, label: "Como funciona o lance embutido", words: ["lance"], fact: "Quer entender o lance embutido.", audio: "resp-lance" },
      { n: 2, label: "Valor das parcelas", words: ["parcela", "parcelas", "valor"], fact: "Quer saber o valor das parcelas.", audio: "resp-parcelas" },
      { n: 3, label: "O que preciso pra contratar", words: ["contratar", "documento", "documentos"], fact: "Quer saber o que precisa para contratar.", audio: "resp-documentos" },
      { n: 4, label: "Como funciona a contemplação", words: ["contemplacao", "contemplado"], fact: "Quer entender a contemplação.", audio: "resp-contemplacao" },
      { n: 5, label: "Dúvida sobre boleto", words: ["boleto"], fact: "Tem dúvida sobre boleto.", audio: "resp-boleto" },
      { n: 6, label: "Quero falar direto com a Ana por ligação", words: ["ligacao", "ligar", "ligue"], fact: "Quer ligação com a Ana.", next: "E" },
    ],
    outro: "Responde só com o número, e eu te mando um áudio explicando.",
  },
  E: {
    id: "E",
    intro: "Fechado, eu te ligo {dia} em horário comercial. Vou te mandar as opções.",
    question: "Qual horário fica melhor pra você?",
    options: [
      { n: 1, label: "Manhã", words: ["manha"], fact: "Prefere ligação de manhã; a Ana confirma a hora.", known: { ligacao: "manha" } },
      { n: 2, label: "Início da tarde", words: ["inicio da tarde", "tarde"], fact: "Prefere ligação no início da tarde; a Ana confirma a hora.", known: { ligacao: "inicio_tarde" } },
      { n: 3, label: "Fim da tarde", words: ["fim da tarde", "final da tarde"], fact: "Prefere ligação no fim da tarde; a Ana confirma a hora.", known: { ligacao: "fim_tarde" } },
      { n: 4, label: "Prefiro continuar por mensagem ou áudio", words: ["mensagem", "audio", "continuar"], fact: "Prefere continuar por mensagem ou áudio; não insistir em ligação.", known: { ligacao: "nao" } },
    ],
    outro: FECHO,
  },
  F: {
    id: "F",
    intro: "Só a primeira parcela precisa ser paga pra começar, não tem entrada. Vou te mandar as formas pra você escolher.",
    question: "Como fica melhor pagar a primeira parcela?",
    options: [
      { n: 1, label: "Pix", words: ["pix"], fact: "Vai pagar a primeira parcela no Pix.", known: { primeira: "pix" } },
      { n: 2, label: "Cartão de crédito em até 3 vezes", words: ["cartao", "credito"], fact: "Vai pagar a primeira parcela no cartão em até 3x.", known: { primeira: "cartao3x" } },
      { n: 3, label: "Não tenho cartão, queria outra opção", words: ["sem cartao"], fact: "Não tem cartão: passar para a Ana tratar, sem prometer nada.", known: { primeira: "sem_cartao" } },
      { n: 4, label: "Ainda vou ver", words: ["ver", "depois"], fact: "Ainda vai decidir a primeira parcela; não pressionar.", known: { primeira: "depois" } },
    ],
    outro: FECHO,
  },
};

/** Texto do menu. fmt=true usa negrito do WhatsApp na pergunta (só com sellers.format_mode='on'). dia = "amanhã" | "na segunda". */
export function renderMenu(id: MenuId, opts: { fmt?: boolean; dia?: string } = {}): string {
  const m = MENUS[id];
  const q = opts.fmt ? `*${m.question}*` : m.question;
  const lines = m.options.map((o) => `${o.n} - ${o.label}`).join("\n");
  const intro = m.intro.replace("{dia}", opts.dia || "amanhã");
  return (intro ? intro + "\n\n" : "") + q + "\n\n" + lines + "\n\n" + m.outro;
}

// ---------- interpretação da resposta ----------

const NUM_WORDS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7 };

export const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

export type Pick =
  | { kind: "pick"; options: MenuOption[] }
  | { kind: "out_of_range" }
  | { kind: "none" };

/** Interpreta a mensagem do lead contra o menu pendente. Valor em dinheiro ("600", "20 mil", "R$ 500") nunca é opção. */
export function parseMenuReply(text: string, menuId: MenuId): Pick {
  const menu = MENUS[menuId];
  const t = norm(text).replace(/[.!?,;:]+$/g, "");
  if (!t || t.length > 40) return { kind: "none" };
  if (/(r\$|reais|\bmil\b|\bk\b|(?:^| )\d{2,}(?: |$))/.test(t)) return { kind: "none" }; // valor, não opção
  const max = menu.options.length;
  // "2", "opcao 2", "o 2", "a 2", "numero 2", "dois", "1 e 3"
  const stripped = t.replace(/^(?:a |o )?(?:opcao|numero|n|num)?\s*/, "");
  const parts = stripped.split(/\s*(?:,|e|\+|&)\s*/).filter(Boolean);
  const nums: number[] = [];
  for (const p of parts) {
    const w = p.replace(/^(?:a |o )/, "");
    if (/^\d$/.test(w)) nums.push(Number(w));
    else if (NUM_WORDS[w]) nums.push(NUM_WORDS[w]);
    else { nums.length = 0; break; }
  }
  if (nums.length) {
    if (nums.some((n) => n < 1 || n > max)) return { kind: "out_of_range" };
    const uniq = [...new Set(nums)];
    return { kind: "pick", options: uniq.map((n) => menu.options[n - 1]) };
  }
  // texto que bate com uma única opção
  const hits = menu.options.filter((o) => o.words.some((w) => new RegExp(`(^| )${w}( |$)`).test(t)));
  if (hits.length === 1) return { kind: "pick", options: hits };
  return { kind: "none" };
}

// ---------- quando oferecer ----------

export interface OfferCtx {
  mode: "off" | "draft" | "live";
  hourBRT: number;
  anaActive: boolean; // Ana escreveu/atendeu nos últimos 10 min
  objection: boolean; // desconfiança, irritação, "golpe", stop words
  lastInboundAudio: boolean;
  lastInboundLen: number;
  pending: boolean; // já existe menu pendente (24h)
  unanswered: number; // menus sem resposta nesta conversa
  known: { bem?: string; moto?: string; carta?: string; parcela?: string; valor?: boolean };
  wantsCall: boolean;
  closeToBuy: boolean;
  openQuestion: boolean; // "como funciona", pergunta solta
}

/** Devolve o menu a oferecer, ou null. */
export function whichMenu(c: OfferCtx): MenuId | null {
  if (c.mode === "off") return null;
  if (c.hourBRT < 8 || c.hourBRT >= 21) return null;
  if (c.anaActive || c.objection || c.pending || c.unanswered >= 2) return null;
  if (c.wantsCall) return "E";
  if (c.lastInboundAudio || c.lastInboundLen > 200) return null; // Ana prefere responder áudio/texto longo à mão
  if (c.closeToBuy) return "F";
  const k = c.known;
  if (k.moto && (k.carta || k.parcela)) return null; // já informou bem, modelo e valor
  if (k.valor) return null;
  if (!k.bem) return c.openQuestion ? "D" : "A";
  if (k.bem === "moto" && !k.moto) return "B";
  if (!k.carta && !k.parcela) return "C";
  return null;
}

// ---------- ponte com o lead-drafter (chaves de "known" do drafter são livres: Produto, Valor da carta, Parcela, Ligação) ----------

const KNOWN_KEYS: Record<string, string> = { bem: "Produto", moto: "Produto", carta: "Valor da carta", parcela: "Parcela", ligacao: "Ligação", primeira: "Primeira parcela" };

/** Converte o que a opção escolhida registra para o formato de leads.qual.known do drafter. */
export function knownForDrafter(options: MenuOption[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const o of options) for (const [k, v] of Object.entries(o.known || {})) {
    const key = KNOWN_KEYS[k];
    if (!key) continue;
    if (k === "carta") out[key] = "R$ " + Number(v).toLocaleString("pt-BR");
    else if (k === "parcela") out[key] = v === "acima" ? "acima da tabela (Ana passa o valor)" : "R$ " + v;
    else out[key] = v; // moto sobrescreve bem
  }
  return out;
}

/** Lê o known livre do drafter e devolve o que o whichMenu precisa. */
export function deriveKnown(known: Record<string, string> | undefined | null): OfferCtx["known"] {
  const k = known || {};
  const prod = norm(String(k["Produto"] || ""));
  const out: OfferCtx["known"] = {};
  if (/moto|cg|lander|z ?\d|kawasaki|honda|yamaha|mt ?\d|cb ?\d|biz|pop|fan|titan|xre|bros/.test(prod)) {
    out.bem = "moto";
    if (/cg|lander|z ?\d{3,4}|mt ?\d|cb ?\d|biz|pop|fan|titan|xre|bros|ninja|hornet|twister|fazer|factor/.test(prod)) out.moto = prod;
  } else if (/carro|auto|veiculo|corolla|civic|onix|hb20|gol|polo|strada|hilux|fiat|chevrolet|volks|toyota/.test(prod)) out.bem = "carro";
  else if (/casa|terreno|imovel|apartamento/.test(prod)) out.bem = "casa";
  else if (prod) out.bem = "outro";
  if (k["Valor da carta"]) out.carta = String(k["Valor da carta"]);
  if (k["Parcela"]) out.parcela = String(k["Parcela"]);
  if (out.carta || out.parcela) out.valor = true;
  return out;
}
