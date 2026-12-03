// Pontuação e estatísticas calculadas SEMPRE a partir dos registros de tentativas.
// Resultados técnicos (falha técnica, pulo, não confirmado) ficam separados dos erros de aprendizagem.
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {};

  function dayKey(d) { d = new Date(d); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function bucket() { return { total: 0, correct: 0, incorrect: 0 }; }
  function add(b, a) { b.total++; if (ET.srs.isCorrect(a.result)) b.correct++; else b.incorrect++; }
  function rate(b) { return b.total ? Math.round(100 * b.correct / b.total) : null; }

  function status(p, now) {
    if (!p) return 'nova';
    if (p.mastered) return 'dominada';
    if (new Date(p.review_due).getTime() <= now) return 'revisar';
    return p.interval_days >= 7 ? 'consolidada' : 'aprendendo';
  }
  var STATUS_LABEL = { nova: 'Nova', revisar: 'Para revisar', aprendendo: 'Aprendendo', consolidada: 'Consolidada', dominada: 'Dominada' };

  function compute(state, vocab, now) {
    now = now || Date.now();
    var r = { xp: 0, attempts: state.attempts.length, learning: bucket(), technical: { skipped: 0, technical_failure: 0, unconfirmed: 0 },
      byDirection: { pt_en: bucket(), en_pt: bucket() }, byMode: {}, byWord: {}, dirByWord: {}, byExercise: {}, byCategory: {}, daily: {},
      status: { nova: 0, revisar: 0, aprendendo: 0, consolidada: 0, dominada: 0 }, due: 0, streakDays: 0, nextDue: null, results: {} };
    var cat = {};
    vocab.forEach(function (it) { cat[it.id] = it.categoria; if (!r.byCategory[it.categoria]) r.byCategory[it.categoria] = { total: 0, seen: 0, mastered: 0, acc: bucket() }; r.byCategory[it.categoria].total++; });
    state.attempts.forEach(function (a) {
      r.xp += a.xp || 0;
      r.results[a.result] = (r.results[a.result] || 0) + 1;
      var dk = dayKey(a.created_at);
      var d = r.daily[dk] || (r.daily[dk] = { xp: 0, total: 0, correct: 0 });
      d.xp += a.xp || 0;
      if (!ET.srs.counts(a.result)) { r.technical[a.result] = (r.technical[a.result] || 0) + 1; return; }
      d.total++; if (ET.srs.isCorrect(a.result)) d.correct++;
      add(r.learning, a);
      if (r.byDirection[a.direction]) add(r.byDirection[a.direction], a);
      add(r.byMode[a.mode] || (r.byMode[a.mode] = bucket()), a);
      if (a.exercise_id) {
        var e = r.byExercise[a.exercise_id] || (r.byExercise[a.exercise_id] = { total: 0, correct: 0, lastWrong: false });
        e.total++; if (ET.srs.isCorrect(a.result)) { e.correct++; e.lastWrong = false; } else e.lastWrong = true;
        return; // exercício derivado: não entra nas métricas da palavra-base
      }
      add(r.byWord[a.word_id] || (r.byWord[a.word_id] = bucket()), a);
      var dw = r.dirByWord[a.word_id] || (r.dirByWord[a.word_id] = { pt_en: bucket(), en_pt: bucket() });
      if (dw[a.direction]) add(dw[a.direction], a);
      if (cat[a.word_id]) add(r.byCategory[cat[a.word_id]].acc, a);
    });
    vocab.forEach(function (it) {
      var p = state.progress[it.id], s = status(p, now), c = r.byCategory[it.categoria];
      r.status[s]++;
      if (p) c.seen++;
      if (s === 'dominada') c.mastered++;
      if (s === 'revisar') r.due++;
      if (p && !p.mastered) { var t = new Date(p.review_due).getTime(); if (t > now && (r.nextDue == null || t < r.nextDue)) r.nextDue = t; }
    });
    // dias seguidos de estudo (conta hoje ou, se ainda não estudou hoje, até ontem)
    var day = new Date(now), streak = 0;
    if (!r.daily[dayKey(day)]) day.setDate(day.getDate() - 1);
    while (r.daily[dayKey(day)]) { streak++; day.setDate(day.getDate() - 1); }
    r.streakDays = streak;
    r.accuracy = rate(r.learning);
    return r;
  }

  function lastDays(stats, n, now) {
    var out = [], d = new Date(now || Date.now());
    d.setDate(d.getDate() - (n - 1));
    for (var i = 0; i < n; i++) { var k = dayKey(d), v = stats.daily[k] || { xp: 0, total: 0, correct: 0 }; out.push({ key: k, label: ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2), xp: v.xp, total: v.total, correct: v.correct }); d.setDate(d.getDate() + 1); }
    return out;
  }

  ET.stats = { compute: compute, status: status, STATUS_LABEL: STATUS_LABEL, rate: rate, dayKey: dayKey, lastDays: lastDays };
  if (typeof module !== 'undefined') module.exports = ET;
})(typeof globalThis !== 'undefined' ? globalThis : this);
