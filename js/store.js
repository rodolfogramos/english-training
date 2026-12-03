// Armazenamento do progresso. Na versão local, tudo fica em UMA chave do localStorage por usuário
// ("et.v1.<usuario>"), de modo que tentativa + progresso são gravados juntos (uma única escrita = atômico).
// Grava-se apenas o TEXTO transcrito; nenhuma gravação de voz é guardada.
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {};

  var DEFAULTS = {
    audio: true, speakPrompt: true, speakPt: false, speakAnswer: true, sfx: true, autoAdvance: true, autoMic: true,
    input: 'voice', responseSec: 8, intervalSec: 2, confirmSec: 10, rate: 0.9, accent: 'en-US',
    fastSec: 3, hesitantSec: 7, sessionSize: 15, newPerSession: 8
  };

  function uuid() {
    var c = root.crypto;
    if (c && c.randomUUID) return c.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
      var r = Math.random() * 16 | 0; return (ch === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  function memoryBackend() { var m = {}; return { getItem: function (k) { return k in m ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } }; }

  function createStore(backend, userId, opts) {
    opts = opts || {};
    backend = backend || memoryBackend();
    userId = userId || 'local';
    var key = 'et.v1.' + userId, now = opts.now || function () { return Date.now(); };
    var state, ids = {}, listeners = [];

    function blank() { return { v: 1, user: userId, created_at: new Date(now()).toISOString(), progress: {}, attempts: [], sessions: [], settings: {}, outbox: [] }; }
    function load() {
      var raw = null;
      try { raw = backend.getItem(key); } catch (e) { raw = null; }
      try { state = raw ? JSON.parse(raw) : blank(); } catch (e) { state = blank(); state.corrupted_backup = String(raw).slice(0, 200); }
      ['progress', 'settings'].forEach(function (k) { if (!state[k] || typeof state[k] !== 'object') state[k] = {}; });
      ['attempts', 'sessions', 'outbox'].forEach(function (k) { if (!Array.isArray(state[k])) state[k] = []; });
      ids = {}; state.attempts.forEach(function (a) { ids[a.id] = 1; });
    }
    function persist() { backend.setItem(key, JSON.stringify(state)); }
    function safePersist() { try { persist(); return null; } catch (e) { return e; } }
    function emit(what) { listeners.forEach(function (fn) { try { fn(what); } catch (e) { /* ouvinte não derruba a gravação */ } }); }
    function queue(op) { if (opts.sync) state.outbox.push(op); }

    load();

    var api = {
      userId: userId,
      DEFAULTS: DEFAULTS,
      reload: load,
      onChange: function (fn) { listeners.push(fn); },
      state: function () { return state; },
      getSettings: function () { var s = {}, k; for (k in DEFAULTS) s[k] = DEFAULTS[k]; for (k in state.settings) s[k] = state.settings[k]; return s; },
      setSettings: function (patch) {
        var prev = JSON.stringify(state.settings), k;
        for (k in patch) state.settings[k] = patch[k];
        queue({ op: 'settings', at: now() });
        var err = safePersist();
        if (err) { state.settings = JSON.parse(prev); return { ok: false, error: err }; }
        emit('settings'); return { ok: true };
      },
      startSession: function (mode) {
        var s = { id: uuid(), started_at: new Date(now()).toISOString(), finished_at: null, mode: mode };
        state.sessions.push(s); queue({ op: 'session', id: s.id });
        safePersist(); return s;
      },
      finishSession: function (id) {
        state.sessions.forEach(function (s) { if (s.id === id && !s.finished_at) s.finished_at = new Date(now()).toISOString(); });
        queue({ op: 'session', id: id });
        safePersist(); emit('session');
      },
      getProgress: function (wordId) { return state.progress[wordId] || null; },
      // Grava a tentativa e atualiza o progresso numa única escrita. Se a escrita falhar, nada muda.
      // attempt.id é um UUID estável: gravar duas vezes a mesma tentativa não duplica nada.
      recordAttempt: function (attempt, o) {
        o = o || {};
        if (ids[attempt.id]) return { ok: true, duplicate: true, progress: state.progress[attempt.word_id] || null };
        var wid = attempt.word_id, had = Object.prototype.hasOwnProperty.call(state.progress, wid), prev = state.progress[wid], outboxLen = state.outbox.length;
        var next = prev;
        if (o.affectsProgress !== false) next = ET.srs.apply(prev, attempt.result, { now: now(), retry: o.retry });
        state.attempts.push(attempt); ids[attempt.id] = 1;
        if (next && next !== prev) state.progress[wid] = next;
        queue({ op: 'attempt', id: attempt.id, word_id: wid });
        var err = safePersist();
        if (err) { // desfaz tudo: sem tentativa "meio gravada"
          state.attempts.pop(); delete ids[attempt.id]; state.outbox.length = outboxLen;
          if (had) state.progress[wid] = prev; else delete state.progress[wid];
          return { ok: false, error: err, progress: prev || null };
        }
        emit('attempt');
        return { ok: true, duplicate: false, progress: state.progress[wid] || null };
      },
      setMastered: function (wordIds, flag) {
        var snap = JSON.stringify(state.progress), t = new Date(now()).toISOString();
        wordIds.forEach(function (id) {
          var p = state.progress[id] || { mastered: false, mastered_at: null, review_due: t, interval_days: 0, streak: 0 };
          p.mastered = !!flag; p.mastered_at = flag ? t : null; p.updated_at = t;
          if (!flag) p.review_due = t; // reativada: volta a ficar disponível agora
          state.progress[id] = p; queue({ op: 'progress', word_id: id });
        });
        var err = safePersist();
        if (err) { state.progress = JSON.parse(snap); return { ok: false, error: err }; }
        emit('progress'); return { ok: true };
      },
      setReviewDue: function (wordId, iso) {
        var t = new Date(now()).toISOString();
        var p = state.progress[wordId] || { mastered: false, mastered_at: null, review_due: t, interval_days: 0, streak: 0 };
        p.review_due = new Date(iso).toISOString(); p.updated_at = t; state.progress[wordId] = p;
        queue({ op: 'progress', word_id: wordId });
        var err = safePersist(); emit('progress'); return { ok: !err, error: err };
      },
      exportData: function () {
        return { app: 'English Training', formato: 1, exportado_em: new Date(now()).toISOString(), usuario: userId, configuracoes: api.getSettings(),
          progresso: Object.keys(state.progress).map(function (id) { var p = state.progress[id], r = { word_id: +id }, k; for (k in p) r[k] = p[k]; return r; }),
          sessoes: state.sessions.slice(), tentativas: state.attempts.slice() };
      },
      // Mescla um backup exportado (não apaga nada do que já existe).
      // o.fromServer = os dados vieram da nuvem (não precisam ser reenviados para lá).
      importData: function (data, o) {
        var push = !(o && o.fromServer);
        if (!data || data.app !== 'English Training' || !Array.isArray(data.tentativas)) return { ok: false, error: new Error('Arquivo não reconhecido') };
        var snap = JSON.stringify(state), added = 0, sess = {};
        state.sessions.forEach(function (s) { sess[s.id] = 1; });
        (data.sessoes || []).forEach(function (s) { if (s && s.id && !sess[s.id]) { state.sessions.push(s); sess[s.id] = 1; } });
        data.tentativas.forEach(function (a) { if (a && a.id && !ids[a.id]) { state.attempts.push(a); ids[a.id] = 1; added++; if (push) queue({ op: 'attempt', id: a.id, word_id: a.word_id }); } });
        (data.progresso || []).forEach(function (r) {
          var cur = state.progress[r.word_id], p = {}, k;
          for (k in r) if (k !== 'word_id') p[k] = r[k];
          if (!cur || String(p.updated_at || '') > String(cur.updated_at || '')) { state.progress[r.word_id] = p; if (push) queue({ op: 'progress', word_id: r.word_id }); }
        });
        var err = safePersist();
        if (err) { state = JSON.parse(snap); load(); return { ok: false, error: err }; }
        emit('import'); return { ok: true, added: added };
      },
      reset: function () { state = blank(); ids = {}; var err = safePersist(); emit('reset'); return { ok: !err, error: err }; },
      outbox: function () { return state.outbox; },
      clearOutbox: function (n) { state.outbox.splice(0, n); safePersist(); }
    };
    return api;
  }

  ET.store = { createStore: createStore, memoryBackend: memoryBackend, uuid: uuid, DEFAULTS: DEFAULTS };
  if (typeof module !== 'undefined') module.exports = ET;
})(typeof globalThis !== 'undefined' ? globalThis : this);
