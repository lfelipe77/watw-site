# Descoberta antes do fechamento (lead-drafter v60)

Pedido de Felipe e Ana (20/12): o robô fechava rápido demais. O código do drafter vive no Supabase (edge function `lead-drafter`); esta pasta guarda o módulo, os arquivos v60 e os diffs contra o v59 vivo.

## Regras
- **Trava 1 (parcela):** carta e parcela só vão ao modelo depois de 3 respostas: já ouviu falar da carta, quanto precisa (e o modelo do bem) e para quando quer. Exceção (Felipe, 20/12): se perguntar o preço direto e o valor já é conhecido, responde uma vez.
- **Trava 2 (coleta):** CPF/e-mail/documento só depois de parcela mostrada, "cabe", quem decide e resumo confirmado ("Então ..., carta de X, parcela Y, certo?").
- Uma pergunta por mensagem, sem profissão, renda ou estado civil. Leads com coleta já aberta (credit_jobs/ficha) seguem como estão.
- Estado em `qual.descoberta`; escorregões do modelo viram a pergunta fixa (`qual.desc_guard`); sem pergunta segura = "sem certeza" e Ana avisada.
- Lojas: "temos loja em todos os estados, atendemos o Brasil todo" (ana.ts e playbook.ts).

## Deploy (só com OK do Felipe; robô segue desligado)
`get_edge_function` imediatamente antes; subir `descoberta.ts` como novo arquivo, trocar `index.ts`, `ana.ts`, `playbook.ts` pelos `*.v60.ts` (ou aplicar os diffs sobre a versão viva). Rollback: v59. Desligar sem redeploy: secret `DESC_MODE=off`.

## Teste
`node --experimental-strip-types descoberta.test.ts` (11 casos de estado e trava). Não testado contra o modelo real.
