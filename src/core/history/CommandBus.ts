import type { Patch } from 'immer';

// Single global command bus. Every mutation is recorded as a pair of forward/inverse
// patch arrays produced by immer's produceWithPatches. Transactions coalesce
// drag/resize/draw operations into a single undo step.

export interface Commit {
  id: number;
  label: string;
  patches: Patch[];
  inverse: Patch[];
  ts: number;
}

export type CommitListener = (commit: Commit) => void;

class CommandBusImpl {
  private commits: Commit[] = [];
  private cursor = 0;
  private nextId = 1;
  private txStack: { label: string; patches: Patch[]; inverse: Patch[] }[] = [];
  private listeners = new Set<CommitListener>();
  readonly maxStack = 500;

  begin(label: string) {
    this.txStack.push({ label, patches: [], inverse: [] });
  }

  /** Record a mutation. If inside a transaction, append; otherwise commit immediately. */
  push(label: string, patches: Patch[], inverse: Patch[]) {
    if (this.txStack.length) {
      const top = this.txStack[this.txStack.length - 1]!;
      top.patches.push(...patches);
      top.inverse.unshift(...inverse);
      return;
    }
    this.commit(label, patches, inverse);
  }

  end() {
    const tx = this.txStack.pop();
    if (!tx || tx.patches.length === 0) return;
    this.commit(tx.label, tx.patches, tx.inverse);
  }

  abort() {
    this.txStack.pop();
  }

  private commit(label: string, patches: Patch[], inverse: Patch[]) {
    // Truncate redo branch
    this.commits = this.commits.slice(0, this.cursor);
    const commit: Commit = { id: this.nextId++, label, patches, inverse, ts: Date.now() };
    this.commits.push(commit);
    if (this.commits.length > this.maxStack) {
      this.commits.shift();
    }
    this.cursor = this.commits.length;
    for (const l of this.listeners) l(commit);
  }

  canUndo() {
    return this.cursor > 0;
  }
  canRedo() {
    return this.cursor < this.commits.length;
  }

  undo() {
    if (!this.canUndo()) return null;
    this.cursor -= 1;
    return this.commits[this.cursor]!;
  }

  redo() {
    if (!this.canRedo()) return null;
    const c = this.commits[this.cursor]!;
    this.cursor += 1;
    return c;
  }

  subscribe(l: CommitListener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  reset() {
    this.commits = [];
    this.cursor = 0;
    this.txStack = [];
    this.nextId = 1;
  }
}

export const CommandBus = new CommandBusImpl();
