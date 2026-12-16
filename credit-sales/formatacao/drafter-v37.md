# lead-drafter v37: formatação (só vale com sellers.format_mode='on')

O fonte do lead-drafter fica no Supabase (não está neste repositório). Mudanças sobre a v36, em `index.ts`. Com a chave desligada nada muda.

## 1. Constante nova (depois de `noEmoji`)

```ts
// Felipe/Ana, 16/12: textos organizados no estilo WhatsApp. Só entra com sellers.format_mode='on'.
const FORMAT_NOTE = `FORMATAÇÃO (vale para o reply desta mensagem):
- Separe as ideias em parágrafos curtos, com UMA linha em branco entre eles (use \\n\\n). Cada parágrafo tem 1 ou 2 frases curtas. No máximo 3 parágrafos. Mensagem de uma frase só continua sendo uma linha, sem forçar parágrafo.
- Ordem natural: (1) reconhece o que a pessoa disse, (2) a informação (carta, parcela), (3) a pergunta, SEMPRE sozinha no último parágrafo.
- Negrito do WhatsApp com asteriscos (*assim*), com moderação: só em (a) valores de carta e parcela (*R$ 60 mil*, *R$ 588*), (b) o nome da moto ou da carta quando você apresenta a opção, (c) a pergunta-chave do último parágrafo. No máximo 2 trechos em negrito por mensagem. Nunca negrito em saudação, em frase inteira, em mensagem curta de 1 frase, nem no nome da pessoa.
- Sem itálico, sem listas com marcadores, sem títulos, sem emoji. O tom continua o da Ana: natural, humano, objetivo.
- Exemplo: "Boa escolha, a Z900 é linda.\\n\\nPra ela a carta de *R$ 60 mil* cobre certinho, com parcela de *R$ 588*.\\n\\nEssa parcela cabe pra você?"`;

// organizes the draft text when the flag is on: tidy blank lines and never more than 2 bold stretches
const tidyFormat = (s: string) => {
  let t = s.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").replace(/\*{2,}/g, "*").trim();
  let n = 0;
  t = t.replace(/\*([^*\n]+)\*/g, (m, x) => (++n <= 2 ? m : x)); // 3rd bold onwards loses the asterisks
  return (t.match(/\*/g) || []).length % 2 ? t.replace(/\*/g, "") : t; // odd count of asterisks: drop them all
};
```

## 2. Ler a chave (no começo do handler, depois de criar `db`)

```ts
const { data: sel } = await db.from("sellers").select("format_mode").eq("display_name", "Ana").maybeSingle();
const FORMAT = sel?.format_mode === "on";
```

## 3. Usar a chave

- Em `ask`, o texto do usuário passa a ser `user + (FORMAT ? "\n\n" + FORMAT_NOTE : "")`.
- Em `reply` (rascunho e retomada): `const reply = (FORMAT ? tidyFormat(noEmoji(String(d.reply || ""))) : noEmoji(String(d.reply || ""))).slice(0, 1200);`
- A regra "Uma ou duas frases curtas... no máximo 2 linhas" do SYSTEM continua; o FORMAT_NOTE só diz como quebrar quando houver mais de uma ideia.
- `OPENING_NOTE`: se `FORMAT`, a frase fixa vira `Oi! Você já ouviu falar da oportunidade da *carta de crédito com o lance embutido*?\n\nNão é um consórcio convencional, e a diferença muda bastante o jogo.` (a mesma do `opening_run`).

`money()` e `check()` seguem iguais: `*R$ 588*` ainda é detectado como valor, então rascunho com valor continua não sendo "seguro" para envio sem a Ana.
