# Piloto e estável (Fase 0, 12/12/2026)

Toda novidade vai primeiro para o anel **piloto** (a Ana sempre, mais 1 ou 2) e só depois para **todos**.

- `sellers.ring`: `piloto` ou `estavel` (novos vendedores entram como `estavel`).
- `feature_flags.state` de cada recurso: `off` (ninguém), `piloto` (só o anel piloto) ou `todos`.
- Promover para todos: `update feature_flags set state='todos', updated_at=now() where key='<chave>';`
- Voltar atrás: o mesmo com `'piloto'` ou `'off'`. Não precisa de deploy.
- Nas páginas: `/credit-sales/topo.js` carrega a função `credit-sales-config` e expõe
  `window.CS.on('<chave>')`, `window.CS.seller` e o evento `cs:config`. Se a função falhar,
  nenhuma chave fica ligada e a página funciona como antes.
- Código novo de tela fica sempre dentro de `if (CS.on('<chave>'))`; o caminho antigo continua.

Chaves criadas: `topo_nome` (piloto), `login_novo`, `menu_novo`, `ver_como` (todas `off`).

`ver_como` (12/12): seletor "Ver como: Admin / vendedor" no topo. Para testar sem ligar a chave: abrir qualquer página com `?vercomo=1` (grava no navegador; `?vercomo=0` desliga). Promover: `update feature_flags set state='piloto' where key='ver_como'`. Por enquanto só troca a escolha guardada (cs-view / cs-seller); os dados das telas continuam os da Ana até o feed aceitar o vendedor.

Enviador (Tampermonkey): canal estável = branch `enviador-whatsapp`; canal piloto = branch
`enviador-piloto` (mesmo script, `@updateURL` apontando para a prévia do piloto). Versão nova
vai primeiro ao piloto; promover = levar o mesmo commit para `enviador-whatsapp`.

`lote_editar` (14/12): editor de rascunho no modal "revisar N mensagens" das Conversas (✎ Editar texto, restaurar sugestão, verificações refeitas no texto editado). Teste local sem ligar a chave: `?lote_editar=1` (`=0` desliga). Ligar para a Ana: `insert into feature_flags(key,state) values ('lote_editar','piloto') on conflict (key) do update set state='piloto', updated_at=now();` (confira as colunas da tabela antes).
