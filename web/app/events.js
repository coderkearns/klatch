export function createAppEvents() {
  const listeners = new Map();
  return {
    on(name, fn) {
      let set = listeners.get(name);
      if (!set) listeners.set(name, set = new Set());
      set.add(fn);
      return () => { set.delete(fn); if (!set.size) listeners.delete(name); };
    },
    emit(name, payload) { for (const fn of [...(listeners.get(name) || [])]) fn(payload); },
  };
}
