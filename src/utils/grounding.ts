import type { GroundingSource } from '../types';

export interface ParsedLocalContext {
  summary: string;
  causes: string[];
  advisoryNote: string;
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractGroundingSources(
  groundingChunks: Array<{ web?: { uri?: string; title?: string } }> | undefined | null
): GroundingSource[] {
  if (!Array.isArray(groundingChunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of groundingChunks) {
    const uri = chunk?.web?.uri?.trim();
    if (!uri || !isSafeHttpUrl(uri) || seen.has(uri)) continue;
    seen.add(uri);

    let title = chunk?.web?.title?.trim() || '';
    if (!title) {
      try {
        title = new URL(uri).hostname.replace(/^www\./, '');
      } catch {
        title = uri;
      }
    }
    sources.push({ title, uri });
    if (sources.length >= 6) break;
  }

  return sources;
}

export function parseGroundedLocalContext(rawText: string): ParsedLocalContext | null {
  if (!rawText || typeof rawText !== 'string') return null;

  // Strip optional markdown code fences around JSON
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  // Attempt to locate outermost JSON object
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  try {
    const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as Partial<ParsedLocalContext>;
    const summary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
    const advisoryNote =
      typeof parsed.advisoryNote === 'string' ? parsed.advisoryNote.trim() : '';
    const causes = Array.isArray(parsed.causes)
      ? parsed.causes.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
      : [];

    if (!summary && !advisoryNote) return null;
    return {
      summary,
      causes,
      advisoryNote,
    };
  } catch {
    return null;
  }
}

export function cleanGroundedProse(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') return '';
  return rawText
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\[(\d+)\]/g, '')
    .replace(/^\s*[-*#]+\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 520);
}

export function isQuotaExhaustedError(err: unknown): boolean {
  if (!err) return false;
  const status = (err as { status?: number })?.status;
  if (status === 429) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('exceeded your current quota') ||
    msg.includes('"code":429')
  );
}


