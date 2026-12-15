/* Mô hình câu hỏi, tạo đề, chấm điểm và thống kê; độc lập với giao diện. */
(function () {
  'use strict';
  const courses = window.GDQP_DATA;
  const lessons = courses.flatMap(c => c.lessons.map(l => ({
    ...l, course: c.id, courseName: c.name
  })));
  const questions = lessons.flatMap(l => l.questions.map(q => ({
    ...q, lessonId: l.id, lessonNumber: l.number, lessonTitle: l.title, course: l.course
  })));
  const questionById = new Map(questions.map(q => [q.id, q]));
  const lessonById = new Map(lessons.map(l => [l.id, l]));
  const labels = ['A','B','C','D'];
  function shuffle(list, random = Math.random) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function newSession(ids, options = {}) {
    const order = [...new Set(ids)].filter(id => questionById.has(id));
    const picked = options.shuffleQuestions ? shuffle(order) : order;
    return {
      id: (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random()),
      items: picked.map(id => ({ id, order: options.shuffleChoices ? shuffle(labels) : labels.slice() })),
      answers: {}, index: 0, elapsedMs: 0, createdAt: Date.now(), completedAt: null,
      options: { shuffleQuestions: !!options.shuffleQuestions, shuffleChoices: !!options.shuffleChoices },
      title: options.title || 'Lượt ôn tập'
    };
  }
  function record(session, choice) {
    const item = session.items[session.index];
    if (!item || !labels.includes(choice) || session.answers[item.id]) return null;
    const q = questionById.get(item.id);
    const verdict = q.correct === null ? 'ungraded' : choice === q.correct ? 'correct' : 'wrong';
    const answer = { choice, verdict };
    session.answers[item.id] = answer;
    return answer;
  }
  function summarize(session) {
    const out = { total: session.items.length, correct: 0, wrong: 0, ungraded: 0, answered: 0, scored: 0, accuracy: null };
    session.items.forEach(({id}) => {
      const a = session.answers[id];
      if (a && ['correct','wrong','ungraded'].includes(a.verdict)) {
        out[a.verdict]++;
        out.answered++;
      }
    });
    out.scored = out.correct + out.wrong;
    if (out.scored) out.accuracy = Math.round(out.correct / out.scored * 100);
    return out;
  }
  function advance(session) {
    if (!session.answers[session.items[session.index]?.id]) return 'blocked';
    if (session.index === session.items.length - 1) return 'complete';
    session.index++;
    return 'next';
  }
  function validSession(s) {
    if (!s || typeof s.id !== 'string' || !Array.isArray(s.items) || !s.items.length || !s.answers || !Number.isInteger(s.index) || s.index < 0 || s.index >= s.items.length) return false;
    if (!s.items.every(i => i && questionById.has(i.id) && Array.isArray(i.order) && i.order.length === 4 && labels.every(l => i.order.includes(l)))) return false;
    if (new Set(s.items.map(i => i.id)).size !== s.items.length) return false;
    return s.items.every((i, n) => {
      const a = s.answers[i.id];
      if (!a) return n >= s.index;
      const q = questionById.get(i.id);
      return labels.includes(a.choice) && a.verdict === (q.correct === null ? 'ungraded' : a.choice === q.correct ? 'correct' : 'wrong');
    });
  }
  function aggregate(history) {
    const lessonStats = new Map(lessons.map(l => [l.id, { correct:0, wrong:0, ungraded:0, seen:new Set(), mastered:new Set() }]));
    const mistakes = new Map();
    // Từ lượt cũ đến mới: lưu trạng thái gần nhất cho từng câu.
    history.slice().sort((a,b) => a.completedAt - b.completedAt).forEach(s => {
      s.items.forEach(({id}) => {
        const q = questionById.get(id), a = s.answers[id];
        if (!q || !a) return;
        const stats = lessonStats.get(q.lessonId);
        stats[a.verdict]++;
        stats.seen.add(id);
        if (a.verdict === 'correct') stats.mastered.add(id);
        else if (a.verdict === 'wrong') stats.mastered.delete(id);
        const old = mistakes.get(id);
        if (a.verdict === 'wrong' || old) {
          const m = old || { id, wrong:0, latest:'wrong' };
          if (a.verdict === 'wrong') m.wrong++;
          m.latest = a.verdict;
          mistakes.set(id, m);
        }
      });
    });
    return { lessonStats, mistakes:[...mistakes.values()].sort((a,b) => b.wrong - a.wrong || a.id.localeCompare(b.id)) };
  }
  window.GDQPQuiz = { courses, lessons, questions, labels, questionById, lessonById, shuffle, newSession, record, summarize, advance, validSession, aggregate };
})();
