// SPDX-License-Identifier: GPL-3.0-or-later
//
// Undo and redo over values that are never modified in place.
export function createHistory(first) {
  let now = first, past = [], future = [], group = null;
  return {
    get now() { return now; },
    // Whether a drag, or another change made little by little, is still under way.
    get grouping() { return group !== null; },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    // Consecutive changes with the same group, such as a drag, undo in one go.
    set(value, newGroup = null) {
      if (newGroup === null || newGroup !== group) past.push(now);
      now = value;
      future = [];
      group = newGroup;
    },
    endGroup() { group = null; },
    // The state now, to come back to it with `back` as if nothing had happened since.
    mark() { return { now, past: [...past], future: [...future] }; },
    back(mark) {
      now = mark.now;
      past = [...mark.past];
      future = [...mark.future];
      group = null;
    },
    undo() {
      if (!past.length) return;
      future.push(now);
      now = past.pop();
      group = null;
    },
    redo() {
      if (!future.length) return;
      past.push(now);
      now = future.pop();
      group = null;
    },
  };
}
