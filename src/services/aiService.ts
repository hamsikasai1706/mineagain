import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, storage } from '../firebase';
import {
  AssistantMessage,
  ItemReport,
  LanguageCode,
  MemoryCluesResult,
  SmartMatchResult,
} from '../types/mineagain';

export interface AiStatusResponse {
  aiAvailable: boolean;
  model: string | null;
}

export async function checkAiStatus(): Promise<AiStatusResponse> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return { aiAvailable: false, model: null };
    return (await res.json()) as AiStatusResponse;
  } catch {
    return { aiAvailable: false, model: null };
  }
}

export async function uploadItemPhoto(file: File): Promise<{ url: string; storageProvider: 'firebase_storage' | 'server_uploads' }> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP photograph.');
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Photograph must be smaller than 4 MB.');
  }

  // 1. Prefer Firebase Storage when configured and signed in
  if (storage && auth?.currentUser) {
    try {
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const uniqueName =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const storageRef = ref(storage, `reports/${auth.currentUser.uid}/${uniqueName}.${ext}`);
      await uploadBytes(storageRef, file, {
        contentType: file.type,
        cacheControl: 'public, max-age=86400',
      });
      const downloadUrl = await getDownloadURL(storageRef);
      return { url: downloadUrl, storageProvider: 'firebase_storage' };
    } catch (storageErr) {
      // If Firebase Storage rules or bucket are not yet enabled in Console, fall back gracefully to server upload
      console.warn('Firebase Storage upload unavailable, falling back to server upload:', storageErr);
    }
  }

  // 2. Fallback: validated server-side image storage (/api/uploads)
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl }),
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.url) {
    throw new Error(body.error || 'Photo upload failed.');
  }
  return { url: String(body.url), storageProvider: 'server_uploads' };
}

export async function runGeminiSmartMatch(
  targetReport: ItemReport,
  candidateReports: ItemReport[]
): Promise<{
  mode: 'gemini' | 'unconfigured' | 'error';
  matches: SmartMatchResult[];
  error?: string;
}> {
  try {
    const res = await fetch('/api/ai/smartmatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetReport,
        candidateReports: candidateReports.slice(0, 10),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 503 && data.code === 'AI_UNCONFIGURED') {
      return {
        mode: 'unconfigured',
        matches: [],
        error: data.error || 'Gemini AI is not configured on the server.',
      };
    }
    if (!res.ok) {
      return {
        mode: 'error',
        matches: [],
        error: data.error || 'SmartMatch request failed.',
      };
    }
    return {
      mode: 'gemini',
      matches: Array.isArray(data.matches) ? (data.matches as SmartMatchResult[]) : [],
    };
  } catch {
    return {
      mode: 'error',
      matches: [],
      error: 'Network error while reaching the AI SmartMatch service.',
    };
  }
}

export async function generateMemoryClues(params: {
  itemName: string;
  lastSeenWhere: string;
  placesVisited: string;
  lastUsedWhen: string;
  wasTravelling: string;
  activityAtTime: string;
  language: LanguageCode;
}): Promise<{
  mode: 'gemini' | 'unconfigured' | 'error';
  clues?: MemoryCluesResult;
  error?: string;
}> {
  try {
    const res = await fetch('/api/ai/memory-clues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 503 && data.code === 'AI_UNCONFIGURED') {
      return {
        mode: 'unconfigured',
        error: data.error || 'Gemini AI is not configured on the server.',
      };
    }
    if (!res.ok || !data.clues) {
      return {
        mode: 'error',
        error: data.error || 'Could not generate Memory Clues.',
      };
    }
    return { mode: 'gemini', clues: data.clues as MemoryCluesResult };
  } catch {
    return {
      mode: 'error',
      error: 'Network error while generating Memory Clues.',
    };
  }
}

export interface AssistantReplyResult {
  mode: 'gemini' | 'unconfigured' | 'error';
  code?: string;
  model?: string;
  reply?: string;
  error?: string;
  retryable?: boolean;
}

export async function sendAssistantMessage(params: {
  message: string;
  language: LanguageCode;
  history: AssistantMessage[];
}): Promise<AssistantReplyResult> {
  try {
    const cleanHistory = params.history
      .filter((m) => m.id !== 'welcome' && !m.isFallback)
      .slice(-10)
      .map((m) => ({
        role: m.role,
        content: m.content,
        isFallback: false,
      }));

    const res = await fetch('/api/ai/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: params.message,
        language: params.language,
        history: cleanHistory,
      }),
    });
    const data = await res.json().catch(() => ({}));

    if (res.status === 503 && data.code === 'AI_UNCONFIGURED') {
      return {
        mode: 'unconfigured',
        code: 'AI_UNCONFIGURED',
        retryable: false,
        error:
          data.error ||
          'Live Gemini AI is not configured on the server. Add GEMINI_API_KEY in Secrets or use Guided Fallback.',
      };
    }

    if (!res.ok || !data.reply) {
      return {
        mode: 'error',
        code: typeof data.code === 'string' ? data.code : 'AI_UPSTREAM_ERROR',
        retryable: data.retryable !== false,
        error:
          data.error ||
          'MineAgain Detective Assistant could not respond right now. Please click Retry.',
      };
    }

    return {
      mode: 'gemini',
      model: typeof data.model === 'string' ? data.model : undefined,
      reply: String(data.reply),
    };
  } catch {
    return {
      mode: 'error',
      code: 'NETWORK_ERROR',
      retryable: true,
      error:
        'Network error: could not reach the MineAgain server. Please check your connection and click Retry.',
    };
  }
}

export async function evaluateVerificationReadiness(params: {
  itemName: string;
  category: string;
  answers: string[];
}): Promise<string> {
  try {
    const res = await fetch('/api/ai/verify-readiness', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.readinessSummary) {
      return String(data.readinessSummary);
    }
  } catch {
    // Fallback below
  }
  return 'Claimant submitted sealed private verification responses. Raw answers are hidden from the finder.';
}
