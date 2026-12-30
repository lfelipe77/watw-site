/* Rumo Exames: plans (pre-sale; nothing is charged on the site yet). Prices in BRL. */
window.RX_PLANS = [
  { id: 'gratis', name: { en: 'Free', pt: 'Grátis' }, for: { en: 'To find out where you stand.', pt: 'Para descobrir onde você está.' },
    m: 0, y: 0,
    f: [{ en: 'Diagnostic with predicted score', pt: 'Diagnóstico com nota prevista' }, { en: '20 practice questions a day', pt: '20 questões por dia' }, { en: 'Exam calendar and reminders', pt: 'Calendário e lembretes de prova' }, { en: 'Error notebook', pt: 'Caderno de erros' }],
    cta: { en: 'Start free', pt: 'Começar grátis' } },
  { id: 'app', name: { en: 'App', pt: 'App' }, for: { en: 'Unlimited practice on your own.', pt: 'Treino ilimitado, no seu ritmo.' },
    m: 29.9, y: 239,
    f: [{ en: 'Unlimited questions', pt: 'Questões ilimitadas' }, { en: 'Adaptive daily plan to the exam day', pt: 'Plano diário adaptativo até a prova' }, { en: 'Weekly mock exam with ranking', pt: 'Simulado semanal com ranking' }, { en: 'Score history and subject map', pt: 'Histórico da nota e mapa de matérias' }],
    cta: { en: 'Join the pre-sale', pt: 'Entrar na pré-venda' } },
  { id: 'aprovacao', name: { en: 'Approval', pt: 'Aprovação' }, for: { en: 'Practice plus the content to fix what you miss.', pt: 'Treino e o conteúdo para corrigir o que você erra.' },
    m: 49.9, y: 397, hl: true, tag: { en: 'Most complete for the 1st phase', pt: 'Mais completo para a 1ª fase' },
    f: [{ en: 'Everything in App', pt: 'Tudo do App' }, { en: 'Summaries for every topic', pt: 'Resumos de cada assunto' }, { en: 'Questions explained by a teacher', pt: 'Questões comentadas por professor' }, { en: 'AI feedback on 2nd-phase writing', pt: 'Correção por IA de peças da 2ª fase' }],
    cta: { en: 'Join the pre-sale', pt: 'Entrar na pré-venda' } },
  { id: 'premium', name: { en: 'Premium with video', pt: 'Premium com videoaulas' }, for: { en: 'A full course, with people.', pt: 'Curso completo, com gente.' },
    m: 69.9, y: 838, cycle: true,
    f: [{ en: 'Everything in Approval', pt: 'Tudo do Aprovação' }, { en: 'Video lessons for all 20 subjects', pt: 'Videoaulas das 20 matérias' }, { en: '4 human corrections a month', pt: '4 correções humanas por mês' }, { en: 'Weekly live review', pt: 'Revisão ao vivo semanal' }],
    cta: { en: 'Join the pre-sale', pt: 'Entrar na pré-venda' } }
];
window.RX_PASS = { price: 149, until: '2027-05-09' };
