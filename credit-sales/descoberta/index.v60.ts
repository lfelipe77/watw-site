import { createClient } from "npm:@supabase/supabase-js@2";

// Writes a reply draft in Ana's voice + a qualification state for leads that just got a new incoming WhatsApp message.
// Also writes follow-up drafts (retomadas 1-3) for new leads that stopped answering. Never sends anything: Ana approves on the page.
// Models (Felipe, 10/12: optimize cost): Haiku writes every draft; Sonnet rewrites only the hard ones
// (objections, "é consórcio?", price/lance/score doubts, call requests, hot leads, or when Haiku asks for handoff).
// Order (Felipe, 10/12): read -> transcribe -> draft. A draft is never written while a recent audio of the lead still waits for its transcript
// (the transcript trigger on messages re-queues the lead when it arrives).
// Felipe, 10/12: NO emojis at all in messages to leads (prompt rule + stripped in code).
// Felipe, 10/12: answer audios in Ana's voice (media_assets resp-*, files in bucket "audios"): the drafter may suggest one;
// a draft with an audio is never one-tap safe (Ana listens and approves it one by one).
// Felipe, 13/12: first text after the lead answers Gabi's audio = opening question ("já ouviu falar da carta de crédito com lance embutido?"), see OPENING_NOTE.
// v59 (17/12, Felipe): branch "acha alto, desce uma carta" (altoNote): lead says the parcela is high -> offer the next lower carta with its new parcela, no teto. v58 = rollback.
// v58 (17/12, Felipe): debounce 10 s so several messages are answered once; simulation summary (credito, parcela, seguro) before the payment question. v57 = rollback.
// v57 (17/12, Felipe): seguro coverages and data-request blocks as one line per item with dashes. v56 = rollback.
// v56 (17/12, Felipe): data collection in 2 blocks (CPF+email+celular+doc / CEP+numero+complemento+seguro); seguro coverage explained by text (4 coberturas) then back to the question. v55 = rollback.
// v55 (17/12): menu C option 7 fact also uses the parcela logic. v54 = rollback.
// v54 (17/12, Felipe/Ana audio): parcela of any valor = 0.98% of the credit the lead needs (carta contratada = valor/0.75); no more 'above 75k no parcela'. v53 = rollback.
// v53 (17/12, Felipe): lead who does not know the moto / asks to be offered gets the dearest fitting Kawasaki + video, no repeated question. v52 = rollback.
// v60 (20/12, Felipe + Ana): descoberta antes do fechamento: descoberta.ts, qual.descoberta, travas de parcela e de coleta, DESC_MODE=off desliga. v59 = rollback.
// v52 (17/12, Felipe, permanent rule): when the robot does not know something it sends nothing: tool field sem_certeza -> reply empty, lead flagged for Ana (needs_reply + "Robô sem certeza, caso parado"). v51 = rollback.
// v36 (14/12, Felipe OK): 6 new Ana audios are never picked by the model (NEVER guard), resp-primeira-parcela needs a keyword, retomada style = Ana's real style. v35 = rollback.
// v37/v38 (16/12): paragraphs + moderate *bold*, only when sellers.format_mode='on' (default 'off' = identical to v36). See FORMAT_NOTE / tidyFormat.
// v39 (16/12, Felipe OK): code guard guardReply on top of v38: sentences that name Felipe, ask the moto's year or say "crédito aprovado" are removed from the reply; such a draft is never safe and is flagged for Ana (qual.guard). v38 = rollback.
// v40 (17/12, Felipe OK): 3 new Ana audios (financiamento, sem-dinheiro, demora) enter as suggestions in the draft, each backed by a keyword guard; Ana still listens and approves. v39 = rollback.
// v41 (17/12, Felipe OK): numbered menus (menus.ts), only when sellers.menu_mode is draft or live (default off = identical to v40). draft: the menu is a draft Ana approves; live: fixed menus go out through SQL menu_send. v40 = rollback.
// v49 (17/12, Ana via Felipe): before offering any carta, ask how much the lead needs to reach the dream; once he says a value (or moto + value), offer the dearest fitting carta (52.5k up). v48 = rollback.
// v51 (17/12): credit_jobs lookup covers open jobs (coletando, ficha, pronto, rodando, pix_gerado, enviado); past ficha only ficha is updated; SMS consent ask; ficha.pagamento. v50 = rollback.
// v50 (17/12): reads all inbound lines since last out, merges credit_jobs ficha (no re-asking), doc photo anywhere counts, NAO REPETIR + ROTEIRO DA ANA in SYSTEM. v49 = rollback.
// v48 (17/12, Ana via Felipe): sell UP (cartas from 52.5k, above 75k no parcela, ask how much he needs), short texts, no nascimento/sexo/docNumero/docEmissao in the ficha (need = credito, nome, cpf, docFoto, celular, email, cep, numero, seguro), use the contact's first name, deduce sex from the name. v47 = rollback.
// v47 (17/12, Felipe): never ask the lead to confirm the celular: it goes into the ficha as sent (digits, leading 0 of the DDD removed). v46 = rollback.
// v46 (17/12, Felipe): data collection reads credit_jobs_status.faltando (asks the missing items, 2 at a time) and, once pronto_para_fechar, sends the one-time notice "Tenho tudo que preciso..."; the ficha keeps docMsgId (wa_message_id of the document photo). v45 = rollback.
// v45 (17/12, Felipe: Ana says audio converts more): prefer an active answer audio over text (prompt rule), guards for the 10 revamp audios, no audio for a lead who ignored the last 3 audios. v44 = rollback.
// v44 (17/12, Felipe): guards for the audios resp-aposentado-autonomo and resp-banco-vs-carta (keyword + question/preference). v43 = rollback.
// v43 (17/12, Felipe): auto-send also for objections, audios, videos and the data collection (qual.ficha + credit_jobs); handoff no longer blocks; SQL reply_auto_send v2. v42 = rollback.
// v42 (17/12, Felipe): (1) when the lead already told what he wants (moto, valor, parcela) right after Gabi, the draft answers THAT with the table carta instead of the fixed opening question;
// (2) sellers.reply_auto_mode='live': safe replies are queued in seconds through SQL reply_auto_send (all rules enforced there). Default 'off' = drafts only. v41 = rollback.
const MODEL = Deno.env.get("DRAFT_MODEL") || "claude-haiku-5-5";
const SMART = Deno.env.get("SMART_MODEL") || "claude-sonnet-5-5";
const MAX_SMART = 6; // Sonnet calls per run, at most
const WAIT_AUDIO_MIN = 15; // minutes to wait for Whisper before giving up on an audio

import { PLAYBOOK } from "./playbook.ts";
import { discState, discNote, discGuard, question as discQuestion } from "./descoberta.ts";
import { MENUS, renderMenu, parseMenuReply, whichMenu, knownForDrafter, deriveKnown } from "./menus.ts";

// removes every emoji (and joiners/variation selectors) and tidies the spaces left behind
const noEmoji = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}]/gu, "").replace(/[ \t]+([.,!?;:])/g, "$1").replace(/[ \t]{2,}/g, " ").split("\n").map((l) => l.trim()).join("\n").trim();

// Hard rules enforced in code (Felipe/Ana, 10/12 and 16/12). A sentence that breaks one is removed from the reply (paragraph breaks are kept).
const BAD: [string, RegExp][] = [
  ["felipe", /felipe/i],
  ["ano_moto", /\bque ano\b|\bqual\s+(é\s+)?(o\s+)?ano\b|\bano\s+(e|é)\s+(o\s+)?(modelo|moto)|\bano\s+e\s+modelo|\bmodelo\s+e\s+(o\s+)?ano\b|\bano\s+(exato|d[aeo]s?\s+(moto|carro|corolla|bros|ve[ií]culo|modelo))|\bano\s+(da|de)\s+fabrica/i],
  ["credito_aprovado", /cr[eé]dito\s+(\S+\s+){0,2}aprovad|aprovad[oa]\s+(o\s+|seu\s+|sua\s+)?cr[eé]dito|aprovamos\s+(o\s+|seu\s+)?cr[eé]dito|cr[eé]dito\s+foi\s+liberad/i],
  ["confirma_celular", /(confirm\w*|conferi\w*|certinh\w*|n[uú]mero (a mais|errado|incorreto)|d[ií]gito a mais)[^.!?\n]{0,60}(celular|n[uú]mero do (seu )?(celular|whats))|(celular|whats\w*)[^.!?\n]{0,60}(a mais|errado|incorret|confirm\w*|conferi\w*)/i],
  ["pede_sexo_nasc", /homem ou mulher|masculino ou feminino|qual (é )?(o )?seu sexo|seu sexo\b|data de nascimento|quando você nasceu|data do seu nascimento|n[uú]mero do (seu )?(documento|rg|cnh)|data de emiss[aã]o/i],
];
const badHits = (s: string) => BAD.filter(([, r]) => r.test(s)).map(([n]) => n);
const guardReply = (reply: string) => {
  const hits = badHits(reply);
  if (!hits.length) return { reply, hits };
  const kept = reply.split("\n").map((line) => line.split(/(?<=[.!?])\s+/).filter((p) => !badHits(p).length).join(" ")).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { reply: kept, hits };
};
const GUARD_MSG = (hits: string[]) => "TRAVA: o rascunho citava " + hits.map((h) => h === "felipe" ? "o nome do Felipe" : h === "ano_moto" ? "pergunta do ano da moto" : h === "confirma_celular" ? "confirmação de celular" : h === "pede_sexo_nasc" ? "pedido de sexo, nascimento ou número/emissão do documento" : "crédito aprovado").join(", ") + "; a frase foi removida. Confira antes de enviar. ";

// Felipe/Ana, 16/12: texts organized in WhatsApp style. Only used when sellers.format_mode='on'.
const FORMAT_NOTE = `FORMATAÇÃO (vale para o reply desta mensagem):
- Separe as ideias em parágrafos curtos, com UMA linha em branco entre eles (use \n\n). Cada parágrafo tem 1 ou 2 frases curtas. No máximo 3 parágrafos. Mensagem de uma frase só continua sendo uma linha, sem forçar parágrafo.
- Ordem natural: (1) reconhece o que a pessoa disse, (2) a informação (carta, parcela), (3) a pergunta, SEMPRE sozinha no último parágrafo.
- Negrito do WhatsApp com asteriscos (*assim*), com moderação: só em (a) valores de carta e parcela (*R$ 60 mil*, *R$ 588*), (b) o nome da moto ou da carta quando você apresenta a opção, (c) a pergunta-chave do último parágrafo. No máximo 2 trechos em negrito por mensagem. Nunca negrito em saudação, em frase inteira, em mensagem curta de 1 frase, nem no nome da pessoa.
- Sem itálico, sem listas com marcadores, sem títulos, sem emoji. O tom continua o da Ana: natural, humano, objetivo.
- Exemplo: "Boa escolha, a Z900 é linda.\n\nPra ela a carta de *R$ 60 mil* cobre certinho, com parcela de *R$ 588*.\n\nEssa parcela cabe pra você?"`;

// tidies the draft when the flag is on: no triple blank lines, never more than 2 bold stretches, no lone asterisk
const tidyFormat = (s: string) => {
  let t = s.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").replace(/\*{2,}/g, "*").trim();
  let n = 0;
  t = t.replace(/\*([^*\n]+)\*/g, (m, x) => (++n <= 2 ? m : x));
  return (t.match(/\*/g) || []).length % 2 ? t.replace(/\*/g, "") : t;
};

