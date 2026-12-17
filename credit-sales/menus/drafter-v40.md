# lead-drafter v40: menus numerados (só vale com sellers.menu_mode <> 'off')

O fonte do lead-drafter fica no Supabase. A v40 é a v39 viva (trava `guardReply` e formatação v37/v38 preservadas) mais os menus. O diff exato está em `drafter-v40.diff`; a v39 vira o rollback. Copiar `menus.ts` para a edge function (mesma pasta do `index.ts`).

Mudanças no `index.ts`:
- Lê `sellers.menu_mode` junto com `format_mode`. `off` (padrão) deixa tudo igual à v39.
- Resposta a um menu: se `qual.menu` está pendente, o menu realmente saiu (há mensagem nossa com a pergunta do menu) e o lead respondeu depois, o `parseMenuReply` lê o número. Opção válida vira fatos no prompt (o modelo só escreve a ponte curta, valores de carta e parcela vêm da tabela), `qual.known` recebe Produto/Valor da carta/Parcela e a opção pode forçar o próximo menu (moto leva ao menu B, carro e casa ao C, "mais que isso" ao E). Número fora da lista gera o rascunho "Não entendi, pode me dizer o número da opção?". Qualquer resposta do lead, mesmo texto livre ou áudio, marca o menu como respondido.
- Oferta: `whichMenu` decide (não oferece em abertura, áudio de resposta, vídeo, objeção, áudio do lead, texto longo, Ana atendendo, pergunta específica do lead, menu já enviado antes). Em `draft` o menu vira o rascunho (nunca "seguro", a Ana aprova). Em `live` o drafter chama `menu_send` (SQL) depois de gravar o rascunho; se o SQL recusar (horário, Ana ativa, limite), fica o rascunho normal.
- `qual.menu` e `qual.menu_unanswered` sobrevivem a um rascunho novo.

Regras que continuam: sem emoji, sem "consórcio", sem teto de carta, acima de 75k não citar parcela, nunca perguntar o ano da moto, nunca citar o Felipe. A ponte depois de escolher a moto continua sendo rascunho para a Ana, mesmo em `live` (só o menu fixo sai sozinho).

Antes de deployar: `get_edge_function` de novo, porque a versão viva pode ter mudado; reaplicar o diff sobre ela.
