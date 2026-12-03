// Geração dos cards de estudo a partir dos 200 itens-base + exercícios derivados do verbo to be.
// Os exercícios derivados NÃO alteram a contagem dos 200 itens-base e têm IDs estáveis ("tobe.*").
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {};
  var X = function () { return ET.context; };

  var MODES = [
    { id: 'pt_en', nome: 'Português → Inglês', desc: 'Veja em português e responda em inglês.', dir: 'pt_en' },
    { id: 'en_pt', nome: 'Inglês → Português', desc: 'Veja e ouça em inglês; responda o significado.', dir: 'en_pt' },
    { id: 'listening', nome: 'Audição', desc: 'Só o áudio em inglês, sem texto. Diga o que significa.', dir: 'en_pt', needsTTS: true },
    { id: 'visual', nome: 'Visual', desc: 'Só a imagem. Diga em inglês o que ela mostra.', dir: 'pt_en' },
    { id: 'repeat', nome: 'Escutar e repetir', desc: 'Ouça a pronúncia e repita em voz alta.', dir: 'pt_en' },
    { id: 'sentences', nome: 'Frases', desc: 'Monte a frase inteira em inglês.', dir: 'pt_en' },
    { id: 'tobe', nome: 'Verbo to be', desc: 'Presente, passado, negativa, pergunta e contrações.', dir: 'pt_en' }
  ];

  function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function uniq(a) { var seen = {}; return a.filter(function (x) { if (!x || seen[x]) return false; seen[x] = 1; return true; }); }

  // Troca a palavra/expressão-alvo por lacunas ("___" por palavra). Retorna null se não encontrar.
  function gapify(sentence, target) {
    var words = String(target).replace(/[?!.]/g, '').trim().split(/\s+/);
    var re = new RegExp("(^|[^A-Za-z'])(" + words.map(esc).join('\\s+') + ")(?![A-Za-z'])", 'i');
    if (!re.test(sentence)) return null;
    return sentence.replace(re, function (m, pre) { return pre + words.map(function () { return '___'; }).join(' '); });
  }
  function fill(gapped, filler) { return gapped.replace(/___(?: ___)*/, filler); }
  function ptSpeak(pt) { return String(pt).replace(/\([^)]*\)/g, '').replace(/\s*\/\s*/g, ' ou ').replace(/\s+/g, ' ').trim(); }

  function isAux(it) { return !it.respostas_pt.length; }
  function isCtx(it) { return it.modo_recomendado === 'contexto' && !!it.exemplo_en && !X().HINTS[it.id]; }
  function fillers(it) {
    return it.respostas_en.filter(function (a) { return !(/^to \S/.test(a) && a.toLowerCase() !== it.ingles.toLowerCase()); });
  }
  function sentenceAlts(it) {
    var g = gapify(it.exemplo_en, it.ingles);
    var out = [it.exemplo_en];
    if (g) fillers(it).forEach(function (f) { out.push(fill(g, f)); });
    return uniq(out.concat(X().EN_SENT_EXTRA[it.id] || []));
  }

  function baseCard(it, mode, dir) {
    return { key: it.id + ':' + mode, wordId: it.id, exerciseId: null, mode: mode, direction: dir, image: it.imagem_svg, categoria: it.categoria,
      en: it.ingles, pt: it.portugues, showImage: 'always', hint: X().HINTS[it.id] || '', affectsProgress: true, strict: false };
  }

  function buildCard(it, mode) {
    var C = X(), c, g;
    if (mode === 'pt_en') {
      c = baseCard(it, mode, 'pt_en'); c.answerLang = 'en';
      if (isCtx(it) && (g = gapify(it.exemplo_en, it.ingles))) {
        c.kind = 'gap'; c.label = 'Complete a frase em inglês'; c.main = it.exemplo_pt; c.gap = g; c.sub = 'Sentido: ' + it.portugues;
        c.tip = 'Diga só o que falta ou a frase inteira.';
        c.accepted = uniq(fillers(it).concat(sentenceAlts(it)));
        c.speakPrompt = { text: it.exemplo_pt, lang: 'pt' }; c.answer = it.exemplo_en; c.answerNote = it.ingles + ' = ' + it.portugues;
        c.speakAnswer = { text: it.exemplo_en, lang: 'en' };
      } else {
        c.kind = 'word'; c.label = 'Como se diz em inglês?'; c.main = it.portugues;
        c.accepted = uniq(it.respostas_en.concat(C.EXTRA_EN[it.id] || []));
        c.speakPrompt = { text: ptSpeak(it.portugues), lang: 'pt' }; c.answer = it.ingles; c.answerNote = it.portugues;
        c.speakAnswer = { text: it.ingles, lang: 'en' };
      }
      return c;
    }
    if (mode === 'en_pt' || mode === 'listening') {
      c = baseCard(it, mode, 'en_pt'); c.answerLang = 'pt'; c.showImage = 'after';
      var ctx = C.CTX[it.id];
      if (isAux(it)) {
        c.kind = 'sentence'; c.label = 'Traduza a frase para o português'; c.main = it.exemplo_en; c.highlight = it.ingles;
        c.sub = '“' + it.ingles + '” aqui é ' + it.portugues + ' — não tem tradução isolada.';
        c.accepted = uniq(ctx.s); c.answer = it.exemplo_pt; c.answerNote = it.exemplo_en;
        c.speakPrompt = { text: it.exemplo_en, lang: 'en' };
      } else if (isCtx(it)) {
        c.kind = 'context'; c.label = 'O que significa a parte destacada nesta frase?'; c.main = it.exemplo_en; c.highlight = it.ingles;
        c.tip = 'Vale o significado da parte destacada ou a tradução da frase.';
        c.accepted = uniq(ctx.w.concat(ctx.s)); c.answer = it.portugues; c.answerNote = it.exemplo_en + ' — ' + it.exemplo_pt;
        c.speakPrompt = { text: it.exemplo_en, lang: 'en' };
      } else {
        c.kind = 'word'; c.label = 'O que significa em português?'; c.main = it.ingles;
        c.accepted = uniq(it.respostas_pt.concat(C.EXTRA_PT[it.id] || [])); c.answer = it.portugues; c.answerNote = it.ingles;
        c.speakPrompt = { text: it.ingles, lang: 'en' };
      }
      c.speakAnswer = { text: c.speakPrompt.text, lang: 'en' };
      if (mode === 'listening') {
        c.hideText = true; c.forceSpeak = true; c.requiresAudio = true; c.hint = '';
        c.label = c.kind === 'word' ? 'Ouça e diga o que significa em português' : c.kind === 'sentence' ? 'Ouça a frase e traduza para o português' : 'Ouça a palavra e a frase; diga o significado';
        if (c.kind === 'context') c.speakPrompt = { text: it.ingles.replace(/[?]/g, '') + '. ' + it.exemplo_en, lang: 'en' };
        c.sub = ''; c.tip = c.kind === 'context' ? 'Vale o significado da palavra ou a tradução da frase.' : '';
      }
      return c;
    }
    if (mode === 'visual') {
      if (!C.VISUAL[it.id]) return null;
      c = baseCard(it, mode, 'pt_en'); c.answerLang = 'en'; c.kind = 'visual'; c.label = 'O que a imagem mostra? Responda em inglês'; c.main = ''; c.hint = '';
      c.accepted = uniq(it.respostas_en.concat(C.EXTRA_EN[it.id] || [], C.VISUAL[it.id]));
      c.answer = it.ingles; c.answerNote = it.portugues; c.speakAnswer = { text: it.ingles, lang: 'en' };
      return c;
    }
    if (mode === 'repeat') {
      c = baseCard(it, mode, 'pt_en'); c.answerLang = 'en'; c.kind = 'repeat'; c.label = 'Escute e repita';
      var useSentence = isCtx(it);
      c.main = useSentence ? it.exemplo_en : it.ingles; c.sub = useSentence ? it.exemplo_pt : it.portugues;
      c.accepted = useSentence ? sentenceAlts(it).slice(0, 1) : uniq(it.respostas_en.filter(function (a) { return !/^to \S/.test(a) || a === it.ingles; }));
      c.speakPrompt = { text: c.main, lang: 'en' }; c.forceSpeak = true; c.answer = c.main; c.answerNote = c.sub; c.speakAnswer = null;
      c.affectsProgress = false; // a resposta está visível: conta como prática, não muda o agendamento
      return c;
    }
    if (mode === 'sentences') {
      if (!it.exemplo_en) return null;
      c = baseCard(it, mode, 'pt_en'); c.answerLang = 'en'; c.kind = 'sentence'; c.label = 'Diga esta frase em inglês'; c.main = it.exemplo_pt;
      c.accepted = sentenceAlts(it); c.speakPrompt = { text: it.exemplo_pt, lang: 'pt' }; c.answer = it.exemplo_en; c.answerNote = it.exemplo_pt;
      c.speakAnswer = { text: it.exemplo_en, lang: 'en' };
      return c;
    }
    return null;
  }

  // ---------- Exercícios derivados do verbo to be ----------
  var SUBJ = [
    { k: 'i', en: 'I', pt: 'Eu', pres: 'am', past: 'was', ppres: 'estou', ppast: 'estava', aff: 22, neg: 29, q: 32, place: ['at home', 'em casa'] },
    { k: 'you', en: 'You', pt: 'Você', pres: 'are', past: 'were', ppres: 'está', ppast: 'estava', aff: 23, neg: 23, q: 33, place: ['at work', 'no trabalho'] },
    { k: 'he', en: 'He', pt: 'Ele', pres: 'is', past: 'was', ppres: 'está', ppast: 'estava', aff: 24, neg: 30, q: 34, place: ['here', 'aqui'] },
    { k: 'she', en: 'She', pt: 'Ela', pres: 'is', past: 'was', ppres: 'está', ppast: 'estava', aff: 25, neg: 25, q: 35, place: ['at school', 'na escola'] },
    { k: 'it', en: 'It', pt: '', pres: 'is', past: 'was', ppres: 'Está', ppast: 'Estava', aff: 26, neg: 26, q: 36, place: ['on the table', 'na mesa'] },
    { k: 'we', en: 'We', pt: 'Nós', pres: 'are', past: 'were', ppres: 'estamos', ppast: 'estávamos', aff: 27, neg: 27, q: 37, place: ['in Brazil', 'no Brasil'] },
    { k: 'they', en: 'They', pt: 'Eles', pres: 'are', past: 'were', ppres: 'estão', ppast: 'estavam', aff: 28, neg: 31, q: 38, place: ['at home', 'em casa'] }
  ];
  var NEG = { am: ['am not'], is: ['is not', "isn't"], are: ['are not', "aren't"], was: ['was not', "wasn't"], were: ['were not', "weren't"] };
  var CONTRACTIONS = [
    ['i', 'I am', ["I'm"], 'eu sou / estou', 22], ['you', 'you are', ["you're"], 'você é / está', 23], ['he', 'he is', ["he's"], 'ele é / está', 24],
    ['she', 'she is', ["she's"], 'ela é / está', 25], ['it', 'it is', ["it's"], 'é / está', 26], ['we', 'we are', ["we're"], 'nós somos / estamos', 27],
    ['they', 'they are', ["they're"], 'eles são / estão', 28], ['isnot', 'is not', ["isn't"], 'não é / não está', 30], ['arenot', 'are not', ["aren't"], 'não são / não estão', 31],
    ['wasnot', 'was not', ["wasn't"], 'não era / não estava', 39], ['werenot', 'were not', ["weren't"], 'não eram / não estavam', 40],
    ['inot', 'I am not', ["I'm not"], 'eu não sou / não estou', 29], ['henot', 'he is not', ["he isn't", "he's not"], 'ele não é / não está', 30],
    ['theynot', 'they are not', ["they aren't", "they're not"], 'eles não são / não estão', 31]
  ];
  var FORMS = [
    ['be1', 'I want to ___ happy.', 'Eu quero ser feliz.', 'be'], ['be2', 'It will ___ fine.', 'Vai ficar tudo bem.', 'be'],
    ['being1', 'She is ___ kind.', 'Ela está sendo gentil.', 'being'], ['being2', 'You are ___ very patient.', 'Você está sendo muito paciente.', 'being'],
    ['been1', 'I have ___ here before.', 'Eu já estive aqui antes.', 'been'], ['been2', 'We have ___ friends for years.', 'Somos amigos há anos.', 'been']
  ];

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function tobeCard(id, wordId, fields) {
    var c = { key: id, wordId: wordId, exerciseId: id, mode: 'tobe', direction: 'pt_en', image: 'assets/cards/' + ('00' + wordId).slice(-3) + '.svg', categoria: 'Verbo to be',
      showImage: 'always', hint: '', affectsProgress: false, derived: true, strict: false, answerLang: 'en', kind: 'gap' };
    for (var k in fields) c[k] = fields[k];
    c.en = c.answer; c.pt = c.main;
    return c;
  }
  function buildToBe() {
    var out = [];
    SUBJ.forEach(function (s) {
      ['pres', 'past'].forEach(function (tense) {
        var v = s[tense], pv = tense === 'pres' ? s.ppres : s.ppast, tail = tense === 'past' ? ' yesterday' : '', ptail = tense === 'past' ? ' ontem' : '';
        var tn = tense === 'pres' ? 'presente' : 'passado', base = tense === 'past' ? (v === 'was' ? 39 : 40) : null;
        var ptS = function (neg, q) { return cap(((s.pt ? s.pt + ' ' : '') + (neg ? 'não ' : '') + pv.toLowerCase() + ' ' + s.place[1] + ptail).trim()) + (q ? '?' : '.'); };
        var full = s.en + ' ' + v + ' ' + s.place[0] + tail;
        out.push(tobeCard('tobe.' + tense + '.aff.' + s.k, base || s.aff, { label: 'Complete com o verbo to be (' + tn + ', afirmativa)', main: ptS(false), gap: s.en + ' ___ ' + s.place[0] + tail + '.',
          accepted: [v, full], answer: full + '.', answerNote: ptS(false), speakPrompt: { text: ptS(false), lang: 'pt' }, speakAnswer: { text: full, lang: 'en' }, tip: 'Diga só o verbo ou a frase inteira.' }));
        var negFull = NEG[v].map(function (n) { return s.en + ' ' + n + ' ' + s.place[0] + tail; });
        out.push(tobeCard('tobe.' + tense + '.neg.' + s.k, base || s.neg, { label: 'Complete com o verbo to be (' + tn + ', negativa)', main: ptS(true), gap: s.en + ' ___ ___ ' + s.place[0] + tail + '.',
          accepted: NEG[v].concat(negFull), answer: negFull[0] + '.', answerNote: ptS(true) + (NEG[v][1] ? '  Contração: ' + NEG[v][1] : ''), speakPrompt: { text: ptS(true), lang: 'pt' }, speakAnswer: { text: negFull[0], lang: 'en' }, tip: 'Forma completa ou contraída.' }));
        var qFull = cap(v) + ' ' + (s.en === 'I' ? 'I' : s.en.toLowerCase()) + ' ' + s.place[0] + tail;
        out.push(tobeCard('tobe.' + tense + '.q.' + s.k, base || s.q, { label: 'Complete a pergunta (' + tn + ')', main: ptS(false, true), gap: '___ ' + (s.en === 'I' ? 'I' : s.en.toLowerCase()) + ' ' + s.place[0] + tail + '?',
          accepted: [v, qFull], answer: qFull + '?', answerNote: ptS(false, true), speakPrompt: { text: ptS(false, true), lang: 'pt' }, speakAnswer: { text: qFull, lang: 'en' }, tip: 'Diga só o verbo ou a pergunta inteira.' }));
      });
    });
    CONTRACTIONS.forEach(function (c) {
      out.push(tobeCard('tobe.contr.' + c[0], c[4], { kind: 'word', strict: true, label: 'Qual é a forma contraída?', main: c[1], sub: c[3], accepted: c[2], answer: c[2].join('  ou  '), answerNote: c[1] + ' = ' + c[3],
        speakPrompt: { text: c[1], lang: 'en' }, speakAnswer: { text: c[2][0], lang: 'en' }, tip: 'Na fala, pronuncie a forma curta; ao digitar, use o apóstrofo.' }));
    });
    FORMS.forEach(function (f) {
      var full = f[1].replace('___', f[3]);
      out.push(tobeCard('tobe.form.' + f[0], 21, { label: 'be, being ou been?', main: f[2], gap: f[1], accepted: [f[3], full], answer: full, answerNote: f[2], speakPrompt: { text: f[2], lang: 'pt' }, speakAnswer: { text: full, lang: 'en' }, tip: 'Diga só a forma do verbo ou a frase inteira.' }));
    });
    return out;
  }

  function cardsFor(mode, vocab) {
    if (mode === 'tobe') return buildToBe();
    return vocab.map(function (it) { return buildCard(it, mode); }).filter(Boolean);
  }

  function shuffle(a, rng) {
    a = a.slice(); rng = rng || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // Monta a fila automática. Palavras com mastered=true nunca entram (a não ser em estudo sob demanda, via o.ids).
  // o: {mode, vocab, progress, now, size, newLimit, category, rng, ids, includeNotDue, dirStats, exerciseStats}
  function buildQueue(o) {
    var now = o.now || Date.now(), prog = o.progress || {}, size = o.size || 15, cards, byId = {};
    o.vocab.forEach(function (it) { byId[it.id] = it; });
    if (o.ids) { // estudo sob demanda: inclui o que foi pedido, mesmo dominado ou fora da data
      var m = o.mode === 'review' || o.mode === 'tobe' ? 'pt_en' : o.mode;
      return o.ids.map(function (id) { return byId[id] && (buildCard(byId[id], m) || buildCard(byId[id], 'pt_en')); }).filter(Boolean);
    }
    if (o.mode === 'tobe') {
      var st = o.exerciseStats || {};
      var rank = function (c) { var s = st[c.exerciseId]; return !s ? 0 : s.lastWrong ? 1 : 2 + (s.correct || 0); };
      return shuffle(buildToBe(), o.rng).sort(function (a, b) { return rank(a) - rank(b); }).slice(0, size);
    }
    var isDue = function (id) { var p = prog[id]; return p && !p.mastered && new Date(p.review_due).getTime() <= now; };
    var dueSort = function (a, b) { return new Date(prog[a.wordId].review_due) - new Date(prog[b.wordId].review_due); };
    if (o.mode === 'review') {
      var ds = o.dirStats || {};
      cards = o.vocab.filter(function (it) { return isDue(it.id); }).map(function (it) {
        var d = ds[it.id] || {}, a = (d.pt_en || {}).correct || 0, b = (d.en_pt || {}).correct || 0;
        return buildCard(it, b < a ? 'en_pt' : 'pt_en');
      });
      return cards.sort(dueSort).slice(0, o.all ? cards.length : size);
    }
    cards = cardsFor(o.mode, o.vocab).filter(function (c) {
      return !(prog[c.wordId] && prog[c.wordId].mastered) && (!o.category || c.categoria === o.category);
    });
    var due = cards.filter(function (c) { return isDue(c.wordId); }).sort(dueSort).slice(0, size);
    var fresh = cards.filter(function (c) { return !prog[c.wordId]; }).slice(0, Math.max(0, Math.min(o.newLimit == null ? size : o.newLimit, size - due.length)));
    var out = due.concat(fresh);
    if (o.includeNotDue && out.length < size) {
      var later = cards.filter(function (c) { return prog[c.wordId] && !isDue(c.wordId); }).sort(dueSort);
      out = out.concat(later.slice(0, size - out.length));
    }
    return out;
  }

  function counts(o) { // quantos cards há para revisar / novos em um modo
    var now = o.now || Date.now(), prog = o.progress || {}, r = { due: 0, fresh: 0, later: 0, total: 0 };
    if (o.mode === 'tobe') { r.total = buildToBe().length; r.fresh = r.total; return r; }
    cardsFor(o.mode, o.vocab).forEach(function (c) {
      var p = prog[c.wordId];
      if (p && p.mastered) return;
      if (o.category && c.categoria !== o.category) return;
      r.total++;
      if (!p) r.fresh++; else if (new Date(p.review_due).getTime() <= now) r.due++; else r.later++;
    });
    return r;
  }

  ET.exercises = { MODES: MODES, buildCard: buildCard, buildToBe: buildToBe, cardsFor: cardsFor, buildQueue: buildQueue, counts: counts, gapify: gapify, shuffle: shuffle, isAux: isAux, isCtx: isCtx };
  if (typeof module !== 'undefined') module.exports = ET;
})(typeof globalThis !== 'undefined' ? globalThis : this);