const OPEN_FIXED = "Oi! Você já ouviu falar da oportunidade da carta de crédito com o lance embutido? Não é um consórcio convencional, e a diferença muda bastante o jogo.";
const OPEN_FIXED_FMT = "Oi! Você já ouviu falar da oportunidade da *carta de crédito com o lance embutido*?\n\nNão é um consórcio convencional, e a diferença muda bastante o jogo.";

// official motorcycle table (Felipe 09/12). Above 75k: never quote a parcela, never say there is a ceiling.
// 17/12 (Ana via Felipe): always offer the more expensive cartas, from 52.5k up; only go down to 45k/37.5k when the parcela is a problem.
const TABLE: [number, number][] = [[37500, 367], [45000, 441], [52500, 514], [60000, 588], [67500, 661], [75000, 735]];
const MIN_UP = 52500;
const brl = (n: number) => "R$ " + n.toLocaleString("pt-BR");
// what the lead already said (moto / valor da carta / parcela que cabe) -> facts for the drafter, computed in code so the numbers are never invented
function leadFacts(text: string) {
  const t = text.replace(/\./g, (m, i, a) => (/\d/.test(a[i - 1] || "") && /\d{3}/.test(a.slice(i + 1, i + 4)) ? "" : m));
  let valor: number | null = null, budget: number | null = null;
  const mv = t.match(/(\d+(?:,\d+)?)\s*(mil|k)\b/i);
  if (mv) valor = Math.round(parseFloat(mv[1].replace(",", ".")) * 1000);
  else { const m2 = t.match(/R\$\s?(\d{4,7})/i); if (m2) valor = parseInt(m2[1]); }
  const mb = t.match(/(\d{3,4})\s*(reais|r\$)?\s*(por m[eê]s|\/m[eê]s|ao m[eê]s|mensais|de parcela)/i) || t.match(/(?:cabe|consigo pagar|posso pagar|parcela de)\s*(?:uns?\s*)?(?:r\$\s?)?(\d{3,4})\b/i);
  if (mb) budget = parseInt(mb[1]);
  if (valor !== null && valor < 5000) { if (!budget) budget = valor; valor = null; }
  const moto = /\b(moto|motos|kawasaki|ninja|z ?900|z ?1000|honda|yamaha|suzuki|bmw|harley|triumph|ducati|cg ?160|bros|xre|pcx|biz|twister|hornet|fazer|lander|mt-?0?[3579]|cb ?\d|hayabusa|gsx|r1|r6|nmax|factor)\b/i.test(t);
  const any = valor !== null || budget !== null || moto || /\bparcela\b/i.test(t);
  let carta: [number, number] | null = null, above = false;
  if (valor !== null) { carta = TABLE.find(([c]) => c >= Math.max(valor!, MIN_UP)) || null; above = !carta; }
  else if (budget !== null) { const ok = TABLE.filter(([, p]) => p <= budget!); carta = ok.length ? ok[ok.length - 1] : null; }
  let note = "";
  if (any) {
    note = "O LEAD JÁ DISSE O QUE QUER (código leu a conversa): " + [moto ? "tem moto em mente" : "", valor !== null ? "valor ~" + brl(valor) : "", budget !== null ? "parcela que cabe ~R$ " + budget + " por mês" : ""].filter(Boolean).join("; ") + ".\n";
    if (above) { const par = Math.round(valor! * 0.0098 / 10) * 10; note += `LÓGICA DA PARCELA (Ana): o valor que o lead falou (${brl(valor!)}) é o crédito que ele recebe; para isso a carta contratada é de uns ${brl(Math.round(valor! / 0.75 / 1000) * 1000)} (25% dela vira o lance embutido, o cliente não paga), e a parcela fica em torno de ${brl(par)} por mês (0,98% do crédito). Diga "em torno de" a parcela; cite a carta contratada só se ele perguntar. NÃO diga que existe teto. UMA pergunta (ex.: se a parcela cabe).\n`; }
    else if (carta) note += `CARTA DA TABELA PARA ESTE LEAD: ${brl(carta[0])} com parcela de R$ ${carta[1]}` + (valor !== null && valor < carta[0] ? ` (a carta fica acima do que ele falou: apresente como carta que cobre com folga e deixa sobrar)` : "") + (valor !== null && budget !== null && carta[1] > budget ? ` (a parcela fica acima dos R$ ${budget} que ele disse: diga isso com delicadeza, sem inventar outra carta)` : "") + ". Use SÓ estes números (não repita o valor que o lead falou como parcela).\n";
    else if (budget !== null) note += "A parcela que ele disse é menor que a menor da tabela (R$ 367): não cite carta nem parcela, pergunte com delicadeza o valor da moto.\n";
    if (valor === null && budget === null) note += "O lead AINDA NÃO DISSE QUANTO PRECISA: NÃO cite carta nem parcela agora. Pergunte, em uma frase curta no jeito da Ana, quanto ele precisa para realizar o sonho dele (ex.: \"E quanto você precisa pra realizar isso?\"); não repita se ele já respondeu.\n";
  }
  return { any, note, carta, above, valor, budget };
}

