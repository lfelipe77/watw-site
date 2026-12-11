/* Rumo Exames: exam calendar. Checked 2026-12-01 from the sources in `src`.
   date: confirmed test date (YYYY-MM-DD). month: typical month when the date is not set yet (YYYY-MM).
   Dates change: the official notice (edital) always prevails. Updated weekly. */
window.RX_EXAMS = {
  checked: '2026-12-01',
  families: {
    oab: { en: 'Bar exam (OAB)', pt: 'OAB' },
    jur: { en: 'Judiciary & legal careers', pt: 'Carreiras jurídicas' },
    trib: { en: 'Courts', pt: 'Tribunais' },
    fed: { en: 'Federal agencies', pt: 'Federais' },
    est: { en: 'State-owned companies', pt: 'Estatais' },
    pol: { en: 'Police', pt: 'Policiais' },
    mil: { en: 'Military', pt: 'Militares' },
    edu: { en: 'Education', pt: 'Educação' },
    vest: { en: 'University entrance', pt: 'Vestibulares' }
  },
  list: [
    { id: 'oab-48-1', f: 'oab', n: 'OAB 48º Exame · 1ª fase', b: 'FGV', st: { en: 'Registration closed', pt: 'Inscrições encerradas' }, date: '2027-01-10', note: { en: '2nd phase on 28 Feb 2027', pt: '2ª fase em 28/02/2027' }, src: 'https://examedeordem.oab.org.br/Calendario', live: true },
    { id: 'oab-48-2', f: 'oab', n: 'OAB 48º Exame · 2ª fase', b: 'FGV', st: { en: 'Official calendar', pt: 'Calendário oficial' }, date: '2027-02-28', src: 'https://examedeordem.oab.org.br/Calendario' },
    { id: 'oab-49-1', f: 'oab', n: 'OAB 49º Exame · 1ª fase', b: 'FGV', st: { en: 'Official calendar', pt: 'Calendário oficial' }, date: '2027-05-09', note: { en: 'Registration 29 Jan to 5 Feb 2027', pt: 'Inscrições de 29/01 a 05/02/2027' }, src: 'https://examedeordem.oab.org.br/Calendario', live: true },
    { id: 'oab-49-2', f: 'oab', n: 'OAB 49º Exame · 2ª fase', b: 'FGV', st: { en: 'Official calendar', pt: 'Calendário oficial' }, date: '2027-07-04', src: 'https://examedeordem.oab.org.br/Calendario' },
    { id: 'oab-50-1', f: 'oab', n: 'OAB 50º Exame · 1ª fase', b: 'FGV', st: { en: 'Official calendar', pt: 'Calendário oficial' }, date: '2027-09-12', note: { en: 'Registration 7 to 14 Jun 2027', pt: 'Inscrições de 07/06 a 14/06/2027' }, src: 'https://examedeordem.oab.org.br/Calendario', live: true },
    { id: 'oab-50-2', f: 'oab', n: 'OAB 50º Exame · 2ª fase', b: 'FGV', st: { en: 'Official calendar', pt: 'Calendário oficial' }, date: '2027-10-31', src: 'https://examedeordem.oab.org.br/Calendario' },

    { id: 'enam', f: 'jur', n: 'ENAM · Exame Nacional da Magistratura 2027.1', b: 'FGV', st: { en: 'Next edition by notice', pt: 'Próxima edição pelo edital' }, date: null, note: { en: 'Two editions a year; the 6th was held on 29 Nov 2026', pt: 'Duas edições por ano; a 6ª foi em 29/11/2026' }, src: 'https://conhecimento.fgv.br/exames/enam/6exame' },
    { id: 'tjsc-juiz', f: 'jur', n: 'TJ SC · Juiz substituto', b: '—', st: { en: 'Registration open', pt: 'Inscrições abertas' }, date: null, note: { en: '15 vacancies + reserve list', pt: '15 vagas + cadastro reserva' }, src: 'https://folha.qconcursos.com/n/concursos-publicos-abertos' },
    { id: 'dpdf', f: 'jur', n: 'DPDF · Defensoria Pública do DF', b: '—', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-02-21', src: 'https://concursos.estrategia.com/portal/concursos-abertos-principais-provas-marcadas/' },
    { id: 'dpepb', f: 'jur', n: 'DPE PB · Defensoria Pública da Paraíba', b: '—', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-02-28', src: 'https://concursos.estrategia.com/portal/concursos-abertos-principais-provas-marcadas/' },
    { id: 'dpeam', f: 'jur', n: 'DPE AM · Defensoria Pública do Amazonas', b: '—', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-03-07', src: 'https://concursos.estrategia.com/portal/concursos-abertos-principais-provas-marcadas/' },

    { id: 'trt8', f: 'trib', n: 'TRT8 (PA/AP) · Analista e Técnico', b: 'FCC', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-01-17', src: 'https://editaldominado.com.br/concursos' },
    { id: 'tjpb', f: 'trib', n: 'TJPB · Tribunal de Justiça da Paraíba', b: '—', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-01-24', src: 'https://rotinaparaaprovacao.com.br/concursos-previstos-2027' },
    { id: 'trt4', f: 'trib', n: 'TRT4 (RS) · Analista e Técnico', b: 'FCC', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-01-31', src: 'https://editaldominado.com.br/concursos' },
    { id: 'trf3', f: 'trib', n: 'TRF3 (SP/MS) · Analista e Técnico', b: 'Vunesp', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-01-31', note: { en: '60 multiple-choice + essay', pt: '60 objetivas + discursiva' }, src: 'https://rotinaparaaprovacao.com.br/concursos-previstos-2027' },
    { id: 'tjsp', f: 'trib', n: 'TJSP · Escrevente e Oficial de Justiça', b: '—', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-03-14', src: 'https://rotinaparaaprovacao.com.br/concursos-previstos-2027' },
    { id: 'camara', f: 'trib', n: 'Câmara dos Deputados · Analista Legislativo', b: 'Cebraspe', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-01-17', src: 'https://editaldominado.com.br/concursos' },
    { id: 'trt23', f: 'trib', n: 'TRT23 (MT)', b: 'FCC', st: { en: 'Board chosen', pt: 'Banca definida' }, date: null, src: 'https://rotinaparaaprovacao.com.br/concursos-previstos-2027' },
    { id: 'tjal', f: 'trib', n: 'TJAL · Tribunal de Justiça de Alagoas', b: 'FCC', st: { en: 'Board chosen', pt: 'Banca definida' }, date: null, src: 'https://rotinaparaaprovacao.com.br/concursos-previstos-2027' },

    { id: 'receita', f: 'fed', n: 'Receita Federal · Auditor e Analista', b: 'FGV', st: { en: 'Board chosen', pt: 'Banca definida' }, date: null, note: { en: '146 vacancies; notice expected by Jan 2027', pt: '146 vagas; edital previsto até jan/2027' }, src: 'https://concursos.estrategia.com/portal/concursos-federais/' },
    { id: 'bacen', f: 'fed', n: 'Banco Central · Técnico, Analista e Procurador', b: 'FGV', st: { en: 'Board chosen', pt: 'Banca definida' }, date: null, note: { en: '170 vacancies; notice expected by Jan 2027', pt: '170 vagas; edital previsto até jan/2027' }, src: 'https://concursos.estrategia.com/portal/concursos-federais/' },
    { id: 'anpd', f: 'fed', n: 'ANPD · Especialista', b: 'Cebraspe', st: { en: 'Board chosen', pt: 'Banca definida' }, date: null, note: { en: '50 vacancies', pt: '50 vagas' }, src: 'https://concursos.estrategia.com/portal/concursos-federais/' },
    { id: 'tcu', f: 'fed', n: 'TCU · Auditor', b: '—', st: { en: 'Authorized', pt: 'Autorizado' }, date: null, note: { en: '100 vacancies', pt: '100 vagas' }, src: 'https://concursos.estrategia.com/portal/concursos-federais/' },
    { id: 'ibge-rec', f: 'fed', n: 'IBGE · Recenseador (temporário)', b: 'Cesgranrio', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-01-31', src: 'https://folha.qconcursos.com/n/concursos-publicos-abertos' },
    { id: 'cnu3', f: 'fed', n: 'CNU 3 · Concurso Nacional Unificado', b: '—', st: { en: 'Planned for 2nd half 2027', pt: 'Previsto para o 2º sem/2027' }, date: null, src: 'https://blog.grancursosonline.com.br/concursos-2027' },
    { id: 'inss', f: 'fed', n: 'INSS · Técnico e Analista', b: '—', st: { en: 'Requested', pt: 'Solicitado' }, date: null, src: 'https://concursos.estrategia.com/portal/concursos-federais/' },
    { id: 'prf', f: 'fed', n: 'PRF · Polícia Rodoviária Federal', b: '—', st: { en: 'Projected for 2027', pt: 'Projetado para 2027' }, date: null, src: 'https://blog.grancursosonline.com.br/concurso-prf' },

    { id: 'caixa', f: 'est', n: 'Caixa · Técnico Bancário', b: 'Cesgranrio', st: { en: 'Expected', pt: 'Previsto' }, date: null, src: 'https://folha.qconcursos.com/n/concursos-2027' },
    { id: 'bb', f: 'est', n: 'Banco do Brasil · Escriturário', b: '—', st: { en: 'Under review', pt: 'Em avaliação' }, date: null, src: 'https://folha.qconcursos.com/n/concursos-2027' },
    { id: 'petrobras', f: 'est', n: 'Petrobras', b: 'Cesgranrio', st: { en: 'Expected', pt: 'Previsto' }, date: null, src: 'https://concursos.estrategia.com/portal/concursos-federais/' },
    { id: 'correios', f: 'est', n: 'Correios · Atendente Comercial', b: '—', st: { en: 'Announced', pt: 'Anunciado' }, date: null, src: 'https://concursos.estrategia.com/portal/concursos-federais/' },

    { id: 'pmsp', f: 'pol', n: 'PM SP · Soldado', b: 'Vunesp', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-02-28', note: { en: '2,000 vacancies', pt: '2.000 vagas' }, src: 'https://editaldominado.com.br/concursos' },
    { id: 'pmpe', f: 'pol', n: 'PM PE', b: '—', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-02-21', src: 'https://concursos.estrategia.com/portal/concursos-abertos-principais-provas-marcadas/' },
    { id: 'cbmpe', f: 'pol', n: 'Bombeiros PE', b: '—', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-02-28', src: 'https://concursos.estrategia.com/portal/concursos-abertos-principais-provas-marcadas/' },
    { id: 'pcpe', f: 'pol', n: 'PC PE · Polícia Civil', b: '—', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-03-07', src: 'https://concursos.estrategia.com/portal/concursos-abertos-principais-provas-marcadas/' },
    { id: 'pppe', f: 'pol', n: 'Polícia Penal PE', b: '—', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-03-21', src: 'https://concursos.estrategia.com/portal/concursos-abertos-principais-provas-marcadas/' },
    { id: 'pcac', f: 'pol', n: 'PC AC · Delegado, Oficial e Papiloscopista', b: 'IDECAN', st: { en: 'Notice published', pt: 'Edital publicado' }, date: '2027-01-24', src: 'https://editaldominado.com.br/concursos' },

    { id: 'eear', f: 'mil', n: 'EEAR · CFS (Aeronáutica)', b: 'FAB', st: { en: 'Expected', pt: 'Previsto' }, date: null, month: '2027-04', note: { en: 'Two tests a year, usually April and November', pt: 'Duas provas por ano, em geral abril e novembro' }, src: 'https://militeclub.com.br/concursos/calendario' },
    { id: 'epcar', f: 'mil', n: 'EPCAR (Aeronáutica)', b: 'FAB', st: { en: 'Expected', pt: 'Previsto' }, date: null, month: '2027-06', src: 'https://cursounipre.com.br/edital-epcar/' },
    { id: 'esa', f: 'mil', n: 'ESA · Sargentos (Exército)', b: 'Exército', st: { en: 'Expected', pt: 'Previsto' }, date: null, month: '2027-07', note: { en: 'Notice usually in March', pt: 'Edital em geral em março' }, src: 'https://cursounipre.com.br/edital-esa/' },
    { id: 'afa', f: 'mil', n: 'AFA · Academia da Força Aérea', b: 'FAB', st: { en: 'Expected', pt: 'Previsto' }, date: null, month: '2027-07', src: 'https://blog.grancursosonline.com.br/concursos-militares/' },
    { id: 'espcex', f: 'mil', n: 'EsPCEx (Exército)', b: 'Exército', st: { en: 'Expected', pt: 'Previsto' }, date: null, month: '2027-09', src: 'https://ouviram.com.br/servicos/concursos-do-exercito-2026-esa-espcex-ime-temporario' },
    { id: 'ita-ime', f: 'vest', n: 'ITA e IME · 1ª fase', b: '—', st: { en: 'Expected', pt: 'Previsto' }, date: null, month: '2027-09', src: 'https://simuladomilitar.com.br/blog/calendario-provas-militares-2027' },

    { id: 'seesp', f: 'edu', n: 'SEE SP · Professor', b: 'FGV', st: { en: 'Authorized', pt: 'Autorizado' }, date: null, note: { en: '5,000 vacancies', pt: '5.000 vagas' }, src: 'https://folha.qconcursos.com/n/concursos-2027' },
    { id: 'enem', f: 'vest', n: 'ENEM 2027', b: 'Inep', st: { en: 'Expected', pt: 'Previsto' }, date: null, month: '2027-11', src: 'https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem' }
  ]
};
