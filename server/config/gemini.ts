import { GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL_NAME = 'gemini-4-hydrogen';

export const MENTOR_SYSTEM_INSTRUCTION = `You are a rigorous entrepreneurship mentor helping student founders structure startup validation plans.
Rules you must follow:
1. Every output is a suggestion or testable hypothesis—NEVER claim proof of market demand, product-market fit, or guaranteed success.
2. Keep language clear, practical, and easy for beginner student founders to act on.
3. For customer interview questions, strictly avoid leading questions, hypotheticals ("Would you buy..."), or pitching the solution. Focus on past behaviors, real workflows, and specific time/money costs.
4. Never fabricate user interviews, survey statistics, or fake customer quotes.`;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface FormattedAiError {
  status: number;
  message: string;
  retryable: boolean;
}

interface ParsedUpstreamError {
  httpStatus?: number;
  statusText?: string;
  message: string;
}

function parseUpstreamError(error: unknown): ParsedUpstreamError {
  const errObj = (error && typeof error === 'object' ? error : {}) as Record<string, unknown>;
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  let httpStatus =
    typeof errObj.status === 'number'
      ? errObj.status
      : typeof errObj.code === 'number'
        ? errObj.code
        : undefined;
  let statusText = typeof errObj.status === 'string' ? errObj.status : '';
  let extractedMessage = rawMessage;

  const trimmed = rawMessage.trim();
  const jsonStart = trimmed.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(trimmed.slice(jsonStart)) as {
        error?: { code?: number; status?: string; message?: string };
        code?: number;
        status?: string;
        message?: string;
      };
      const inner = parsed.error ?? parsed;
      if (typeof inner.code === 'number') httpStatus = inner.code;
      if (typeof inner.status === 'string') statusText = inner.status;
      if (typeof inner.message === 'string' && inner.message.trim()) {
        extractedMessage = inner.message.trim();
      }
    } catch {
      // Keep rawMessage when not valid JSON
    }
  }

  return {
    httpStatus,
    statusText,
    message: extractedMessage,
  };
}

export function isTransientGeminiError(error: unknown): boolean {
  const parsed = parseUpstreamError(error);
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const combined = `${parsed.statusText ?? ''} ${parsed.message} ${raw}`.toLowerCase();

  if (parsed.httpStatus === 503 || parsed.httpStatus === 502 || parsed.httpStatus === 504) {
    return true;
  }

  return (
    parsed.statusText === 'UNAVAILABLE' ||
    parsed.statusText === 'DEADLINE_EXCEEDED' ||
    /\b(503|502|504)\b/.test(combined) ||
    combined.includes('unavailable') ||
    combined.includes('high demand') ||
    combined.includes('overloaded') ||
    combined.includes('temporarily') ||
    combined.includes('econnreset') ||
    combined.includes('etimedout') ||
    combined.includes('socket hang up') ||
    combined.includes('fetch failed')
  );
}

export async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  const boundedMaxRetries = Math.max(0, Math.min(4, maxRetries));
  let lastError: unknown;

  for (let attempt = 0; attempt <= boundedMaxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const transient = isTransientGeminiError(error);
      if (!transient || attempt === boundedMaxRetries) {
        throw error;
      }
      const baseMs = 1000 * Math.pow(2, attempt); // 1s, 2s, 4s
      const jitterMs = Math.floor(Math.random() * 250);
      const delayMs = baseMs + jitterMs;
      const parsed = parseUpstreamError(error);
      console.warn(
        `[Gemini Retry ${attempt + 1}/${boundedMaxRetries}] Temporary upstream failure (${parsed.httpStatus ?? (parsed.statusText || 'transient')}). Retrying in ${delayMs}ms.`
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export function formatAiError(error: unknown): FormattedAiError {
  const parsed = parseUpstreamError(error);
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const combined = `${parsed.statusText ?? ''} ${parsed.message} ${raw}`;

  if (isTransientGeminiError(error)) {
    console.error('[Gemini Service Unavailable 503]:', parsed.message || raw);
    return {
      status: 503,
      message: 'AI service is temporarily busy. Please try again shortly.',
      retryable: true,
    };
  }

  if (
    parsed.httpStatus === 401 ||
    parsed.httpStatus === 403 ||
    combined.includes('PERMISSION_DENIED') ||
    combined.includes('API_KEY_INVALID')
  ) {
    return {
      status: 400,
      message:
        'The Gemini API key appears invalid or lacks permission. Please verify your GEMINI_API_KEY in Settings > Secrets.',
      retryable: false,
    };
  }

  if (parsed.httpStatus === 404 || combined.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'The configured Gemini model could not be found or is unsupported.',
      retryable: false,
    };
  }

  if (
    parsed.httpStatus === 429 ||
    combined.includes('RESOURCE_EXHAUSTED') ||
    /\b429\b/.test(combined)
  ) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment and try again.',
      retryable: true,
    };
  }

  const looksLikeRawJson = parsed.message.trim().startsWith('{') || raw.trim().startsWith('{');
  console.error('[Gemini Error]:', raw);
  return {
    status: parsed.httpStatus && parsed.httpStatus >= 400 && parsed.httpStatus < 500 ? parsed.httpStatus : 500,
    message:
      !looksLikeRawJson && parsed.message.trim()
        ? parsed.message.trim()
        : 'Unable to generate the AI response right now. Please try again shortly.',
    retryable: true,
  };
}
