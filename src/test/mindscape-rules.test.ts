import { describe, it, expect } from 'vitest';
import { isReady } from '@/content/types';

// The noticeboard's own rules are tested in noticeboard-server.test.ts.
describe('Mindscape content rules', () => {
  it('automatically recognises filled placeholder titles', () => { expect(isReady({ title: '' })).toBe(false); expect(isReady({ title: 'My book' })).toBe(true); });
});
