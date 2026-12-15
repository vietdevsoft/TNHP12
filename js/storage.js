/* Lưu cục bộ; vẫn ôn tập được trong bộ nhớ khi trình duyệt chặn localStorage. */
(function () {
  'use strict';
  const prefix = 'gdqp-quiz-v1:';
  const memory = Object.create(null);
  let available = true;
  function flagError() {
    available = false;
    window.dispatchEvent(new Event('gdqp-storage-error'));
  }
  function read(key, fallback) {
    if (Object.hasOwn(memory, key)) return memory[key];
    try {
      const raw = localStorage.getItem(prefix + key);
      if (raw === null) return fallback;
      const value = JSON.parse(raw);
      memory[key] = value;
      return value;
    } catch (_) { flagError(); return fallback; }
  }
  function write(key, value) {
    memory[key] = value;
    try { localStorage.setItem(prefix + key, JSON.stringify(value)); }
    catch (_) { flagError(); }
  }
  function remove(key) {
    delete memory[key];
    try { localStorage.removeItem(prefix + key); }
    catch (_) { flagError(); }
  }
  window.GDQPStorage = { read, write, remove, get available() { return available; } };
})();
