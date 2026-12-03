// Máquina de estados da sessão de estudo (sem DOM: recebe voz, efeitos, relógio e armazenamento por injeção).
//
//   presenting -> (ready) -> listening -> evaluating -> [confirming] -> feedback -> próximo card
//                                   \-> retrying (2ª tentativa) -> listening ...
//   A qualquer momento: paused · history (voltar) · finished
//
// Cada passo assíncrono guarda um "epoch". Pausar, pular ou avançar incrementa o epoch, de modo que
// eventos atrasados (fim de fala, resultado do microfone, temporizadores) são descartados.
// O app nunca escuta enquanto fala ou toca efeito: cada etapa só começa depois que a anterior terminou.
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {};

  var TECH_MSG = {
    'not-allowed': 'Permissão do microfone negada. Digite a resposta — sem penalidade.',
    'service-not-allowed': 'O navegador bloqueou o reconhecimento de voz. Digite a resposta — sem penalidade.',
    'audio-capture': 'Nenhum microfone encontrado. Digite a resposta — sem penalidade.',
    'network': 'Reconhecimento de voz sem conexão. Digite a resposta — sem penalidade.',
    'unsupported': 'Este navegador não oferece reconhecimento de voz. Digite a resposta.'
  };

  function defaultWait(ms) {
    var t, res;
    var p = new Promise(function (r) { res = r; t = setTimeout(function () { r(true); }, ms); });
    return { promise: p, cancel: function () { clearTimeout(t); res(false); } };
  }

  function createSession(o) {
    var store = o.store, speech = o.speech, sfx = o.sfx, srs = ET.srs;
    var now = o.now || function () { return Date.now(); }, rng = o.random || Math.random, uuid = o.uuid || ET.store.uuid;
    var waitFn = o.wait || defaultWait, settings = function () { return store.getSettings(); };
    var epoch = 0, attemptId = null, timerStart = null, firstInputAt = null, currentWait = null, sessionRow = null, resumeTarget = null, lastMs = null;

    var S = {
      mode: o.mode, status: 'idle', queue: o.cards.map(function (c) { return { card: c, retry: false }; }), card: null, retry: false, tryNo: 1,
      transcript: '', interim: '', message: '', feedback: null, confirm: null, history: [], hits: [], viewing: null,
      done: 0, xp: 0, counts: { correct: 0, incorrect: 0, neutral: 0, technical: 0 }, auto: !!settings().autoMic, typing: false, voice: false, micReady: false,
      speaking: false, silentStreak: 0, pausedFrom: null, pending: [], saveError: '', activeMs: 0, clockStart: null, deadline: null, textFallback: false
    };

    function emit() { if (o.onChange) o.onChange(S); }
    function clockOn() { if (S.clockStart == null) S.clockStart = now(); }
    function clockOff() { if (S.clockStart != null) { S.activeMs += now() - S.clockStart; S.clockStart = null; } }
    function cancelIO() { if (currentWait) { currentWait.cancel(); currentWait = null; } speech.cancel(); sfx.stop(); S.speaking = false; S.micReady = false; S.deadline = null; }
    function pause_(ms) { currentWait = waitFn(ms); return currentWait.promise; }
    function canVoice() { return settings().input === 'voice' && !S.typing && speech.sttAvailable(); }
    function responseMs() { if (timerStart == null) return null; return Math.max(0, (firstInputAt != null ? firstInputAt : now()) - timerStart); }

    async function say(e, sp) {
      var st = settings();
      S.speaking = true; emit();
      var r = await speech.speak(sp.text, sp.lang, { rate: st.rate, accent: st.accent });
      if (e !== epoch) return null;
      S.speaking = false;
      return r;
    }

    function start() {
      if (S.status !== 'idle') return;
      sessionRow = store.startSession(S.mode);
      clockOn();
      nextCard();
    }

    function nextCard() {
      cancelIO();
      if (!S.queue.length) return finish();
      var entry = S.queue.shift();
      S.card = entry.card; S.retry = !!entry.retry; S.tryNo = 1; attemptId = uuid();
      S.transcript = ''; S.interim = ''; S.message = ''; S.feedback = null; S.confirm = null; S.viewing = null; S.textFallback = false; lastMs = null;
      present();
    }

    async function present() {
      var e = ++epoch, st = settings(), c = S.card;
      S.status = 'presenting'; S.micReady = false; timerStart = null; firstInputAt = null; S.interim = ''; emit();
      // Enunciado em português só é falado se a pessoa ligar essa opção (padrão: só texto e imagem).
      if (c.speakPrompt && st.audio && (c.forceSpeak || st.speakPrompt) && (c.speakPrompt.lang !== 'pt' || st.speakPt)) {
        var r = await say(e, c.speakPrompt);
        if (e !== epoch) return;
        if (r && !r.ok && c.requiresAudio) { S.textFallback = true; S.message = 'Áudio indisponível neste dispositivo: mostrando o texto.'; }
      } else if (c.requiresAudio) { S.textFallback = true; }
      if (e !== epoch) return;
      if (S.auto) listen(); else { S.status = 'ready'; timerStart = now(); emit(); }
    }

    async function listen() {
      var e = ++epoch, st = settings(), c = S.card, useVoice = canVoice();
      S.status = 'listening'; S.interim = ''; S.voice = useVoice; S.micReady = false; S.deadline = null;
      if (!useVoice) { if (timerStart == null) timerStart = now(); emit(); return; } // aguarda a digitação
      emit();
      var r = await speech.listen({
        lang: c.answerLang, accent: st.accent, timeoutMs: st.responseSec * 1000,
        onReady: function () { if (e !== epoch) return; if (timerStart == null) timerStart = now(); S.micReady = true; S.deadline = now() + st.responseSec * 1000; emit(); },
        onSpeechStart: function () { if (e === epoch && firstInputAt == null) firstInputAt = now(); },
        onInterim: function (t) { if (e !== epoch) return; S.interim = t; S.deadline = null; emit(); }
      });
      if (e !== epoch) return; // evento atrasado: descartado
      S.micReady = false; S.deadline = null;
      if (r.type === 'result') return evaluate(r.alternatives, 'voice');
      if (r.type === 'nospeech') return onSilence();
      if (r.type === 'aborted') return;
      technical(r.code);
    }

    // Falha de microfone/reconhecimento: registra como resultado técnico (sem penalidade) e passa para a digitação.
    function technical(code) {
      ++epoch;
      S.typing = true; S.voice = false; S.counts.technical++;
      store.recordAttempt(makeAttempt(uuid(), 'technical_failure', 'falha: ' + code, null), { affectsProgress: false });
      S.message = TECH_MSG[code] || 'Falha no reconhecimento de voz. Digite a resposta — sem penalidade.';
      S.status = 'listening'; timerStart = now(); firstInputAt = null; emit();
    }

    function onSilence() {
      if (!S.auto) { ++epoch; S.status = 'ready'; S.message = 'Não ouvi nada. Toque em Responder para tentar de novo ou digite.'; emit(); return; }
      S.silentStreak++;
      finalize('skipped', { timeout: true });
    }

    function evaluate(alts, input) {
      ++epoch;
      S.status = 'evaluating'; S.silentStreak = 0;
      var ms = responseMs(); lastMs = ms;
      var v = ET.match.check(S.card, alts, { input: input });
      S.transcript = v.transcript || '';
      if (v.verdict === 'empty') { S.status = S.auto ? 'listening' : 'ready'; emit(); if (S.auto && input === 'voice') listen(); return; }
      if (v.verdict === 'correct') return finalize(srs.classify(ms, S.tryNo, settings()), { ms: ms, how: v.how });
      if (v.verdict === 'doubt') return askConfirm(ms);
      wrong(ms, v.near && input === 'typed');
    }

    async function askConfirm(ms) {
      var e = ++epoch;
      S.status = 'confirming'; S.confirm = { transcript: S.transcript, ms: ms }; emit();
      if (!S.auto) return;
      S.deadline = now() + settings().confirmSec * 1000; emit();
      var ok = await pause_(settings().confirmSec * 1000);
      if (e !== epoch || !ok) return;
      finalize('unconfirmed', {}); // sem confirmação: não altera domínio nem taxa de acertos
    }
    function confirmHeard() { if (S.status !== 'confirming') return; var ms = S.confirm.ms; S.confirm = null; cancelIO(); wrong(ms, false); }
    function rejectHeard() { if (S.status !== 'confirming') return; S.confirm = null; S.transcript = ''; cancelIO(); S.message = 'Sem problema — vamos ouvir de novo.'; timerStart = null; firstInputAt = null; listen(); }

    async function wrong(ms, nearTyped) {
      var e = ++epoch, st = settings();
      if (S.tryNo >= 2) return finalize('incorrect', { ms: ms });
      S.tryNo = 2; S.status = 'retrying';
      S.message = nearTyped ? 'Quase! Confira a grafia e tente mais uma vez.' : 'Ainda não. Tente mais uma vez.';
      emit();
      if (st.sfx) { await sfx.play('retry'); if (e !== epoch) return; }
      timerStart = null; firstInputAt = null;
      if (S.auto) listen(); else { S.status = 'ready'; timerStart = now(); emit(); }
    }

    function makeAttempt(id, result, text, ms) {
      var c = S.card;
      return { id: id, session_id: sessionRow ? sessionRow.id : null, word_id: c.wordId, exercise_id: c.exerciseId || null, mode: c.mode, direction: c.direction,
        recognized_text: text || null, result: result, response_ms: ms == null ? null : Math.round(ms), xp: srs.xp(result), created_at: new Date(now()).toISOString(), input: S.voice ? 'voice' : 'typed' };
    }

    async function finalize(result, info) {
      var e = ++epoch, st = settings(), c = S.card;
      cancelIO();
      var attempt = makeAttempt(attemptId, result, S.transcript, info.ms);
      var rec = store.recordAttempt(attempt, { affectsProgress: c.affectsProgress !== false, retry: S.retry });
      S.saveError = rec.ok ? '' : 'Não foi possível salvar esta tentativa neste navegador (armazenamento cheio ou bloqueado).';
      var k = info.user ? null : (info.timeout ? 3 + Math.floor(rng() * 3) : srs.reinsertAfter(result, rng)), back = false;
      if (k != null) {
        if (S.queue.length >= 2) { S.queue.splice(Math.min(k, S.queue.length), 0, { card: c, retry: true }); back = true; }
        else if (S.pending.indexOf(c.key) < 0) S.pending.push(c.key); // sessão curta demais: fica pendente para a Revisão
      }
      var ok = srs.isCorrect(result), neutral = srs.isNeutral(result);
      if (ok) { S.counts.correct++; if (!c.derived && !S.hits.some(function (h) { return h.wordId === c.wordId; })) S.hits.push({ wordId: c.wordId, en: c.en, pt: c.pt, mastered: false }); }
      else if (neutral) S.counts.neutral++; else S.counts.incorrect++;
      S.done++; S.xp += attempt.xp;
      S.feedback = { result: result, xp: attempt.xp, reveal: !neutral, hidden: result === 'incorrect' && !info.revealNow, how: info.how || '', timeout: !!info.timeout, back: back, backIn: back ? Math.min(k, S.queue.length) : null,
        nextDue: rec.progress && c.affectsProgress !== false && !neutral ? rec.progress.review_due : null, days: rec.progress && !neutral ? rec.progress.interval_days : null, ms: info.ms };
      S.history.push({ card: c, feedback: S.feedback, transcript: S.transcript });
      S.status = 'feedback'; S.confirm = null; emit();
      if (info.timeout && S.silentStreak >= 2) { S.message = 'Sessão pausada: não detectei resposta em dois cards seguidos.'; return pause(); }
      if (st.sfx && !neutral) { await sfx.play(ok ? 'ok' : 'bad'); if (e !== epoch) return; }
      if (S.feedback.hidden) return; // errou: a resposta só aparece (e a sessão só segue) quando a pessoa tocar em "Mostrar correto" ou "Avançar"
      if (st.audio && st.speakAnswer && c.speakAnswer && !neutral) { await say(e, c.speakAnswer); if (e !== epoch) return; emit(); }
      autoAdvance(e, neutral ? 700 : st.intervalSec * 1000);
    }
    async function autoAdvance(e, ms) {
      if (!settings().autoAdvance) return;
      S.deadline = now() + ms; emit();
      var ok = await pause_(ms);
      if (e !== epoch || !ok) return;
      nextCard();
    }

    function active() { return ['presenting', 'ready', 'listening', 'retrying', 'confirming', 'evaluating'].indexOf(S.status) >= 0; }
    function skip() { if (!active()) return; finalize('skipped', { user: true }); }
    function dontKnow() { if (!active()) return; S.transcript = ''; finalize('incorrect', { ms: null, revealNow: true }); }
    // "Mostrar correto": revela a resposta depois de um erro. Durante a 2ª tentativa, encerra o card como erro e já mostra.
    async function reveal() {
      if (active()) { if (S.tryNo < 2) return; return finalize('incorrect', { ms: lastMs, revealNow: true }); }
      if (S.status !== 'feedback' || !S.feedback.hidden) return;
      var e = ++epoch, st = settings(), c = S.card;
      S.feedback.hidden = false; emit();
      if (st.audio && st.speakAnswer && c.speakAnswer) { await say(e, c.speakAnswer); if (e !== epoch) return; emit(); }
      autoAdvance(e, st.intervalSec * 1000);
    }
    function answer() { if (S.status === 'ready' || S.status === 'retrying') listen(); }
    function noteTyping() {
      if (!active()) return;
      if (firstInputAt == null) { if (timerStart == null) timerStart = now(); firstInputAt = now(); }
      if (S.status === 'listening' && S.voice) { ++epoch; speech.cancel(); S.voice = false; S.micReady = false; S.deadline = null; emit(); } // começou a digitar: microfone sai de cena
    }
    function submitTyped(text) {
      if (!active() || !String(text || '').trim()) return;
      if (S.status === 'confirming' && currentWait) { currentWait.cancel(); currentWait = null; }
      speech.cancel(); S.voice = false;
      if (timerStart == null) timerStart = now();
      if (firstInputAt == null) firstInputAt = now();
      evaluate([{ transcript: String(text), confidence: 1 }], 'typed');
    }
    function retryMic() { if (!active()) return; S.typing = false; S.message = ''; timerStart = null; firstInputAt = null; listen(); }

    function next() {
      if (S.status === 'history') {
        var lastViewable = resumeTarget === 'feedback' ? S.history.length - 2 : S.history.length - 1;
        if (S.viewing < lastViewable) { S.viewing++; emit(); return; }
        S.viewing = null;
        if (resumeTarget === 'feedback') { S.status = 'feedback'; emit(); return; }
        return present();
      }
      if (S.status === 'feedback') return nextCard();
      if (active()) skip();
    }
    function prev() {
      if (S.status === 'paused' || S.status === 'finished' || S.status === 'idle') return;
      var last = S.history.length - 1;
      if (S.status !== 'history') {
        var target = S.status === 'feedback' ? last - 1 : last;
        if (target < 0) return;
        resumeTarget = S.status === 'feedback' ? 'feedback' : 'card';
        ++epoch; cancelIO(); S.viewing = target; S.status = 'history'; emit(); return;
      }
      if (S.viewing > 0) { S.viewing--; emit(); }
    }

    function pause() {
      if (S.status === 'idle' || S.status === 'finished' || S.status === 'paused') return;
      S.pausedFrom = S.status === 'feedback' ? 'feedback' : S.status === 'history' ? 'history' : 'card';
      ++epoch; cancelIO(); clockOff();
      S.status = 'paused'; emit();
    }
    function resume() {
      if (S.status !== 'paused') return;
      clockOn(); S.silentStreak = 0;
      if (S.pausedFrom === 'feedback') { var e = ++epoch; S.status = 'feedback'; S.message = ''; emit(); if (S.feedback && S.feedback.hidden) return; return autoAdvance(e, settings().intervalSec * 1000); }
      if (S.pausedFrom === 'history') { S.status = 'history'; emit(); return; }
      S.message = ''; present();
    }

    async function replay() {
      if (S.status === 'paused' || S.status === 'finished' || S.status === 'idle' || S.status === 'evaluating') return;
      var inFb = S.status === 'feedback' || S.status === 'history';
      var c = S.status === 'history' ? S.history[S.viewing].card : S.card;
      var sp = inFb ? (c.speakAnswer || c.speakPrompt) : c.speakPrompt;
      if (!sp || (inFb && S.status === 'feedback' && S.feedback.hidden)) return;
      if (sp.lang === 'pt' && !settings().speakPt) return;
      var was = S.status, e = ++epoch;
      cancelIO();
      if (!inFb) S.status = 'presenting';
      var st = settings();
      S.speaking = true; emit();
      await speech.speak(sp.text, sp.lang, { rate: st.rate, accent: st.accent });
      if (e !== epoch) return;
      S.speaking = false;
      if (inFb) { emit(); return; }
      if (was === 'confirming') { S.status = 'confirming'; emit(); return; }
      if (S.auto) listen(); else { S.status = 'ready'; if (timerStart == null) timerStart = now(); emit(); }
    }

    function setAuto(flag) {
      S.auto = !!flag;
      if (S.auto && S.status === 'ready') return listen();
      if (!S.auto && S.status === 'listening' && S.voice) { ++epoch; speech.cancel(); S.status = 'ready'; S.micReady = false; S.deadline = null; }
      emit();
    }

    // "Já domino — não repetir": sai imediatamente de toda fila automática; o histórico é preservado.
    function markMastered(ids) {
      var r = store.setMastered(ids, true);
      if (!r.ok) { S.saveError = 'Não foi possível salvar.'; emit(); return; }
      S.queue = S.queue.filter(function (q) { return q.card.derived || ids.indexOf(q.card.wordId) < 0; });
      S.hits.forEach(function (h) { if (ids.indexOf(h.wordId) >= 0) h.mastered = true; });
      if (S.card && !S.card.derived && ids.indexOf(S.card.wordId) >= 0 && active()) return nextCard();
      emit();
    }

    function finish() {
      ++epoch; cancelIO(); clockOff();
      S.queue.forEach(function (q) { if (q.retry && S.pending.indexOf(q.card.key) < 0) S.pending.push(q.card.key); });
      S.status = 'finished'; S.card = S.card || null;
      if (sessionRow) store.finishSession(sessionRow.id);
      emit();
    }

    return { state: S, start: start, pause: pause, resume: resume, next: next, prev: prev, skip: skip, dontKnow: dontKnow, reveal: reveal, answer: answer, replay: replay,
      submitTyped: submitTyped, noteTyping: noteTyping, retryMic: retryMic, confirmHeard: confirmHeard, rejectHeard: rejectHeard, setAuto: setAuto, markMastered: markMastered, finish: finish,
      elapsedMs: function () { return S.activeMs + (S.clockStart != null ? now() - S.clockStart : 0); } };
  }

  ET.session = { createSession: createSession };
  if (typeof module !== 'undefined') module.exports = ET;
})(typeof globalThis !== 'undefined' ? globalThis : this);
