// Normalização de texto e comparação de respostas.
// Regras: ignora maiúsculas, espaços, pontuação, apóstrofos e acentos; aceita contrações
// (expande "isn't" -> "is not"); NUNCA remove a negação; converte dígitos simples em palavras.
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {};

  var CONTR = {
    "i'm": 'i am', "can't": 'can not', "cannot": 'can not', "won't": 'will not', "shan't": 'shall not',
    "let's": 'let us', "he's": 'he is', "she's": 'she is', "it's": 'it is', "that's": 'that is', "what's": 'what is',
    "where's": 'where is', "who's": 'who is', "there's": 'there is', "here's": 'here is', "how's": 'how is', "when's": 'when is'
  };
  var NUM = {
    en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
    pt: ['zero', 'um', 'dois', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez']
  };
  var PT_COLLOQ = { pra: 'para', pro: 'para o', ta: 'esta', vc: 'voce', vcs: 'voces', ce: 'voce' };
  // Palavras que soam igual em inglês: na fala, o reconhecedor não tem como distingui-las.
  var HOMO_GROUPS = [
    ['i', 'eye', 'aye'], ['their', 'there', "they're"], ['to', 'too', 'two'], ['for', 'four'], ['no', 'know'], ['new', 'knew'],
    ['hear', 'here'], ['buy', 'by', 'bye'], ['write', 'right'], ['see', 'sea', 'c'], ['our', 'hour'], ['would', 'wood'], ['be', 'bee', 'b'],
    ['which', 'witch'], ['whose', "who's"], ['your', "you're"], ['its', "it's"], ['one', 'won'], ['read', 'reed'], ['so', 'sew', 'sow'],
    ['or', 'oar', 'ore'], ['in', 'inn'], ['not', 'knot'], ['some', 'sum'], ['you', 'u', 'ewe'], ['are', 'r'], ['why', 'y'], ['we', 'wee'],
    ['him', 'hymn'], ['do', 'due', 'dew'], ['ball', 'bawl'], ['time', 'thyme'], ['hi', 'high'], ['hello', 'hallo'], ['an', 'ann', 'anne'],
    ['all', 'awl'], ['the', 'thee'], ['ok', 'okay']
  ];
  var HOMO = {};
  HOMO_GROUPS.forEach(function (g) { g.forEach(function (w) { if (!HOMO[w]) HOMO[w] = g[0]; }); });

  function base(text) {
    return String(text == null ? '' : text).toLowerCase()
      .replace(/[‘’ʼ`´]/g, "'").replace(/[“”"«»]/g, ' ')
      .replace(/[.,!?;:()\[\]{}…¿¡\/\\\-–—_*]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function stripDia(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  function expandToken(t) {
    if (CONTR[t]) return CONTR[t];
    if (t.indexOf("'") < 0) return t;
    if (/n't$/.test(t)) return t.slice(0, -3) + ' not';
    if (/'re$/.test(t)) return t.slice(0, -3) + ' are';
    if (/'ve$/.test(t)) return t.slice(0, -3) + ' have';
    if (/'ll$/.test(t)) return t.slice(0, -3) + ' will';
    if (/'d$/.test(t)) return t.slice(0, -2) + ' would';
    if (/'m$/.test(t)) return t.slice(0, -2) + ' am';
    return t;
  }

  // lang: 'en' | 'pt'.  opts.strict = não expande contrações (exercícios de contração).
  function normalize(text, lang, opts) {
    opts = opts || {};
    var toks = base(text).split(' ').filter(Boolean);
    if (lang === 'en' && !opts.strict) toks = toks.map(expandToken).join(' ').split(' ');
    var nums = NUM[lang] || NUM.en;
    toks = toks.map(function (t) {
      if (!opts.strict) t = t.replace(/'/g, '');
      t = stripDia(t);
      if (/^\d+$/.test(t) && +t <= 10) t = nums[+t];
      if (lang === 'pt' && PT_COLLOQ[t]) t = PT_COLLOQ[t];
      return t;
    });
    return toks.join(' ').replace(/\s+/g, ' ').trim();
  }

  function homoKey(text) {
    return base(text).split(' ').map(function (t) { return HOMO[t] || HOMO[t.replace(/'/g, '')] || t.replace(/'/g, ''); }).join(' ');
  }

  var ARTICLES = { en: /^(a|an|the) (?=.)/, pt: /^(o|a|os|as|um|uma) (?=.)/ };

  function lev(a, b) {
    if (a === b) return 0;
    var m = a.length, n = b.length, i, j, prev = [], cur = [];
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur = [i];
      for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }

  function prepare(card) {
    if (card._acc) return card;
    var acc = {}, nosp = {}, homo = {}, list = [];
    (card.accepted || []).forEach(function (a) {
      var n = normalize(a, card.answerLang, { strict: card.strict });
      if (!n || acc[n]) return;
      acc[n] = true; list.push(n);
      nosp[n.replace(/ /g, '')] = true;
      if (card.answerLang === 'en' && !card.strict) homo[homoKey(a)] = true;
    });
    card._acc = acc; card._nosp = nosp; card._homo = homo; card._list = list;
    return card;
  }

  // alts: [{transcript, confidence}] (várias hipóteses do reconhecedor).  opts.input: 'voice' | 'typed'
  // Retorna {verdict: 'correct' | 'incorrect' | 'doubt' | 'empty', transcript, how, near}
  function check(card, alts, opts) {
    opts = opts || {};
    prepare(card);
    var lang = card.answerLang, strict = !!card.strict, i, n, na;
    alts = (alts || []).filter(function (a) { return a && String(a.transcript || '').trim(); });
    if (!alts.length) return { verdict: 'empty', transcript: '' };
    for (i = 0; i < alts.length; i++) {
      n = normalize(alts[i].transcript, lang, { strict: strict });
      if (!n) continue;
      if (card._acc[n]) return { verdict: 'correct', transcript: alts[i].transcript, how: 'exata' };
      na = n.replace(ARTICLES[lang] || ARTICLES.en, '');
      if (!strict && na !== n && card._acc[na]) return { verdict: 'correct', transcript: alts[i].transcript, how: 'artigo' };
      if (n.length >= 5 && card._nosp[n.replace(/ /g, '')]) return { verdict: 'correct', transcript: alts[i].transcript, how: 'espacos' };
    }
    if (opts.input === 'voice' && lang === 'en' && !strict) {
      for (i = 0; i < alts.length; i++) {
        if (card._homo[homoKey(alts[i].transcript)]) return { verdict: 'correct', transcript: alts[i].transcript, how: 'homofono' };
      }
    }
    var first = alts[0], nf = normalize(first.transcript, lang, { strict: strict }), near = false;
    card._list.forEach(function (a) {
      var thr = a.length <= 4 ? 1 : a.length <= 9 ? 2 : 3;
      if (lev(nf, a) <= thr) near = true;
    });
    var lowConf = typeof first.confidence === 'number' && first.confidence > 0 && first.confidence < 0.45;
    if (opts.input === 'voice' && (near || lowConf)) return { verdict: 'doubt', transcript: first.transcript, near: near };
    return { verdict: 'incorrect', transcript: first.transcript, near: near };
  }

  ET.normalize = normalize;
  ET.match = { check: check, prepare: prepare, lev: lev, homoKey: homoKey };
  if (typeof module !== 'undefined') module.exports = ET;
})(typeof globalThis !== 'undefined' ? globalThis : this);
