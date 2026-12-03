// Pontuação (XP) e repetição espaçada.
// Regras do projeto:
//   XP: 15 acerto rápido (até o limiar, padrão 3 s) · 10 acerto normal/hesitante · 5 segunda tentativa · 0 erro.
//   Erro -> volta após 3–5 cards · 2ª tentativa -> após 10 cards · acerto hesitante -> 1 dia · 1º acerto normal -> 2 dias
//   1º acerto rápido -> 3 dias · acertos sucessivos -> 7, 15, 30, 90 dias.
//   Falha técnica, pulo e resultado não confirmado NÃO alteram domínio nem taxa de acertos.
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {};
  var DAY = 86400000;
  var LADDER = [7, 15, 30, 90];
  var XP = { fast_correct: 15, correct: 10, hesitant_correct: 10, second_try_correct: 5 };
  var CORRECT = { fast_correct: 1, correct: 1, hesitant_correct: 1, second_try_correct: 1 };
  var NEUTRAL = { skipped: 1, technical_failure: 1, unconfirmed: 1 };

  function xp(result) { return XP[result] || 0; }
  function isCorrect(result) { return !!CORRECT[result]; }
  function isNeutral(result) { return !!NEUTRAL[result]; }
  function counts(result) { return !NEUTRAL[result]; } // entra na taxa de acertos?

  function classify(ms, tryNo, settings) {
    if (tryNo >= 2) return 'second_try_correct';
    var fast = (settings.fastSec || 3) * 1000, hes = (settings.hesitantSec || 7) * 1000;
    if (ms != null && ms <= fast) return 'fast_correct';
    if (ms != null && ms > hes) return 'hesitant_correct';
    return 'correct';
  }

  // Devolve o novo registro de progresso (ou o mesmo objeto, se o resultado for neutro).
  // opts.retry = o card é uma reinserção dentro da mesma sessão (acerto logo após erro vale 1 dia).
  function apply(prev, result, opts) {
    opts = opts || {};
    var now = opts.now || Date.now();
    if (isNeutral(result)) return prev || null;
    var p = prev ? JSON.parse(JSON.stringify(prev)) : { mastered: false, mastered_at: null, review_due: new Date(now).toISOString(), interval_days: 0, streak: 0 };
    var days;
    if (result === 'incorrect' || result === 'second_try_correct') { p.streak = 0; days = 0; }
    else if (result === 'hesitant_correct') { p.streak = 1; days = 1; }
    else {
      p.streak = (p.streak || 0) + 1;
      if (p.streak === 1) days = opts.retry ? 1 : (result === 'fast_correct' ? 3 : 2);
      else days = LADDER[Math.min(p.streak - 2, LADDER.length - 1)];
    }
    p.interval_days = days;
    p.review_due = new Date(now + days * DAY).toISOString();
    p.updated_at = new Date(now).toISOString();
    return p;
  }

  // Depois de quantos cards o item volta na mesma sessão (null = não volta).
  function reinsertAfter(result, rng) {
    if (result === 'incorrect' || result === 'unconfirmed') return 3 + Math.floor((rng || Math.random)() * 3);
    if (result === 'second_try_correct') return 10;
    return null;
  }

  ET.srs = { xp: xp, isCorrect: isCorrect, isNeutral: isNeutral, counts: counts, classify: classify, apply: apply, reinsertAfter: reinsertAfter, DAY: DAY, LADDER: LADDER };
  if (typeof module !== 'undefined') module.exports = ET;
})(typeof globalThis !== 'undefined' ? globalThis : this);
