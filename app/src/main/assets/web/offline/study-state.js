(function (root) {
  'use strict';
  const ratings = new Set(['again', 'hard', 'good']);
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  function normalize(raw = {}) {
    if (!raw || typeof raw !== 'object') raw = {};
    const history = Array.isArray(raw.history) ? raw.history.filter(item => item && typeof item.id === 'string' && ratings.has(item.rating)) : [];
    // Migrate older progress using the last known self-rating for each card.
    const last = new Map(history.map(item => [item.id, item.rating]));
    const wrongIds = Array.isArray(raw.wrongIds) ? raw.wrongIds : [...last].filter(([, rating]) => rating !== 'good').map(([id]) => id);
    const objective = history.filter(item => item.objective === true && typeof item.correct === 'boolean');
    const scored = raw.scored && typeof raw.scored === 'object' ? raw.scored : { attempts: objective.length, correct: objective.filter(item => item.correct).length };
    return {
      progress: raw.progress && typeof raw.progress === 'object' && !Array.isArray(raw.progress) ? raw.progress : {},
      history: history.slice(-2000), startedAt: Number.isFinite(raw.startedAt) ? raw.startedAt : Date.now(),
      wrongIds: [...new Set(wrongIds.filter(id => typeof id === 'string' && id.length > 0))],
      answerCount: Math.max(count(raw.answerCount), history.length),
      scored: { attempts: count(scored.attempts), correct: Math.min(count(scored.correct), count(scored.attempts)) }
    };
  }
  function record(raw, entry, updatedProgress) {
    const state = normalize(raw);
    const wrong = new Set(state.wrongIds);
    if (entry.rating === 'again' || entry.rating === 'hard') wrong.add(entry.id);
    else if (entry.rating === 'good' && entry.origin === 'wrongbook') wrong.delete(entry.id);
    const objective = entry.mode !== 'card' && typeof entry.correct === 'boolean';
    return { ...state, wrongIds: [...wrong], progress: { ...state.progress, [entry.id]: updatedProgress },
      history: [...state.history, { ...entry, objective, correct: objective ? entry.correct : null }].slice(-2000),
      answerCount: state.answerCount + 1,
      scored: { attempts: state.scored.attempts + (objective ? 1 : 0), correct: state.scored.correct + (objective && entry.correct ? 1 : 0) }
    };
  }
  root.HuTaoStudy = { normalize, record };
  if (typeof module !== 'undefined') module.exports = root.HuTaoStudy;
})(globalThis);
