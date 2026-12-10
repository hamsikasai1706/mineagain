import { GoogleGenAI, ThinkingLevel } from '@google/genai';

/**
 * Officially supported non-paid Gemini text models configured for MineAgain.
 * - Primary: gemini-3.5-flash-lite (fast, cost-effective, active free-tier quota)
 * - Fallback: gemini-4-hydrogen (used only when primary fails and fallback is not in quota cooldown)
 */
export const PRIMARY_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const FALLBACK_GEMINI_MODEL = 'gemini-4-hydrogen';

const QUOTA_COOLDOWN_MS = 10 * 60_000; // 10 minutes default cooldown after 429 quota exhaustion
const TRANSIENT_COOLDOWN_MS = 60_000; // 1 minute cooldown after repeated 503/timeout failures
const TRANSIENT_BACKOFF_MS = 600; // single short backoff retry for transient 503/network errors

export interface ClassifiedGeminiError {
  status: number;
  code: string;
  error: string;
  retryable: boolean;
  retryAfterMs?: number;
}

interface CooldownEntry {
  until: number;
  code: string;
  error: string;
  status: number;
}

const modelCooldowns = new Map<string, CooldownEntry>();

export function getApiKey(): string | null {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY' || key.length < 10) {
    return null;
  }
  return key;
}

export function getGenAIClient(timeoutMs = 15000): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: timeoutMs,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseRetryDelayMs(rawMessage: string): number | undefined {
  const secMatch =
    /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i.exec(rawMessage) ||
    /retry in (\d+(?:\.\d+)?)s/i.exec(rawMessage);
  if (secMatch) {
    const seconds = Number(secMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.ceil(seconds * 1000);
    }
  }
  return undefined;
}

export function classifyGeminiError(err: unknown): ClassifiedGeminiError {
  const e = err as {
    status?: number;
    statusCode?: number;
    code?: string | number;
    name?: string;
    message?: string;
    error?: { code?: number; status?: string; message?: string };
  };

  const httpStatus = Number(e?.status || e?.statusCode || e?.error?.code || 0);
  const rawMessage = String(e?.message || e?.error?.message || '');
  const upperMsg = rawMessage.toUpperCase();
  const errName = String(e?.name || '');

  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    upperMsg.includes('API_KEY_INVALID') ||
    upperMsg.includes('API KEY NOT VALID') ||
    upperMsg.includes('PERMISSION_DENIED') ||
    upperMsg.includes('INVALID API KEY')
  ) {
    return {
      status: 403,
      code: 'AI_KEY_INVALID',
      error:
        'The server Gemini API key is invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
      retryable: false,
    };
  }

  if (
    httpStatus === 429 ||
    upperMsg.includes('RESOURCE_EXHAUSTED') ||
    upperMsg.includes('QUOTA') ||
    upperMsg.includes('RATE LIMIT')
  ) {
    return {
      status: 429,
      code: 'AI_QUOTA_EXCEEDED',
      error:
        'Gemini API quota or rate limit was reached across available models. Please wait a moment and click Retry, or use Guided Fallback.',
      retryable: true,
      retryAfterMs: parseRetryDelayMs(rawMessage),
    };
  }

  if (
    httpStatus === 503 ||
    errName === 'AbortError' ||
    upperMsg.includes('UNAVAILABLE') ||
    upperMsg.includes('HIGH DEMAND') ||
    upperMsg.includes('OVERLOADED') ||
    upperMsg.includes('TIMEOUT') ||
    upperMsg.includes('TIMED OUT') ||
    upperMsg.includes('DEADLINE_EXCEEDED')
  ) {
    return {
      status: 503,
      code: 'AI_TEMPORARILY_UNAVAILABLE',
      error:
        'Google Gemini is temporarily busy or timed out. Please click Retry in a moment.',
      retryable: true,
    };
  }

  if (httpStatus === 404 || upperMsg.includes('NOT_FOUND')) {
    return {
      status: 502,
      code: 'AI_MODEL_ERROR',
      error:
        'The configured Gemini model could not be reached. Please try again shortly.',
      retryable: true,
    };
  }

  if (
    upperMsg.includes('FETCH FAILED') ||
    upperMsg.includes('ENOTFOUND') ||
    upperMsg.includes('ECONNREFUSED') ||
    upperMsg.includes('ECONNRESET') ||
    upperMsg.includes('NETWORK')
  ) {
    return {
      status: 503,
      code: 'AI_NETWORK_ERROR',
      error:
        'Network error while connecting to Google Gemini. Please check connectivity and click Retry.',
      retryable: true,
    };
  }

  return {
    status: 502,
    code: 'AI_UPSTREAM_ERROR',
    error:
      'Gemini could not complete your request due to a temporary server error. Please click Retry.',
    retryable: true,
  };
}

function getActiveCooldown(model: string, now = Date.now()): CooldownEntry | null {
  const entry = modelCooldowns.get(model);
  if (!entry) return null;
  if (now >= entry.until) {
    modelCooldowns.delete(model);
    return null;
  }
  return entry;
}

function setModelCooldown(model: string, classified: ClassifiedGeminiError, now = Date.now()) {
  if (classified.code === 'AI_QUOTA_EXCEEDED') {
    const duration = Math.max(classified.retryAfterMs ?? 0, QUOTA_COOLDOWN_MS);
    modelCooldowns.set(model, {
      until: now + duration,
      code: classified.code,
      error: classified.error,
      status: classified.status,
    });
  } else if (
    classified.code === 'AI_TEMPORARILY_UNAVAILABLE' ||
    classified.code === 'AI_MODEL_ERROR' ||
    classified.code === 'AI_NETWORK_ERROR'
  ) {
    modelCooldowns.set(model, {
      until: now + TRANSIENT_COOLDOWN_MS,
      code: classified.code,
      error: classified.error,
      status: classified.status,
    });
  }
}

