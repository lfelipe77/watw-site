/* Rumo Exames: OAB 1st phase data.
   Questions are ORIGINAL, written in the style of the exam (not official FGV questions).
   Every answer cites the legal provision it rests on, with a link to the official text.
   To add questions: append to RX_OAB.questions with a unique id. Subject ids must match RX_OAB.subjects. */
(function () {
  var P = 'https://www.planalto.gov.br/ccivil_03/';
  var L = {
    CF: P + 'constituicao/constituicao.htm',
    EAOAB: P + 'leis/l8906.htm',
    CC: P + 'leis/2002/l10406compilada.htm',
    CPC: P + '_ato2015-2018/2015/lei/l13105.htm',
    CP: P + 'decreto-lei/del2848compilado.htm',
    CPP: P + 'decreto-lei/del3689compilado.htm',
    CLT: P + 'decreto-lei/del5452.htm',
    CTN: P + 'leis/l5172compilado.htm',
    CDC: P + 'leis/l8078compilado.htm',
    ECA: P + 'leis/l8069.htm',
    PNMA: P + 'leis/l6938.htm',
    LRF: P + 'leis/lcp/lcp101.htm',
    TEMP: P + 'leis/l7960.htm',
    CHEQUE: P + 'leis/l7357.htm',
    L5584: P + 'leis/l5584.htm',
    SJCR: P + 'decreto/d0678.htm'
  };

  window.RX_OAB = {
    exam: {
      id: 'oab-1',
      name: { en: 'OAB Bar Exam, 1st phase', pt: 'OAB 1ª fase' },
      board: 'FGV',
      questions: 80,
      pass: 40,
      minutes: 300,
      paceSeconds: 225,
      editions: [
        { id: 'oab-48', label: '48º Exame', date: '2027-01-10' },
        { id: 'oab-49', label: '49º Exame', date: '2027-05-09', note: { en: 'Registration 29 Jan to 5 Feb 2027', pt: 'Inscrições de 29/01 a 05/02/2027' } },
        { id: 'oab-50', label: '50º Exame', date: '2027-09-12', note: { en: 'Registration 7 to 14 Jun 2027', pt: 'Inscrições de 07/06 a 14/06/2027' } }
      ],
      source: 'https://examedeordem.oab.org.br/Calendario',
      /* Official past 1st-phase exams (type 1 booklet) and final answer keys, published by OAB/FGV. Linked, never copied. */
      past: [
      { n: 47, date: '2026-09-06', prova: 'https://s.oab.org.br/arquivos/2026/09/7d502f11-d906-4378-bd43-27e0c854b981.pdf', gab: 'https://s.oab.org.br/arquivos/2026/09/572dc8e2-78a0-4e37-b6de-20709e2c59ab.pdf', page: 'https://examedeordem.oab.org.br/EditaisProvas?NumeroExame=18197' },
      { n: 46, date: '2026-05-03', prova: 'https://s.oab.org.br/arquivos/2026/05/b5f2a4bd-8885-4f42-909f-a2ecac329dab.pdf', gab: 'https://s.oab.org.br/arquivos/2026/05/0662d6ed-01a3-4ee5-905f-a6704d72992b.pdf', page: 'https://examedeordem.oab.org.br/EditaisProvas?NumeroExame=17734' },
      { n: 45, date: '2025-12-21', prova: 'https://s.oab.org.br/arquivos/2025/12/d092ea6d-5bdc-435e-a043-31520b8cdc95.pdf', gab: 'https://s.oab.org.br/arquivos/2026/01/038bd1b7-d255-4323-ac1f-c59351757484.pdf', page: 'https://examedeordem.oab.org.br/EditaisProvas?NumeroExame=17431' },
      { n: 44, date: '2025-08-17', prova: 'https://s.oab.org.br/arquivos/2025/08/fda2cc49-fbbd-4893-9b75-0f61c177cd5d.pdf', gab: 'https://s.oab.org.br/arquivos/2025/09/b6fb7503-e2cf-4e9b-8b0a-9b822df591fe.pdf', page: 'https://examedeordem.oab.org.br/EditaisProvas?NumeroExame=17000' },
      { n: 43, date: '2025-04-27', prova: 'https://s.oab.org.br/arquivos/2025/04/145104f9-1301-453d-9079-3d5af4f8e60a.pdf', gab: 'https://s.oab.org.br/arquivos/2025/05/2d003602-840e-4ef2-9a4a-004144a35268.pdf', page: 'https://examedeordem.oab.org.br/EditaisProvas?NumeroExame=16773' },
      { n: 42, date: '2024-12-01', prova: 'https://s.oab.org.br/arquivos/2024/12/6588c7e0-3c87-4efd-a0f5-ebef5dfcbb74.pdf', gab: 'https://s.oab.org.br/arquivos/2024/12/f7a7e51f-5468-402d-b594-c09a0e499b9f.pdf', page: 'https://examedeordem.oab.org.br/EditaisProvas?NumeroExame=16483' },
      { n: 41, date: '2024-07-28', prova: 'https://s.oab.org.br/arquivos/2024/07/19c7a9d4-0c6f-420c-90e2-113d66ded881.pdf', gab: 'https://s.oab.org.br/arquivos/2024/08/84fbe13b-0efb-4b50-b729-aaba9edd95e5.pdf', page: 'https://examedeordem.oab.org.br/EditaisProvas?NumeroExame=16135' },
      { n: 40, date: '2024-03-24', prova: 'https://s.oab.org.br/arquivos/2024/03/11dfd35e-c74b-4c5a-8d8c-ce6c9c40505a.pdf', gab: 'https://s.oab.org.br/arquivos/2024/04/17139d3a-6991-4ff5-baaf-d9b69dc16fc8.pdf', page: 'https://examedeordem.oab.org.br/EditaisProvas?NumeroExame=15812' },
      { n: 39, date: '2023-11-19', prova: 'https://s.oab.org.br/arquivos/2023/11/8340b3e9-4337-4351-929c-3dcfd772e54a.pdf', gab: 'https://s.oab.org.br/arquivos/2023/12/a664be30-2748-463b-b7a8-f4911a0ca0b8.pdf', page: 'https://examedeordem.oab.org.br/EditaisProvas?NumeroExame=15122' }
      ]
    },

    /* weight = typical number of questions per subject in recent FGV exams (total 80).
       The notice (edital) does not fix it; Provimento 144/2011 only requires at least 15% on
       Ethics/Statute, Human Rights and Philosophy of Law. Pattern observed in exams 40-47 (20 subjects). */
    subjects: [
      { id: 'etica', pt: 'Ética', en: 'Legal ethics', w: 8 },
      { id: 'const', pt: 'Constitucional', en: 'Constitutional', w: 6 },
      { id: 'civil', pt: 'Civil', en: 'Civil', w: 6 },
      { id: 'pcivil', pt: 'Processo Civil', en: 'Civil procedure', w: 6 },
      { id: 'penal', pt: 'Penal', en: 'Criminal', w: 6 },
      { id: 'ppenal', pt: 'Processo Penal', en: 'Criminal procedure', w: 6 },
      { id: 'trab', pt: 'Trabalho', en: 'Labor', w: 5 },
      { id: 'ptrab', pt: 'Processo do Trabalho', en: 'Labor procedure', w: 5 },
      { id: 'adm', pt: 'Administrativo', en: 'Administrative', w: 5 },
      { id: 'trib', pt: 'Tributário', en: 'Tax', w: 5 },
      { id: 'emp', pt: 'Empresarial', en: 'Business', w: 4 },
      { id: 'dh', pt: 'Direitos Humanos', en: 'Human rights', w: 2 },
      { id: 'cons', pt: 'Consumidor', en: 'Consumer', w: 2 },
      { id: 'eca', pt: 'ECA', en: 'Children (ECA)', w: 2 },
      { id: 'amb', pt: 'Ambiental', en: 'Environmental', w: 2 },
      { id: 'inter', pt: 'Internacional', en: 'International', w: 2 },
      { id: 'filo', pt: 'Filosofia do Direito', en: 'Philosophy of law', w: 2 },
      { id: 'elei', pt: 'Eleitoral', en: 'Electoral', w: 2 },
      { id: 'fin', pt: 'Financeiro', en: 'Public finance', w: 2 },
      { id: 'prev', pt: 'Previdenciário', en: 'Social security', w: 2 }
    ],

    /* a = index of the correct option (0 to 3) */
    questions: [
      { id: 'et1', s: 'etica', q: 'Segundo o Estatuto da Advocacia, o advogado pode comunicar-se com cliente que esteja preso:', o: ['apenas se houver procuração juntada aos autos', 'pessoal e reservadamente, mesmo sem procuração', 'somente com autorização judicial prévia', 'somente na presença da autoridade policial'], a: 1, e: 'É direito do advogado comunicar-se com seus clientes pessoal e reservadamente, mesmo sem procuração, quando estes se acharem presos, detidos ou recolhidos, ainda que considerados incomunicáveis.', ref: 'Lei 8.906/94, art. 7º, III', url: L.EAOAB },
      { id: 'et2', s: 'etica', q: 'Os honorários incluídos na condenação, por arbitramento ou sucumbência, pertencem:', o: ['à parte vencedora, como reembolso das despesas', 'ao advogado', 'à OAB, que os repassa ao advogado', 'metade à parte e metade ao advogado'], a: 1, e: 'O Estatuto é expresso: os honorários de sucumbência e os arbitrados pertencem ao advogado, que tem direito autônomo de executá-los.', ref: 'Lei 8.906/94, art. 23', url: L.EAOAB },
      { id: 'et3', s: 'etica', q: 'A ação de cobrança de honorários de advogado prescreve em:', o: ['1 ano', '3 anos', '5 anos', '10 anos'], a: 2, e: 'Prescreve em cinco anos a ação de cobrança de honorários, contados, por exemplo, do vencimento do contrato ou do trânsito em julgado da decisão que os fixar.', ref: 'Lei 8.906/94, art. 25', url: L.EAOAB },
      { id: 'et4', s: 'etica', q: 'Entre os requisitos para a inscrição como advogado, o Estatuto exige:', o: ['dois anos de prática forense comprovada', 'aprovação em Exame de Ordem', 'idade mínima de 21 anos', 'título de pós-graduação em Direito'], a: 1, e: 'A aprovação no Exame de Ordem é requisito legal para a inscrição, junto com capacidade civil, diploma, título de eleitor e quitação militar, idoneidade moral, não exercer atividade incompatível e prestar compromisso.', ref: 'Lei 8.906/94, art. 8º, IV', url: L.EAOAB },
      { id: 'et5', s: 'etica', q: 'Chamado a depor como testemunha sobre fato relacionado a pessoa de quem foi advogado, o advogado:', o: ['é obrigado a depor, sob pena de crime de desobediência', 'pode recusar-se a depor, mesmo se autorizado pelo antigo cliente', 'só pode recusar-se se o processo correr em segredo de justiça', 'deve depor se o cliente o autorizar por escrito'], a: 1, e: 'É direito do advogado recusar-se a depor sobre fato relacionado a pessoa de quem seja ou foi advogado, mesmo quando autorizado ou solicitado pelo constituinte.', ref: 'Lei 8.906/94, art. 7º, XIX', url: L.EAOAB },
      { id: 'et6', s: 'etica', q: 'Os servidores da administração direta, indireta e fundacional, inscritos na OAB, são:', o: ['proibidos de advogar em qualquer hipótese', 'impedidos de advogar contra a Fazenda Pública que os remunere', 'livres para advogar contra qualquer ente público', 'impedidos de advogar apenas na esfera trabalhista'], a: 1, e: 'Trata-se de impedimento (proibição parcial), não de incompatibilidade: esses servidores não podem exercer a advocacia contra a Fazenda Pública que os remunere ou à qual seja vinculada a entidade empregadora.', ref: 'Lei 8.906/94, art. 30, I', url: L.EAOAB },

      { id: 'co1', s: 'const', q: 'Para assegurar o conhecimento de informações relativas à pessoa do impetrante, constantes de registros de entidades governamentais, cabe:', o: ['mandado de segurança', 'habeas data', 'ação popular', 'mandado de injunção'], a: 1, e: 'O habeas data serve para conhecer e para retificar informações relativas à pessoa do impetrante em registros ou bancos de dados de entidades governamentais ou de caráter público.', ref: 'CF, art. 5º, LXXII', url: L.CF },
      { id: 'co2', s: 'const', q: 'Quando a falta de norma regulamentadora tornar inviável o exercício de direitos e liberdades constitucionais, cabe:', o: ['mandado de injunção', 'habeas corpus', 'ação civil pública', 'mandado de segurança coletivo'], a: 0, e: 'O mandado de injunção combate a omissão normativa que inviabiliza direitos e liberdades constitucionais e prerrogativas inerentes à nacionalidade, à soberania e à cidadania.', ref: 'CF, art. 5º, LXXI', url: L.CF },
      { id: 'co3', s: 'const', q: 'A idade mínima para concorrer ao cargo de Deputado Federal é de:', o: ['18 anos', '21 anos', '30 anos', '35 anos'], a: 1, e: 'São condições de elegibilidade as idades mínimas de 35 anos (Presidente, Vice e Senador), 30 (Governador e Vice), 21 (Deputado Federal, Estadual ou Distrital, Prefeito, Vice e juiz de paz) e 18 (Vereador).', ref: 'CF, art. 14, § 3º, VI', url: L.CF },
      { id: 'co4', s: 'const', q: 'NÃO é cláusula pétrea expressa na Constituição de 1988:', o: ['a forma federativa de Estado', 'o voto direto, secreto, universal e periódico', 'a forma republicana de governo', 'a separação dos Poderes'], a: 2, e: 'O art. 60, § 4º, protege a forma federativa, o voto direto, secreto, universal e periódico, a separação dos Poderes e os direitos e garantias individuais. A forma republicana não está nessa lista.', ref: 'CF, art. 60, § 4º', url: L.CF },

      { id: 'ci1', s: 'civil', q: 'Após o Estatuto da Pessoa com Deficiência (Lei 13.146/2015), são absolutamente incapazes de exercer pessoalmente os atos da vida civil:', o: ['os menores de 16 anos', 'os menores de 18 anos', 'os ébrios habituais', 'os pródigos'], a: 0, e: 'Com a redação dada pela Lei 13.146/2015, só os menores de 16 anos são absolutamente incapazes. Ébrios habituais e pródigos passaram a ser relativamente incapazes (art. 4º).', ref: 'Código Civil, art. 3º', url: L.CC },
      { id: 'ci2', s: 'civil', q: 'Quando a lei não fixar prazo menor, a prescrição ocorre em:', o: ['3 anos', '5 anos', '10 anos', '20 anos'], a: 2, e: 'O prazo geral de prescrição do Código Civil é de dez anos, aplicável quando a lei não fixar prazo menor.', ref: 'Código Civil, art. 205', url: L.CC },
      { id: 'ci3', s: 'civil', q: 'A pretensão de reparação civil prescreve em:', o: ['1 ano', '3 anos', '5 anos', '10 anos'], a: 1, e: 'Prescreve em três anos a pretensão de reparação civil.', ref: 'Código Civil, art. 206, § 3º, V', url: L.CC },

      { id: 'pc1', s: 'pcivil', q: 'No procedimento comum do CPC, o réu pode oferecer contestação no prazo de:', o: ['5 dias', '10 dias', '15 dias', '30 dias'], a: 2, e: 'O prazo de contestação é de 15 dias. No CPC, os prazos processuais em dias são contados apenas em dias úteis (art. 219).', ref: 'CPC, art. 335', url: L.CPC },
      { id: 'pc2', s: 'pcivil', q: 'Na contagem de prazo em dias, estabelecido por lei ou pelo juiz, o CPC determina que se computem:', o: ['dias corridos', 'somente os dias úteis', 'dias corridos, excluídos apenas os feriados nacionais', 'dias úteis só para a Fazenda Pública'], a: 1, e: 'Na contagem de prazo em dias, computam-se somente os dias úteis. A regra vale para prazos processuais.', ref: 'CPC, art. 219', url: L.CPC },
      { id: 'pc3', s: 'pcivil', q: 'Os embargos de declaração devem ser opostos no prazo de:', o: ['5 dias', '8 dias', '10 dias', '15 dias'], a: 0, e: 'Os embargos de declaração são opostos em 5 dias, com indicação do erro, obscuridade, contradição ou omissão. Os demais recursos do CPC, em regra, têm prazo de 15 dias (art. 1.003, § 5º).', ref: 'CPC, art. 1.023', url: L.CPC },

      { id: 'pe1', s: 'penal', q: 'Quem, usando moderadamente dos meios necessários, repele injusta agressão, atual ou iminente, a direito seu ou de outrem, age em:', o: ['estado de necessidade', 'legítima defesa', 'estrito cumprimento do dever legal', 'exercício regular de direito'], a: 1, e: 'Esses são exatamente os requisitos da legítima defesa: agressão injusta, atual ou iminente, a direito próprio ou alheio, repelida com uso moderado dos meios necessários.', ref: 'Código Penal, art. 25', url: L.CP },
      { id: 'pe2', s: 'penal', q: 'Salvo disposição em contrário, a tentativa é punida com a pena do crime consumado:', o: ['sem qualquer redução', 'diminuída de um sexto a um terço', 'diminuída de um a dois terços', 'reduzida pela metade'], a: 2, e: 'Salvo disposição em contrário, pune-se a tentativa com a pena correspondente ao crime consumado, diminuída de um a dois terços.', ref: 'Código Penal, art. 14, parágrafo único', url: L.CP },
      { id: 'pe3', s: 'penal', q: 'São penalmente inimputáveis, ficando sujeitos às normas da legislação especial, os menores de:', o: ['16 anos', '18 anos', '21 anos', '14 anos'], a: 1, e: 'Os menores de 18 anos são penalmente inimputáveis e ficam sujeitos à legislação especial (ECA). A regra também está no art. 228 da Constituição.', ref: 'Código Penal, art. 27', url: L.CP },

      { id: 'pp1', s: 'ppenal', q: 'Estando o indiciado preso em flagrante ou preventivamente, o inquérito policial deve terminar, em regra, no prazo de:', o: ['5 dias', '10 dias', '15 dias', '30 dias'], a: 1, e: 'O inquérito deve terminar em 10 dias se o indiciado estiver preso e em 30 dias se estiver solto.', ref: 'CPP, art. 10', url: L.CPP },
      { id: 'pp2', s: 'ppenal', q: 'Fora dos crimes hediondos e equiparados, a prisão temporária tem prazo de:', o: ['5 dias, prorrogável por igual período em caso de extrema e comprovada necessidade', '10 dias, improrrogável', '30 dias, prorrogável por igual período', '15 dias, prorrogável uma vez'], a: 0, e: 'A prisão temporária dura 5 dias, prorrogáveis por igual período em caso de extrema e comprovada necessidade. Nos crimes hediondos e equiparados, o prazo é de 30 dias, prorrogáveis por igual período (Lei 8.072/90).', ref: 'Lei 7.960/89, art. 2º', url: L.TEMP },
      { id: 'pp3', s: 'ppenal', q: 'A titularidade privativa da ação penal pública é do(a):', o: ['autoridade policial', 'vítima ou seu representante legal', 'Ministério Público', 'juiz, de ofício'], a: 2, e: 'É função institucional do Ministério Público promover, privativamente, a ação penal pública. Nos crimes de ação pública, a vítima só age em caso de inércia do MP (ação penal privada subsidiária).', ref: 'CF, art. 129, I', url: L.CF },

      { id: 'tr1', s: 'trab', q: 'Pela Constituição, o aviso prévio é proporcional ao tempo de serviço, sendo no mínimo de:', o: ['8 dias', '15 dias', '30 dias', '60 dias'], a: 2, e: 'O aviso prévio é proporcional ao tempo de serviço, sendo no mínimo de 30 dias. A Lei 12.506/2011 acrescenta 3 dias por ano trabalhado, até o total de 90 dias.', ref: 'CF, art. 7º, XXI', url: L.CF },
      { id: 'tr2', s: 'trab', q: 'A duração normal do trabalho fixada pela Constituição é de até:', o: ['8 horas diárias e 40 semanais', '8 horas diárias e 44 semanais', '10 horas diárias e 48 semanais', '6 horas diárias e 36 semanais'], a: 1, e: 'A duração do trabalho normal não pode ser superior a 8 horas diárias e 44 semanais, facultada a compensação de horários e a redução da jornada por acordo ou convenção coletiva.', ref: 'CF, art. 7º, XIII', url: L.CF },
      { id: 'tr3', s: 'trab', q: 'Quanto aos créditos resultantes das relações de trabalho, a prescrição é de:', o: ['2 anos, contados da admissão', '5 anos, até o limite de 2 anos após a extinção do contrato', '10 anos, como no Código Civil', '3 anos, contados da lesão'], a: 1, e: 'O prazo prescricional é de cinco anos para os trabalhadores urbanos e rurais, até o limite de dois anos após a extinção do contrato de trabalho.', ref: 'CF, art. 7º, XXIX', url: L.CF },
      { id: 'tr4', s: 'trab', q: 'Após 12 meses de contrato, o empregado que faltou injustificadamente até 5 vezes tem direito a férias de:', o: ['20 dias corridos', '24 dias corridos', '30 dias corridos', '30 dias úteis'], a: 2, e: 'São 30 dias corridos de férias quando o empregado não houver faltado ao serviço mais de 5 vezes no período aquisitivo. O número de dias cai conforme as faltas aumentam.', ref: 'CLT, art. 130, I', url: L.CLT },

      { id: 'pt1', s: 'ptrab', q: 'No processo do trabalho, o não comparecimento do reclamante à audiência importa:', o: ['revelia e confissão quanto à matéria de fato', 'arquivamento da reclamação', 'julgamento antecipado em favor do reclamado', 'adiamento obrigatório da audiência'], a: 1, e: 'A ausência do reclamante importa o arquivamento da reclamação. A ausência do reclamado é que importa revelia, além de confissão quanto à matéria de fato.', ref: 'CLT, art. 844', url: L.CLT },
      { id: 'pt2', s: 'ptrab', q: 'No processo do trabalho, o prazo para interpor recurso ordinário é de:', o: ['5 dias', '8 dias', '10 dias', '15 dias'], a: 1, e: 'O prazo para interpor e contra-arrazoar os recursos trabalhistas é, em regra, de 8 dias. Os embargos de declaração são a exceção, com 5 dias.', ref: 'CLT, art. 895; Lei 5.584/70, art. 6º', url: L.L5584 },

      { id: 'ad1', s: 'adm', q: 'Qual destes NÃO é um princípio previsto expressamente no caput do art. 37 da Constituição?', o: ['legalidade', 'eficiência', 'razoabilidade', 'publicidade'], a: 2, e: 'O caput traz legalidade, impessoalidade, moralidade, publicidade e eficiência (LIMPE). A razoabilidade é princípio implícito.', ref: 'CF, art. 37, caput', url: L.CF },
      { id: 'ad2', s: 'adm', q: 'As pessoas jurídicas de direito público respondem pelos danos que seus agentes, nessa qualidade, causarem a terceiros:', o: ['somente se provada a culpa do agente', 'de forma objetiva, assegurado o regresso contra o agente em caso de dolo ou culpa', 'de forma subsidiária ao agente causador', 'apenas em caso de omissão'], a: 1, e: 'A responsabilidade do Estado por atos comissivos de seus agentes é objetiva (independe de culpa), com direito de regresso contra o responsável nos casos de dolo ou culpa.', ref: 'CF, art. 37, § 6º', url: L.CF },
      { id: 'ad3', s: 'adm', q: 'O servidor nomeado para cargo de provimento efetivo em virtude de concurso público adquire estabilidade após:', o: ['2 anos de efetivo exercício', '3 anos de efetivo exercício', '5 anos de efetivo exercício', 'a posse, imediatamente'], a: 1, e: 'São estáveis após três anos de efetivo exercício os servidores nomeados para cargo efetivo em virtude de concurso público. A avaliação especial de desempenho é condição para a aquisição.', ref: 'CF, art. 41', url: L.CF },

      { id: 'tb1', s: 'trib', q: 'Pela anterioridade nonagesimal, em regra, o tributo não pode ser cobrado antes de decorridos, da publicação da lei que o instituiu ou aumentou:', o: ['30 dias', '60 dias', '90 dias', '120 dias'], a: 2, e: 'Em regra, são necessários 90 dias da publicação da lei, além da anterioridade do exercício, ressalvadas as exceções do art. 150, § 1º.', ref: 'CF, art. 150, III, "c"', url: L.CF },
      { id: 'tb2', s: 'trib', q: 'A imunidade recíproca entre União, Estados, Distrito Federal e Municípios veda a instituição de:', o: ['qualquer tributo entre os entes', 'impostos sobre patrimônio, renda ou serviços uns dos outros', 'taxas pela prestação de serviços públicos', 'contribuições de melhoria'], a: 1, e: 'A imunidade recíproca alcança apenas impostos sobre patrimônio, renda ou serviços uns dos outros. Taxas e contribuições não estão abrangidas.', ref: 'CF, art. 150, VI, "a"', url: L.CF },
      { id: 'tb3', s: 'trib', q: 'Segundo o CTN, NÃO é característica do tributo:', o: ['ser prestação pecuniária compulsória', 'ser instituído em lei', 'constituir sanção de ato ilícito', 'ser cobrado mediante atividade administrativa plenamente vinculada'], a: 2, e: 'Tributo é prestação pecuniária compulsória, em moeda ou cujo valor nela se possa exprimir, que NÃO constitua sanção de ato ilícito, instituída em lei e cobrada mediante atividade administrativa plenamente vinculada. Multa não é tributo.', ref: 'CTN, art. 3º', url: L.CTN },

      { id: 'em1', s: 'emp', q: 'Na sociedade limitada, a responsabilidade de cada sócio:', o: ['é ilimitada e subsidiária', 'é restrita ao valor de suas quotas, mas todos respondem solidariamente pela integralização do capital social', 'é sempre solidária e ilimitada perante terceiros', 'alcança apenas os sócios administradores'], a: 1, e: 'Cada sócio responde pelo valor de suas quotas, mas todos respondem solidariamente pela integralização do capital social.', ref: 'Código Civil, art. 1.052', url: L.CC },
      { id: 'em2', s: 'emp', q: 'O cheque emitido no lugar onde deve ser pago deve ser apresentado para pagamento no prazo de:', o: ['15 dias', '30 dias', '60 dias', '90 dias'], a: 1, e: 'O prazo de apresentação é de 30 dias quando emitido no lugar onde deve ser pago e de 60 dias quando emitido em outro lugar do País ou no exterior.', ref: 'Lei 7.357/85, art. 33', url: L.CHEQUE },

      { id: 'dh1', s: 'dh', q: 'De acordo com o Pacto de San José da Costa Rica e a jurisprudência do STF, a prisão civil por dívida é admitida:', o: ['para o depositário infiel e o devedor de alimentos', 'apenas para o devedor de alimentos', 'apenas para o depositário infiel', 'em nenhuma hipótese'], a: 1, e: 'A Convenção Americana só admite a prisão civil do devedor de alimentos (art. 7.7). O STF fixou na Súmula Vinculante 25 que é ilícita a prisão civil do depositário infiel, qualquer que seja a modalidade do depósito.', ref: 'Decreto 678/92, art. 7.7; Súmula Vinculante 25', url: L.SJCR },

      { id: 'cd1', s: 'cons', q: 'Na compra feita fora do estabelecimento comercial, como pela internet, o consumidor pode desistir do contrato no prazo de:', o: ['7 dias', '15 dias', '30 dias', '90 dias'], a: 0, e: 'O direito de arrependimento é de 7 dias, contados da assinatura ou do ato de recebimento do produto ou serviço, com devolução imediata dos valores pagos.', ref: 'CDC, art. 49', url: L.CDC },

      { id: 'ec1', s: 'eca', q: 'Para o Estatuto da Criança e do Adolescente, considera-se adolescente a pessoa:', o: ['de até 12 anos incompletos', 'entre 12 e 18 anos de idade', 'entre 14 e 18 anos de idade', 'entre 16 e 21 anos de idade'], a: 1, e: 'Criança é a pessoa até 12 anos incompletos; adolescente, entre 12 e 18 anos de idade.', ref: 'ECA, art. 2º', url: L.ECA },

      { id: 'am1', s: 'amb', q: 'A responsabilidade civil do poluidor por danos causados ao meio ambiente e a terceiros é:', o: ['subjetiva, dependente de dolo', 'subjetiva, dependente de culpa grave', 'objetiva, independente da existência de culpa', 'excluída se houver licença ambiental'], a: 2, e: 'O poluidor é obrigado, independentemente da existência de culpa, a indenizar ou reparar os danos causados ao meio ambiente e a terceiros. A licença não afasta o dever de reparar.', ref: 'Lei 6.938/81, art. 14, § 1º', url: L.PNMA },

      { id: 'in1', s: 'inter', q: 'Os tratados internacionais sobre direitos humanos aprovados em cada Casa do Congresso, em dois turnos, por três quintos dos votos dos respectivos membros, equivalem a:', o: ['leis ordinárias', 'leis complementares', 'emendas constitucionais', 'normas supralegais, abaixo da Constituição'], a: 2, e: 'Aprovados pelo rito do art. 5º, § 3º, esses tratados equivalem às emendas constitucionais. Os tratados de direitos humanos aprovados sem esse rito têm status supralegal, segundo o STF.', ref: 'CF, art. 5º, § 3º', url: L.CF },

      { id: 'fi1', s: 'filo', q: 'Na Teoria Pura do Direito, de Hans Kelsen, o fundamento último de validade da ordem jurídica é:', o: ['o direito natural', 'a norma fundamental pressuposta', 'a vontade geral do povo', 'o costume reiterado'], a: 1, e: 'Para Kelsen, cada norma retira validade de uma norma superior, até a norma fundamental (Grundnorm), que não é posta, mas pressuposta, e fecha o sistema.', ref: 'Kelsen, Teoria Pura do Direito, cap. V', url: '' },

      { id: 'el1', s: 'elei', q: 'Segundo a Constituição, o alistamento eleitoral e o voto são facultativos para:', o: ['os maiores de 60 anos', 'os maiores de 70 anos', 'os servidores públicos', 'os maiores de 18 e menores de 21 anos'], a: 1, e: 'São facultativos para os analfabetos, os maiores de 70 anos e os maiores de 16 e menores de 18 anos. Para os demais maiores de 18 anos, são obrigatórios.', ref: 'CF, art. 14, § 1º, II', url: L.CF },

      { id: 'pv1', s: 'prev', q: 'Segundo a Constituição, nenhum benefício do regime geral de previdência que substitua o salário de contribuição ou o rendimento do trabalho do segurado terá valor mensal inferior:', o: ['a meio salário mínimo', 'ao salário mínimo', 'à média das últimas 12 contribuições', 'ao piso salarial da categoria'], a: 1, e: 'A Constituição garante que o benefício que substitui a renda do trabalho não pode ser menor que o salário mínimo.', ref: 'CF, art. 201, § 2º', url: L.CF },
      { id: 'fn1', s: 'fin', q: 'Pela Lei de Responsabilidade Fiscal, a despesa total com pessoal da União não pode exceder, em cada período de apuração, o percentual da receita corrente líquida de:', o: ['40%', '50%', '60%', '70%'], a: 1, e: 'Os limites são de 50% para a União e de 60% para Estados e Municípios.', ref: 'LC 101/2000, art. 19, I', url: L.LRF }
    ]
  };
})();
