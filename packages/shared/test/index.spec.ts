import { describe, expect, it } from 'vitest';

import { APP_NAME } from '../src/index.js';

describe('shared package', () => {
  it('exports the canonical application name', () => {
    expect(APP_NAME).toBe('Boss Dealer Autos');
  });
});
