const prefix = 'organic-nomenclature-v1:';
const selectionKey = `${prefix}selection`;
const solvedKey = (mode, task) => `${prefix}solved:${mode}:${task.id}`;

export function chooseUnsolved(tasks, solved, currentId, random = Math.random) {
  const unsolved = tasks.filter(task => !solved.has(task.id));
  const other = unsolved.filter(task => task.id !== currentId);
  const pool = other.length ? other : unsolved;
  return pool[Math.floor(random() * pool.length)] ?? null;
}

export function createPracticeSession(storage) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; } catch { storage = null; }
  }
  const memory = new Map();

  function read(key) {
    if (memory.has(key)) return memory.get(key);
    try { return storage?.getItem(key) ?? null; } catch { return null; }
  }

  function write(key, value) {
    if (storage) {
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
        memory.delete(key);
        return;
      } catch { /* Continue in this tab if browser storage is unavailable. */ }
    }
    memory.set(key, value);
  }

  return {
    solved(mode, tasks) {
      return new Set(tasks.filter(task => read(solvedKey(mode, task)) === '1').map(task => task.id));
    },
    markSolved(mode, task) {
      write(solvedKey(mode, task), '1');
    },
    resetTopic(mode, tasks) {
      for (const task of tasks) write(solvedKey(mode, task), null);
    },
    selection() {
      const [mode, topic] = (read(selectionKey) ?? '').split('|');
      return {mode, topic};
    },
    saveSelection(mode, topic) {
      write(selectionKey, `${mode}|${topic}`);
    },
  };
}
