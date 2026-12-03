// Voz do aplicativo (SpeechSynthesis), reconhecimento de fala (SpeechRecognition) e efeitos sonoros (Web Audio).
// Tudo devolve Promises que SEMPRE resolvem (nunca rejeitam): falha de áudio não derruba a sessão nem gera penalidade.
// Observação: o reconhecimento compara TEXTO transcrito; ele não mede fonemas nem qualidade de sotaque.
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {};
  var synth = root.speechSynthesis || null;
  var Rec = root.SpeechRecognition || root.webkitSpeechRecognition || null;
  var voices = [], current = null, rec = null, recDone = null, speakToken = 0;

  function loadVoices() { try { voices = synth ? synth.getVoices() : []; } catch (e) { voices = []; } }
  if (synth) { loadVoices(); if (synth.addEventListener) synth.addEventListener('voiceschanged', loadVoices); else synth.onvoiceschanged = loadVoices; }

  function pickVoice(tag) { // tag: 'en-US', 'en-GB', 'pt-BR'...
    if (!voices.length) loadVoices();
    var lang = tag.slice(0, 2).toLowerCase(), t = tag.toLowerCase().replace('_', '-');
    var exact = voices.filter(function (v) { return v.lang && v.lang.toLowerCase().replace('_', '-') === t; });
    var same = voices.filter(function (v) { return v.lang && v.lang.toLowerCase().slice(0, 2) === lang; });
    var pool = exact.length ? exact : same;
    if (!pool.length) return null;
    return pool.filter(function (v) { return /natural|google|online/i.test(v.name); })[0] || pool.filter(function (v) { return v.localService; })[0] || pool[0];
  }
  function tag(lang, accent) { return lang === 'pt' ? 'pt-BR' : (accent || 'en-US'); }

  // Fala um texto. Resolve {ok, reason}. Tem tempo-limite de segurança porque alguns navegadores não disparam "onend".
  function speak(text, lang, o) {
    o = o || {};
    return new Promise(function (resolve) {
      if (!synth || !root.SpeechSynthesisUtterance) return resolve({ ok: false, reason: 'unsupported' });
      if (!text) return resolve({ ok: true });
      var my = ++speakToken, done = false, t = tag(lang, o.accent), timer;
      function fin(r) { if (done) return; done = true; clearTimeout(timer); if (current && current.token === my) current = null; resolve(r); }
      try { synth.cancel(); } catch (e) { /* segue */ }
      var u = new root.SpeechSynthesisUtterance(text), v = pickVoice(t);
      u.lang = v ? v.lang : t; if (v) u.voice = v;
      u.rate = Math.max(0.5, Math.min(1.4, o.rate || 1)); u.pitch = 1; u.volume = 1;
      u.onend = function () { setTimeout(function () { fin({ ok: true, voice: !!v }); }, 250); }; // folga: o microfone não deve captar o fim da própria fala
      u.onerror = function (e) { fin({ ok: false, reason: (e && e.error) || 'erro' }); };
      current = { token: my, finish: fin };
      timer = setTimeout(function () { fin({ ok: false, reason: 'timeout' }); }, 2500 + text.length * 140 / u.rate);
      setTimeout(function () { // pequeno intervalo após cancel(): evita que o Chrome descarte a fala
        if (done) return;
        try { synth.speak(u); } catch (e) { fin({ ok: false, reason: 'erro' }); }
      }, 60);
    });
  }
  function stopSpeaking() {
    speakToken++;
    try { if (synth) synth.cancel(); } catch (e) { /* segue */ }
    if (current) { var c = current; current = null; c.finish({ ok: false, reason: 'cancelled' }); }
  }
  function ttsAvailable() { return !!(synth && root.SpeechSynthesisUtterance); }
  function hasVoice(lang, accent) { return !!pickVoice(tag(lang, accent)); }

  function sttAvailable() { return !!Rec; }

  // Ouve uma resposta. Resolve um destes:
  //   {type:'result', alternatives:[{transcript, confidence}]} · {type:'nospeech'} · {type:'aborted'} · {type:'error', code}
  // o: {lang, accent, timeoutMs, onReady, onSpeechStart, onInterim}
  function listen(o) {
    o = o || {};
    return new Promise(function (resolve) {
      if (!Rec) return resolve({ type: 'error', code: 'unsupported' });
      stopListening();
      var done = false, got = null, started = false, t1, t2, r;
      function fin(res) { if (done) return; done = true; clearTimeout(t1); clearTimeout(t2); if (rec === r) { rec = null; recDone = null; } try { r.onresult = r.onerror = r.onend = r.onstart = null; r.abort(); } catch (e) { /* segue */ } resolve(res); }
      try { r = new Rec(); } catch (e) { return resolve({ type: 'error', code: 'unsupported' }); }
      r.lang = tag(o.lang, o.accent); r.continuous = false; r.interimResults = true; r.maxAlternatives = 5;
      r.onstart = function () {
        started = true; if (o.onReady) o.onReady();
        t1 = setTimeout(function () { if (!got) fin({ type: 'nospeech' }); else fin({ type: 'result', alternatives: got }); }, o.timeoutMs || 8000);
      };
      function speaking() { // começou a falar: o limite de "silêncio" deixa de valer; fica só um teto de segurança
        clearTimeout(t1); t1 = setTimeout(function () { fin(got ? { type: 'result', alternatives: got } : { type: 'nospeech' }); }, 9000);
      }
      r.onspeechstart = function () { speaking(); if (o.onSpeechStart) o.onSpeechStart(); };
      r.onresult = function (ev) {
        var res = ev.results[ev.results.length - 1], alts = [], i;
        for (i = 0; i < res.length; i++) alts.push({ transcript: res[i].transcript, confidence: res[i].confidence });
        if (!alts.length) return;
        if (!got) { speaking(); if (o.onSpeechStart) o.onSpeechStart(); }
        got = alts;
        if (o.onInterim) o.onInterim(alts[0].transcript);
        if (res.isFinal) fin({ type: 'result', alternatives: alts });
        else { clearTimeout(t2); t2 = setTimeout(function () { fin({ type: 'result', alternatives: got }); }, 2500); } // silêncio depois de falar
      };
      r.onerror = function (ev) {
        var code = ev && ev.error;
        if (code === 'no-speech') return fin(got ? { type: 'result', alternatives: got } : { type: 'nospeech' });
        if (code === 'aborted') return fin({ type: 'aborted' });
        fin({ type: 'error', code: code || 'erro' });
      };
      r.onend = function () { fin(got ? { type: 'result', alternatives: got } : (started ? { type: 'nospeech' } : { type: 'error', code: 'nao-iniciou' })); };
      rec = r; recDone = fin;
      try { r.start(); } catch (e) { fin({ type: 'error', code: 'erro' }); }
    });
  }
  function stopListening() { if (recDone) { var f = recDone; recDone = null; f({ type: 'aborted' }); } }
  function cancel() { stopSpeaking(); stopListening(); }

  // ----- efeitos sonoros -----
  var ctx = null, sfxTimer = null, sfxResolve = null, nodes = [];
  var TONES = { ok: [[660, 0, 0.11], [990, 0.11, 0.2]], bad: [[220, 0, 0.16], [165, 0.16, 0.24]], retry: [[440, 0, 0.14]], start: [[520, 0, 0.09]] };
  function play(name) {
    return new Promise(function (resolve) {
      stopSfx();
      var AC = root.AudioContext || root.webkitAudioContext, seq = TONES[name];
      if (!AC || !seq) return resolve({ ok: false });
      try {
        ctx = ctx || new AC();
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
        var t0 = ctx.currentTime + 0.02, end = 0;
        seq.forEach(function (s) {
          var osc = ctx.createOscillator(), g = ctx.createGain();
          osc.type = 'sine'; osc.frequency.value = s[0];
          g.gain.setValueAtTime(0.0001, t0 + s[1]); g.gain.exponentialRampToValueAtTime(0.18, t0 + s[1] + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + s[1] + s[2]);
          osc.connect(g); g.connect(ctx.destination); osc.start(t0 + s[1]); osc.stop(t0 + s[1] + s[2] + 0.02);
          nodes.push(osc); end = Math.max(end, s[1] + s[2]);
        });
        sfxResolve = resolve;
        sfxTimer = setTimeout(function () { sfxTimer = null; sfxResolve = null; nodes = []; resolve({ ok: true }); }, end * 1000 + 120);
      } catch (e) { resolve({ ok: false }); }
    });
  }
  function stopSfx() {
    if (sfxTimer) { clearTimeout(sfxTimer); sfxTimer = null; }
    nodes.forEach(function (n) { try { n.stop(); } catch (e) { /* já parou */ } }); nodes = [];
    if (sfxResolve) { var r = sfxResolve; sfxResolve = null; r({ ok: false }); }
  }

  ET.speech = { speak: speak, listen: listen, cancel: cancel, stopSpeaking: stopSpeaking, stopListening: stopListening, ttsAvailable: ttsAvailable, sttAvailable: sttAvailable, hasVoice: hasVoice,
    isSecure: function () { return !!root.isSecureContext || /^(localhost|127\.0\.0\.1)$/.test((root.location || {}).hostname || ''); } };
  ET.sfx = { play: play, stop: stopSfx };
})(typeof window !== 'undefined' ? window : this);
