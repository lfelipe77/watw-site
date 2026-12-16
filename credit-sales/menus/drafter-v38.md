# lead-drafter v38: menus numerados (só vale com sellers.menu_mode <> 'off')

O fonte do lead-drafter fica no Supabase. Mudanças sobre a v36/v37, em `index.ts`. Com `menu_mode='off'` nada muda. Copiar `menus.ts` para a edge function (mesma pasta).

## 1. Ler a chave e o estado (começo do handler, perto do `format_mode`)

```ts
import { MENUS, renderMenu, parseMenuReply, whichMenu } from "./menus.ts";
const { data: sel } = await db.from("sellers").select("format_mode,menu_mode").eq("display_name", "Ana").maybeSingle();
const FORMAT = sel?.format_mode === "on";
const MENU_MODE = (sel?.menu_mode || "off") as "off" | "draft" | "live";
```

## 2. Resposta do lead a um menu pendente (ANTES de chamar o modelo)

Por lead, se `lead.qual.menu` existe, `answered` é falso, `at` tem menos de 24 h e a última mensagem do lead é a primeira depois do menu:

```ts
const pend = lead.qual?.menu;
if (MENU_MODE !== "off" && pend && !pend.answered && Date.now() - Date.parse(pend.at) < 24 * 3600e3) {
  const r = parseMenuReply(lastInboundText, pend.id);
  if (r.kind === "pick") {
    // fatos que o modelo recebe no prompt (o modelo só redige a ponte; carta/parcela vêm daqui)
    pickFacts = r.options.map((o) => o.fact).join(" ");
    qual.known = { ...qual.known, ...Object.assign({}, ...r.options.map((o) => o.known || {})) };
    qual.menu = { ...pend, answered: true, picked: r.options.map((o) => o.n) };
    qual.menu_unanswered = 0;
    // mídia: opção com audio -> usar media_assets (resp-*), com video -> bucket "motos"; next -> oferecer o próximo menu depois da ponte
  } else if (r.kind === "out_of_range") {
    reply = "Não entendi, pode me dizer o número da opção?"; // uma linha, sem reenviar o menu inteiro
  } // "none": texto livre, o menu expira, conversa segue normal; NUNCA tratar "2" como opção sem menu pendente
}
```

Prompt, quando houver `pickFacts`: `O lead escolheu uma opção de menu. Fatos: ${pickFacts} Escreva a ponte curta como a Ana, 1 ou 2 frases, termine com uma pergunta. Use só estes valores de carta e parcela.`

## 3. Oferecer um menu

Depois de montar o contexto, antes do modelo:

```ts
const m = whichMenu({ mode: MENU_MODE, hourBRT, anaActive, objection, lastInboundAudio, lastInboundLen, pending: !!(pend && !pend.answered), unanswered: qual.menu_unanswered || 0, known, wantsCall, closeToBuy, openQuestion });
if (m) {
  const text = renderMenu(m, { fmt: FORMAT, dia: nextBusinessDayLabel() }); // "amanhã" ou "na segunda"
  if (MENU_MODE === "draft") { draft_reply = text; draft_safe = false; draft_action = "menu:" + m; qual.menu = { id: m, at: new Date().toISOString(), answered: false }; qual.menu_unanswered = (qual.menu_unanswered || 0) + 1; }
  if (MENU_MODE === "live") { await db.rpc("menu_send", { p_lead: lead.id, p_menu: m, p_dia: nextBusinessDayLabel() }); } // as travas ficam no SQL
}
```

`wantsCall`, `closeToBuy`, `openQuestion` e `objection` saem do que o drafter já calcula (palavras de ligação, "quero/como faço", perguntas abertas, palavras de desconfiança e stop). `nextBusinessDayLabel()`: sexta depois do expediente, sábado e domingo viram "na segunda"; senão "amanhã".

## 4. Regras que continuam

Sem emoji, sem "consórcio", sem teto de carta, acima de 75k não citar parcela, nunca perguntar ano da moto, nunca citar o Felipe, ligação só em horário comercial do próximo dia útil. Um menu por mensagem, no máximo 2 sem resposta por lead. A abertura fixa do lance embutido continua igual e vem antes do Menu A.
