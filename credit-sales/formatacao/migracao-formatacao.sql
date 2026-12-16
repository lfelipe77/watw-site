-- Formatação dos textos (parágrafos curtos + negrito moderado). Tudo atrás de UMA chave, desligada por padrão.
-- Ligar:    update sellers set format_mode='on'  where display_name='Ana';
-- Desligar: update sellers set format_mode='off' where display_name='Ana';   (volta ao texto antigo na hora)
alter table sellers add column if not exists format_mode text not null default 'off' check (format_mode in ('on','off'));

-- opening_run: igual ao de hoje, só que o texto fixo da abertura vira 2 parágrafos com negrito quando format_mode='on'.
-- Com format_mode='off' o texto é EXATAMENTE o atual.
CREATE OR REPLACE FUNCTION public.opening_run(p_dry boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s sellers; c record; n int := 0; v_hr int; v_last timestamptz; v_at timestamptz; v_lead leads; res jsonb := '[]'::jsonb; skipped jsonb;
  v_text text;
begin
  select * into s from sellers where display_name = 'Ana';
  if s.id is null then return jsonb_build_object('r','no_seller'); end if;
  v_text := case when s.format_mode = 'on'
    then E'Oi! Você já ouviu falar da oportunidade da *carta de crédito com o lance embutido*?\n\nNão é um consórcio convencional, e a diferença muda bastante o jogo.'
    else 'Oi! Você já ouviu falar da oportunidade da carta de crédito com o lance embutido? Não é um consórcio convencional, e a diferença muda bastante o jogo.' end;
  if not p_dry then
    if s.opening_mode <> 'live' then return jsonb_build_object('r','off'); end if;
    if s.send_mode <> 'live' then return jsonb_build_object('r','paused'); end if;
  end if;
  v_hr := extract(hour from now() at time zone 'America/Sao_Paulo');
  if (v_hr < 8 or v_hr >= 21) and not p_dry then return jsonb_build_object('r','outside_hours'); end if;
  if (select count(*) from outbox where seller_id = s.id and idem_key like 'abertura-lance:%' and created_at > now() - interval '1 hour') >= 20 and not p_dry then
    return jsonb_build_object('r','hour_limit');
  end if;
  select coalesce(jsonb_object_agg(reason, k), '{}'::jsonb) into skipped from (select reason, count(*) k from opening_candidates(s.id) where reason <> 'ok' group by reason) z;
  for c in select * from opening_candidates(s.id) where reason = 'ok' order by last_in limit 5 loop
    if exists (select 1 from messages m where m.lead_id = c.lead_id and m.direction = 'out' and m.sent_at > now() - interval '10 minutes')
       or exists (select 1 from outbox o where o.lead_id = c.lead_id and greatest(o.created_at, coalesce(o.approved_at, o.created_at)) > now() - interval '10 minutes') then continue; end if;
    select * into v_lead from leads where id = c.lead_id;
    if p_dry then res := res || jsonb_build_array(jsonb_build_object('lead', c.lead_id, 'phone', right(regexp_replace(coalesce(v_lead.display_name,''),'\D','','g'),4), 'last_in', c.last_in)); continue; end if;
    select max(approved_at) into v_last from outbox where idem_key like 'abertura-lance:%' and approved_at > now() - interval '10 minutes';
    v_at := greatest(now(), coalesce(v_last, now())) + make_interval(secs => 20 + floor(random() * 71)::int);
    begin
      insert into outbox (seller_id, lead_id, chat_ref, text, status, idem_key, kind, approved_at, approved_by)
      values (s.id, c.lead_id, v_lead.wa_chat_id, v_text, 'queued', 'abertura-lance:' || c.lead_id, 'text', v_at, 'auto');
    exception when unique_violation then continue;
    end;
    update leads set draft_reply = null, draft_safe = false, draft_action = null,
           qual = coalesce(qual,'{}'::jsonb) || jsonb_build_object('abertura_enviada', jsonb_build_object('at', now()))
     where id = c.lead_id and (qual->>'opening') = 'true';
    n := n + 1; res := res || jsonb_build_array(jsonb_build_object('lead', c.lead_id, 'at', v_at));
  end loop;
  return jsonb_build_object('r', case when p_dry then 'dry' else 'ran' end, 'sent', n, 'items', res, 'skipped', skipped);
end $function$;