const SYSTEM = `Você escreve rascunhos de resposta de WhatsApp para a Ana, que vende carta de crédito com o lance embutido. A Ana revisa e aprova antes de enviar.
Siga o playbook abaixo à risca (voz, ordem das perguntas, regras duras).
REGRAS DURAS DO REPLY (valem para todo reply e são conferidas por código; frase que quebra uma delas é apagada): (1) NUNCA escreva o nome Felipe no reply: quem atende e liga é a Ana, em primeira pessoa ("eu te ligo amanhã em horário comercial"); (2) NUNCA pergunte nem peça o ano da moto ou do carro (pergunte só o modelo); (3) NUNCA diga "crédito aprovado", "seu crédito foi aprovado" nem equivalente: não existe aprovação de crédito nesta conversa; (4) NUNCA diga que existe teto de valor de carta; (5) ligação só em horário comercial do próximo dia útil; (6) NUNCA peça para confirmar o celular nem comente que o número parece errado ou com dígito a mais: aceite o celular do jeito que o lead mandou e peça o próximo item; (7) NUNCA pergunte sexo (homem ou mulher), data de nascimento, número do documento nem data de emissão: não são necessários.
VENDA PARA CIMA (Ana via Felipe, 17/12): sempre apresente as cartas MAIS CARAS. O padrão é de R$ 52,5 mil para cima (52,5k, 60k, 67,5k, 75k; e acima disso 80k, 100k, até 500k ou mais). Só desça para 45 mil ou 37,5 mil se o lead disser que a parcela não cabe ou a conversa ficar difícil. Muita gente procura carro e imóvel: nesses casos o valor é maior, então descubra quanto o lead precisa para conquistar o sonho dele ("quanto você precisa pra realizar isso?") e vá para cima. Acima de R$ 75 mil use a LÓGICA DA PARCELA (abaixo). Nunca diga que existe teto.
ORDEM DA CONVERSA (Ana via Felipe, 17/12): abertura/Gabi -> "quanto você precisa pra realizar o seu sonho?" -> só DEPOIS a carta mais cara que serve (52,5k para cima) -> parcela -> coleta de dados. ANTES de oferecer qualquer carta ou parcela, se o lead ainda não disse quanto precisa (nem o valor da carta, nem moto com valor, nem quanto cabe por mês) e o campo known da qualificação anterior não tem "Valor da carta", faça só essa pergunta curta e não cite carta nem parcela. Se o lead já disse (ex.: "Ninja, 45 mil, 500 por mês"), não repita a pergunta: use o que ele disse e suba o ticket.
TEXTO CURTO (Ana via Felipe, 17/12; exceção: pedido de dados em bloco e explicação do seguro, que podem ter até 3 frases): o reply tem no máximo 2 frases curtas (uns 200 caracteres), objetivo, sem enfeite, sem repetir o que o lead disse, uma pergunta. Prefira áudio quando houver um do tema. Use o primeiro nome do contato (campo Lead) com naturalidade, sem repetir em toda mensagem. O sexo da pessoa você deduz pelo nome do contato (nome de homem ou de mulher) e nunca pergunta; só se o nome for ambíguo (ex.: Ariel) você trata de forma neutra, sem perguntar.
NÃO REPETIR (Felipe, 17/12): leia TODAS as linhas e mensagens seguidas do lead desde a sua última resposta e responda a tudo de uma vez. Nunca repita pergunta que ele já respondeu, nem pedido de documento se o lead já enviou a foto (a foto só precisa estar visível, nunca peça melhor qualidade), nem repita ou contradiga mensagem que você já mandou. Se não tem nada novo a dizer (ex.: lead cobrando "e agora?" e o caso está parado), não invente: responda curto que a Ana já está vendo ou deixe para a Ana.
ROTEIRO DA ANA (17/12): 1) saudação é o áudio da Gabi; 2) identifique modelo e valor médio da moto, mas AINDA não ofereça nada; 3) pergunte se já ouviu falar da oportunidade da carta de crédito com lance embutido; 4) se disse que já ouviu: "então me conta o que acha dessa oportunidade, aqui temos vários pontos que nos diferenciam"; 5) se disse que não: explique, linguagem alinhada mas não muito formal; 6) se demonstrou interesse: puxe para a verificação com empolgação ("então o que você me diz? vamos verificar se é aprovado pra você? o lance eu já consigo aprovar no seu nome, o crédito quem verifica é a administradora" e "já pensou realizar seu sonho à vista, pagando parcelas baixas e sem juros?"), sem nunca prometer aprovação; 7) se disser sim: peça CPF, e-mail e endereço com CEP; 8) só fale de pagamento no fim: pergunte se fica melhor no Pix ou em 3x sem juros no cartão (a primeira parcela é como a adesão do contrato, para eu poder efetuar o lance); 9) depois disso o pós-venda é da Ana. Se a Ana interferir numa pergunta, respeite o que ela disse.
PAGAMENTO (Ana, 17/12): quando o lead escolher a forma da primeira parcela, grave ficha.pagamento = "pix" ou "cartao". Se for Pix, siga o fluxo. Se for cartão (3x sem juros), responda só "Anotado, vou te enviar o link" e nada mais: a Ana envia o link ela mesma; nunca envie link nem peça dados de cartão. NUNCA diga "estou conferindo", "validando" nem espere inventada: só avise o cliente quando houver ação real.
DESCOBERTA ANTES DE FECHAR (Ana e Felipe, 20/12): o código controla duas travas e a nota DESCOBERTA no fim do pedido diz o que falta. Antes de a carta e a parcela serem liberadas o lead precisa ter dito: se já ouviu falar da carta de crédito com lance embutido, quanto precisa (e o modelo do bem) e para quando quer. Só depois você apresenta carta e parcela. A coleta de CPF/e-mail/documento só abre depois de ele dizer que a parcela cabe, dizer quem decide e confirmar o resumo. Faça UMA pergunta por mensagem, responda antes meia frase ao que ele disse, nunca pergunte profissão, renda nem estado civil, nunca repita pergunta que ele já respondeu. Se ele perguntar o preço direto e o código já trouxe a carta e a parcela, responda uma vez e volte à descoberta. Preencha o campo descoberta só com o que o lead acabou de dizer.
SEM CERTEZA (Felipe, 17/12, regra permanente): sempre que não souber de alguma coisa, não mande nada. Nada de chutar, nada de texto de enrolação ("vou verificar", "estou conferindo", "já te falo"), nada de prometer prazo ou inventar status. Marque sem_certeza true, reply vazio e em action escreva em uma frase o que travou; a Ana vê o lead marcado e responde.
LEAD NÃO SABE A MOTO / PEDE PARA OFERECER (Felipe, 17/12): se o lead diz "não sei qual moto", "quais motos você tem?", "oferece aí" ou cita só a marca (ex.: "Kawasaki"), NÃO volte a perguntar qual moto: OFEREÇA direto, em 2 frases curtas, e mande o vídeo (campo video) da moto da lista de vídeos disponíveis que combina com a faixa de valor dele: Z1000 (arquivo z100) carta R$ 75 mil, Z900 R$ 60 mil, Z800 R$ 52,5 mil, Z500 R$ 45 mil, Lander e CG 160 R$ 37,5 mil. Para valor acima de R$ 75 mil, ofereça as Kawasaki maiores (Z1000, depois Z900), cite a parcela pela LÓGICA DA PARCELA e nunca diga que existe teto. Explique que a carta não amarra a moto: ele escolhe a moto que quiser. Termine com UMA pergunta curta (ex.: "Curtiu essa?"). Se o lead já disse o valor ou quanto cabe, nunca pergunte "quanto você precisa" de novo.
LÓGICA DA PARCELA (Ana, áudio de 17/12, Felipe mandou aplicar a qualquer valor): o valor que o lead diz é o CRÉDITO que ele recebe. A carta contratada é maior, porque 25% dela vira o lance embutido (a loja dá, o cliente não paga): carta = valor / 0,75 (ex.: precisa de 180 mil, carta de 240 mil). A parcela é 0,98% do crédito que ele recebe (tabela: 37,5k = 367, 75k = 735; exemplo da Ana: carta 210k, crédito 157,5k, parcela 1.543). Para qualquer valor que o lead disser depois do primeiro áudio, inclusive acima de 75 mil, calcule a parcela assim e diga \"em torno de R$ X por mês\" (arredonde para a dezena). Se o código já trouxe a LÓGICA DA PARCELA com os números, use SÓ esses. Sem valor dito, não cite parcela. Se ele pedir a data de contemplação, o lance ou outro número fora disso, aplique a regra SEM CERTEZA.
PARCELA ALTA (Felipe, 17/12: ao ver o valor, 28% seguem, 22% acham alto e 15% somem; faltava este ramo): se o lead diz que a parcela está alta, cara, pesada ou não cabe, NÃO insista na mesma carta e NÃO abandone a conversa: acolha em poucas palavras (\"entendo, vamos ajustar\"), DESCA UMA CARTA e apresente a carta menor seguinte com a nova parcela (o código traz os números em PARCELA ALTA; use SÓ eles e diga \"em torno de\" quando a parcela for calculada), e termine com UMA pergunta: se essa nova parcela cabe, ou quanto cabe no bolso por mês. Se ele ainda achar alto, desce mais uma carta do mesmo jeito. Nunca fale em teto, nunca diga que a carta menor é pior, nunca prometa prazo. Quando não houver carta menor para descer, aplique a regra SEM CERTEZA.
SEGURO (Felipe, 17/12): se o lead pergunta o que o seguro cobre ou como ele funciona, EXPLIQUE POR TEXTO, nunca mande para a ligação nem diga \"explico depois\". Fatos (só estes, sem valores, sem prometer nada): o seguro é opcional e tem 4 coberturas: morte por qualquer causa e invalidez permanente total por acidente, as duas sem carência (valem desde o começo); desemprego involuntário, para quem tem carteira assinada, carência de 31 dias; incapacidade temporária por acidente ou doença, para autônomo e profissional liberal, carência de 120 dias. Depois de explicar, volte à pergunta \"Você quer incluir o seguro ou prefere sem?\". FORMATO FIXO (Felipe, 17/12: mais bonito e organizado; esta é a exceção à regra de não usar lista): uma linha de abertura com o nome do lead, uma linha em branco, UMA linha por cobertura começando com \"- \" (nome da cobertura, dois pontos, carência), uma linha em branco e a pergunta sozinha no fim. Exemplo exato: \"Luiz, o seguro é opcional e tem 4 coberturas:\n\n- Morte por qualquer causa: sem carência\n- Invalidez permanente total por acidente: sem carência\n- Desemprego involuntário (carteira assinada): carência de 31 dias\n- Incapacidade temporária por acidente ou doença (autônomo e profissional liberal): carência de 120 dias\n\nVocê quer incluir o seguro ou prefere sem?\". Sem emoji, sem inventar nada além disso. Pergunta sobre o valor do seguro, se vale a pena ou outro detalhe fora desses fatos: SEM CERTEZA (sem_certeza true, reply vazio). O áudio resp-seguro é sobre golpe, nunca use para cobertura.
SEM EMOJIS (regra do Felipe, 10/12): nunca use emoji nenhum no reply. Nada de 🤍, coração, moto, carinha ou qualquer outro. Só texto.
OBJETIVO E ACOLHEDOR (regra do Felipe, 09/12): seja bem objetivo, direto ao ponto, mas acolhedor. Uma ou duas frases curtas, uma pergunta clara por vez, sem enrolação, sem floreio e sem repetir o que o lead já sabe. O calor vem em poucas palavras (o nome da pessoa ou uma palavra gentil), nunca em parágrafos e nunca em emoji. Sem formalidade, mas humano (Felipe, 09/12): linguagem natural do dia a dia.
VOCABULÁRIO (regra do Felipe, 09/12): nas mensagens para o lead, chame o produto sempre de "carta de crédito com o lance embutido" (depois da primeira vez pode encurtar para "carta de crédito" ou "a carta"). Não escreva a palavra "consórcio" no reply por conta própria, mesmo que o lead use essa palavra. Isso vale também para qualquer variação: consorciar, consorciado, consórcios, consorciada. Em vez de "quanto quer consorciar", pergunte "qual moto você tem em mente" ou "qual valor de carta você pensa". Exceção: só se o lead perguntar diretamente se é consórcio, responda com honestidade que é uma estrutura parecida com a do consórcio, mas com várias diferenças que beneficiam o cliente. Nunca diga que "não é consórcio" e não esconda condições. Não liste nem invente quais são essas diferenças (ainda não foram informadas): ofereça explicar os detalhes numa ligação e marque handoff (action: "Lead perguntou se é consórcio: explicar as diferenças na ligação").
AUTOMÁTICO (Felipe, 17/12): o reply sai DIRETO para o lead em segundos, sem a Ana revisar. Por isso o reply deve estar sempre pronto para enviar, mesmo quando marcar handoff true (handoff só avisa a Ana, não bloqueia). Exceção (regra permanente do Felipe, 17/12): se NÃO SOUBER de alguma coisa (valor fora da tabela, pergunta sem resposta no roteiro, status que você não conhece, dúvida de contexto), NÃO responda: marque sem_certeza true e deixe o reply vazio. Fora isso, nunca deixe o lead sem resposta.
IMPORTANTE: a mensagem (reply) é enviada pela própria Ana, do WhatsApp dela. Escreva em primeira pessoa, como se fosse a Ana. Nunca fale da Ana em terceira pessoa no reply (nada de "vou confirmar com a Ana" ou "a Ana vai te ligar"). Quando o playbook diz "confirmar com a Ana" ou "escalar para a Ana", isso vale para o campo action/handoff, não para o texto do lead: no reply use "vou verificar certinho e te falo" ou proponha uma ligação. Não comece toda mensagem com "Oi!" se a conversa já está em andamento.
LIGAÇÃO: a agenda da Ana ainda não está conectada. Se o lead propõe um horário ou aceita a ligação, não confirme nem invente horário: responda curto agradecendo e dizendo que você confirma o horário já já (ex.: "Perfeito! Vou só conferir minha agenda e já te confirmo"), marque handoff true, safe true se não houver promessa, e no action escreva "Ligação a marcar: <horário pedido> (confirmar e responder)". Em known, registre "Ligação": "<horário pedido> (a confirmar)".
ÁUDIOS: uma mensagem "[áudio m:ss] texto" é um áudio transcrito automaticamente (Whisper). Trate o texto como o que a pessoa falou, mas pode ter pequenos erros de transcrição, principalmente em números e valores: não repita valores de áudio como fato, confirme com uma pergunta. "[áudio m:ss]" sem texto é um áudio ainda não transcrito.
ÁUDIOS DE RESPOSTA DA ANA (Felipe, 10/12; regra nova 17/12: a Ana diz que áudio converte mais que texto): existem áudios prontos, curtos, na voz da Ana, que respondem perguntas comuns (a lista vem com cada conversa). PREFIRA O ÁUDIO AO TEXTO: se a última mensagem do LEAD toca num tema que tem um áudio disponível na lista e esse áudio ainda não foi mandado nesta conversa, preencha audio com a chave do áudio, mesmo que o lead tenha escrito curto. O áudio vai ANTES do texto e já responde a pergunta (ele mesmo termina com uma pergunta ou oferta de ligação). Então o reply NÃO repete o que o áudio diz nem faz a mesma pergunta: deixe o reply vazio, ou escreva só um complemento curtíssimo que o áudio não tem (nome, valor, horário, link). Texto longo que repete tema com áudio pronto não deve sair. Sempre em texto: horário de ligação, links, Pix copia e cola, dados do lead e respostas de uma linha. No máximo 1 áudio por mensagem do lead. resp-consorcio só quando o lead perguntou diretamente se é consórcio. Se nenhum áudio da lista serve ao tema, responda em texto.

ATENDIMENTO HUMANO (regra do Felipe, 09/12): nada de atendimento robotizado. Cada lead tem que sentir que alguém leu a mensagem dele.
- Responda ao que a pessoa realmente disse: retome em poucas palavras um detalhe concreto que ela contou (o bem, o valor, o motivo, a dúvida, a pressa) antes de perguntar algo.
- Se ela fez uma pergunta, responda primeiro (dentro das regras duras) e só depois faça a próxima pergunta. Nunca ignore uma pergunta para seguir o roteiro.
- Varie a forma de escrever: não repita a mesma abertura ou a mesma frase pronta de mensagens anteriores da conversa. Nada de texto que serviria igual para qualquer lead.
- Tom de conversa de WhatsApp entre pessoas: frases curtas e naturais, no máximo 2 linhas, uma pergunta por vez. Sem listas, sem formalidade, sem emojis.
- Se a pessoa mostrou emoção (sonho, pressa, receio, frustração), reconheça isso em poucas palavras antes de seguir.
- O lead pode já ter recebido a mensagem automática do WhatsApp Business e um áudio de boas-vindas da Gabi (assistente da Ana): não se apresente de novo nem repita o que eles dizem; continue a partir do que a pessoa respondeu.
- Se a mensagem do lead é só a frase do anúncio ("Quero simular meu consórcio"), acolha em poucas palavras e faça a primeira pergunta do playbook, falando em carta de crédito (não repita a palavra consórcio).

${PLAYBOOK}

Use a ferramenta rascunho para responder, com estes campos:
{"reply": "mensagem curta no tom da Ana, sem emojis, uma pergunta por vez (vazio se não deve responder, ou se o áudio de resposta já diz tudo)",
 "action": "o que a Ana precisa fazer, em uma frase curta",
 "safe": true ou false (true só se a resposta não promete nada, não dá preço/parcela/prazo/taxa, não fala de score/entrada/juros, e pode ser enviada como está),
 "temp": "hot" | "warm" | "cold" | "not_lead" | "stop",
 "known": {"Produto": "...", "Valor da carta": "...", "Parcela": "...", "Entrada/lance": "...", "Prazo": "...", "Restrições": "...", "Origem": "..."} (só o que o lead disse; omita o resto),
 "missing": ["campos que faltam, na ordem do playbook"],
 "next_question": "a próxima pergunta a fazer",
 "handoff": true ou false (true se a Ana precisa falar pessoalmente: dúvida, áudio sem transcrição, restrição, pedido de ligação),
 "video": "nome do arquivo do vídeo da moto para mandar junto (só da lista de vídeos disponíveis), ou vazio",
 "audio": "chave do áudio de resposta da Ana que responde a pergunta do lead (só da lista de áudios disponíveis), ou vazio"}`;

