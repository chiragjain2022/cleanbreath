import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { describe, expect, it, vi } from 'vitest';

import { AqiGauge } from '@/components/features/plan';
import type { AirQualityData } from '@/types';

const SAMPLE_AQI: AirQualityData = {
  usAqi: 264,
  europeanAqi: 108,
  pm25: 152.4,
  pm10: 210.8,
  no2: 41.2,
  ozone: 32,
  hourly: [
    { time: '2026-11-28T07:00', hourLabel: '07:00', usAqi: 280, pm25: 165, pm10: 225, no2: 45, ozone: 28 },
    { time: '2026-11-28T08:00', hourLabel: '08:00', usAqi: 245, pm25: 140, pm10: 195, no2: 39, ozone: 35 },
  ],
  source: 'Open-Meteo Air Quality API',
  fetchedAt: '2026-11-28T07:00:00.000Z',
  timezone: 'Asia/Kolkata',
};

describe('AqiGauge', () => {
  it('renders location, severity verdict, screen-reader data table, and fires refresh/manual callbacks', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    const onOpenManual = vi.fn();

    const { container } = render(
      <AqiGauge
        airQuality={SAMPLE_AQI}
        locationName="Delhi NCR"
        language="en"
        verdictLine="Limit outdoor exertion today."
        isRefreshing={false}
        onRefresh={onRefresh}
        onOpenManual={onOpenManual}
      />
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Delhi NCR' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /AQI 264, Very Poor/i })).toBeInTheDocument();
    expect(screen.getByText(/Limit outdoor exertion today/i)).toBeInTheDocument();

    // Accessible screen-reader table alternative for the gauge and pollutant tiles
    const table = screen.getByRole('table');
    expect(table).toHaveTextContent('264 (Very Poor)');
    expect(table).toHaveTextContent('152.4 µg/m³');

    await user.click(screen.getByRole('button', { name: /Refresh air data/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Manual/i }));
    expect(onOpenManual).toHaveBeenCalledTimes(1);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders Good, Moderate, Poor, and Severe bands and handles missing optional pollutants in Hindi', () => {
    const bands: Array<[number, RegExp]> = [
      [35, /अच्छी हवा/],
      [80, /मध्यम/],
      [155, /खराब/],
      [340, /गंभीर स्मॉग/],
    ];
    for (const [aqi, expectedLabel] of bands) {
      const { unmount } = render(
        <AqiGauge
          airQuality={{
            usAqi: aqi,
            pm25: 50,
            pm10: 80,
            hourly: [],
            source: 'Manual Entry',
            fetchedAt: '2026-11-28T07:00:00.000Z',
          }}
          locationName="दिल्ली NCR"
          language="hi"
          isRefreshing={true}
          onRefresh={() => {}}
          onOpenManual={() => {}}
        />
      );
      expect(screen.getByRole('img')).toHaveAttribute('aria-label', expect.stringMatching(expectedLabel));
      unmount();
    }
  });
});
