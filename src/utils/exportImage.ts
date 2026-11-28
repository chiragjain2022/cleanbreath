import type { AirQualityData, CleanBreathPlan, UserProfile } from '../types';
import { extractAllActions, getAqiSeverity } from './airQuality';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      linesDrawn += 1;
      currentY += lineHeight;
      line = words[i];
      if (linesDrawn >= maxLines - 1) {
        break;
      }
    } else {
      line = testLine;
    }
  }
  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export function downloadPlanAsPng(
  plan: CleanBreathPlan,
  profile: UserProfile,
  aqi: AirQualityData,
  language: 'en' | 'hi' = plan.language ?? 'en'
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isHi = language === 'hi';
  const severity = getAqiSeverity(aqi.usAqi);
  const riskLabel = isHi ? severity.labelHi : severity.labelEn;
  const sourceLabel =
    aqi.source === 'Manual Entry'
      ? isHi
        ? 'मैनुअल प्रविष्टि'
        : 'Manual Entry'
      : 'Open-Meteo Air Quality API';

  // Clean misty gradient backdrop
  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  // Header band
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1080, 190);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 40px system-ui, -apple-system, sans-serif';
  ctx.fillText('CleanBreath', 56, 78);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  let formattedDate = new Date(aqi.fetchedAt).toLocaleDateString(isHi ? 'hi-IN' : undefined);
  if (aqi.timezone) {
    try {
      formattedDate = new Date(aqi.fetchedAt).toLocaleDateString(isHi ? 'hi-IN' : undefined, {
        timeZone: aqi.timezone,
      });
    } catch {
      // Fallback to browser timezone
    }
  }
  ctx.fillText(`${profile.location.name}  ·  ${formattedDate}`, 56, 120);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '400 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${isHi ? 'स्रोत' : 'Source'}: ${sourceLabel}`, 56, 152);

  // AQI badge box
  ctx.fillStyle = severity.accentHex;
  ctx.beginPath();
  ctx.roundRect(760, 38, 264, 114, 18);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 50px ui-monospace, monospace';
  ctx.fillText(String(Math.round(aqi.usAqi)), 790, 100);

  ctx.font = '600 19px system-ui, -apple-system, sans-serif';
  ctx.fillText(`US AQI · ${riskLabel}`, 790, 132);

  // Summary Card
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(56, 224, 968, 230, 20);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  let y = wrapText(ctx, plan.todaySummary.headline, 88, 276, 904, 36, 2);

  ctx.fillStyle = '#334155';
  ctx.font = '400 21px system-ui, -apple-system, sans-serif';
  y = wrapText(ctx, plan.todaySummary.verdict, 88, y + 12, 904, 30, 3);

  ctx.fillStyle = '#0f766e';
  ctx.font = '600 19px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    isHi
      ? `सबसे सुरक्षित समय: ${plan.dailyRoutine.bestHours}   |   बाहर बचें: ${plan.dailyRoutine.worstHours}`
      : `Best outdoor hours: ${plan.dailyRoutine.bestHours}   |   Avoid: ${plan.dailyRoutine.worstHours}`,
    88,
    430
  );

  // Top Actions
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(isHi ? 'आज के प्रमुख सुरक्षा कदम' : 'Priority Actions Today', 56, 510);

  const actions = extractAllActions(plan).slice(0, 5);
  let cardY = 536;
  for (const item of actions) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(56, cardY, 968, 132, 16);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.title, 84, cardY + 38);

    ctx.fillStyle = '#334155';
    ctx.font = '400 19px system-ui, -apple-system, sans-serif';
    wrapText(ctx, item.action, 84, cardY + 70, 908, 26, 2);

    ctx.fillStyle = '#0f766e';
    ctx.font = '600 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${isHi ? 'अनुमानित प्रभाव' : 'Impact'}: ${item.impact}`, 84, cardY + 116);

    cardY += 148;
  }

  // Disclaimer footer
  ctx.fillStyle = '#475569';
  ctx.font = '400 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    isHi
      ? 'अस्वीकरण: यह चिकित्सा सलाह नहीं है; प्रभाव के आंकड़े वैज्ञानिक अनुमान हैं।'
      : 'Disclaimer: Not medical advice; impact figures are science-informed estimates.',
    56,
    1308
  );

  const link = document.createElement('a');
  const safeName = profile.location.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'plan';
  link.download = `cleanbreath-plan-${safeName}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
