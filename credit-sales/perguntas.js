/* Tipos de pergunta dos clientes e o áudio de resposta da Ana de cada um (usado pelo painel Conversas e pelo CRM).
   Cada tipo: key do áudio em media_assets (resp-*), nome, regex sobre a última mensagem do cliente (sem acento, minúscula).
   A ordem importa: o mais específico vem primeiro. Tipo novo = uma linha aqui + uma linha em media_assets. */
(function(){
 var T=[
  ['resp-restricao','Nome sujo / restrição',/nome sujo|sujo\b|restri[cç]|\bspc\b|serasa|negativ|\bscore\b|nome limpo/],
  ['resp-conjuge','Falar com esposa / marido',/(falar|conversar|ver|combinar) (com|c\/) (a |o |minha |meu )?(esposa|mulher|marido|esposo|fam[ií]lia|namorad[oa])|minha (esposa|mulher)|meu (marido|esposo)|conversar em casa/],
  ['resp-pensar','Preciso pensar',/(preciso|vou|deixa eu|quero) (pensar|ver melhor|analisar)|vou ver (e|e te|isso)|depois (eu )?(te )?(falo|chamo|retorno|aviso)|te aviso depois|deixa eu ver/],
  ['resp-data-pagamento','Só recebe em outra data',/(s[oó]|quando|que dia) (eu )?recebo|recebo (dia|no|s[oó])|d[eé]cimo (dia )?[uú]til|quinto dia [uú]til|s[oó] (posso )?pagar (dia|depois)|pago (dia|s[oó])|dia do (meu )?pagamento|d[eé]cimo terceiro|13[oº]?\s?sal[aá]rio/],
  ['resp-vitor','Funciona mesmo? / alguém já foi contemplado',/alg(u[eé]m|uma pessoa) (j[aá] )?(foi )?contemplad|j[aá] (teve|tem) (algu[eé]m )?contemplad|funciona mesmo|isso funciona|[eé] verdade|[eé] mentira|tem (prova|depoimento|v[ií]deo)|casos? (real|reais)|cliente.{0,15}contemplad/],
  ['resp-desistir','Desistir / cancelar',/desist|cancel|sair do (grupo|plano)|n[aã]o quero mais pagar|multa/],
  ['resp-pos-contemplacao','Depois de contemplado',/depois de (ser )?contemplad|ap[oó]s (a )?contempla|pos.?contempla|contemplad[oa].{0,20}(pago|pagar|parcela|usar|retirar)/],
  ['resp-contemplacao','Contemplação / sorteio',/contempla|sorteio|sortear|quando (eu )?(vou )?(ganh|pego|receb)/],
  ['resp-lance','Lance / lance embutido',/\blances?\b|embutid|dar um lance|ofertar/],
  ['resp-taxas','Taxas / juros',/\btaxas?\b|juros|adm(inistra)|fundo de reserva|custo extra|tem algum custo/],
  ['resp-seguro','É seguro? / confiança',/e seguro|[eé] confi[aá]vel|golpe|fraude|\bseguro\b|\bseguran[cç]a|empresa (e|[eé]) (s[eé]ria|real)|\bcnpj\b/],
  ['resp-documentos','Documentos',/document|\bcpf\b|\brg\b|comprovante de|o que (eu )?preciso (pra|para|levar|enviar)|o que precisa/],
  ['resp-boleto','Financiamento / boleto',/financ|boleto|carn[eê]/],
  ['resp-entrada','Entrada',/\bentrada\b|sinal\b|preciso (dar|pagar) (uma )?entrada|primeira parcela/],
  ['resp-pagamento','Forma de pagamento',/\bpix\b|cart[aã]o|d[eé]bito|como (eu )?pago|forma de pagamento|pagar (a|as) parcela|d[aá] pra pagar|vencimento|data de pagamento|escolher o dia|2.? via|segunda via/],
  ['resp-local','Onde fica / presencial',/onde (fica|voc[eê]s|vcs|[eé] a)|endere[cç]o|cidade|presencial|escrit[oó]rio|loja/],
  ['resp-carro-casa','Carro, casa, imóvel',/\bcarro\b|\bcasa\b|im[oó]vel|apartamento|\bapto?\b|terreno|autom[oó]vel|\bhb20\b|\bonix\b|\bstrada\b/],
  ['resp-contratar','Como contratar',/como (eu )?(fa[cç]o|contrato|fecho|entro|compro|consigo)|quero (contratar|fechar|entrar|comprar)|como (funciona )?(pra|para) (contratar|entrar|fechar)|vamos fechar|pode fechar/],
  ['resp-motos','Quais motos',/qua(l|is) (as )?motos?|que motos?|aceitam? moto|trabalha[m]? com (moto|kawasaki|honda|yamaha)|tem (a )?(z\s?\d{3}|cg|lander|moto)|modelos?\b|\bz\s?\d{3}\b|\bcg\s?\d{3}\b|\blander\b|\bninja\b|\bbiz\b|\bpop\b|\bpcx\b/],
  ['resp-parcelas','Quantas parcelas / valor mensal',/quantas parcelas|valor (da|das) parcela|parcela (de|fica|m[ií]nima)|quanto (fica|[eé]) (a|por) parcela|parcelas? (mensais?|por m[eê]s)/],
  ['resp-prazo','Prazo',/prazo|quantos meses|em quantos meses|quanto tempo|quantos anos|dura quanto|\b\d+\s?meses\b/],
  ['resp-carta','Como funciona a carta',/como funciona (a )?carta|carta de cr[eé]dito funciona|dinheiro do banco|[eé] do banco|como (a )?carta/],
  ['resp-tabela','Preço / tabela',/pre[cç]o|tabela|valores?\b|quanto (custa|fica|sai|[eé])|simul|cartas?|cr[eé]dito de|me passa os valores|quanto (eu )?pago/],
  ['resp-consorcio','É consórcio? / como funciona',/cons[oó]rcio|como (isso )?funciona|que (que )?[eé] isso|o que [eé] (isso|esse)|me explica|explica/]
 ];
 var norm=function(t){return String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase()};
 function classify(text){var n=norm(text);if(!n.trim())return null;
  for(var i=0;i<T.length;i++){var r=T[i][2];if(r.test(n)||r.test(String(text).toLowerCase()))return T[i][0]}
  return null}
 window.csPerg={TOPICS:T.map(function(t){return {key:t[0],label:t[1]}}),classify:classify,
  label:function(k){var t=T.filter(function(x){return x[0]===k})[0];return t?t[1]:''}};
})();