export function clearModelCooldowns() {
  modelCooldowns.clear();
}

export function getActiveModelStatus() {
  const aiAvailable = Boolean(getApiKey());
  if (!aiAvailable) {
    return {
      aiAvailable: false,
      model: null,
      primaryModel: PRIMARY_GEMINI_MODEL,
      fallbackModel: FALLBACK_GEMINI_MODEL,
    };
  }

  const primaryBlocked = Boolean(getActiveCooldown(PRIMARY_GEMINI_MODEL));
  const fallbackBlocked = Boolean(getActiveCooldown(FALLBACK_GEMINI_MODEL));
  const activeModel = !primaryBlocked
    ? PRIMARY_GEMINI_MODEL
    : !fallbackBlocked
      ? FALLBACK_GEMINI_MODEL
      : PRIMARY_GEMINI_MODEL;

  return {
    aiAvailable: true,
    model: activeModel,
    primaryModel: PRIMARY_GEMINI_MODEL,
    fallbackModel: FALLBACK_GEMINI_MODEL,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildModelConfig(
  model: string,
  baseConfig: Record<string, unknown>
): Record<string, unknown> | undefined {
  const cfg: Record<string, unknown> = { ...baseConfig };
  if (model === 'gemini-4-hydrogen') {
    cfg.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  } else {
    // gemini-3.5-flash-lite uses fast default MINIMAL thinking when thinkingConfig is omitted
    delete cfg.thinkingConfig;
  }
  return Object.keys(cfg).length > 0 ? cfg : undefined;
}

export interface ResilientGenerateParams {
  contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
  config?: Record<string, unknown>;
  primaryTimeoutMs?: number;
  fallbackTimeoutMs?: number;
  /** Optional executor override for unit/integration testing of fallback & cooldown logic */
  executor?: (args: {
    model: string;
    contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
    config?: Record<string, unknown>;
    timeoutMs: number;
  }) => Promise<Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>>;
}

async function defaultExecutor(args: {
  model: string;
  contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
  config?: Record<string, unknown>;
  timeoutMs: number;
}) {
  const client = getGenAIClient(args.timeoutMs);
  if (!client) {
    throw Object.assign(new Error('GEMINI_API_KEY missing'), { status: 503 });
  }
  return client.models.generateContent({
    model: args.model,
    contents: args.contents,
    config: args.config,
  });
}

export async function generateWithResilience(params: ResilientGenerateParams): Promise<{
  response: Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>;
  model: string;
  usedFallback: boolean;
}> {
  const baseConfig = params.config ? { ...params.config } : {};
  const runCall = params.executor ?? defaultExecutor;

  const candidates = [
    {
      model: PRIMARY_GEMINI_MODEL,
      timeoutMs: params.primaryTimeoutMs ?? 12000,
      isFallback: false,
    },
    {
      model: FALLBACK_GEMINI_MODEL,
      timeoutMs: params.fallbackTimeoutMs ?? 9000,
      isFallback: true,
    },
  ];

  let lastError: unknown = null;
  let skippedCooldownEntry: CooldownEntry | null = null;

  for (const candidate of candidates) {
    const activeCooldown = getActiveCooldown(candidate.model);
    if (activeCooldown) {
      skippedCooldownEntry = activeCooldown;
      continue;
    }

    const modelConfig = buildModelConfig(candidate.model, baseConfig);
    const maxAttempts = 2; // 1 initial attempt + at most 1 backoff retry for transient 503/network only

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await runCall({
          model: candidate.model,
          contents: params.contents,
          config: modelConfig,
          timeoutMs: candidate.timeoutMs,
        });
        return {
          response,
          model: candidate.model,
          usedFallback: candidate.isFallback,
        };
      } catch (err) {
        lastError = err;
        const classified = classifyGeminiError(err);

        // Invalid API key affects all models — fail fast without extra requests
        if (classified.code === 'AI_KEY_INVALID') {
          throw err;
        }

        // Quota exceeded (429): do NOT retry the same model; put it in quota cooldown and move to fallback
        if (classified.code === 'AI_QUOTA_EXCEEDED') {
          setModelCooldown(candidate.model, classified);
          console.warn(
            `Gemini model ${candidate.model} hit quota limit (429). Placed in cooldown for ${Math.round(
              Math.max(classified.retryAfterMs ?? 0, QUOTA_COOLDOWN_MS) / 1000
            )}s.`
          );
          break;
        }

        // Transient 503 / timeout / network: retry once with short backoff before failing over
        const isTransient =
          classified.code === 'AI_TEMPORARILY_UNAVAILABLE' ||
          classified.code === 'AI_NETWORK_ERROR';

        if (isTransient && attempt < maxAttempts) {
          await sleep(TRANSIENT_BACKOFF_MS * attempt);
          continue;
        }

        setModelCooldown(candidate.model, classified);
        console.warn(
          `Gemini model ${candidate.model} failed (${classified.code}); trying next available model if any.`
        );
        break;
      }
    }
  }

  if (lastError) {
    throw lastError;
  }

  // All models were already in active cooldown — return clear structured error without calling upstream
  const cooldownErr = Object.assign(
    new Error(
      skippedCooldownEntry?.error ||
        'All configured Gemini models are temporarily unavailable due to quota limits. Please try again later.'
    ),
    {
      status: skippedCooldownEntry?.status ?? 429,
      code: skippedCooldownEntry?.code ?? 'AI_QUOTA_EXCEEDED',
    }
  );
  throw cooldownErr;
}
