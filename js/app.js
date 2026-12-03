// Interface: áreas (Estudar, Revisão, Biblioteca, Dominadas, Desempenho, Configurações) e tela de sessão.
(function () {
  'use strict';
  var ET = window.ET, V = window.ET_VOCAB, EX = ET.exercises, byId = {};
  V.forEach(function (it) { byId[it.id] = it; });
  var CATS = []; V.forEach(function (it) { if (CATS.indexOf(it.categoria) < 0) CATS.push(it.categoria); });
  var store, sess = null, timer = null, lastSig = '', storageOk = true, lastStart = null;
  var ui = { route: 'estudar', cat: '', lib: { q: '', cat: '', status: '', sel: {} }, dom: { sel: {} }, hitSel: {}, panelOpen: false };
  var $ = function (s) { return document.querySelector(s); };
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var IC = {
    play: '<path d="M7 5l12 7-12 7z"/>', pause: '<path d="M8 5v14M16 5v14"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
    sound: '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>', skip: '<path d="M5 5l9 7-9 7zM18 5v14"/>', back: '<path d="M15 5l-7 7 7 7"/>', fwd: '<path d="M9 5l7 7-7 7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    book: '<path d="M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h10"/>', chart: '<path d="M5 20V10M12 20V4M19 20v-7"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    refresh: '<path d="M20 12a8 8 0 11-2.5-5.8"/><path d="M20 4v5h-5"/>', key: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>', fire: '<path d="M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', ear: '<path d="M7 9a5 5 0 0110 0c0 3-3 4-3 7a3 3 0 01-6 1"/><path d="M10 10a2 2 0 014 0"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>', swap: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', be: '<path d="M6 9h12M6 15h12"/>', dl: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', q: '<path d="M9 9a3 3 0 116 0c0 2-3 2.5-3 5M12 18h.01"/>'
  };
  function ic(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || '') + '</svg>'; }
  var MODE_IC = { pt_en: 'swap', en_pt: 'swap', listening: 'ear', visual: 'eye', repeat: 'sound', sentences: 'chat', tobe: 'be', review: 'refresh' };
  var MODE_NAME = { review: 'Revisão' }; EX.MODES.forEach(function (m) { MODE_NAME[m.id] = m.nome; });
  var ROUTES = [['estudar', 'Estudar', 'play'], ['revisao', 'Revisão', 'refresh'], ['biblioteca', 'Biblioteca', 'book'], ['dominadas', 'Dominadas', 'star'], ['desempenho', 'Desempenho', 'chart'], ['config', 'Configurações', 'gear']];

  // ---------- utilidades ----------
  var toastT;
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 2600); }
  function modal(o) { // {title, html, actions:[{label, cls, value}]} -> Promise(value)
    return new Promise(function (res) {
      var m = $('#modal');
      m.innerHTML = '<div class="box" role="dialog" aria-modal="true"><h3>' + h(o.title) + '</h3><div>' + (o.html || '') + '</div><div class="acts">' +
        o.actions.map(function (a, i) { return '<button class="btn ' + (a.cls || '') + '" data-i="' + i + '">' + h(a.label) + '</button>'; }).join('') + '</div></div>';
      m.hidden = false;
      m.onclick = function (ev) { var b = ev.target.closest('button[data-i]'); if (!b) return; m.hidden = true; m.onclick = null; res(o.actions[+b.dataset.i].value); };
      var f = m.querySelector('button.primary') || m.querySelector('button'); if (f) f.focus();
    });
  }
  function fmtDate(iso) { var d = new Date(iso); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function rel(iso) {
    var ms = new Date(iso).getTime() - Date.now(), d = Math.round(ms / 86400000);
    if (ms <= 0) return 'agora'; if (ms < 3600000) return 'em ' + Math.max(1, Math.round(ms / 60000)) + ' min'; if (ms < 86400000) return 'em ' + Math.round(ms / 3600000) + ' h';
    return d === 1 ? 'amanhã' : 'em ' + d + ' dias';
  }
  function clock(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function pct(b) { var r = ET.stats.rate(b); return r == null ? '—' : r + '%'; }
  function stats() { return ET.stats.compute(store.state(), V, Date.now()); }
  function safeStorage() {
    try { var k = '__et_teste__'; window.localStorage.setItem(k, '1'); window.localStorage.removeItem(k); return window.localStorage; }
    catch (e) { storageOk = false; return ET.store.memoryBackend(); }
  }

  // ---------- moldura ----------
  function renderShell() {
    var st = stats();
    $('#nav').innerHTML = ROUTES.map(function (r) {
      var n = r[0] === 'revisao' && st.due ? '<span class="count">' + st.due + '</span>' : '';
      return '<a href="#/' + r[0] + '" class="' + (ui.route === r[0] ? 'on' : '') + '"' + (ui.route === r[0] ? ' aria-current="page"' : '') + '>' + ic(r[2]) + '<span>' + r[1] + '</span>' + n + '</a>';
    }).join('');
    $('#top').innerHTML = '<span class="chip xp" title="Pontos de experiência">' + ic('bolt') + st.xp + ' XP</span><span class="chip fire" title="Dias seguidos de estudo">' + ic('fire') + st.streakDays + (st.streakDays === 1 ? ' dia' : ' dias') + '</span>' +
      '<span class="chip due" title="Itens com revisão vencida">' + ic('refresh') + st.due + ' para revisar</span>';
    $('#side-foot').innerHTML = ET.sync && ET.sync.enabled ? (ET.sync.user() ? 'Conectado: ' + h(ET.sync.user().email) : 'Supabase configurado') : 'Modo local<br>Progresso salvo neste navegador';
    var notes = [];
    if (!storageOk) notes.push('<div class="note">O armazenamento do navegador está bloqueado: o progresso desta visita não será guardado. Saia do modo anônimo ou libere os dados do site.</div>');
    if (!ET.speech.sttAvailable()) notes.push('<div class="note">Este navegador não oferece reconhecimento de voz. Você pode estudar digitando as respostas; para falar, use Chrome ou Edge.</div>');
    else if (location.protocol === 'file:') notes.push('<div class="note info">Página aberta como arquivo. Funciona, mas o navegador pode pedir o microfone a cada card. Para a experiência completa, use <b>iniciar-local.bat</b> (abre em http://localhost).</div>');
    $('#banner').innerHTML = notes.join('');
    return st;
  }
  function render() {
    var st = renderShell(), v = $('#view');
    v.innerHTML = ({ estudar: viewStudy, revisao: viewReview, biblioteca: viewLibrary, dominadas: viewMastered, desempenho: viewStats, config: viewConfig }[ui.route] || viewStudy)(st);
  }
  function go() {
    var r = (location.hash || '').replace(/^#\/?/, '');
    ui.route = ROUTES.some(function (x) { return x[0] === r; }) ? r : 'estudar';
    render(); window.scrollTo(0, 0);
  }

  // ---------- Estudar ----------
  function viewStudy(st) {
    var s = store.getSettings(), prog = store.state().progress, tts = ET.speech.ttsAvailable();
    var seen = V.length - st.status.nova;
    var cards = EX.MODES.map(function (m) {
      var c = EX.counts({ mode: m.id, vocab: V, progress: prog, category: ui.cat }), off = m.needsTTS && !tts;
      var meta = m.id === 'tobe' ? c.total + ' exercícios extras (não contam nos 200)' : (c.due ? c.due + ' para revisar · ' : '') + c.fresh + ' novas' + (c.later ? ' · ' + c.later + ' agendadas' : '');
      return '<div class="panel mode"><h3><i>' + ic(MODE_IC[m.id]) + '</i>' + h(m.nome) + '</h3><p>' + h(m.desc) + '</p><div class="meta">' + (off ? 'Indisponível: este navegador não tem voz sintetizada' : meta) + '</div>' +
        '<button class="btn primary" data-act="start" data-mode="' + m.id + '"' + (off ? ' disabled' : '') + '>' + ic('play') + 'Iniciar</button></div>';
    }).join('');
    return '<h1>Estudar</h1><p class="lead">Um clique em Iniciar começa a sessão automática: o card aparece, o microfone abre, você responde e o próximo card vem sozinho.</p>' +
      '<div class="hero"><div class="panel go"><h2 style="margin:0;font-size:1.3rem">' + (seen ? 'Continue de onde parou' : 'Comece pelas primeiras palavras') + '</h2><p>' +
      (st.due ? 'Você tem ' + st.due + (st.due === 1 ? ' item' : ' itens') + ' para revisar hoje.' : 'Sessões curtas, todos os dias, funcionam melhor do que uma maratona.') + '</p>' +
      '<button class="btn big" data-act="start" data-mode="' + (st.due ? 'review' : 'pt_en') + '">' + ic('play') + (st.due ? 'Revisar agora' : 'Iniciar sessão') + '</button></div>' +
      '<div class="panel kpis"><div class="kpi"><b>' + seen + '</b><span>de 200 vistas</span></div><div class="kpi"><b>' + st.status.dominada + '</b><span>dominadas</span></div><div class="kpi"><b>' + (st.accuracy == null ? '—' : st.accuracy + '%') + '</b><span>de acertos</span></div></div></div>' +
      '<div class="toolbar"><label>Categoria <select data-chg="cat"><option value="">Todas</option>' + CATS.map(function (c) { return '<option' + (ui.cat === c ? ' selected' : '') + '>' + h(c) + '</option>'; }).join('') + '</select></label>' +
      '<label>Cards por sessão <select data-chg="set" data-key="sessionSize">' + [5, 10, 15, 20, 30, 50].map(function (n) { return '<option' + (s.sessionSize === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
      '<label>Entrada <select data-chg="set" data-key="input"><option value="voice"' + (s.input === 'voice' ? ' selected' : '') + '>Voz (microfone)</option><option value="typing"' + (s.input === 'typing' ? ' selected' : '') + '>Digitação</option></select></label></div>' +
      '<div class="modes">' + cards + '</div>';
  }

  // ---------- Revisão ----------
  function viewReview(st) {
    var prog = store.state().progress, now = Date.now();
    var due = V.filter(function (it) { return ET.stats.status(prog[it.id], now) === 'revisar'; }).sort(function (a, b) { return new Date(prog[a.id].review_due) - new Date(prog[b.id].review_due); });
    var head = '<h1>Revisão</h1><p class="lead">Itens cuja data de revisão chegou, incluindo os que ficaram pendentes de sessões anteriores. Erros voltam mais cedo; acertos seguidos espaçam para 7, 15, 30 e 90 dias.</p>';
    if (!due.length) return head + '<div class="panel empty"><p><b>Nada para revisar agora.</b></p><p>' + (st.nextDue ? 'A próxima revisão vence ' + rel(new Date(st.nextDue).toISOString()) + '.' : 'Estude novas palavras para começar a formar sua fila de revisão.') + '</p><a class="btn primary" href="#/estudar">Estudar novas palavras</a></div>';
    return head + '<div class="toolbar"><button class="btn primary big" data-act="start" data-mode="review">' + ic('play') + 'Iniciar revisão (' + Math.min(due.length, store.getSettings().sessionSize) + ')</button><span class="muted">' + due.length + ' no total</span></div><div class="rows">' +
      due.slice(0, 60).map(function (it) { return rowHtml(it, prog[it.id], st, now, false); }).join('') + '</div>';
  }

  // ---------- Biblioteca / Dominadas ----------
  function rowHtml(it, p, st, now, withCheck) {
    var s = ET.stats.status(p, now), w = st.byWord[it.id], acc = w ? pct(w) + ' de acertos (' + w.total + ')' : 'sem tentativas';
    return '<div class="row">' + (withCheck ? '<input type="checkbox" data-chg="libsel" data-id="' + it.id + '"' + (ui.lib.sel[it.id] ? ' checked' : '') + ' aria-label="Selecionar ' + h(it.ingles) + '">' : '<span></span>') +
      '<img src="' + it.imagem_svg + '" alt="" loading="lazy" width="64" height="48"><div class="w"><b>' + h(it.ingles) + '</b><span>' + h(it.portugues) + '</span></div>' +
      '<div class="meta"><span class="badge ' + s + '">' + ET.stats.STATUS_LABEL[s] + '</span><span>' + acc + '</span></div>' +
      '<div class="meta">' + (p && !p.mastered ? '<label>Próxima revisão <input type="date" data-chg="due" data-id="' + it.id + '" value="' + ET.stats.dayKey(p.review_due) + '"></label>' : p && p.mastered ? '<span>Fora das filas automáticas</span>' : '<span>' + h(it.categoria) + '</span>') + '</div>' +
      '<div class="acts"><button class="btn sm" data-act="study-one" data-id="' + it.id + '">' + ic('play') + 'Estudar</button>' +
      (p && p.mastered ? '<button class="btn sm" data-act="reactivate" data-id="' + it.id + '">Reativar</button>' : '<button class="btn sm" data-act="master" data-id="' + it.id + '" title="Já domino — não repetir">' + ic('star') + 'Já domino</button>') + '</div></div>';
  }
  function libFiltered(st, now) {
    var prog = store.state().progress, q = ET.normalize(ui.lib.q, 'pt');
    return V.filter(function (it) {
      if (ui.lib.cat && it.categoria !== ui.lib.cat) return false;
      if (ui.lib.status && ET.stats.status(prog[it.id], now) !== ui.lib.status) return false;
      if (q && ET.normalize(it.ingles + ' ' + it.portugues, 'pt').indexOf(q) < 0) return false;
      return true;
    });
  }
  function selIds(map) { return Object.keys(map).filter(function (k) { return map[k]; }).map(Number); }
  function viewLibrary(st) {
    var now = Date.now(), prog = store.state().progress, list = libFiltered(st, now), sel = selIds(ui.lib.sel);
    return '<h1>Biblioteca</h1><p class="lead">As 200 palavras e expressões-base. Estude qualquer uma sob demanda, ajuste a próxima revisão ou marque como dominada.</p>' +
      '<div class="toolbar"><input type="search" placeholder="Buscar em inglês ou português" data-inp="libq" value="' + h(ui.lib.q) + '" aria-label="Buscar">' +
      '<select data-chg="libcat" aria-label="Categoria"><option value="">Todas as categorias</option>' + CATS.map(function (c) { return '<option' + (ui.lib.cat === c ? ' selected' : '') + '>' + h(c) + '</option>'; }).join('') + '</select>' +
      '<select data-chg="libstatus" aria-label="Situação"><option value="">Todas as situações</option>' + Object.keys(ET.stats.STATUS_LABEL).map(function (k) { return '<option value="' + k + '"' + (ui.lib.status === k ? ' selected' : '') + '>' + ET.stats.STATUS_LABEL[k] + ' (' + st.status[k] + ')</option>'; }).join('') + '</select>' +
      '<button class="btn sm" data-act="lib-all">Selecionar os ' + list.length + ' exibidos</button></div>' +
      (sel.length ? '<div class="bulk"><b>' + sel.length + ' selecionada' + (sel.length > 1 ? 's' : '') + '</b><button class="btn" data-act="lib-study">' + ic('play') + 'Estudar agora</button><button class="btn" data-act="lib-master">' + ic('star') + 'Já domino — não repetir</button><button class="btn" data-act="lib-react">Reativar</button><button class="btn ghost" style="color:#fff" data-act="lib-clear">Limpar</button></div>' : '') +
      '<div class="rows" id="lib-rows">' + (list.length ? list.map(function (it) { return rowHtml(it, prog[it.id], st, now, true); }).join('') : '<div class="panel empty">Nenhum item com esses filtros.</div>') + '</div>';
  }
  function viewMastered(st) {
    var prog = store.state().progress, list = V.filter(function (it) { return prog[it.id] && prog[it.id].mastered; }), sel = selIds(ui.dom.sel);
    var head = '<h1>Dominadas</h1><p class="lead">Palavras marcadas com “Já domino — não repetir”. Elas saem de todas as filas automáticas, mas o histórico é preservado e você pode reativá-las quando quiser.</p>';
    if (!list.length) return head + '<div class="panel empty"><p><b>Nenhuma palavra dominada ainda.</b></p><p>Durante a sessão, use o botão “Já domino — não repetir” no card ou no painel de acertos.</p></div>';
    return head + '<div class="toolbar"><button class="btn sm" data-act="dom-all">Selecionar todas (' + list.length + ')</button><button class="btn primary" data-act="dom-react"' + (sel.length ? '' : ' disabled') + '>Reativar selecionadas' + (sel.length ? ' (' + sel.length + ')' : '') + '</button>' +
      '<button class="btn" data-act="dom-study"' + (sel.length ? '' : ' disabled') + '>' + ic('play') + 'Estudar sob demanda</button></div><div class="grid-cards">' +
      list.map(function (it) { return '<label class="tile"><input type="checkbox" data-chg="domsel" data-id="' + it.id + '"' + (ui.dom.sel[it.id] ? ' checked' : '') + '><img src="' + it.imagem_svg + '" alt="" loading="lazy"><b>' + h(it.ingles) + '</b><span>' + h(it.portugues) + '</span><span class="small">Dominada em ' + fmtDate(prog[it.id].mastered_at) + '</span></label>'; }).join('') + '</div>';
  }

  // ---------- Desempenho ----------
  function barRow(label, b) { var r = ET.stats.rate(b); return '<div class="bar-row"><span>' + h(label) + '</span><div class="bar"><i style="width:' + (r || 0) + '%"></i></div><span class="val">' + (r == null ? '—' : r + '% · ' + b.total) + '</span></div>'; }
  function viewStats(st) {
    var days = ET.stats.lastDays(st, 14), max = Math.max.apply(null, days.map(function (d) { return d.xp; }).concat([10]));
    var state = store.state(), bySess = {};
    state.attempts.forEach(function (a) { var s = bySess[a.session_id] || (bySess[a.session_id] = { t: 0, c: 0, xp: 0 }); s.xp += a.xp || 0; if (ET.srs.counts(a.result)) { s.t++; if (ET.srs.isCorrect(a.result)) s.c++; } });
    var sessions = state.sessions.slice(-8).reverse();
    var tech = st.technical;
    return '<h1>Desempenho</h1><p class="lead">Tudo aqui é calculado a partir do registro das suas tentativas. Falhas técnicas, pulos e respostas não confirmadas ficam separados e não entram na taxa de acertos.</p>' +
      '<div class="stats"><div class="stat"><b>' + st.xp + '</b><span>XP total</span></div><div class="stat"><b>' + (st.accuracy == null ? '—' : st.accuracy + '%') + '</b><span>taxa de acertos</span></div><div class="stat"><b>' + st.streakDays + '</b><span>dias seguidos</span></div>' +
      '<div class="stat"><b>' + (V.length - st.status.nova) + '/200</b><span>palavras vistas</span></div><div class="stat"><b>' + st.status.consolidada + '</b><span>consolidadas (7+ dias)</span></div><div class="stat"><b>' + st.status.dominada + '</b><span>dominadas</span></div></div>' +
      '<h2>XP nos últimos 14 dias</h2><div class="panel"><div class="days">' + days.map(function (d) { return '<div title="' + d.xp + ' XP"><em>' + (d.xp || '') + '</em><i style="height:' + Math.round(100 * d.xp / max) + '%"></i>' + d.label.slice(0, 2) + '</div>'; }).join('') + '</div></div>' +
      '<div class="two"><div><h2>Por direção</h2><div class="panel">' + barRow('Português → Inglês', st.byDirection.pt_en) + barRow('Inglês → Português', st.byDirection.en_pt) + '</div></div>' +
      '<div><h2>Por modo</h2><div class="panel">' + (Object.keys(st.byMode).length ? Object.keys(st.byMode).map(function (m) { return barRow(MODE_NAME[m] || m, st.byMode[m]); }).join('') : '<span class="muted">Ainda sem tentativas.</span>') + '</div></div></div>' +
      '<h2>Por categoria</h2><div class="panel">' + CATS.map(function (c) { var x = st.byCategory[c]; return '<div class="bar-row"><span>' + h(c) + '</span><div class="bar"><i style="width:' + Math.round(100 * x.seen / x.total) + '%"></i></div><span class="val">' + x.seen + '/' + x.total + ' · ' + pct(x.acc) + '</span></div>'; }).join('') + '<p class="small muted" style="margin:10px 0 0">Barra: palavras já vistas. Percentual: taxa de acertos na categoria.</p></div>' +
      '<div class="two"><div><h2>Resultados</h2><div class="panel"><table class="t"><tr><th>Aprendizagem</th><th></th></tr>' +
      [['fast_correct', 'Acerto rápido (15 XP)'], ['correct', 'Acerto (10 XP)'], ['hesitant_correct', 'Acerto hesitante (10 XP)'], ['second_try_correct', 'Na 2ª tentativa (5 XP)'], ['incorrect', 'Erro (0 XP)']].map(function (r) { return '<tr><td>' + r[1] + '</td><td>' + (st.results[r[0]] || 0) + '</td></tr>'; }).join('') +
      '<tr><th>Técnicos — não contam</th><th></th></tr><tr><td>Pulos e tempo esgotado</td><td>' + (tech.skipped || 0) + '</td></tr><tr><td>Falhas de microfone/reconhecimento</td><td>' + (tech.technical_failure || 0) + '</td></tr><tr><td>Não confirmados</td><td>' + (tech.unconfirmed || 0) + '</td></tr></table></div></div>' +
      '<div><h2>Sessões recentes</h2><div class="panel">' + (sessions.length ? '<table class="t"><tr><th>Data</th><th>Modo</th><th>Cards</th><th>Acertos</th><th>XP</th></tr>' + sessions.map(function (s) { var x = bySess[s.id] || { t: 0, c: 0, xp: 0 }; return '<tr><td>' + fmtDate(s.started_at) + '</td><td>' + h(MODE_NAME[s.mode] || s.mode) + '</td><td>' + x.t + '</td><td>' + (x.t ? Math.round(100 * x.c / x.t) + '%' : '—') + '</td><td>' + x.xp + '</td></tr>'; }).join('') + '</table>' : '<span class="muted">Nenhuma sessão ainda.</span>') + '</div></div></div>';
  }

  // ---------- Configurações ----------
  function sw(key, title, desc, s) { return '<div class="set"><div><b>' + title + '</b><span>' + desc + '</span></div><label class="switch"><input type="checkbox" data-chg="set" data-key="' + key + '"' + (s[key] ? ' checked' : '') + '><span></span></label></div>'; }
  function rg(key, title, desc, s, min, max, step, unit) { return '<div class="set"><div><b>' + title + '</b><span>' + desc + '</span></div><div class="rv"><input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + s[key] + '" data-inp="set" data-key="' + key + '" data-unit="' + unit + '" aria-label="' + title + '"><output>' + String(s[key]).replace('.', ',') + unit + '</output></div></div>'; }
  function viewConfig() {
    var s = store.getSettings(), sync = ET.sync || {};
    return '<h1>Configurações</h1><p class="lead">As preferências ficam salvas neste navegador e valem a partir do próximo card.</p>' +
      '<h2>Áudio e fala</h2><div class="panel">' + sw('audio', 'Voz do aplicativo', 'Liga ou desliga toda a fala sintetizada.', s) + sw('speakPrompt', 'Falar o enunciado em inglês', 'Nos modos em que o card está em inglês, pronuncia antes de abrir o microfone.', s) + sw('speakPt', 'Falar o enunciado em português', 'Desligado: a palavra em português aparece só como texto e imagem.', s) + sw('speakAnswer', 'Falar a resposta em inglês', 'Depois da tentativa, pronuncia a forma correta.', s) + sw('sfx', 'Efeitos sonoros', 'Sons curtos de acerto, erro e segunda tentativa.', s) +
      rg('rate', 'Velocidade da fala', 'Mais devagar ajuda a perceber os sons.', s, 0.6, 1.2, 0.05, '×') +
      '<div class="set"><div><b>Sotaque do inglês</b><span>Usado na voz do aplicativo e no reconhecimento da sua fala.</span></div><select data-chg="set" data-key="accent">' + [['en-US', 'Americano'], ['en-GB', 'Britânico'], ['en-AU', 'Australiano'], ['en-CA', 'Canadense']].map(function (a) { return '<option value="' + a[0] + '"' + (s.accent === a[0] ? ' selected' : '') + '>' + a[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="set"><div><b>Testar voz e microfone</b><span id="test-out">Fala uma frase e depois ouve você por alguns segundos.</span></div><button class="btn" data-act="test-voice">' + ic('mic') + 'Testar</button></div></div>' +
      '<h2>Sessão</h2><div class="panel">' + sw('autoMic', 'Modo automático', 'O microfone abre sozinho depois do enunciado. Desligado = modo manual (você toca em Responder).', s) + sw('autoAdvance', 'Avanço automático', 'Passa para o próximo card depois do feedback.', s) +
      '<div class="set"><div><b>Forma de responder</b><span>Com voz, a digitação continua disponível como alternativa.</span></div><select data-chg="set" data-key="input"><option value="voice"' + (s.input === 'voice' ? ' selected' : '') + '>Voz (microfone)</option><option value="typing"' + (s.input === 'typing' ? ' selected' : '') + '>Digitação</option></select></div>' +
      rg('responseSec', 'Tempo de resposta', 'Quanto o microfone espera você começar a falar.', s, 4, 20, 1, ' s') + rg('intervalSec', 'Intervalo entre cards', 'Pausa no feedback antes do próximo card.', s, 1, 8, 0.5, ' s') +
      rg('sessionSize', 'Cards por sessão', 'Tamanho padrão de cada sessão.', s, 5, 50, 5, '') + rg('newPerSession', 'Novas palavras por sessão', 'Limite de itens inéditos; o restante são revisões.', s, 0, 30, 1, '') + '</div>' +
      '<h2>Pontuação</h2><div class="panel">' + rg('fastSec', 'Acerto rápido até', 'Vale 15 XP. O cronômetro começa quando o enunciado termina e o microfone está pronto.', s, 2, 6, 0.5, ' s') + rg('hesitantSec', 'Acerto hesitante a partir de', 'Vale 10 XP, mas a revisão volta em 1 dia. Mede demora para começar a responder, não qualidade de pronúncia.', s, 5, 15, 0.5, ' s') + '</div>' +
      '<h2>Seus dados</h2><div class="panel"><div class="set"><div><b>Exportar meus dados</b><span>Baixa um arquivo com configurações, progresso, sessões e tentativas (só texto transcrito; nenhuma gravação de voz é guardada).</span></div><button class="btn" data-act="export">' + ic('dl') + 'Exportar</button></div>' +
      '<div class="set"><div><b>Importar backup</b><span>Mescla um arquivo exportado antes, sem apagar o que já existe.</span></div><label class="btn">Escolher arquivo<input type="file" accept="application/json,.json" data-chg="import" hidden></label></div>' +
      '<div class="set"><div><b>Apagar o progresso deste navegador</b><span>Remove tentativas, progresso e preferências locais. Não tem volta — exporte antes.</span></div><button class="btn danger" data-act="reset">Apagar tudo</button></div></div>' +
      '<h2>Conta e sincronização</h2><div class="panel">' + (sync.enabled ? syncPanel() : '<p><b>Modo local.</b> O progresso fica apenas neste navegador e neste endereço. O login com Supabase (progresso em vários dispositivos) será ativado na próxima etapa, preenchendo <code>js/config.js</code>.</p>') + '</div>';
  }
  function syncPanel() {
    var u = ET.sync.user();
    if (u) return '<div class="set"><div><b>' + h(u.email) + '</b><span id="sync-out">' + h(ET.sync.statusText()) + '</span></div><div><button class="btn sm" data-act="sync-now">Sincronizar</button> <button class="btn sm" data-act="logout">Sair</button></div></div>';
    return '<form data-form="login" class="toolbar"><input type="text" name="email" placeholder="E-mail" autocomplete="username" aria-label="E-mail"><input type="password" name="password" placeholder="Senha" autocomplete="current-password" aria-label="Senha" style="border:1px solid var(--line);border-radius:12px;padding:9px 12px;min-height:44px"><button class="btn primary" name="go" value="in">Entrar</button><button class="btn" name="go" value="up">Criar conta</button></form><p class="small muted" id="sync-out">Entre para sincronizar o progresso entre dispositivos.</p>';
  }

  // ---------- início de sessão ----------
  async function startSession(mode, o) {
    o = o || {};
    var s = store.getSettings(), st = stats();
    var q = { mode: mode, vocab: V, progress: store.state().progress, size: s.sessionSize, newLimit: s.newPerSession, category: mode === 'review' ? '' : ui.cat, ids: o.ids, includeNotDue: o.includeNotDue, dirStats: st.dirByWord, exerciseStats: st.byExercise };
    var cards = EX.buildQueue(q);
    if (!cards.length && !o.ids && mode !== 'review') {
      var c = EX.counts(q);
      if (c.later || c.fresh) {
        var pick = await modal({ title: 'Nada pendente neste modo agora', html: '<p>' + (c.fresh ? 'O limite de novas palavras por sessão está em zero.' : 'As ' + c.later + ' palavras deste modo estão agendadas para depois.') + ' Quer praticar mesmo assim?</p><p class="small muted">A prática extra é registrada normalmente.</p>', actions: [{ label: 'Agora não', value: 0 }, { label: 'Praticar mesmo assim', cls: 'primary', value: 1 }] });
        if (!pick) return;
        q.includeNotDue = true; q.newLimit = s.sessionSize; cards = EX.buildQueue(q);
      }
    }
    if (!cards.length) { toast(mode === 'review' ? 'Nada para revisar agora.' : 'Não há cards disponíveis com esses filtros.'); return; }
    lastStart = { mode: mode, o: o };
    ui.hitSel = {}; ui.panelOpen = false; lastSig = '';
    sess = ET.session.createSession({ cards: cards, mode: o.ids ? 'on_demand' : mode, store: store, speech: ET.speech, sfx: ET.sfx, onChange: renderSession });
    sess.label = o.ids ? 'Estudo sob demanda' : MODE_NAME[mode];
    $('#session').hidden = false; $('#app').setAttribute('aria-hidden', 'true'); document.body.style.overflow = 'hidden';
    $('#s-input').value = ''; $('#s-clock').textContent = '0:00';
    clearInterval(timer); timer = setInterval(tick, 200);
    sess.start();
  }
  function closeSession() {
    clearInterval(timer); timer = null;
    if (sess && sess.state.status !== 'finished') sess.finish();
    sess = null;
    $('#session').hidden = true; $('#app').removeAttribute('aria-hidden'); document.body.style.overflow = '';
    render();
  }

  // ---------- tela de sessão ----------
  var VERDICT = {
    fast_correct: ['ok', 'Correto e rápido!'], correct: ['ok', 'Correto!'], hesitant_correct: ['ok', 'Correto — com hesitação'], second_try_correct: ['ok', 'Correto na 2ª tentativa'],
    incorrect: ['bad', 'Ainda não foi desta vez'], skipped: ['neutral', 'Pulado'], unconfirmed: ['neutral', 'Não confirmado'], technical_failure: ['neutral', 'Falha técnica']
  };
  function markTarget(text, target) {
    var words = String(target).replace(/[?!.]/g, '').trim().split(/\s+/).map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    var re = new RegExp("(^|[^A-Za-z'])(" + words.join('\\s+') + ")(?![A-Za-z'])", 'i'), m = re.exec(text);
    if (!m) return h(text);
    var i = m.index + m[1].length;
    return h(text.slice(0, i)) + '<mark>' + h(m[2]) + '</mark>' + h(text.slice(i + m[2].length));
  }
  function picHtml(c, show) {
    if (show) return '<img class="pic" src="' + c.image + '" alt="Ilustração do card" width="300" height="225">';
    return '<div class="pic hiddenpic"><div>' + ic(c.hideText ? 'ear' : 'q') + 'A imagem aparece depois da resposta</div></div>';
  }
  function questionHtml(S) {
    var c = S.card, hideText = c.hideText && !S.textFallback, x = '<div class="label">' + h(c.label) + '</div>';
    if (S.tryNo === 2) x += '<span class="badge revisar try2">2ª tentativa</span>';
    if (S.retry) x += '<span class="badge aprendendo tag">De volta nesta sessão</span>';
    x += picHtml(c, c.showImage === 'always');
    if (hideText) x += '<div class="main">' + ic('sound') + '</div><div class="sub">Toque em “Ouvir” para escutar de novo.</div>';
    else if (c.main) x += '<div class="main">' + (c.highlight ? markTarget(c.main, c.highlight) : h(c.main)) + '</div>';
    if (c.gap) x += '<div class="gap">' + h(c.gap) + '</div>';
    if (c.sub && !hideText) x += '<div class="sub">' + h(c.sub) + '</div>';
    if (c.hint) x += '<div class="hint">' + h(c.hint) + '</div>';
    if (c.tip) x += '<div class="tip">' + h(c.tip) + '</div>';
    return x;
  }
  function feedbackHtml(S, entry, pos) {
    var c = entry.card, f = entry.feedback, v = VERDICT[f.result], x = '';
    if (pos) x += '<span class="badge tag">Card anterior · ' + pos + '</span>';
    x += '<div class="verdict ' + v[0] + '">' + ic(v[0] === 'ok' ? 'check' : v[0] === 'bad' ? 'x' : 'skip') + (f.timeout ? 'Sem resposta a tempo' : v[1]) + (f.xp ? ' · +' + f.xp + ' XP' : '') + '</div>';
    if (f.hidden) {
      x += picHtml(c, c.showImage === 'always');
      if (entry.transcript) x += '<div class="said">Sua resposta: <q>' + h(entry.transcript) + '</q></div>';
      return x + '<div style="margin-top:14px"><button class="btn primary big" data-act="s-reveal">' + ic('eye') + 'Mostrar correto</button></div>';
    }
    x += picHtml(c, f.reveal || c.showImage === 'always');
    if (f.reveal) {
      x += '<div class="main">' + h(c.answer) + '</div>';
      if (c.answerNote) x += '<div class="sub">' + h(c.answerNote) + '</div>';
    } else x += '<div class="sub">A resposta não foi revelada — este card não conta como erro nem como acerto' + (f.back ? ' e volta ainda nesta sessão.' : '.') + '</div>';
    if (entry.transcript) x += '<div class="said">' + (f.result === 'skipped' ? 'Último texto ouvido: ' : 'Sua resposta: ') + '<q>' + h(entry.transcript) + '</q>' + (f.how === 'homofono' ? ' — aceito: soa igual à resposta.' : '') + '</div>';
    var info = '';
    if (f.reveal && c.affectsProgress === false) info = c.derived ? 'Exercício extra: registrado no histórico, sem mudar o agendamento das 200 palavras.' : 'Modo de prática: registrado no histórico, sem mudar o agendamento.';
    else if (f.back) info = 'Volta daqui a ' + f.backIn + ' cards.';
    else if (f.reveal && f.days === 0) info = 'Fica pendente para a Revisão.';
    else if (f.nextDue) info = 'Próxima revisão ' + rel(f.nextDue) + ' (' + fmtDate(f.nextDue) + ').';
    if (info) x += '<div class="nextinfo">' + info + '</div>';
    return x;
  }
  function finishedHtml(S) {
    var total = S.counts.correct + S.counts.incorrect, acc = total ? Math.round(100 * S.counts.correct / total) + '%' : '—';
    return '<div class="label">Sessão encerrada</div><div class="main">' + (S.counts.correct ? 'Bom trabalho!' : 'Sessão registrada') + '</div>' +
      '<div class="summary"><div><b>' + S.done + '</b><span>cards</span></div><div><b>' + acc + '</b><span>acertos</span></div><div><b>+' + S.xp + '</b><span>XP</span></div><div><b>' + clock(sess.elapsedMs()) + '</b><span>tempo ativo</span></div></div>' +
      (S.pending.length ? '<p class="sub">' + S.pending.length + (S.pending.length === 1 ? ' item ficou pendente e aparece' : ' itens ficaram pendentes e aparecem') + ' na Revisão.</p>' : '') +
      (S.counts.neutral || S.counts.technical ? '<p class="sub small">' + S.counts.neutral + ' sem contar (pulos, tempo esgotado ou não confirmados)' + (S.counts.technical ? ' · ' + S.counts.technical + ' falha(s) técnica(s) sem penalidade' : '') + '</p>' : '') +
      '<div class="s-controls" style="margin-top:14px"><button class="btn primary" data-act="s-again">' + ic('play') + 'Nova sessão</button><button class="btn" data-act="s-exit">Voltar ao início</button></div>';
  }
  function statusHtml(S) {
    var c = S.card, x = '';
    if (S.saveError) x += '<div class="msg err">' + h(S.saveError) + '</div>';
    if (S.status === 'paused' || S.status === 'finished') return x;
    if (S.status === 'history') return x + '<div class="line">Revendo cards anteriores — toque em Avançar para voltar.</div>';
    if (S.status === 'confirming') {
      return x + '<div class="line">Ouvi: “' + h(S.confirm.transcript) + '”. Foi isso que você disse?</div><div class="confirm"><button class="btn sm" data-act="s-confirm">Sim, foi isso</button><button class="btn sm primary" data-act="s-reject">' + ic('mic') + 'Não — ouvir de novo</button></div>' +
        '<div class="small muted">Ou corrija digitando abaixo.' + (S.auto ? ' Sem confirmação, o card não conta.' : '') + '</div>' + (S.deadline ? '<div class="countdown"><i id="s-cd"></i></div>' : '');
    }
    if (S.message && S.status !== 'feedback') x += '<div class="msg">' + h(S.message) + '</div>';
    if (S.speaking) return x + '<div class="line">' + ic('sound') + (S.status === 'feedback' ? 'Ouça a pronúncia…' : 'Ouça…') + '</div>';
    if (S.status === 'listening') {
      if (S.voice) x += '<div class="line live">' + ic('mic') + (S.micReady ? 'Ouvindo — fale agora em ' + (c.answerLang === 'en' ? 'inglês' : 'português') : 'Preparando o microfone…') + '</div>' + (S.deadline ? '<div class="countdown"><i id="s-cd"></i></div>' : '') + '<div class="interim" id="s-interim">' + h(S.interim) + '</div>';
      else x += '<div class="line">' + ic('key') + 'Digite a resposta em ' + (c.answerLang === 'en' ? 'inglês' : 'português') + ' e pressione Enter</div>';
    } else if (S.status === 'ready') x += '<div class="line">' + (store.getSettings().input === 'voice' && !S.typing && ET.speech.sttAvailable() ? 'Toque em Responder para falar, ou digite.' : 'Digite a resposta e pressione Enter.') + '</div>';
    else if (S.status === 'evaluating') x += '<div class="line">Avaliando…</div>';
    else if (S.status === 'feedback' && S.deadline) x += '<div class="countdown"><i id="s-cd"></i></div>';
    return x;
  }
  function controlsHtml(S) {
    if (S.status === 'finished') return '';
    if (S.status === 'paused') return '<button class="btn primary big" data-act="s-pause">' + ic('play') + 'Continuar</button>';
    var act = ['presenting', 'ready', 'listening', 'retrying', 'confirming'].indexOf(S.status) >= 0, fb = S.status === 'feedback', hist = S.status === 'history';
    var c = hist ? S.history[S.viewing].card : S.card, spk = fb || hist ? (c.speakAnswer || c.speakPrompt) : c.speakPrompt;
    var canSay = !!spk && !(fb && S.feedback.hidden) && (spk.lang !== 'pt' || store.getSettings().speakPt);
    var b = '<button class="btn" data-act="s-prev"' + ((hist ? S.viewing > 0 : S.history.length > (fb ? 1 : 0)) ? '' : ' disabled') + '>' + ic('back') + 'Voltar</button>';
    b += '<button class="btn" data-act="s-replay"' + (canSay ? '' : ' disabled') + '>' + ic('sound') + 'Ouvir</button>';
    if (act && !S.auto && ET.speech.sttAvailable() && !S.typing && store.getSettings().input === 'voice') b += '<button class="btn primary" data-act="s-answer"' + (S.status === 'ready' ? '' : ' disabled') + '>' + ic('mic') + 'Responder</button>';
    if (act && S.typing && ET.speech.sttAvailable()) b += '<button class="btn" data-act="s-mic">' + ic('mic') + 'Tentar o microfone de novo</button>';
    if (act && S.tryNo === 2) b += '<button class="btn accent" data-act="s-reveal">' + ic('eye') + 'Mostrar correto</button>';
    if (act) b += '<button class="btn" data-act="s-dontknow">Não sei</button><button class="btn" data-act="s-skip">' + ic('skip') + 'Pular</button>';
    b += '<button class="btn ' + (fb || hist ? 'primary' : '') + '" data-act="s-next">Avançar' + ic('fwd') + '</button>';
    if (!c.derived && !hist) b += '<button class="btn ghost" data-act="s-master" title="Tira esta palavra de todas as filas automáticas">' + ic('star') + 'Já domino — não repetir</button>';
    return b;
  }
  function panelHtml(S) {
    var open = S.hits.filter(function (x) { return !x.mastered; }), n = open.filter(function (x) { return ui.hitSel[x.wordId]; }).length;
    return '<h3>Acertos da sessão</h3><p class="small muted" style="margin:0">Marque o que você já sabe de cor. Itens marcados saem de todas as filas automáticas; o histórico fica guardado.</p>' +
      (S.hits.length ? '<button class="btn sm" data-act="hit-all"' + (open.length ? '' : ' disabled') + '>Selecionar todos</button>' +
        S.hits.map(function (x) { return '<label class="hit' + (x.mastered ? ' done' : '') + '"><input type="checkbox" data-chg="hit" data-id="' + x.wordId + '"' + (x.mastered ? ' checked disabled' : ui.hitSel[x.wordId] ? ' checked' : '') + '><div><b>' + h(x.en) + '</b><span>' + (x.mastered ? 'Dominada' : h(x.pt)) + '</span></div></label>'; }).join('') +
        '<button class="btn primary" data-act="hit-master"' + (n ? '' : ' disabled') + '>' + ic('star') + 'Já domino — não repetir' + (n ? ' (' + n + ')' : '') + '</button>'
        : '<p class="muted small">Os acertos aparecem aqui conforme você responde.</p>') +
      '<button class="btn sm ghost" data-act="s-panel" id="s-panel-close">Fechar painel</button>';
  }
  function renderSession(S) {
    if (!sess) return;
    var sig = [S.status, S.card && S.card.key, S.tryNo, S.viewing, S.history.length, S.typing, S.voice, S.micReady, S.speaking, S.auto, S.hits.length, S.message, S.saveError, S.confirm ? S.confirm.transcript : '', S.textFallback, S.feedback ? S.feedback.hidden : '', S.deadline ? 1 : 0, JSON.stringify(ui.hitSel), S.hits.filter(function (x) { return x.mastered; }).length, ui.panelOpen].join('|');
    var total = S.done + S.queue.length + (S.status === 'feedback' || S.status === 'finished' || S.status === 'history' || (S.status === 'paused' && S.pausedFrom === 'feedback') ? 0 : 1);
    $('#s-xp').innerHTML = ic('bolt') + S.xp + ' XP';
    $('#s-bar').style.width = (total ? Math.round(100 * S.done / total) : 100) + '%';
    var shown = S.status === 'feedback' || (S.status === 'paused' && S.pausedFrom === 'feedback') ? S.done : S.status === 'history' ? S.viewing + 1 : S.done + 1;
    $('#s-count').textContent = S.status === 'finished' ? 'Concluída' : 'Card ' + Math.min(shown, total) + ' de ' + total;
    if (sig === lastSig) { var it = $('#s-interim'); if (it) it.textContent = S.interim; return; }
    lastSig = sig;
    $('#s-mode').textContent = sess.label;
    $('#s-auto').checked = S.auto;
    $('#session .icon-btn').innerHTML = ic('x');
    $('#s-pause').innerHTML = S.status === 'paused' ? ic('play') + 'Continuar' : ic('pause') + 'Pausar';
    $('#s-pause').disabled = S.status === 'finished';
    $('#s-panel-btn').innerHTML = ic('star') + 'Acertos (' + S.hits.length + ')';
    var card = $('#s-card');
    if (S.status === 'finished') card.innerHTML = finishedHtml(S);
    else if (S.status === 'paused') card.innerHTML = '<div class="paused-box"><div class="label">Sessão pausada</div><div class="main">' + ic('pause') + '</div><p class="sub">' + h(S.message || 'Cronômetro, microfone, voz e avanço automático estão parados.') + '</p></div>';
    else if (S.status === 'history') card.innerHTML = feedbackHtml(S, S.history[S.viewing], (S.viewing + 1) + ' de ' + S.history.length);
    else if (S.status === 'feedback') card.innerHTML = feedbackHtml(S, S.history[S.history.length - 1]);
    else card.innerHTML = questionHtml(S);
    $('#s-status').innerHTML = statusHtml(S);
    $('#s-controls').innerHTML = controlsHtml(S);
    $('#s-panel').innerHTML = panelHtml(S);
    $('#s-panel').classList.toggle('open', ui.panelOpen);
    var form = $('#s-form'), inp = $('#s-input'), act = ['presenting', 'ready', 'listening', 'retrying', 'confirming'].indexOf(S.status) >= 0;
    form.hidden = !act;
    if (act) {
      inp.placeholder = S.card.answerLang === 'en' ? 'Digite em inglês…' : 'Digite em português…';
      inp.lang = S.card.answerLang === 'en' ? 'en' : 'pt-BR';
      if (inp.dataset.card !== S.card.key + '#' + S.done + '#' + S.tryNo) { inp.value = ''; inp.dataset.card = S.card.key + '#' + S.done + '#' + S.tryNo; }
      if ((S.status === 'listening' && !S.voice) || (S.status === 'ready' && (S.typing || store.getSettings().input !== 'voice' || !ET.speech.sttAvailable()))) { if (document.activeElement !== inp && window.matchMedia('(min-width: 901px)').matches) inp.focus(); }
    }
  }
  function tick() {
    if (!sess) return;
    var S = sess.state;
    $('#s-clock').textContent = clock(sess.elapsedMs());
    var cd = $('#s-cd');
    if (cd && S.deadline) {
      if (!cd.dataset.t0) { cd.dataset.t0 = Date.now(); cd.dataset.d = S.deadline; }
      var span = +cd.dataset.d - +cd.dataset.t0;
      cd.style.width = Math.max(0, Math.min(100, 100 * (S.deadline - Date.now()) / (span || 1))) + '%';
    }
  }

  // ---------- eventos ----------
  var ACT = {
    start: function (el) { startSession(el.dataset.mode); },
    'study-one': function (el) { startSession('pt_en', { ids: [+el.dataset.id] }); },
    master: function (el) { store.setMastered([+el.dataset.id], true); toast('Marcada como dominada: não entra mais nas filas automáticas.'); render(); },
    reactivate: function (el) { store.setMastered([+el.dataset.id], false); toast('Palavra reativada: volta às filas a partir de agora.'); render(); },
    'lib-all': function () { libFiltered(stats(), Date.now()).forEach(function (it) { ui.lib.sel[it.id] = true; }); render(); },
    'lib-clear': function () { ui.lib.sel = {}; render(); },
    'lib-study': function () { var ids = selIds(ui.lib.sel); ui.lib.sel = {}; startSession('pt_en', { ids: ids }); },
    'lib-master': function () { var ids = selIds(ui.lib.sel); store.setMastered(ids, true); ui.lib.sel = {}; toast(ids.length + ' marcada(s) como dominada(s).'); render(); },
    'lib-react': function () { var p = store.state().progress, ids = selIds(ui.lib.sel).filter(function (id) { return p[id] && p[id].mastered; }); if (ids.length) store.setMastered(ids, false); ui.lib.sel = {}; toast(ids.length ? ids.length + ' reativada(s).' : 'Nenhuma das selecionadas estava dominada.'); render(); },
    'dom-all': function () { var p = store.state().progress; V.forEach(function (it) { if (p[it.id] && p[it.id].mastered) ui.dom.sel[it.id] = true; }); render(); },
    'dom-react': function () { var ids = selIds(ui.dom.sel); store.setMastered(ids, false); ui.dom.sel = {}; toast(ids.length + ' reativada(s): voltam às filas a partir de agora.'); render(); },
    'dom-study': function () { var ids = selIds(ui.dom.sel); ui.dom.sel = {}; startSession('pt_en', { ids: ids }); },
    export: function () {
      var blob = new Blob([JSON.stringify(store.exportData(), null, 2)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'english-training-' + ET.stats.dayKey(Date.now()) + '.json'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); toast('Arquivo de dados exportado.');
    },
    reset: async function () {
      var ok = await modal({ title: 'Apagar todo o progresso deste navegador?', html: '<p>Tentativas, progresso e preferências locais serão removidos. Esta ação não pode ser desfeita.</p>', actions: [{ label: 'Cancelar', value: 0, cls: 'primary' }, { label: 'Apagar tudo', value: 1, cls: 'danger' }] });
      if (ok) { store.reset(); toast('Progresso local apagado.'); render(); }
    },
    'test-voice': async function () {
      var out = $('#test-out'), s = store.getSettings();
      out.textContent = 'Falando…';
      var r = await ET.speech.speak('Hello! This is your English Training voice.', 'en', { rate: s.rate, accent: s.accent });
      if (!ET.speech.sttAvailable()) { out.textContent = (r.ok ? 'Voz: funcionando. ' : 'Voz: indisponível (' + r.reason + '). ') + 'Microfone: este navegador não tem reconhecimento de voz.'; return; }
      out.textContent = (r.ok ? 'Voz: funcionando. ' : 'Voz: indisponível (' + r.reason + '). ') + 'Agora diga algo em inglês…';
      var l = await ET.speech.listen({ lang: 'en', accent: s.accent, timeoutMs: 7000, onInterim: function (t) { out.textContent = 'Ouvindo: ' + t; } });
      out.textContent = (r.ok ? 'Voz: funcionando. ' : 'Voz: indisponível. ') + (l.type === 'result' ? 'Microfone: entendi “' + l.alternatives[0].transcript + '”.' : l.type === 'nospeech' ? 'Microfone: não ouvi nada.' : 'Microfone: falhou (' + (l.code || l.type) + ').');
    },
    's-close': async function () {
      if (!sess) return;
      if (sess.state.status === 'finished') return closeSession();
      sess.pause();
      var ok = await modal({ title: 'Encerrar a sessão?', html: '<p>O que você já respondeu está salvo. Itens que ainda voltariam nesta sessão ficam pendentes na Revisão.</p>', actions: [{ label: 'Continuar estudando', value: 0, cls: 'primary' }, { label: 'Encerrar', value: 1 }] });
      if (!sess) return;
      if (ok) sess.finish(); else sess.resume();
    },
    's-exit': closeSession,
    's-again': function () { var l = lastStart; closeSession(); if (l) startSession(l.mode, l.o && l.o.ids ? l.o : {}); },
    's-pause': function () { if (!sess) return; if (sess.state.status === 'paused') sess.resume(); else sess.pause(); },
    's-prev': function () { sess.prev(); }, 's-next': function () { sess.next(); }, 's-skip': function () { sess.skip(); }, 's-dontknow': function () { sess.dontKnow(); }, 's-reveal': function () { sess.reveal(); },
    's-replay': function () { sess.replay(); }, 's-answer': function () { sess.answer(); }, 's-mic': function () { sess.retryMic(); }, 's-confirm': function () { sess.confirmHeard(); }, 's-reject': function () { sess.rejectHeard(); },
    's-master': function () { var S = sess.state, c = S.status === 'feedback' ? S.history[S.history.length - 1].card : S.card; sess.markMastered([c.wordId]); toast('“' + c.en + '” não será mais repetida automaticamente.'); },
    's-panel': function () { ui.panelOpen = !ui.panelOpen; lastSig = ''; renderSession(sess.state); },
    'hit-all': function () { sess.state.hits.forEach(function (x) { if (!x.mastered) ui.hitSel[x.wordId] = true; }); lastSig = ''; renderSession(sess.state); },
    'hit-master': function () { var ids = sess.state.hits.filter(function (x) { return !x.mastered && ui.hitSel[x.wordId]; }).map(function (x) { return x.wordId; }); ui.hitSel = {}; sess.markMastered(ids); toast(ids.length + ' marcada(s) como dominada(s).'); },
    'sync-now': async function () { $('#sync-out').textContent = 'Sincronizando…'; await ET.sync.syncNow(); render(); },
    logout: async function () { await ET.sync.signOut(); }
  };
  var CHG = {
    cat: function (el) { ui.cat = el.value; render(); },
    set: function (el) { var k = el.dataset.key, v = el.type === 'checkbox' ? el.checked : el.value; if (typeof store.DEFAULTS[k] === 'number') v = +v; var p = {}; p[k] = v; store.setSettings(p); if (el.tagName === 'SELECT' && ui.route === 'estudar') render(); },
    libcat: function (el) { ui.lib.cat = el.value; render(); }, libstatus: function (el) { ui.lib.status = el.value; render(); },
    libsel: function (el) { ui.lib.sel[el.dataset.id] = el.checked; render(); }, domsel: function (el) { ui.dom.sel[el.dataset.id] = el.checked; render(); },
    due: function (el) { if (!el.value) return; var d = new Date(el.value + 'T08:00:00'); if (isNaN(d)) return; store.setReviewDue(+el.dataset.id, d.toISOString()); toast('Próxima revisão ajustada para ' + fmtDate(d) + '.'); render(); },
    hit: function (el) { ui.hitSel[el.dataset.id] = el.checked; lastSig = ''; renderSession(sess.state); },
    import: function (el) {
      var f = el.files && el.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { var r; try { r = store.importData(JSON.parse(rd.result)); } catch (e) { r = { ok: false }; } toast(r.ok ? 'Backup importado: ' + r.added + ' tentativa(s) nova(s).' : 'Não foi possível ler este arquivo.'); render(); };
      rd.readAsText(f);
    }
  };

  function bind() {
    document.addEventListener('click', function (ev) {
      var el = ev.target.closest('[data-act]');
      if (!el || el.disabled) return;
      var fn = ACT[el.dataset.act];
      if (fn) { ev.preventDefault(); fn(el); }
    });
    document.addEventListener('change', function (ev) {
      var el = ev.target;
      if (el.id === 's-auto') { if (sess) sess.setAuto(el.checked); return; }
      var fn = el.dataset && CHG[el.dataset.chg];
      if (fn) fn(el);
    });
    document.addEventListener('input', function (ev) {
      var el = ev.target;
      if (el.id === 's-input') { if (sess && el.value) sess.noteTyping(); return; }
      if (el.dataset.inp === 'libq') { ui.lib.q = el.value; var st = stats(), now = Date.now(), prog = store.state().progress, list = libFiltered(st, now); $('#lib-rows').innerHTML = list.length ? list.map(function (it) { return rowHtml(it, prog[it.id], st, now, true); }).join('') : '<div class="panel empty">Nenhum item com esses filtros.</div>'; return; }
      if (el.dataset.inp === 'set') { var p = {}; p[el.dataset.key] = +el.value; store.setSettings(p); el.nextElementSibling.textContent = String(el.value).replace('.', ',') + el.dataset.unit; }
    });
    $('#s-form').addEventListener('submit', function (ev) { ev.preventDefault(); var inp = $('#s-input'); if (sess && inp.value.trim()) { var v = inp.value; inp.value = ''; sess.submitTyped(v); } });
    document.addEventListener('submit', function (ev) {
      var f = ev.target;
      if (f.dataset.form !== 'login') return;
      ev.preventDefault();
      var up = ev.submitter && ev.submitter.value === 'up';
      $('#sync-out').textContent = 'Conectando…';
      ET.sync[up ? 'signUp' : 'signIn'](f.email.value.trim(), f.password.value).then(function (r) { if (!r.ok) $('#sync-out').textContent = r.message; });
    });
    document.addEventListener('keydown', function (ev) {
      if (!sess || !$('#modal').hidden) return;
      var typing = /INPUT|SELECT|TEXTAREA/.test((ev.target.tagName || ''));
      if (ev.key === 'Escape') { ev.preventDefault(); ACT['s-pause'](); }
      else if (!typing && ev.key === ' ') { ev.preventDefault(); ACT['s-pause'](); }
      else if (!typing && ev.key === 'ArrowRight') sess.next();
      else if (!typing && ev.key === 'ArrowLeft') sess.prev();
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden && sess && sess.state.status !== 'finished') sess.pause(); }); // aba em segundo plano: pausa para não "ouvir às cegas"
    window.addEventListener('hashchange', go);
  }

  // Troca de usuário (login/logout): cada usuário tem seu próprio armazenamento local, isolado.
  function useStore(userId, syncOn) {
    store = ET.store.createStore(safeStorage(), userId || 'local', { sync: !!syncOn });
    store.onChange(function () { if (ET.sync && ET.sync.notify) ET.sync.notify(); });
    if (sess) closeSession(); else render();
    return store;
  }

  function init() {
    store = ET.store.createStore(safeStorage(), 'local');
    bind(); go();
    if (ET.sync && ET.sync.enabled) ET.sync.init({ useStore: useStore, onStatus: function () { if (!sess) render(); }, toast: toast });
  }
  ET.app = { init: init, startSession: startSession, store: function () { return store; }, session: function () { return sess; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
