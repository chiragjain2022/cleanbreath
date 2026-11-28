import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';

const MOCK_OPEN_METEO_SEVERE = {
  timezone: 'Asia/Kolkata',
  current: {
    time: '2026-11-28T07:00',
    us_aqi: 342,
    european_aqi: 140,
    pm2_5: 224.5,
    pm10: 310.2,
    nitrogen_dioxide: 48.0,
    ozone: 29.0,
  },
  hourly: {
    time: ['2026-11-28T07:00', '2026-11-28T14:00', '2026-11-28T15:00'],
    us_aqi: [342, 230, 240],
    pm2_5: [224.5, 130.0, 138.0],
    pm10: [310.2, 195.0, 205.0],
    nitrogen_dioxide: [48.0, 32.0, 34.0],
    ozone: [29.0, 44.0, 41.0],
  },
};

const MOCK_PLAN_RESPONSE = {
  generatedAt: '2026-11-28T07:01:00.000Z',
  todaySummary: {
    headline: 'Severe smog across Delhi NCR today',
    verdict: 'Keep children indoors and wear fitted N95 outdoors.',
    riskLevel: 'Severe',
  },
  localContext: {
    summary: 'Calm winds and winter inversion are trapping PM2.5.',
    causes: ['Winter thermal inversion', 'Roadside traffic emissions'],
    advisoryNote: 'Follow local CAQM GRAP curbs.',
    groundedWithSearch: true,
    sources: [{ title: 'CPCB Bulletin', uri: 'https://cpcb.nic.in/aqi' }],
  },
  dailyRoutine: {
    bestHours: '14:00 – 15:00',
    worstHours: '06:00 – 09:00',
    morning: [
      {
        id: 'm1',
        title: 'Skip outdoor morning walk',
        action: 'Move exercise indoors until afternoon.',
        why: 'Morning inversion concentrates PM2.5 near ground level.',
        impact: 'Estimated ~35% less daily PM2.5 inhaled.',
        impactType: 'health',
        estimatedExposureReductionPct: 35,
        estimatedCo2SavedKg: 0,
      },
    ],
    midday: [],
    evening: [],
  },
  indoorHacks: {
    free: [
      {
        id: 'f1',
        title: 'Seal door gaps with damp towel',
        action: 'Place a rolled damp towel at the main entrance threshold.',
        why: 'Reduces smog drafts entering living rooms.',
        impact: 'Estimated ~15% lower indoor PM2.5.',
        impactType: 'health',
        estimatedExposureReductionPct: 15,
        estimatedCo2SavedKg: 0,
      },
    ],
    under500: [],
    purifierOwners: [],
  },
  sustainableSwaps: [
    {
      id: 's1',
      title: 'Take Metro for commute',
      action: 'Use Delhi Metro instead of two-wheeler today.',
      why: 'Cuts both personal exhaust inhalation and city emissions.',
      impact: 'Saves ~1.4 kg CO2 per trip.',
      impactType: 'both',
      estimatedExposureReductionPct: 20,
      estimatedCo2SavedKg: 1.4,
    },
  ],
  memberAdvice: [],
};

describe('CleanBreath full-flow integration (onboarding -> mocked API -> plan -> language -> retry)', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('completes landing -> onboarding -> renders severe AQI emergency banner, plan, language switch, and error retry', async () => {
    const user = userEvent.setup();
    let planCallCount = 0;

    fetchMock.mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('air-quality-api.open-meteo.com')) {
        return new Response(JSON.stringify(MOCK_OPEN_METEO_SEVERE), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/plan')) {
        planCallCount += 1;
        // First plan call fails with 429 to verify error + retry UX; second succeeds!
        if (planCallCount === 1) {
          return new Response(JSON.stringify({ code: 'RATE_LIMITED', error: '429 RESOURCE_EXHAUSTED' }), {
            status: 429,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify(MOCK_PLAN_RESPONSE), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(<App />);

    // 1. Landing Screen -> click "Get my plan"
    const startBtn = await screen.findByRole('button', { name: /Get my plan/i });
    await user.click(startBtn);

    // 2. Onboarding Wizard: step 1 -> step 6 -> Build My CleanBreath Plan
    for (let i = 0; i < 5; i += 1) {
      await user.click(screen.getByRole('button', { name: /Continue/i }));
    }
    await user.click(screen.getByRole('button', { name: /Build My CleanBreath Plan/i }));

    // 3. Dashboard loads with severe AQI > 300 emergency banner and first-attempt 429 error + Try again button
    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: /Try again/i })).toBeInTheDocument();
      },
      { timeout: 3500 }
    );
    expect(screen.getAllByRole('alert').some((el) => /112/.test(el.textContent ?? ''))).toBe(true);

    // 4. Click Try again -> mocked /api/plan succeeds and renders personalized plan cards
    await user.click(screen.getByRole('button', { name: /Try again/i }));
    await waitFor(
      () => {
        expect(screen.getByText('Skip outdoor morning walk')).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    expect(screen.getByText(/Built for families & communities/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Why this works:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Your impact:/i).length).toBeGreaterThan(0);

    // 5. Switch language to Hindi -> UI copy updates immediately
    const hindiBtn = screen.getAllByRole('button', { name: 'हिं' })[0];
    await user.click(hindiBtn);
    await waitFor(() => {
      expect(screen.getAllByText(/यह क्यों काम करता है:/i).length).toBeGreaterThan(0);
    });
  }, 15000);
});
