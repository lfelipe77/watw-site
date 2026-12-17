# Menus numerados da Ana

Textos de menu para WhatsApp (sem botão real): o lead responde com o número. Proposta e exemplos: `menus-numerados-proposta.md` (pasta de arquivos do projeto, credit-sales/menus/).

Peças:
- `menus.ts`: textos dos 6 menus, parser da resposta por número, regras de quando oferecer. Fonte única.
- `menus.test.ts`: `bun test` (10 testes: parser, valor em dinheiro nunca vira opção, fatos das cartas, sem emoji/consórcio/teto, regras de oferta).
- `gen-sql.ts`: gera o seed dos textos a partir do `menus.ts` (`bun run gen-sql.ts`).
- `migracao-menus.sql`: chave `sellers.menu_mode`, tabela `menu_templates`, função `menu_send` (envio automático de menu fixo, com as mesmas travas da abertura fixa).
- `drafter-v40.md` e `drafter-v40.diff`: patch do lead-drafter sobre a v39 viva (o fonte dele fica no Supabase).

Chave, tudo desligado por padrão:
- `update sellers set menu_mode='off' where display_name='Ana';` (padrão, desliga na hora)
- `'draft'`: o drafter gera o menu como rascunho para a Ana aprovar
- `'live'`: o menu fixo sai sozinho, na hora, quando a regra manda

Nada disto foi aplicado no Supabase.
