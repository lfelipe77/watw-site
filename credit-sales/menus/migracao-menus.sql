-- Menus numerados da Ana. Tudo atrás de UMA chave, desligada por padrão.
--   sellers.menu_mode: 'off' (nada), 'draft' (o drafter gera o menu como rascunho para a Ana aprovar), 'live' (menu fixo sai sozinho)
-- Desligar na hora: update sellers set menu_mode='off' where display_name='Ana';
-- Ligar só depois do OK do Felipe/Ana:  update sellers set menu_mode='draft' where display_name='Ana';
alter table sellers add column if not exists format_mode text not null default 'off' check (format_mode in ('on','off')); -- igual à migração de formatação; no-op se já existir
alter table sellers add column if not exists menu_mode text not null default 'off' check (menu_mode in ('off','draft','live'));

create table if not exists menu_templates (
  id text primary key,
  text_plain text not null,
  text_fmt text not null
);
alter table menu_templates enable row level security; -- sem policy: só service role/funções SECURITY DEFINER leem

-- menu_send: enfileira um menu FIXO (texto de menu_templates, nunca texto livre) para um lead. Mesmas travas da abertura fixa.
-- Estado em leads.qual.menu = {id, at, answered}; leads.qual.menu_unanswered = menus enviados sem resposta.
create or replace function public.menu_send(p_lead uuid, p_menu text, p_dia text default 'amanhã')
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare s sellers; v_lead leads; v_text text; v_hr int; v_last timestamptz; v_at timestamptz; v_unans int; v_pend jsonb;
begin
  select * into s from sellers where display_name = 'Ana';
  if s.id is null then return jsonb_build_object('r','no_seller'); end if;
  if s.menu_mode <> 'live' then return jsonb_build_object('r','off'); end if;
  if s.send_mode <> 'live' then return jsonb_build_object('r','paused'); end if;
  v_hr := extract(hour from now() at time zone 'America/Sao_Paulo');
  if v_hr < 8 or v_hr >= 21 then return jsonb_build_object('r','outside_hours'); end if;
  if (select count(*) from outbox where seller_id = s.id and idem_key like 'menu-%' and created_at > now() - interval '1 hour') >= 20 then
    return jsonb_build_object('r','hour_limit');
  end if;
  select * into v_lead from leads where id = p_lead;
  if v_lead.id is null or coalesce(v_lead.opted_out,false) then return jsonb_build_object('r','no_lead'); end if;
  -- última mensagem do chat tem que ser do lead; Ana não pode estar atendendo (10 min)
  if coalesce((select direction from messages where lead_id = p_lead order by sent_at desc limit 1),'') <> 'in' then return jsonb_build_object('r','last_not_inbound'); end if;
  if exists (select 1 from messages m where m.lead_id = p_lead and m.direction = 'out' and m.sent_at > now() - interval '10 minutes')
     or exists (select 1 from outbox o where o.lead_id = p_lead and greatest(o.created_at, coalesce(o.approved_at, o.created_at)) > now() - interval '10 minutes') then
    return jsonb_build_object('r','ana_active');
  end if;
  v_pend := v_lead.qual->'menu';
  if v_pend is not null and coalesce((v_pend->>'answered')::boolean,false) = false and (v_pend->>'at')::timestamptz > now() - interval '24 hours' then
    return jsonb_build_object('r','pending');
  end if;
  v_unans := coalesce((v_lead.qual->>'menu_unanswered')::int, 0);
  if v_unans >= 2 then return jsonb_build_object('r','unanswered_limit'); end if;
  select replace(case when s.format_mode = 'on' then text_fmt else text_plain end, '{dia}', coalesce(p_dia,'amanhã')) into v_text from menu_templates where id = p_menu;
  if v_text is null then return jsonb_build_object('r','no_menu'); end if;
  select max(approved_at) into v_last from outbox where idem_key like 'menu-%' and approved_at > now() - interval '10 minutes';
  v_at := greatest(now(), coalesce(v_last, now())) + make_interval(secs => 20 + floor(random() * 71)::int);
  begin
    insert into outbox (seller_id, lead_id, chat_ref, text, status, idem_key, kind, approved_at, approved_by)
    values (s.id, p_lead, v_lead.wa_chat_id, v_text, 'queued', 'menu-' || p_menu || ':' || p_lead || ':' || (v_unans + 1), 'text', v_at, 'auto');
  exception when unique_violation then return jsonb_build_object('r','duplicate');
  end;
  update leads set draft_reply = null, draft_safe = false, draft_action = null,
         qual = coalesce(qual,'{}'::jsonb) || jsonb_build_object('menu', jsonb_build_object('id', p_menu, 'at', now(), 'answered', false), 'menu_unanswered', v_unans + 1)
   where id = p_lead;
  return jsonb_build_object('r','queued','at', v_at);
