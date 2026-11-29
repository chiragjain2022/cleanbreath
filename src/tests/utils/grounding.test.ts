import { describe, expect, it } from 'vitest';

import {
  cleanGroundedProse,
  extractGroundingSources,
  isQuotaExhaustedError,
  isSafeHttpUrl,
  parseGroundedLocalContext,
} from '@/utils/grounding';

describe('grounding utilities', () => {
  it('accepts http/https and rejects javascript/data schemes', () => {
    expect(isSafeHttpUrl('https://cpcb.nic.in/air-quality')).toBe(true);
    expect(isSafeHttpUrl('http://caqm.nic.in/orders')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,hi')).toBe(false);
    expect(isSafeHttpUrl('not-a-url')).toBe(false);
  });

  it('deduplicates, filters unsafe URLs, and falls back to hostname', () => {
    const chunks = [
      { web: { uri: 'https://caqm.nic.in/grap-stage-3', title: 'CAQM GRAP Advisory' } },
      { web: { uri: 'https://caqm.nic.in/grap-stage-3', title: 'Duplicate' } },
      { web: { uri: 'javascript:void(0)', title: 'Bad link' } },
      { web: { uri: 'https://www.cpcb.nic.in/aqi-bulletin' } },
    ];

    const sources = extractGroundingSources(chunks);
    expect(sources).toEqual([
      { title: 'CAQM GRAP Advisory', uri: 'https://caqm.nic.in/grap-stage-3' },
      { title: 'cpcb.nic.in', uri: 'https://www.cpcb.nic.in/aqi-bulletin' },
    ]);
    expect(extractGroundingSources(undefined)).toEqual([]);
  });

  it('extracts structured fields from fenced JSON output and handles invalid input', () => {
    const sample = `\`\`\`json
    {
      "summary": "Delhi NCR is under heavy winter haze today.",
      "causes": ["Thermal inversion", "Traffic emissions"],
      "advisoryNote": "CAQM GRAP Stage III curbs apply to non-essential construction."
    }
    \`\`\``;

    const parsed = parseGroundedLocalContext(sample);
    expect(parsed?.summary).toBe('Delhi NCR is under heavy winter haze today.');
    expect(parsed?.causes).toEqual(['Thermal inversion', 'Traffic emissions']);
    expect(parsed?.advisoryNote).toMatch(/GRAP Stage III/);

    expect(parseGroundedLocalContext('')).toBeNull();
    expect(parseGroundedLocalContext('plain text without json')).toBeNull();
  });

  it('strips markdown formatting and citation markers', () => {
    const cleaned = cleanGroundedProse(
      '## Advisory\n- **GRAP Stage III** is active in Delhi NCR [1].\n- Follow CPCB updates [2].'
    );
    expect(cleaned).toBe(
      'Advisory GRAP Stage III is active in Delhi NCR . Follow CPCB updates .'
    );
  });

  it('identifies 429 and RESOURCE_EXHAUSTED errors', () => {
    expect(isQuotaExhaustedError({ status: 429 })).toBe(true);
    expect(isQuotaExhaustedError(new Error('RESOURCE_EXHAUSTED quota exceeded'))).toBe(true);
    expect(isQuotaExhaustedError({ status: 503, message: 'UNAVAILABLE' })).toBe(false);
    expect(isQuotaExhaustedError(null)).toBe(false);
  });
});