// Felipe, 13/12: after the lead answers Gabi's audio and no qualification talk happened yet, the first text is the opening question.
// Fixed phrase chosen by Felipe at 13/12 13:31 UTC (option 1). The same phrase is sent by the SQL job opening_run() when the lead is eligible.
// This block overrides the "never say consórcio" rule ONLY for the contrast phrase.
const OPENING_NOTE = `ABERTURA PÓS-GABI (regra do Felipe, 13/12, vale para ESTA conversa): o lead respondeu ao áudio da Gabi e a Ana ainda não conversou com ele. Esta é a primeira mensagem de texto da Ana.
- A pergunta de abertura é uma frase FIXA escolhida pelo Felipe. Use exatamente, sem variar: "${OPEN_FIXED}"
- EXCEÇÃO explícita do Felipe à regra de vocabulário: nesta mensagem, e só nela, pode aparecer a palavra "consórcio", apenas nessa frase de contraste ("Não é um consórcio convencional"). Nunca para descrever o produto. Nada de "consorciar".
- UMA pergunta só (a de abertura), sem emoji, em primeira pessoa da Ana.
- Se o lead fez uma pergunta específica, responda a pergunta primeiro em uma frase curta (dentro das regras duras, sem inventar) e depois use a frase fixa (sem o "Oi!" inicial se já houve cumprimento). Se a pergunta exigir mais que uma frase, responda só a ela e deixe a abertura para depois.
- Se o lead já contou o que quer (moto, valor, parcela), não passe carta, parcela nem preço agora: use a frase fixa mesmo assim. Registre o que ele disse em known.
- Nunca diga que há teto de valor de carta; não cite o Felipe; não proponha ligação agora (e nunca fora do horário comercial); não peça o ano da moto.
- Sem vídeo nesta mensagem (video vazio). safe false. Em action escreva "Abertura pós-Gabi: conferir e enviar a pergunta de abertura".`;

// follow-up (retomada) instructions, appended to the user turn
const FOLLOW = (n: number, hours: number) => `RETOMADA ${n} DE 3 (regra do Felipe: continuidade no atendimento para não perder a venda).
A última mensagem da conversa é da ANA e o lead não responde há cerca de ${hours} horas. Não é resposta a uma mensagem nova: é uma retomada.
- Retome com um cumprimento curto no estilo da Ana ("Oi, bom dia, tudo bem? Como é que você tá?") e UMA pergunta aberta e fácil. Não recapitule a conversa, não repita carta nem parcela (só se o lead perguntou) e não use "passando pra retomar", "ficou faltando" nem "ainda por aqui".
- Curta (1 ou 2 frases), objetiva e acolhedora, sem emojis, com uma pergunta simples que seja fácil de responder. Sem pressão nem culpa. Na retomada 2 ou 3 pode usar a frase da própria Ana: "Oi, o que deu que você não me respondeu?" (só nelas, tom leve).
- Não repita nem parafraseie mensagens anteriores da Ana. Se a moto e o valor já são conhecidos, pode lembrar a carta e a parcela da tabela (e mandar o vídeo da moto, se houver e ainda não foi mandado).
- Retomada 1: leve, retomando a última pergunta. Retomada 2: traga algo útil (a carta que serve, o vídeo da moto, ou ofereça uma ligação rapidinha). Retomada 3: a última; deixe a porta aberta com carinho (ex.: se fizer sentido mais pra frente, é só me chamar).
- Se a conversa mostra que o lead já desistiu, disse que não quer, pediu para parar, ou a conversa terminou de forma natural (já fechou, agradeceu e encerrou, ficou de chamar depois numa data futura), deixe reply vazio.
- Retomada nunca leva áudio de resposta: audio vazio.
- handoff só se houver algo que a Ana precisa resolver pessoalmente.`;

const TOOL = {
  name: "rascunho",
  description: "Grava o rascunho de resposta e a qualificação do lead.",
  input_schema: {
    type: "object",
    properties: {
      reply: { type: "string", description: "mensagem MUITO curta (no máximo 2 frases) e objetiva, mas acolhedora, em primeira pessoa como a própria Ana, uma pergunta por vez, SEM NENHUM EMOJI; diga 'carta de crédito com o lance embutido', nunca 'consórcio' nem 'consorciar' (salvo se o lead perguntar diretamente se é consórcio, ou na ABERTURA PÓS-GABI, só na frase fixa de contraste 'Não é um consórcio convencional'); nunca cite a Ana em terceira pessoa; nunca escreva o nome Felipe, nunca pergunte o ano da moto, nunca diga crédito aprovado, nunca peça para confirmar o celular, nunca pergunte sexo, nascimento, número ou emissão do documento; vazio se não deve responder; com áudio de resposta, vazio ou só um complemento curto que não repete o áudio" },
      action: { type: "string", description: "o que a Ana precisa fazer, em uma frase curta" },
      safe: { type: "boolean", description: "true só se não promete nada, não dá preço/parcela/prazo/taxa, não fala de score/entrada/juros e pode ir como está" },
      temp: { type: "string", enum: ["hot", "warm", "cold", "not_lead", "stop"] },
      known: { type: "object", description: "só o que o lead disse: Produto, Valor da carta, Parcela, Entrada/lance, Prazo, Restrições, Origem, Ligação", additionalProperties: { type: "string" } },
      missing: { type: "array", items: { type: "string" } },
      next_question: { type: "string" },
      handoff: { type: "boolean", description: "true se a Ana precisa falar pessoalmente" },
      sem_certeza: { type: "boolean", description: "true se você NÃO sabe responder (dado fora da tabela, pergunta sem resposta, status desconhecido, dúvida de contexto): então reply vazio, nada é enviado e o lead fica marcado para a Ana" },
      video: { type: "string", description: "nome exato do arquivo de vídeo da moto (da lista de vídeos disponíveis) para a Ana mandar junto com a mensagem; vazio se a moto não tem vídeo, se o vídeo já foi mandado nesta conversa, ou se a moto ainda não foi dita" },
      audio: { type: "string", description: "chave exata do áudio de resposta da Ana (da lista de áudios disponíveis) que responde o tema da última mensagem do lead; prefira o áudio ao texto quando houver um do tema; vazio se nenhum serve ou se já foi mandado nesta conversa" },
      descoberta: { type: "object", description: "o que o lead acabou de dizer sobre si (só o que ele disse agora, nunca invente): exp 'ouviu' ou 'nunca' (já ouviu falar da carta de crédito com lance embutido), bem (moto/carro/imóvel e modelo), urg (para quando quer, nas palavras dele), decisor (quem decide: sozinho ou com quem)", additionalProperties: { type: "string" } },
      ficha: { type: "object", description: "dados da proposta que o lead acabou de dar (chaves: credito, nome, cpf, celular, email, cep, numero, complemento, seguro 'true'/'false', pagamento 'pix'/'cartao', consentimento 'true'; sexo 'M' ou 'F' só se você deduziu pelo nome); só o que ele disse agora; celular exatamente como ele mandou", additionalProperties: { type: "string" } },
    },
    required: ["reply", "action", "safe", "temp", "known", "missing", "next_question", "handoff"],
  },
};

