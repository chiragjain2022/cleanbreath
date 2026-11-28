import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanGroundedProse,
  extractGroundingSources,
  isQuotaExhaustedError,
  isSafeHttpUrl,
  parseGroundedLocalContext,
} from './grounding';

test('isSafeHttpUrl accepts http/https and rejects javascript/data schemes', () => {
  assert.equal(isSafeHttpUrl('https://cpcb.nic.in/air-quality'), true);
  assert.equal(isSafeHttpUrl('http://caqm.nic.in/orders'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,hi'), false);
  assert.equal(isSafeHttpUrl('not-a-url'), false);
});

test('extractGroundingSources deduplicates, filters unsafe URLs, and falls back to hostname', () => {
  const chunks = [
    { web: { uri: 'https://caqm.nic.in/grap-stage-3', title: 'CAQM GRAP Advisory' } },
    { web: { uri: 'https://caqm.nic.in/grap-stage-3', title: 'Duplicate' } },
    { web: { uri: 'javascript:void(0)', title: 'Bad link' } },
    { web: { uri: 'https://www.cpcb.nic.in/aqi-bulletin' } },
  ];

  const sources = extractGroundingSources(chunks);
  assert.equal(sources.length, 2);
  assert.deepEqual(sources[0], {
    title: 'CAQM GRAP Advisory',
    uri: 'https://caqm.nic.in/grap-stage-3',
  });
  assert.deepEqual(sources[1], {
    title: 'cpcb.nic.in',
    uri: 'https://www.cpcb.nic.in/aqi-bulletin',
  });
});

test('parseGroundedLocalContext extracts structured fields from fenced JSON output', () => {
  const sample = `\`\`\`json
  {
    "summary": "Delhi NCR is under heavy winter haze today.",
    "causes": ["Thermal inversion", "Traffic emissions"],
    "advisoryNote": "CAQM GRAP Stage III curbs apply to non-essential construction."
  }
  \`\`\``;

  const parsed = parseGroundedLocalContext(sample);
  assert.ok(parsed);
  assert.equal(parsed.summary, 'Delhi NCR is under heavy winter haze today.');
  assert.deepEqual(parsed.causes, ['Thermal inversion', 'Traffic emissions']);
  assert.match(parsed.advisoryNote, /GRAP Stage III/);
});

test('cleanGroundedProse strips markdown formatting and citation markers', () => {
  const cleaned = cleanGroundedProse(
    '## Advisory\n- **GRAP Stage III** is active in Delhi NCR [1].\n- Follow CPCB updates [2].'
  );
  assert.equal(cleaned, 'Advisory GRAP Stage III is active in Delhi NCR . Follow CPCB updates .');
});

test('isQuotaExhaustedError identifies 429 and RESOURCE_EXHAUSTED errors', () => {
  assert.equal(isQuotaExhaustedError({ status: 429 }), true);
  assert.equal(isQuotaExhaustedError(new Error('RESOURCE_EXHAUSTED quota exceeded')), true);
  assert.equal(isQuotaExhaustedError({ status: 503, message: 'UNAVAILABLE' }), false);
  assert.equal(isQuotaExhaustedError(null), false);
});
