// Cloudflare Pages Function: GET /api/radar
// Live "Radar de Licitações": searches PNCP's public search API (no key) for open
// tenders in one sector and state, scores each one ("vale disputar?") and returns JSON.
// Query: ?setor=<preset key> or ?q=<keywords>, &uf=SC (optional), &n=20 (max 50)
// Also imported by the daily alert job (Node 18+), so keep it dependency-free.

export const SETORES = {
  uniformes:   { label: 'Uniformes e confecção',          q: 'uniformes', rx: /uniforme|fardamento|confec[cç][aã]o|vestu[aá]rio|camiseta|jaleco/i },
  limpeza:     { label: 'Material e serviços de limpeza', q: 'material de limpeza', rx: /limpeza|higien|saneante|conserva[cç][aã]o predial/i },
  alimentos:   { label: 'Merenda e gêneros alimentícios',  q: 'gêneros alimentícios', rx: /aliment|merenda|hortifrut|g[eê]neros|perec[ií]ve/i },
  informatica: { label: 'Informática e TI',               q: 'equipamentos de informática', rx: /inform[aá]tica|computador|notebook|desktop|monitor|impressora|tecnologia da informa|servidor/i },
  software:    { label: 'Software e sistemas',            q: 'software', rx: /software|sistema|licen[cç]a|saas|plataforma digital/i },
  mobiliario:  { label: 'Móveis e mobiliário',            q: 'mobiliário', rx: /mobili|m[oó]veis|cadeira|mesa|arm[aá]rio|estante/i },
  expediente:  { label: 'Material de expediente',         q: 'material de expediente', rx: /expediente|papelaria|escrit[oó]rio|papel/i },
  frota:       { label: 'Peças e manutenção de frota',    q: 'manutenção de veículos', rx: /ve[ií]culo|frota|pe[cç]as|pneu|mec[aâ]nic|lubrificante/i },
  obras:       { label: 'Obras e reformas',               q: 'reforma', rx: /obra|reforma|constru[cç]|pavimenta|engenharia/i },
  eventos:     { label: 'Eventos e estrutura',            q: 'eventos', rx: /evento|palco|sonoriza|ilumina[cç][aã]o c[eê]nica|tenda|show|festividade/i },
  epi:         { label: 'EPI e segurança do trabalho',    q: 'equipamentos de proteção individual', rx: /\\bepi|prote[cç][aã]o individual|seguran[cç]a do trabalho|luva|cal[cç]ado de seguran/i },
  grafica:     { label: 'Gráfica e impressos',            q: 'serviços gráficos', rx: /gr[aá]fic|impress[aã]o|banner|panfleto|adesivo/i },
};

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const DAY = 86400000;
const brl = (v) => 'R$ ' + Math.round(v).toLocaleString('pt-BR');

// Score 0-100 with plain-Portuguese reasons. Heuristic only: the AI summary reads the edital later.
export function score(it, now = Date.now(), ufCliente = '') {
  let s = 40; const prós = [], contras = [];
  const fim = it.fecha ? Date.parse(it.fecha) : NaN;
  const dias = isNaN(fim) ? null : Math.floor((fim - now) / DAY);
  if (dias === null) contras.push('prazo não informado na busca');
  else if (dias < 0) { s -= 60; contras.push('prazo encerrado'); }
  else if (dias < 2) { s -= 25; contras.push(`fecha em ${dias === 0 ? 'menos de 1 dia' : '1 dia'}`); }
  else if (dias <= 4) { s -= 5; contras.push(`só ${dias} dias para preparar`); }
  else if (dias <= 25) { s += 15; prós.push(`${dias} dias para preparar a proposta`); }
  else { s += 5; prós.push(`${dias} dias de prazo`); }
  const v = it.valor || 0;
  if (it.sigiloso) contras.push('orçamento sigiloso');
  else if (!v || v < 100) contras.push('valor estimado não publicado');
  else if (v < 8000) { s -= 10; contras.push(`valor baixo (${brl(v)})`); }
  else if (v <= 1500000) { s += 15; prós.push(`valor estimado ${brl(v)}`); }
  else { s += 2; prós.push(`valor alto (${brl(v)}): costuma exigir mais atestados`); }
  if (/eletr/i.test(it.modalidade) || /dispensa/i.test(it.modalidade)) { s += 10; prós.push(`${it.modalidade}: disputa pela internet`); }
  else if (/presencial/i.test(it.modalidade)) { s -= 10; contras.push(`${it.modalidade}: exige ir até o órgão`); }
  if (it.srp) prós.push('registro de preços: fornecimento sob demanda por até 1 ano');
  if (ufCliente && it.uf === ufCliente) { s += 10; prós.push('no seu estado'); }
  s = Math.max(0, Math.min(100, s));
  return { nota: s, veredito: s >= 70 ? 'Vale olhar já' : s >= 50 ? 'Pode valer' : 'Provavelmente não', dias, prós, contras };
}