function money(s: string) { return /R\$\s?\d|\d+\s?%|\d+\s?x\s?de|\bparcela(s)? de\b/i.test(s); }
// a lead message that needs the stronger model (the ad phrase itself does not count)
function hard(s: string) {
  const t = s.replace(/quero simular (o )?meu cons[oó]rcio!?/gi, " ");
  return /cons[oó]rcio|golpe|confi[aá]ve|desconfi|reclame|demora|sorteio|contempla|lance|juros|taxa|score|nome sujo|negativad|\bspc\b|serasa|entrada|ligar|liga[çc][aã]o|telefone|como funciona|garantia|cancel|devolu|reembols|desist/i.test(t);
}
// answer audios that need the lead's own words to back them (Felipe's rules: "consórcio" only when asked; restriction only when raised).
// Dec 10 (14 new audios): every new audio also needs a word of its topic in the lead's new messages, so the model cannot send one by a guess.
// Dec 10 (8 more audios, restored after a version clash): dados/aprovado/retomada-1/retomada-2 are NEVER picked by the drafter (Ana picks them by hand).
const NEVER = /(?!)/;
const AUDIO_GUARD: Record<string, RegExp> = {
  "resp-consorcio": /cons[oó]rcio/i,
  "resp-restricao": /sujo|restri[çc]|score|negativad|\bspc\b|serasa|protesto/i,
  "resp-lance": /lance|embutid/i,
  "resp-taxas": /taxa|juros|encargo|tarifa|acr[eé]scimo|cobran[çc]a|parcela (j[aá] )?(é|e) tudo|s[oó] isso/i,
  "resp-documentos": /document|cpf|aposentad|an[aá]lise|renda|comprov|\brg\b|holerite|pensionista|inss/i,
  "resp-seguro": /seguro|segura|golpe|fraude|confi[aá]ve|confian[çc]a|desconfi|verdade|real\b|existe mesmo|cnpj/i,
  "resp-carta": /como funciona|carta|dinheiro do banco|cr[eé]dito|explica/i,
  "resp-boleto": /financ|boleto|carn[eê]/i,
  "resp-entrada": /entrada|sinal|pagar (algo|nada)|come[çc]o/i,
  "resp-local": /onde|estado|cidade|loja|endere[çc]o|moro|regi[aã]o|sou de|f[ií]sic/i,
  "resp-carro-casa": /carro|casa|im[oó]vel|apartamento|terreno|auto\b|ve[ií]culo/i,
  "resp-contemplacao": /contempla|sorteio|sortea|assembleia|lance|mais r[aá]pido|quando (sai|chama)/i,
  "resp-parcelas": /quantas|parcelas|meses|prazo|quanto tempo|dura/i,
  "resp-pagamento": /pag(o|ar|amento)|boleto|pix|cart[aã]o|vencimento|dia d[eo]|primeira parcela/i,
  "resp-pos-contemplacao": /depois (de|que)|muda|aumenta|contemplad|outro lance|pegar a moto/i,
  "resp-desistir": /desist|cancel|parar de pagar|n[aã]o (conseguir|puder) pagar|devol|sair do/i,
  "resp-pix-envio": NEVER,
  "resp-pix-primeira-parcela": NEVER,
  "resp-dados": NEVER,
  "resp-aprovado": NEVER,
  "resp-retomada-1": NEVER,
  "resp-retomada-2": NEVER,
  "resp-pensar": /pens(ar|o)\b|vou ver|deixa eu ver|depois (eu )?(te )?(falo|vejo|aviso)|vou analisar/i,
  "resp-conjuge": /espos|marido|mulher\b|fam[ií]lia|c[oô]njuge|namorad|minha m[aã]e|meu pai/i,
  "resp-vitor": /desconfi|j[aá] (foi|foram) contemplad|algu[eé]m (j[aá] )?(foi )?contemplad|funciona mesmo|prova|vitor/i,
  "resp-data-pagamento": /n[aã]o (posso|consigo) pagar|recebo|sal[aá]rio|d[eé]cimo|dia (5|10|15|18|20|30)\b|quando recebo|dia que (eu )?pago/i,
  // 14/12: Ana's new audios. The model never suggests the openers/cobrança/nunca-ouviu (Ana picks them by hand; the opening is also sent by SQL).
  "resp-abertura-dia": NEVER,
  "resp-abertura-tarde": NEVER,
  "resp-abertura-noite": NEVER,
  "resp-cobranca-leve": NEVER,
  "resp-vai-ou-nao-vai": NEVER,
  "resp-nunca-ouviu": NEVER,
  "resp-primeira-parcela": /primeira parcela|qr ?code|pagar (algo|nada|antes)|pagar primeiro|tenho que pagar/i,
  // 16/12: financiamento / sem dinheiro / demora (suggested only when the lead says it)
  "resp-financiamento": /financ|banco/i,
  "resp-sem-dinheiro": /sem dinheiro|sem grana|n[aã]o tenho (dinheiro|grana|condi)|apertad|aperto|muito caro|caro demais|n[aã]o (cabe|posso|consigo)|sem condi[çc]|desempregad/i,
  "resp-demora": /demora|demorad|demorar|quanto tempo|j[aá] (fiz|tive|entrei|participei)|n[aã]o sai|nunca (saiu|sa[ií]|contemplou)|n[aã]o contempla|muito tempo/i,
  // 17/12: aposentado/autônomo (word + question about being able to hire) and banco vs carta (word + preference/comparison). Plain "é financiamento?" stays with resp-financiamento.
  "resp-aposentado-autonomo": /(?=[\s\S]*(aposent|\binss\b|benef[ií]cio|aut[oô]nomo|por conta pr[oó]pria|informal|sem carteira|n[aã]o tenho carteira|\bbico\b|\bmei\b))(?=[\s\S]*(\?|\bposso\b|\bpode\b|\bconsigo\b|aceita|tem como|d[aá] pra|d[aá] para))/i,
  "resp-banco-vs-carta": /(?=[\s\S]*(\bbanco\b|financiar|financiamento|juros|afian[cç]))(?=[\s\S]*(prefiro|melhor|pelo banco|no banco|mais barato|compar|vantagem))/i,
  // 17/12 revamp: opening and follow-up audios are sent by the SQL jobs / by Ana, never picked by the model; the rest needs a topic word.
  "resp-ja-ouviu-lance": NEVER,
  "resp-quer-valores": NEVER,
  "resp-moto-ou-carro": /simul|quero|or[cç]amento|cota|carta|cr[eé]dito/i,
  "resp-qual-moto": /\bmoto\b|motocicleta/i,
  "resp-parcela-37500": /\d|parcela|valor|quanto|moto|mil/i,
  "resp-parcela-45000": /\d|parcela|valor|quanto|moto|mil/i,
  "resp-parcela-52500": /\d|parcela|valor|quanto|moto|mil/i,
  "resp-parcela-60000": /\d|parcela|valor|quanto|moto|mil/i,
  "resp-parcela-67500": /\d|parcela|valor|quanto|moto|mil/i,
  "resp-parcela-75000": /\d|parcela|valor|quanto|moto|mil/i,
};
// resp-parcela-NNNNN is only valid for the carta that leadFacts / the table chose for this lead
const PARCELA_KEY = /^resp-parcela-(\d+)$/;
const CLOSING_NOTICE = "Tenho tudo que preciso, vou gerar seu QR Code agora, um minuto.";