end $function$;
revoke all on function public.menu_send(uuid, text, text) from public, anon, authenticated;

-- Textos (gerados de menus.ts por gen-sql.ts; não editar à mão)
insert into menu_templates (id, text_plain, text_fmt) values
($m$A$m$, $m$Vou te mandar umas opções rápidas pra você escolher, assim eu já monto a melhor opção pra você.

O que você quer conquistar com a carta de crédito?

1 - Moto
2 - Carro
3 - Casa ou terreno
4 - Outra coisa

Responde só com o número.$m$, $m$Vou te mandar umas opções rápidas pra você escolher, assim eu já monto a melhor opção pra você.

*O que você quer conquistar com a carta de crédito?*

1 - Moto
2 - Carro
3 - Casa ou terreno
4 - Outra coisa

Responde só com o número.$m$),
($m$B$m$, $m$Qual dessas motos mais te chama atenção?

1 - CG 160
2 - Lander
3 - Z500
4 - Z800
5 - Z900
6 - Z1000
7 - Outra, vou te dizer qual

Responde só com o número. Quando você escolher, eu te mando o vídeo e já te passo a carta e a parcela.$m$, $m$*Qual dessas motos mais te chama atenção?*

1 - CG 160
2 - Lander
3 - Z500
4 - Z800
5 - Z900
6 - Z1000
7 - Outra, vou te dizer qual

Responde só com o número. Quando você escolher, eu te mando o vídeo e já te passo a carta e a parcela.$m$),
($m$C$m$, $m$Vou te mandar umas opções pra você ver qual parcela fica confortável no mês.

Quanto você consegue pagar de parcela?

1 - Até 400 reais (carta de 37,5 mil)
2 - Até 450 reais (carta de 45 mil)
3 - Até 550 reais (carta de 52,5 mil)
4 - Até 600 reais (carta de 60 mil)
5 - Até 700 reais (carta de 67,5 mil)
6 - Até 750 reais (carta de 75 mil)
7 - Mais que isso, ou prefiro conversar

Responde só com o número.$m$, $m$Vou te mandar umas opções pra você ver qual parcela fica confortável no mês.

*Quanto você consegue pagar de parcela?*

1 - Até 400 reais (carta de 37,5 mil)
2 - Até 450 reais (carta de 45 mil)
3 - Até 550 reais (carta de 52,5 mil)
4 - Até 600 reais (carta de 60 mil)
5 - Até 700 reais (carta de 67,5 mil)
6 - Até 750 reais (carta de 75 mil)
7 - Mais que isso, ou prefiro conversar

Responde só com o número.$m$),
($m$D$m$, $m$Posso te explicar do jeito que ficar mais fácil. Vou te mandar as opções.

O que você quer entender primeiro?

1 - Como funciona o lance embutido
2 - Valor das parcelas
3 - O que preciso pra contratar
4 - Como funciona a contemplação
5 - Dúvida sobre boleto
6 - Quero falar direto com a Ana por ligação

Responde só com o número, e eu te mando um áudio explicando.$m$, $m$Posso te explicar do jeito que ficar mais fácil. Vou te mandar as opções.

*O que você quer entender primeiro?*

1 - Como funciona o lance embutido
2 - Valor das parcelas
3 - O que preciso pra contratar
4 - Como funciona a contemplação
5 - Dúvida sobre boleto
6 - Quero falar direto com a Ana por ligação

Responde só com o número, e eu te mando um áudio explicando.$m$),
($m$E$m$, $m$Fechado, eu te ligo {dia} em horário comercial. Vou te mandar as opções.

Qual horário fica melhor pra você?

1 - Manhã
2 - Início da tarde
3 - Fim da tarde
4 - Prefiro continuar por mensagem ou áudio

Responde só com o número.$m$, $m$Fechado, eu te ligo {dia} em horário comercial. Vou te mandar as opções.

*Qual horário fica melhor pra você?*

1 - Manhã
2 - Início da tarde
3 - Fim da tarde
4 - Prefiro continuar por mensagem ou áudio

Responde só com o número.$m$),
($m$F$m$, $m$Só a primeira parcela precisa ser paga pra começar, não tem entrada. Vou te mandar as formas pra você escolher.

Como fica melhor pagar a primeira parcela?

1 - Pix
2 - Cartão de crédito em até 3 vezes
3 - Não tenho cartão, queria outra opção
4 - Ainda vou ver

Responde só com o número.$m$, $m$Só a primeira parcela precisa ser paga pra começar, não tem entrada. Vou te mandar as formas pra você escolher.

*Como fica melhor pagar a primeira parcela?*

1 - Pix
2 - Cartão de crédito em até 3 vezes
3 - Não tenho cartão, queria outra opção
4 - Ainda vou ver

Responde só com o número.$m$)
on conflict (id) do update set text_plain = excluded.text_plain, text_fmt = excluded.text_fmt;
