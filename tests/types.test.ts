import { describe, it, expect } from 'vitest';
import { SEVERITY_ORDER, SEVERITY_EMOJI, CATEGORY_EMOJI } from '../src/types';

describe('Types and Constants', () => {
  it('should have correct severity order', () => {
    expect(SEVERITY_ORDER.low).toBe(1);
    expect(SEVERITY_ORDER.medium).toBe(2);
    expect(SEVERITY_ORDER.high).toBe(3);
    expect(SEVERITY_ORDER.critical).toBe(4);
  });

  it('should have emojis for all severities', () => {
    expect(SEVERITY_EMOJI.low).toBe('💡');
    expect(SEVERITY_EMOJI.medium).toBe('⚠️');
    expect(SEVERITY_EMOJI.high).toBe('🔴');
    expect(SEVERITY_EMOJI.critical).toBe('🚨');
  });

  it('should have emojis for all categories', () => {
    expect(CATEGORY_EMOJI.security).toBe('🔒');
    expect(CATEGORY_EMOJI.correctness).toBe('🐛');
    expect(CATEGORY_EMOJI.performance).toBe('⚡');
    expect(CATEGORY_EMOJI.maintainability).toBe('🧹');
    expect(CATEGORY_EMOJI.types).toBe('📝');
    expect(CATEGORY_EMOJI.testing).toBe('🧪');
    expect(CATEGORY_EMOJI.style).toBe('🎨');
    expect(CATEGORY_EMOJI.documentation).toBe('📚');
  });
});

describe('Severity comparison', () => {
  it('should correctly compare severities', () => {
    expect(SEVERITY_ORDER.critical > SEVERITY_ORDER.high).toBe(true);
    expect(SEVERITY_ORDER.high > SEVERITY_ORDER.medium).toBe(true);
    expect(SEVERITY_ORDER.medium > SEVERITY_ORDER.low).toBe(true);
  });
});