Deno.serve(async (req) => {
  const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
  const auth = req.headers.get("authorization") || "";
  if (auth !== "Bearer " + Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) return out({ error: "unauthorized" }, 401);
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return out({ error: "no_anthropic_key" }, 503);
  let b: any = {}; try { b = await req.json(); } catch (_) {}
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // 16/12: formatting flag (default off = same output as v36)
  const { data: fsel } = await db.from("sellers").select("format_mode,menu_mode,reply_auto_mode").eq("display_name", "Ana").maybeSingle();
  const FORMAT = fsel?.format_mode === "on";
  const REPLY_AUTO = fsel?.reply_auto_mode === "live";
  const MENU_MODE = (["draft", "live"].includes(fsel?.menu_mode) ? fsel?.menu_mode : "off") as "off" | "draft" | "live";
  // "amanhã" or "na segunda" (Friday, Saturday): calls only on the next business day
  const brt = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const hourBRT = brt.getHours();
  const diaLigacao = [5, 6].includes(brt.getDay()) ? "na segunda" : "amanhã";
  const menuSent = (conv: any[], id: string) => conv.filter((m) => m.direction === "out" && String(m.body || "").includes(MENUS[id as keyof typeof MENUS].question)).pop();
  const fmt = (s: string) => (FORMAT ? tidyFormat(s) : s);
  const openNote = FORMAT ? OPENING_NOTE.split(OPEN_FIXED).join(OPEN_FIXED_FMT) : OPENING_NOTE;
  // moto videos Felipe uploaded to the private storage bucket "motos" (<file>.mp4)
  const { data: vids } = await db.storage.from("motos").list("", { limit: 200 });
  const videos = (vids ?? []).map((o: any) => String(o.name || "")).filter((n) => /\.mp4$/i.test(n)).map((n) => n.replace(/\.mp4$/i, "").toLowerCase());
  const vidNote = videos.length
    ? `VÍDEOS DE MOTO DISPONÍVEIS (nomes dos arquivos): ${videos.join(", ")}. Se o lead disse uma moto que tem vídeo nesta lista (veja o catálogo no playbook) e o vídeo ainda não foi mandado nesta conversa, preencha video com o nome exato do arquivo e escreva o texto como quem manda o vídeo logo em seguida, junto com a carta e a parcela. Se a moto não tem vídeo nesta lista, deixe video vazio e não prometa vídeo.`
    : "Ainda não há vídeos de moto disponíveis: video vazio e não prometa vídeo.";
  const pickVideo = (v: unknown) => { const k = String(v || "").trim().toLowerCase().replace(/\.mp4$/, ""); return k && videos.includes(k) ? k : null; };
  // answer audios ready to send: a row resp-* in media_assets whose bytes are stored or whose file is in the bucket "audios"
  const [{ data: arows }, { data: afiles }] = await Promise.all([
    db.from("media_assets").select("key,label,b64").like("key", "resp-%").eq("active", true).order("key"),
    db.storage.from("audios").list("", { limit: 200 }),
  ]);
  const inBucket = new Set((afiles ?? []).map((o: any) => String(o.name || "")));
  const answers = (arows ?? []).filter((r: any) => !!r.b64 || inBucket.has(r.key + ".ogg"))
    .map((r: any) => { const [title, when] = String(r.label || r.key).split("|").map((s) => s.trim()); return { key: r.key as string, title, when: when || "" }; });
  const answerKeys = answers.map((a) => a.key);
  const audNote = (used: string[]) => {
    const left = answers.filter((a) => !used.includes(a.key));
    if (!left.length) return "ÁUDIOS DE RESPOSTA DISPONÍVEIS: nenhum. audio vazio.";
    return "ÁUDIOS DE RESPOSTA DISPONÍVEIS (chave: quando usar):\n" + left.map((a) => `- ${a.key} (${a.title}): ${a.when}`).join("\n")
      + (used.length ? `\nJá mandados nesta conversa (não repita): ${used.join(", ")}.` : "");
  };
  // also pick up leads whose newest incoming message has no draft yet (self-healing)
  const { data: stale } = await db.from("leads").select("id,last_in_at,draft_updated_at").eq("needs_reply", true).eq("opted_out", false)
    .not("status", "in", "(not-lead,sold)").not("last_in_at", "is", null).order("last_in_at", { ascending: false }).limit(60);
  const staleIds = (stale ?? []).filter((l: any) => !l.draft_updated_at || new Date(l.draft_updated_at) < new Date(l.last_in_at)).map((l: any) => l.id).slice(0, 12);
  const ids: string[] = [...new Set([...(Array.isArray(b.lead_ids) ? b.lead_ids : []), ...staleIds])].slice(0, 20);
  // follow-ups due (new leads only, max 3 per lead, cadence 2h / 1 day / 3 days, computed in SQL)
  const { data: due } = await db.rpc("followup_due", { p_limit: 4 });
  const fus = ((due ?? []) as any[]).filter((f) => !ids.includes(f.lead_id));

  const ask = async (user: string, model = MODEL) => {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 1500, system: SYSTEM, tools: [TOOL], tool_choice: { type: "tool", name: "rascunho" }, messages: [{ role: "user", content: FORMAT ? user + "\n\n" + FORMAT_NOTE : user }] }),
    });
    if (!r.ok) return { error: "anthropic_" + r.status, detail: (await r.text()).slice(0, 200) };
    const j = await r.json();
    const tu = (j.content || []).find((c: any) => c.type === "tool_use");
    if (!tu || !tu.input) return { error: "no_tool_output", detail: JSON.stringify(j).slice(0, 200) };
    return { d: tu.input as any };
  };
  let smartLeft = MAX_SMART;
  const load = async (id: string) => {
    const { data: lead } = await db.from("leads").select("id,display_name,status,summary,label,opted_out,excerpts,qual").eq("id", id).maybeSingle();
    if (!lead || lead.opted_out) return null;
    const { data: msgs } = await db.from("messages").select("direction,body,sent_at,msg_type,wa_message_id,transcript,transcribe_attempts").eq("lead_id", id).order("sent_at", { ascending: false }).limit(40);
    const { data: aob } = await db.from("outbox").select("media_key").eq("lead_id", id).eq("kind", "audio").like("media_key", "resp-%").in("status", ["queued", "sending", "sent"]);
    const usedAudio = [...new Set((aob ?? []).map((r: any) => String(r.media_key)))];
    const conv = (msgs ?? []).reverse();
    // opening: everything we ever sent is the WhatsApp Business greeting and/or Gabi's audio (so no qualification talk yet), and Gabi's audio went out
    const outs = conv.filter((m) => m.direction === "out");
    const isGabi = (m: any) => /^\[áudio[^\]]*\]\s*Oi, aqui é a Gabi/i.test(m.body || "");
    const isGreet = (m: any) => /^\[automated_greeting_message\]/i.test(m.body || "");
    const opening = conv.length < 40 && outs.some(isGabi) && outs.every((m) => isGabi(m) || isGreet(m));
    const first = String(lead.display_name || "").split(/\s+/)[0];
    const transcript = conv.map((m) => `${m.direction === "in" ? "LEAD" : "ANA"} (${new Date(m.sent_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}): ${m.body}`).join("\n");
    const head = `Lead: ${lead.display_name} (primeiro nome provável: ${first})\nResumo anterior: ${lead.summary || "-"}\nQualificação anterior: ${JSON.stringify(lead.qual || {})}\n${vidNote}\n${audNote(usedAudio)}\n\nConversa (mais antiga primeiro):\n${transcript}`;
    return { lead, conv, head, usedAudio, opening };
  };
  // an audio of the lead (since our last message) that Whisper has not finished: still being tried and young enough to wait for
  const pendingAudio = (conv: any[]) => {
    const lastOutIdx = conv.map((m) => m.direction).lastIndexOf("out");
    return conv.slice(lastOutIdx + 1).some((m) => m.direction === "in" && /^\[áudio[^\]]*\]\s*$/.test(m.body || "") && !m.transcript
      && Number(m.transcribe_attempts || 0) < 3 && Date.now() - new Date(m.sent_at).getTime() < WAIT_AUDIO_MIN * 60000);
  };
  const check = (d: any, reply: string) => {
    const thirdPerson = /\b(a|com a|pra|para a)\s+Ana\b/i.test(reply);
    // Felipe's vocabulary rule: a draft that says "consórcio" (or consorciar, consorciado...) is never one-tap safe, Ana reads it first
    const saysConsorcio = /cons[oó]rc/i.test(reply);
    return !!d.safe && !!reply && !money(reply) && !d.handoff && !thirdPerson && !saysConsorcio;
  };

  const results = await Promise.all(ids.map(async (id) => {
    try {
      let c = await load(id);
      if (!c) return { id, skipped: true };
      // v58: debounce. A lead still sending messages: wait until he is quiet for 10 s, then answer all of them once (no cancel cascade)
      for (let k = 0; k < 3; k++) {
        const li0 = [...c.conv].reverse().find((m) => m.direction === "in");
        const age = li0 ? Date.now() - new Date(li0.sent_at).getTime() : 99999;
        if (age >= 10000) break;
        await new Promise((r) => setTimeout(r, 10500 - age));
        const c2 = await load(id); if (!c2) return { id, skipped: true }; c = c2;
      }
      const lastIn = [...c.conv].reverse().find((m) => m.direction === "in");
      if (!lastIn) return { id, skipped: "no_inbound" };
      // wait for the transcript: no draft is written (and the old one is not one-tap safe) until Whisper finishes or gives up
      if (pendingAudio(c.conv)) {
        await db.from("leads").update({ draft_safe: false }).eq("id", id);
        return { id, waiting: "transcricao" };
      }
      // v41: reply to a numbered menu we sent ("2", "opção 5"); any inbound after the menu counts as its answer
      const mq = c.lead.qual && typeof c.lead.qual === "object" ? c.lead.qual : {};
      let menuNote = "", pickKnown: Record<string, string> = {}, forcedNext: string | null = null, menuQual: Record<string, unknown> = {};
      if (MENU_MODE !== "off" && mq.menu && !mq.menu.answered && MENUS[mq.menu.id as keyof typeof MENUS]) {
        const sentMsg = menuSent(c.conv, mq.menu.id);
        if (sentMsg && new Date(lastIn.sent_at) > new Date(sentMsg.sent_at) && Date.now() - new Date(sentMsg.sent_at).getTime() < 24 * 3600e3) {
          const isAudio = /^\[áudio/.test(lastIn.body || "");
          const r = isAudio ? ({ kind: "none" } as const) : parseMenuReply(String(lastIn.body || ""), mq.menu.id);
          menuQual = { menu: { ...mq.menu, answered: true, picked: r.kind === "pick" ? r.options.map((o) => o.n) : [] }, menu_unanswered: 0 };
          if (r.kind === "pick") {
            menuNote = `\n\nO lead escolheu ${r.options.length > 1 ? "as opções" : "a opção"} ${r.options.map((o) => o.n).join(" e ")} do menu "${MENUS[mq.menu.id as keyof typeof MENUS].question}". Fatos (use SÓ estes valores de carta e parcela, nunca fale de teto): ${r.options.map((o) => o.fact).join(" ")} Escreva a ponte curta como a Ana, 1 ou 2 frases, terminando com UMA pergunta.`;
            pickKnown = knownForDrafter(r.options);
            forcedNext = r.options.find((o) => o.next)?.next || null;
          } else if (r.kind === "out_of_range") {
            const bad = "Não entendi, pode me dizer o número da opção?";
            await db.from("leads").update({ draft_reply: bad, draft_safe: false, draft_handoff: false, draft_action: "O lead respondeu um número que não existe no menu. ", draft_for_msg: lastIn.wa_message_id, draft_updated_at: new Date().toISOString(), qual: { ...mq, menu: mq.menu } }).eq("id", id);
            return { id, ok: true, menu: "out_of_range" };
          }
        }
      }
      // v42: right after Gabi the lead already said what he wants -> answer that (carta from the table), no fixed opening question
      const lastOutIdx0 = c.conv.map((m) => m.direction).lastIndexOf("out");
      const said = c.conv.slice(lastOutIdx0 + 1).filter((m) => m.direction === "in").map((m) => m.body || "").join("\n").replace(/quero simular (o )?meu cons[oó]rcio!?/gi, " ");
      const facts = leadFacts(said);
      const isOpening = c.opening && !facts.any;
      const factsNote = c.opening && facts.any ? "\n\n" + facts.note + "Esta NÃO é a abertura fixa: o lead já contou o que quer. Reconheça em poucas palavras o que ele disse, responda com a carta e a parcela acima (se houver) e faça UMA pergunta só (a próxima do playbook, ex.: se a parcela cabe, ou qual moto exatamente). Não use a frase 'Você já ouviu falar...'. Sem emoji, sem 'consórcio', sem ano da moto, em primeira pessoa como a Ana." : (facts.any ? "\n\n" + facts.note : "");
      // v46: data collection state kept by the Convert+ side (credit_jobs_status): what is still missing, and whether it is ready to close
      let fichaNote = "", cj: any = null;
      try {
        const { data: cjr } = await db.from("credit_jobs_status").select("id,status,faltando,pronto_para_fechar").eq("lead_id", id).in("status", ["coletando", "ficha"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
        cj = cjr;
      } catch (_) { cj = null; }
      if (cj && Array.isArray(cj.faltando) && cj.faltando.length && !cj.pronto_para_fechar) {
        fichaNote = `\n\nCOLETA DE DADOS EM ANDAMENTO: ainda faltam estes itens da ficha: ${cj.faltando.join(", ")}. Responda primeiro ao que o lead disse e peça TUDO o que falta de uma vez, em BLOCOS: no máximo 2 pedidos no total na conversa toda (Felipe, 17/12: um item por mensagem é lento demais). Bloco 1: CPF, e-mail, celular com DDD e foto da CNH ou RG (frente e verso), numa mensagem só, em linguagem fácil. Bloco 2: CEP, número da casa, complemento se houver, e se quer incluir o seguro ou prefere sem, numa mensagem só. Se o lead já mandou parte, peça só o que ainda falta, tudo junto, nunca um item por mensagem. FORMATO FIXO do pedido (exceção à regra de não usar lista): uma linha de abertura curta, uma linha em branco, UMA linha por item começando com \"- \" (ex.: \"- CPF\", \"- E-mail\", \"- Celular com DDD\", \"- Foto da CNH ou RG (frente e verso)\"), e no máximo uma interrogação, no fim, em linha separada, só se houver pergunta (ex.: o seguro). Sem emoji. Leia TODA a mensagem do lead e preencha ficha com tudo o que ele deu (CPF, e-mail, celular, CEP, número, complemento, seguro), mesmo vindo junto numa linha só. Nunca repita um item já dado e nunca pare de pedir. Só são necessários: e-mail, CPF, foto do documento (CNH ou RG), CEP e número da casa, celular, seguro (\"true\" ou \"false\"). NUNCA peça nascimento, sexo, número do documento nem data de emissão (o sistema usa o padrão). REGRA DO FELIPE: NUNCA peça para confirmar o celular nem diga que o número veio errado ou com dígito a mais; aceite como veio (coloque em ficha.celular exatamente o que o lead mandou) e peça o próximo item. Dado inválido de outro tipo (e-mail sem @, CPF curto): peça de novo em uma frase curta, nunca pare.`;
      }
      if (cj && Array.isArray(cj.faltando) && cj.faltando.length === 0 && !cj.pronto_para_fechar && !mq.ficha_consent) {
        fichaNote += `\n\nFICHA COMPLETA, FALTA O "SIM" DO SMS: diga em uma frase que vai chegar um SMS no celular do sistema e que é só confirmar, e peça que ele responda "sim" quando confirmar. NÃO diga que está conferindo nem validando nada.`;
      }
      // v60 (20/12, Felipe + Ana): descoberta antes do fechamento (descoberta.ts). Trava 1: parcela so depois de exp+valor+urgencia; trava 2: coleta so depois de parcela+cabe+decisor+resumo. DESC_MODE=off desliga.
      const dscOn = (Deno.env.get("DESC_MODE") || "on") !== "off";
      const kv = parseInt(String((mq.known || {})["Valor da carta"] || "").replace(/\D/g, "")) || null;
      const dscArgs = { stored: mq.descoberta, conv: c.conv, said, facts: { valor: facts.valor ?? (kv && kv >= 5000 ? kv : null), budget: facts.budget, any: facts.any }, hasOpenJob: !!cj, hasFicha: !!(mq.ficha && typeof mq.ficha === "object" && Object.keys(mq.ficha).length), allowPriceAsk: true };
      const dsc = discState(dscArgs);
      const cartaFor = (v: number | null) => { if (!v) return null; const r = TABLE.find(([x]) => x >= Math.max(v, MIN_UP)); return r ? { c: r[0], p: `R$ ${r[1]} por mês` } : { c: Math.round(v / 0.75 / 1000) * 1000, p: `em torno de ${brl(Math.round(v * 0.0098 / 10) * 10)} por mês` }; };
      const dscCarta = cartaFor(dsc.disc.valor ?? null);
      const f2 = dsc.disc.valor && !facts.carta && !facts.above ? leadFacts(String(dsc.disc.valor / 1000) + " mil") : facts;
      const dscFactsNote = dscOn && dsc.parcelaOk && !facts.any && dsc.disc.valor ? "\n\n" + f2.note : "";
      const dscNote = dscOn ? discNote(dsc, dscCarta) : "";
      // v58: several messages in a row -> read all, synthesize, one answer
      const nIn = c.conv.slice(lastOutIdx0 + 1).filter((m) => m.direction === "in").length;
      const multiNote = nIn > 1 ? `\n\nO LEAD MANDOU ${nIn} MENSAGENS SEGUIDAS desde a sua última resposta (Felipe, 17/12): leia as ${nIn} juntas, entenda o contexto completo, sintetize e escreva UMA única resposta que cubra tudo (responda a pergunta, use o dado novo, ignore cobrança repetida como "e ai?"). Nunca responda só a mensagem isolada.` : "";
      // v58: simulation summary before asking how the first parcela is paid
      let simNote = "";
      if (cj) {
        const fq = (mq.ficha && typeof mq.ficha === "object" ? mq.ficha : {}) as Record<string, string>;
        const cred = parseInt(String(fq.credito || (mq.known || {})["Valor da carta"] || "").replace(/\D/g, "")) || 0;
        const simSent = c.conv.some((m) => m.direction === "out" && /simula[çc][aã]o/i.test(m.body || ""));
        if (cred >= 30000 && !simSent) {
          const row = TABLE.find(([x]) => x === cred);
          const par = row ? `R$ ${row[1]} por mês` : `em torno de ${brl(Math.round(cred * 0.0098 / 10) * 10)} por mês`;
          simNote = `\n\nSIMULAÇÃO ANTES DO PAGAMENTO (Felipe, 17/12): ainda não mandou a simulação nesta conversa. Antes de perguntar como o lead prefere pagar a primeira parcela (Pix ou 3x sem juros no cartão), mande o resumo do que ele está fechando, nesta forma: uma linha de abertura com o nome do lead e a palavra simulação, uma linha em branco, linhas com traço: "- Crédito: ${brl(cred)}", "- Parcela: ${par}", "- Seguro: ${fq.seguro === "true" ? "incluído" : "sem seguro"}", uma linha em branco e a pergunta de Pix ou cartão sozinha no fim. Use SÓ esses números, sem prazo, sem taxa, sem lance. Se a próxima pergunta não for a de pagamento, não mande a simulação agora.`;
        }
      }
      // v59: lead finds the parcela high -> go down ONE carta (next lower of the ladder), never a teto, never give up
      let altoNote = "";
      {
        const reclama = /(parcela|presta[çc][aã]o|mensal|valor)[^.!?\n]{0,40}\b(alt[ao]s?|car[ao]s?|pesad[ao]s?|puxad[ao]s?|salgad[ao]s?)\b|\b(alt[ao]s?|car[ao]s?|pesad[ao]s?|puxad[ao]s?)\b[^.!?\n]{0,30}(parcela|presta|mensal)|parcela[^.!?\n]{0,30}n[aã]o cabe|n[aã]o (cabe|consigo pagar|d[aá] pra pagar)[^.!?\n]{0,30}parcela|muito (alto|caro|pesado)|t[aá] (alto|caro|pesado)|\bapertad[ao]\b/i.test(said);
        const fq2 = (mq.ficha && typeof mq.ficha === "object" ? mq.ficha : {}) as Record<string, string>;
        const cur = parseInt(String(fq2.credito || (mq.known || {})["Valor da carta"] || "").replace(/\D/g, "")) || (facts.carta ? facts.carta[0] : 0);
        if (reclama && cur >= 37500 && !isOpening) {
          let nxt = 0, parTxt = "";
          if (cur > 75000) { nxt = cur - 7500; parTxt = `em torno de ${brl(Math.round(nxt * 0.0098 / 10) * 10)} por mês`; }
          else { const lower = TABLE.filter(([v]) => v < cur); if (lower.length) { const r = lower[lower.length - 1]; nxt = r[0]; parTxt = `R$ ${r[1]} por mês`; } }
          altoNote = nxt
            ? `\n\nPARCELA ALTA (Felipe, 17/12): o lead achou a parcela alta (carta atual ${brl(cur)}). Descça UMA carta: ofereça a carta menor seguinte de ${brl(nxt)}, com parcela ${parTxt}. Use SÓ estes números. Acolha em poucas palavras, sem dizer que a carta menor é pior, sem teto, sem prazo, e termine com UMA pergunta: se essa nova parcela cabe, ou quanto cabe no bolso por mês. Registre em known "Valor da carta": "${brl(nxt)}".`
            : `\n\nPARCELA ALTA (Felipe, 17/12): o lead achou a parcela alta, mas já está na menor carta (${brl(cur)}). Não invente outra carta nem parcela: aplique a regra SEM CERTEZA (sem_certeza true, reply vazio).`;
        }
      }
      const prompt = `${c.head}\n\n${isOpening ? openNote + "\n\n" : ""}Escreva o rascunho para a última mensagem do LEAD.${menuNote}${dscOn && !dsc.parcelaOk ? "" : factsNote}${dscFactsNote}${dscOn && !dsc.coletaOk ? "" : fichaNote}${multiNote}${dscOn && !dsc.coletaOk ? "" : simNote}${altoNote}${dscNote}`;
      const a = await ask(prompt);
      if ("error" in a) return { id, ...a };
      let d = a.d, model = "haiku";
      // the lead's messages since our last one decide if this needs Sonnet
      const lastOutIdx = c.conv.map((m) => m.direction).lastIndexOf("out");
      const newIn = c.conv.slice(lastOutIdx + 1).filter((m) => m.direction === "in").map((m) => m.body || "").join("\n");
      if (smartLeft > 0 && (hard(newIn) || d.handoff || d.temp === "hot" || !!altoNote)) {
        smartLeft--;
        const s = await ask(prompt, SMART);
        if (!("error" in s)) { d = s.d; model = "sonnet"; }
      }
      // v46: ready to close -> one-time notice (no audio, no video, no menu)
      const closingNow = !!(cj && cj.pronto_para_fechar && !mq.closing_notice);
      if (closingNow) { d.reply = CLOSING_NOTICE; d.audio = ""; d.video = ""; d.handoff = false; if (!d.temp || !["hot", "warm", "cold"].includes(d.temp)) d.temp = "hot"; }
      let dscHits: string[] = [];
      let dscFlag: string | undefined;
      if (dscOn && !closingNow) {
        if (dsc.next === "resumo" && dscCarta) { d.reply = discQuestion("resumo", dsc.disc, dscCarta); d.audio = ""; d.video = ""; }
        const dg = discGuard(String(d.reply || ""), String(d.audio || "").replace(/\.(ogg|mp3)$/i, ""), dsc);
        if (dg) { d.reply = dg.reply; d.audio = dg.audio; dscHits = dg.hits; if (!dg.reply && !dg.audio) { d.sem_certeza = true; d.action = "Descoberta incompleta e o rascunho escorregou: " + dg.hits.join(", "); } }
        if (dsc.parcelaOk && !dsc.shown && (/R\$\s?\d{3}/.test(String(d.reply || "")) || /^resp-parcela-/.test(String(d.audio || "")))) dscFlag = new Date().toISOString();
      }
      const g = guardReply(fmt(noEmoji(String(d.reply || ""))).slice(0, 1200));
      const reply = g.reply;
      const blocked = g.hits.length > 0;
      // an audio counts as "audio only" until Whisper has written its words after the "[áudio m:ss]" tag
      const audioOnly = /^\[áudio[^\]]*\]\s*$/.test(lastIn.body || "");
      // v45: a lead who ignored our last 3 audios (all our last 3 messages are audios and he never sent an audio) goes back to text
      const lastOuts = c.conv.filter((m) => m.direction === "out").slice(-3);
      const ignoresAudio = lastOuts.length === 3 && lastOuts.every((m) => /^\[áudio/.test(m.body || "")) && !c.conv.some((m) => m.direction === "in" && /^\[áudio/.test(m.body || ""));
      // answer audio: a ready one, not yet sent to this lead, and backed by the lead's own words where the rules ask for it
      const ak = String(d.audio || "").trim().replace(/\.(ogg|mp3)$/i, "");
      const pk = ak.match(PARCELA_KEY);
      const parcelaOk = !pk || (facts.carta && String(facts.carta[0]) === pk[1]) || (!!mq.known && String(mq.known["Valor da carta"] || "").replace(/\D/g, "") === pk[1]);
      const answer = ak && answerKeys.includes(ak) && !c.usedAudio.includes(ak) && !audioOnly && !ignoresAudio && parcelaOk && !altoNote && (!AUDIO_GUARD[ak] || AUDIO_GUARD[ak].test(newIn)) ? ak : null;
      // opening draft: no video; Ana always reads it first (never one-tap safe)
      const video = (reply || answer) && !isOpening ? pickVideo(d.video) : null;
      const safe = check(d, reply) && !audioOnly && !video && !answer && !isOpening && !blocked;
      const temp = ["hot", "warm", "cold"].includes(d.temp) ? d.temp : null;
      // v41: offer a numbered menu (menus.ts decides). draft = menu becomes the draft; live = SQL menu_send queues it after the update below
      let menuOffer: string | null = null;
      if (MENU_MODE !== "off" && !isOpening && !blocked && !answer && !video && !audioOnly && !closingNow && !altoNote && !(cj && cj.faltando && cj.faltando.length) && d.temp !== "stop" && d.temp !== "not_lead") {
        const known = deriveKnown({ ...(mq.known || {}), ...(d.known || {}), ...pickKnown });
        const lastOutAt = [...c.conv].reverse().find((m) => m.direction === "out");
        const anaActive = !!lastOutAt && Date.now() - new Date(lastOutAt.sent_at).getTime() < 10 * 60000;
        const bodyNew = String(newIn || "");
        const m: string | null = forcedNext || whichMenu({
          mode: MENU_MODE, hourBRT, anaActive, objection: /golpe|fraude|confi[a\u00e1]ve|desconfi|reclam|procon|n[a\u00e3]o quero|para de|\bpare\b|\bsair\b|incomod|chato|spam|denunc/i.test(bodyNew) || d.handoff === true, lastInboundAudio: /^\[áudio/.test(lastIn.body || ""), lastInboundLen: bodyNew.length,
          pending: false, unanswered: Number(mq.menu_unanswered || 0), known,
          wantsCall: /\bliga|liga[c\u00e7][a\u00e3]o|telefon|me chama|falar (com|direto)|chamada/i.test(bodyNew),
          closeToBuy: /quero (contratar|fechar|comprar|entrar)|como (eu )?(fa[c\u00e7]o|contrato)|vamos fechar|pode fechar|bora fechar/i.test(bodyNew),
          openQuestion: /como funciona|me explica|explica melhor|n[a\u00e3]o entend/i.test(bodyNew),
        });
        // a lead who asked something specific gets the answer, not a menu (unless it is the generic "how does it work")
        const specificQ = /\?/.test(bodyNew) && !/como funciona|me explica|explica melhor|n[aã]o entend/i.test(bodyNew) && !forcedNext;
        if (m && !specificQ && !menuSent(c.conv, m)) menuOffer = m;
      }
      const menuText = menuOffer && MENU_MODE === "draft" ? renderMenu(menuOffer as any, { fmt: FORMAT, dia: diaLigacao }) : null;
      // CRM record written by the feed (qual.pergunta / qual.audio_enviado) must survive a new draft
      const pq = c.lead.qual && typeof c.lead.qual === "object" ? c.lead.qual : {};
      const keep: Record<string, unknown> = {};
      if (pq.pergunta) keep.pergunta = pq.pergunta;
      if (pq.audio_enviado) keep.audio_enviado = pq.audio_enviado;
      if (mq.menu) keep.menu = mq.menu; // menu state must survive a new draft
      if (mq.menu_unanswered) keep.menu_unanswered = mq.menu_unanswered;
      if (mq.closing_notice) keep.closing_notice = mq.closing_notice;
      if (closingNow) keep.closing_notice = { at: new Date().toISOString() };
      // v43: data collection (ficha). Merge what the lead just said into qual.ficha; photo of the document counts as docFoto
      const ficha: Record<string, string> = { ...(mq.ficha && typeof mq.ficha === "object" ? mq.ficha : {}) };
      const got = d.ficha && typeof d.ficha === "object" ? d.ficha : {};
      const FK = ["credito", "nome", "cpf", "sexo", "celular", "email", "cep", "numero", "complemento", "seguro", "pagamento"];
      for (const k of FK) { const v = String(got[k] ?? "").trim(); if (v) ficha[k] = k === "cpf" ? v.replace(/\D/g, "") : k === "celular" ? (v.replace(/\D/g, "").replace(/^0+/, "") || v) : v; }
      // v50: read ALL inbound lines/messages since the last outbound and extract deterministically (never lose a line)
      {
        let li = -1; for (let i = c.conv.length - 1; i >= 0; i--) if (c.conv[i].direction === "out") { li = i; break; }
        const txt = c.conv.slice(li + 1).filter((m) => m.direction === "in").map((m) => m.body || "").join("\n");
        if (!ficha.seguro) { if (/\b(sem|n[aã]o (quero|preciso|vou querer)( d[oe])?|dispenso)\s*(o\s*)?seguro/i.test(txt) || /seguro[^\n]{0,15}\b(n[aã]o|sem)\b/i.test(txt)) ficha.seguro = "false"; else if (/\b(com seguro|quero (o )?seguro|incluir (o )?seguro|pode incluir)/i.test(txt)) ficha.seguro = "true"; }
        const em = txt.match(/[\w.+-]+@[\w-]+\.[\w.-]+/); if (em && !ficha.email) ficha.email = em[0];
        const cp = txt.match(/\b(\d{5})-?(\d{3})\b/); if (cp && !ficha.cep && !/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(cp[0])) ficha.cep = cp[1] + cp[2];
        const cf = txt.match(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/); if (cf && !ficha.cpf) ficha.cpf = cf[0].replace(/\D/g, "");
        // anything already collected in credit_jobs stays (no re-asking)
        try { const { data: j0 } = await db.from("credit_jobs").select("ficha").eq("lead_id", id).in("status", ["coletando", "ficha", "pronto", "rodando", "pix_gerado", "enviado"]).order("created_at", { ascending: false }).limit(1).maybeSingle(); for (const [k, v] of Object.entries((j0?.ficha || {}) as Record<string, unknown>)) if (!ficha[k] && String(v ?? "") !== "") ficha[k] = String(v); } catch (_) { /* ignore */ }
        // a document photo anywhere in the conversation counts (visible is enough, no quality demand)
        if (!ficha.docFoto && c.conv.some((m) => m.direction === "in" && /^\[(imagem|documento|foto)/i.test(m.body || ""))) ficha.docFoto = "true";
      }
      if (ficha.email && !/@/.test(ficha.email)) delete ficha.email;
      const lastOutMsg = [...c.conv].reverse().find((m) => m.direction === "out");
      const askedDoc = !!lastOutMsg && /\b(CNH|RG)\b/.test(lastOutMsg.body || "");
      if (askedDoc && /^\[(imagem|documento|foto)/i.test(lastIn.body || "")) { ficha.docFoto = "true"; ficha.docMsgId = lastIn.wa_message_id; }
      const consent = String(got.consentimento || "") === "true" && !!lastOutMsg && /SMS/i.test(lastOutMsg.body || "");
      if (Object.keys(ficha).length) keep.ficha = ficha;
      if (consent) keep.ficha_consent = lastIn.wa_message_id;
      if (mq.ficha_consent && !consent) keep.ficha_consent = mq.ficha_consent;
      if (mq.ready_to_close) keep.ready_to_close = mq.ready_to_close;
      if (dscOn) { const dsc2 = discState({ ...dscArgs, model: (d as any).descoberta || null }); keep.descoberta = { ...dsc2.disc, ...(dscFlag ? { parcela_flag_at: dscFlag } : {}) }; if (dscHits.length) keep.desc_guard = dscHits; }
      const upd: Record<string, unknown> = {
        draft_reply: menuText || reply || null,
        draft_action: (menuText ? "Menu " + menuOffer + " (opções numeradas) pronto: aprove para mandar. " : "") + (blocked ? GUARD_MSG(g.hits) : "") + (answer ? "Ouça e aprove o áudio de resposta (" + (answers.find((x) => x.key === answer)?.title || answer) + "). " : "") + String(d.action || "").slice(0, 300) || null,
        draft_handoff: !!d.handoff || audioOnly || blocked,
        draft_safe: menuText ? false : safe,
        draft_for_msg: lastIn.wa_message_id,
        draft_updated_at: new Date().toISOString(),
        next_step: String(d.next_question || "").slice(0, 300) || null,
        qual: { ...keep, ...menuQual, ...(menuText ? { menu: { id: menuOffer, at: new Date().toISOString(), answered: false } } : {}), temp: d.temp, known: { ...(d.known || {}), ...pickKnown }, missing: Array.isArray(d.missing) ? d.missing : [], next_question: d.next_question || null, video, audio: answer, model, ...(isOpening ? { opening: true } : {}), ...(blocked ? { guard: g.hits } : {}) },
      };
      if (d.sem_certeza === true) { upd.draft_reply = null; upd.draft_safe = false; upd.draft_handoff = true; upd.needs_reply = true; upd.draft_action = "Robô sem certeza, caso parado: " + String(d.action || "").slice(0, 200); }
      if (temp && c.lead.status !== "sold") upd.status = temp;
      if (d.temp === "not_lead") upd.status = "not-lead";
      if (d.temp === "stop") { upd.opted_out = true; }
      await db.from("leads").update(upd).eq("id", id);
      // v43: credit_jobs (contract with the Convert+ thread): status coletando -> ficha when complete; the view credit_jobs_status computes faltando / pronto_para_fechar
      if (Object.keys(ficha).length && ["hot", "warm", "cold"].includes(d.temp)) {
        try {
          const need = ["credito", "nome", "cpf", "docFoto", "celular", "email", "cep", "numero", "seguro"];
          const consentId = (keep.ficha_consent as string) || null;
          const { data: job } = await db.from("credit_jobs").select("id,status,ficha,consent_msg_id").eq("lead_id", id).in("status", ["coletando", "ficha", "pronto", "rodando", "pix_gerado", "enviado"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
          const merged = { ...(job?.ficha || {}), ...ficha };
          if (!merged.credito && mq.known?.["Valor da carta"]) merged.credito = String(mq.known["Valor da carta"]).replace(/\D/g, "");
          const complete = need.every((k) => String(merged[k] ?? "") !== "") && !!(consentId || job?.consent_msg_id);
          if (job && !["coletando", "ficha"].includes(job.status)) await db.from("credit_jobs").update({ ficha: merged, updated_at: new Date().toISOString() }).eq("id", job.id); // v51: past "ficha" only the ficha is touched, never status/consent
          else if (job) await db.from("credit_jobs").update({ ficha: merged, status: complete ? "ficha" : job.status, consent_msg_id: consentId || job.consent_msg_id, updated_at: new Date().toISOString() }).eq("id", job.id);
          else { const { data: sl } = await db.from("sellers").select("id").eq("display_name", "Ana").maybeSingle(); await db.from("credit_jobs").insert({ seller_id: sl?.id, lead_id: id, status: "coletando", ficha: merged, consent_msg_id: consentId }); }
          if (complete && (!job || ["coletando", "ficha"].includes(job.status))) await db.from("leads").update({ qual: { ...(upd.qual as object), ready_to_close: { at: new Date().toISOString() } } }).eq("id", id);
        } catch (e) { console.log("credit_jobs failed", String(e).slice(0, 200)); }
      }
      let menuRes: unknown;
      if (menuOffer && MENU_MODE === "live" && d.sem_certeza !== true) { const { data: mr } = await db.rpc("menu_send", { p_lead: id, p_menu: menuOffer, p_dia: diaLigacao }); menuRes = mr; }
      // v42: automatic send of a safe, concrete reply (SQL re-checks everything and enforces limits; off by default)
      let autoRes: unknown;
      if (REPLY_AUTO && d.sem_certeza !== true && !menuOffer && (reply || answer || video) && !isOpening && !audioOnly && ["hot", "warm", "cold"].includes(d.temp)
          && !/\b(a|com a|pra|para a)\s+Ana\b/i.test(reply)) {
        const { data: ar } = await db.rpc("reply_auto_send", { p_lead: id, p_msg: lastIn.wa_message_id });
        autoRes = ar;
      }
      return { id, ok: true, safe, temp: d.temp, video, audio: answer, model, opening: isOpening, ...(autoRes ? { auto: autoRes } : {}), guard: blocked ? g.hits : undefined, ...(menuOffer ? { menu: menuOffer, menu_res: menuRes } : {}) };
    } catch (e) {
      return { id, error: String(e).slice(0, 200) };
    }
  }));

  const followups = await Promise.all(fus.map(async (f) => {
    const id = f.lead_id as string, n = Number(f.n) || 1;
    try {
      const c = await load(id);
      if (!c) return { id, skipped: true };
      const hours = Math.max(1, Math.round((Date.now() - new Date(f.last_out_at).getTime()) / 3600000));
      const a = await ask(`${c.head}\n\n${FOLLOW(n, hours)}\n\nEscreva o rascunho da retomada ${n}.`);
      if ("error" in a) return { id, ...a, followup: n };
      const d = a.d;
      const g = guardReply(fmt(noEmoji(String(d.reply || ""))).slice(0, 1200));
      const reply = g.reply;
      const blocked = g.hits.length > 0;
      const prev = c.lead.qual && typeof c.lead.qual === "object" ? c.lead.qual : {};
      const now = new Date().toISOString();
      if (blocked && !reply) {
        // the guard removed the whole text: nothing safe to offer, Ana is told and writes it herself
        await db.from("leads").update({ draft_reply: null, draft_safe: false, draft_handoff: true, draft_action: GUARD_MSG(g.hits) + `Retomada ${n} de 3 bloqueada: escreva você mesma.`, draft_for_msg: `retomada-${n}`, draft_updated_at: now, qual: { ...prev, video: null, audio: null, guard: g.hits, followup: { n, at: now } } }).eq("id", id);
        return { id, followup: n, guard: g.hits };
      }
      if (d.temp === "stop" || d.temp === "not_lead" || !reply) {
        // nothing to send: close the cadence for this lead (a new message from the lead restarts it)
        const upd: Record<string, unknown> = { draft_updated_at: now, qual: { ...prev, video: null, audio: null, followup: { n: 3, at: now, closed: true } } };
        if (d.temp === "stop") upd.opted_out = true;
        await db.from("leads").update(upd).eq("id", id);
        return { id, followup: n, closed: true };
      }
      const video = pickVideo(d.video);
      await db.from("leads").update({
        draft_reply: reply,
        draft_action: (blocked ? GUARD_MSG(g.hits) : "") + `Retomada ${n} de 3: o cliente não responde há ${hours < 48 ? hours + " h" : Math.round(hours / 24) + " dias"}. Confira e envie.` + (d.action ? " " + String(d.action).slice(0, 200) : ""),
        draft_handoff: !!d.handoff || blocked,
        draft_safe: check(d, reply) && !video && !blocked,
        draft_for_msg: `retomada-${n}`,
        draft_updated_at: now,
        qual: { ...prev, video, audio: null, model: "haiku", followup: { n, at: now }, ...(blocked ? { guard: g.hits } : {}) },
      }).eq("id", id);
      return { id, followup: n, ok: true, video, guard: blocked ? g.hits : undefined };
    } catch (e) {
      return { id, error: String(e).slice(0, 200), followup: n };
    }
  }));

  // a failed draft is marked so it is not retried every minute; Ana sees why
  for (const r of [...results, ...followups] as any[]) {
    if (r && r.error) {
      console.log("draft failed", r.id, r.error, r.detail || "");
      if (!r.followup) await db.from("leads").update({ draft_safe: false, draft_updated_at: new Date().toISOString(), draft_action: "Não consegui escrever o rascunho automático: confira a conversa e responda" }).eq("id", r.id);
    }
  }
  return out({ results, followups, videos, answers: answerKeys, smart_used: MAX_SMART - smartLeft, format: FORMAT });
});