// PNCP's search is fuzzy (e.g. 'uniformes' also returns food tenders); keep only objects that really match.
export function relevancia(setor, q, qLivre) {
  if (!qLivre && SETORES[setor]) return SETORES[setor].rx;
  const words = String(q).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).filter((w) => w.length > 3);
  if (!words.length) return /./;
  const esc = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, Math.max(4, w.length - 2)));
  const re = new RegExp(esc.join('|'), 'i');
  return { test: (t) => re.test(String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '')) };
}

export function normaliza(x) {
  const path = (x.item_url || '').replace(/^\/compras\//, '');
  return {
    id: x.numero_controle_pncp,
    titulo: x.title,
    objeto: (x.description || '').replace(/\s+/g, ' ').trim(),
    orgao: x.orgao_nome, cidade: x.municipio_nome, uf: x.uf, esfera: x.esfera_nome,
    modalidade: x.modalidade_licitacao_nome || '',
    valor: x.valor_total_estimado || 0, sigiloso: !!x.indicador_orcamento_sigiloso,
    srp: !!x.srp, publicado: x.data_publicacao_pncp, fecha: x.data_fim_vigencia || null,
    link: path ? `https://pncp.gov.br/app/editais/${path}` : 'https://pncp.gov.br/app/editais',
    sistema: x.link_sistema_origem || null,
  };
}

export async function buscar({ q, uf = '', n = 20, tipo = 'edital', status = 'recebendo_proposta', fetchImpl = fetch } = {}) {
  const p = new URLSearchParams({ q, tipos_documento: tipo, ordenacao: '-data', pagina: '1', tam_pagina: String(Math.min(50, n)) });
  if (status && tipo === 'edital') p.set('status', status);
  if (uf) p.set('ufs', uf);
  const url = 'https://pncp.gov.br/api/search/?' + p;
  const opt = { headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; WATW-Radar/1.0; +https://weautomatetheworld.com/radar-licitacoes/)' } };
  let r;
  for (let i = 0; i < 3; i++) {
    try { r = await fetchImpl(url, opt); if (r.ok) break; } catch (e) { r = { ok: false, status: 'net:' + e.message }; }
    await new Promise((ok) => setTimeout(ok, 400 * (i + 1)));
  }
  if (!r.ok) throw new Error('pncp_' + r.status);
  const j = await r.json();
  return { total: j.total || 0, items: j.items || [] };
}

const json = (o, status = 200, cache = 'public, max-age=900') =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache, 'access-control-allow-origin': '*' } });

export async function onRequestGet({ request }) {
  const u = new URL(request.url);
  const setor = (u.searchParams.get('setor') || '').toLowerCase();
  let q = (u.searchParams.get('q') || '').trim().slice(0, 80);
  if (!q && SETORES[setor]) q = SETORES[setor].q;
  if (!q) return json({ ok: true, setores: Object.entries(SETORES).map(([k, v]) => ({ k, label: v.label })), ufs: UFS }, 200);
  const uf = (u.searchParams.get('uf') || '').toUpperCase();
  if (uf && !UFS.includes(uf)) return json({ ok: false, error: 'uf' }, 400, 'no-store');
  const n = Math.max(1, Math.min(50, parseInt(u.searchParams.get('n') || '20', 10) || 20));
  const rx = relevancia(setor, q, u.searchParams.get('q'));

  const cache = caches.default; const key = new Request(`https://radar.cache/${encodeURIComponent(q)}/${uf}/${n}`);
  const hit = await cache.match(key); if (hit) return hit;
  const staleKey = new Request(key.url + '/stale');
  try {
    const { total, items } = await buscar({ q, uf, n: Math.min(50, n * 3) });
    const now = Date.now();
    const out = items.filter((x) => !x.cancelado).map(normaliza).map((it) => ({ ...it, ...score(it, now, uf) }))
      .filter((it) => (it.dias === null || it.dias >= 0) && rx.test(it.objeto))
      .sort((a, b) => b.nota - a.nota).slice(0, n);
    const res = json({ ok: true, q, uf, total, gerado: new Date(now).toISOString(), fonte: 'PNCP · pncp.gov.br (dados públicos)', items: out });
    await cache.put(key, res.clone());
    await cache.put(staleKey, json({ ok: true, q, uf, total, gerado: new Date(now).toISOString(), fonte: 'PNCP · pncp.gov.br (dados públicos)', items: out, stale: true }, 200, 'public, max-age=172800'));
    return res;
  } catch (e) {
    const old = await cache.match(staleKey); if (old) return old;
    return json({ ok: false, error: 'pncp_indisponivel', detail: String(e.message || e).slice(0, 80) }, 502, 'no-store');
  }
}
export const onRequest = () => json({ ok: false }, 405, 'no-store');
