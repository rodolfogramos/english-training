// Sincronização com o Supabase (ETAPA 2 — só é ativada quando js/config.js estiver preenchido).
// Nesta entrega a aplicação roda em modo local; este módulo está escrito, mas AINDA NÃO FOI TESTADO
// contra um projeto Supabase real. Ele usa apenas a chave publicável (anon) + Supabase Auth; as políticas
// RLS do banco garantem que cada usuário só enxerga as próprias linhas.
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {};
  var cfg = root.ET_CONFIG || {};
  var enabled = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  var client = null, user = null, store = null, hooks = {}, busy = false, last = 'Aguardando sincronização.';

  function loadLib() {
    return new Promise(function (res, rej) {
      if (root.supabase && root.supabase.createClient) return res();
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = res; s.onerror = function () { rej(new Error('biblioteca')); };
      document.head.appendChild(s);
    });
  }
  function status(t) { last = t; if (hooks.onStatus) hooks.onStatus(t); }

  async function attach(u) {
    user = u;
    store = hooks.useStore(u ? 'u_' + u.id : 'local', !!u); // armazenamento local separado por usuário
    if (u) { await pull(); await flush(); }
  }

  async function init(h) {
    hooks = h || {};
    try {
      await loadLib();
      client = root.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      var r = await client.auth.getSession();
      await attach(r.data && r.data.session ? r.data.session.user : null);
      client.auth.onAuthStateChange(function (ev, session) {
        var u = session ? session.user : null;
        if ((u && u.id) !== (user && user.id)) attach(u);
      });
      root.addEventListener('online', flush);
    } catch (e) { status('Sem conexão com o Supabase: usando o modo local.'); }
  }

  async function page(table, cols) { // lê todas as linhas do usuário (RLS filtra), 1000 por vez
    var out = [], from = 0, r;
    do { r = await client.from(table).select(cols).range(from, from + 999); if (r.error) throw r.error; out = out.concat(r.data); from += 1000; } while (r.data.length === 1000);
    return out;
  }
  async function pull() {
    try {
      var prog = await page('english_progress', 'word_id,mastered,mastered_at,review_due,interval_days,streak,updated_at');
      var att = await page('english_attempts', 'id,session_id,word_id,exercise_id,mode,direction,recognized_text,result,response_ms,xp,created_at');
      var ses = await page('english_sessions', 'id,started_at,finished_at,mode');
      var set = await client.from('english_settings').select('preferences').maybeSingle();
      store.importData({ app: 'English Training', tentativas: att, sessoes: ses, progresso: prog }, { fromServer: true });
      if (set.data && set.data.preferences && !Object.keys(store.state().settings).length) store.setSettings(set.data.preferences);
      status('Sincronizado em ' + new Date().toLocaleTimeString('pt-BR') + '.');
    } catch (e) { status('Não foi possível baixar o progresso agora; tentaremos de novo.'); }
  }

  // Envia a fila local. A tentativa e o progresso sobem juntos pela função english_record_attempt (uma transação).
  async function flush() {
    if (!client || !user || !store || busy) return;
    busy = true;
    try {
      var st = store.state(), sent = 0, box = store.outbox().slice();
      for (var i = 0; i < box.length; i++) {
        var op = box[i], r = null;
        if (op.op === 'attempt') {
          var a = st.attempts.filter(function (x) { return x.id === op.id; })[0];
          if (a) {
            var s = st.sessions.filter(function (x) { return x.id === a.session_id; })[0] || null, p = st.progress[a.word_id] || null;
            r = await client.rpc('english_record_attempt', { p_session: s, p_attempt: a, p_progress: p ? Object.assign({ word_id: a.word_id }, p) : null });
          }
        } else if (op.op === 'progress') {
          var pr = st.progress[op.word_id];
          if (pr) r = await client.from('english_progress').upsert(Object.assign({ user_id: user.id, word_id: op.word_id }, pr));
        } else if (op.op === 'session') {
          var se = st.sessions.filter(function (x) { return x.id === op.id; })[0];
          if (se) r = await client.from('english_sessions').upsert(Object.assign({ user_id: user.id }, se));
        } else if (op.op === 'settings') {
          r = await client.from('english_settings').upsert({ user_id: user.id, preferences: st.settings, updated_at: new Date().toISOString() });
        }
        if (r && r.error) throw r.error;
        sent++;
      }
      store.clearOutbox(sent);
      status('Sincronizado em ' + new Date().toLocaleTimeString('pt-BR') + '.');
    } catch (e) {
      store.clearOutbox(typeof sent === 'number' ? sent : 0);
      status('Alterações guardadas neste aparelho; serão enviadas quando a conexão voltar.');
    }
    busy = false;
  }

  async function auth(kind, email, password) {
    if (!client) return { ok: false, message: 'Supabase indisponível.' };
    var r = await client.auth[kind]({ email: email, password: password });
    if (r.error) return { ok: false, message: r.error.message };
    if (kind === 'signUp' && !r.data.session) return { ok: false, message: 'Conta criada. Confirme pelo e-mail recebido e depois entre.' };
    return { ok: true };
  }

  ET.sync = { enabled: enabled, init: init, user: function () { return user; }, statusText: function () { return last; }, syncNow: async function () { await flush(); await pull(); },
    signIn: function (e, p) { return auth('signInWithPassword', e, p); }, signUp: function (e, p) { return auth('signUp', e, p); },
    signOut: async function () { if (client) await client.auth.signOut(); }, notify: function () { if (enabled && user) flush(); } };
})(window);
