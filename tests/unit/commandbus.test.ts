import { describe, it, expect, beforeEach } from 'vitest';
import { CommandBus } from '@/core/history/CommandBus';

describe('CommandBus', () => {
  beforeEach(() => CommandBus.reset());

  const fakePatch = { op: 'replace' as const, path: ['x'], value: 1 };

  it('undo and redo cursor', () => {
    CommandBus.push('a', [fakePatch], [fakePatch]);
    CommandBus.push('b', [fakePatch], [fakePatch]);
    expect(CommandBus.canUndo()).toBe(true);
    expect(CommandBus.canRedo()).toBe(false);
    CommandBus.undo();
    expect(CommandBus.canUndo()).toBe(true);
    expect(CommandBus.canRedo()).toBe(true);
    CommandBus.redo();
    expect(CommandBus.canRedo()).toBe(false);
  });

  it('transactions coalesce', () => {
    CommandBus.begin('drag');
    CommandBus.push('move-1', [fakePatch], [fakePatch]);
    CommandBus.push('move-2', [fakePatch], [fakePatch]);
    CommandBus.end();
    expect(CommandBus.canUndo()).toBe(true);
    CommandBus.undo();
    expect(CommandBus.canUndo()).toBe(false);
  });
});
