import 'dotenv/config';
import express, { Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Type } from '@google/genai';
import {
  classifyGeminiError,
  generateWithResilience,
  getActiveModelStatus,
  getApiKey,
} from './server/geminiClient.ts';

const PORT = 3000;
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const ASSETS_IMAGES_DIR = path.resolve(process.cwd(), 'src/assets/images');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function loadImageInlineData(imageUrl: string): Promise<{ mimeType: string; data: string } | null> {
  if (!imageUrl || typeof imageUrl !== 'string') return null;

  try {
    // 1. Local bundled or Express-uploaded photos
    let resolvedPath: string | null = null;
    if (imageUrl.startsWith('/src/assets/images/')) {
      const fileName = path.basename(imageUrl);
      const candidate = path.resolve(ASSETS_IMAGES_DIR, fileName);
      if (candidate.startsWith(ASSETS_IMAGES_DIR + path.sep) && fs.existsSync(candidate)) {
        resolvedPath = candidate;
      }
    } else if (imageUrl.startsWith('/api/uploads/')) {
      const fileName = path.basename(imageUrl);
      const candidate = path.resolve(UPLOAD_DIR, fileName);
      if (candidate.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(candidate)) {
        resolvedPath = candidate;
      }
    }

    if (resolvedPath) {
      const ext = path.extname(resolvedPath).toLowerCase();
      const mimeType =
        ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      const stat = fs.statSync(resolvedPath);
      if (stat.size > 3 * 1024 * 1024) return null;

      const buffer = fs.readFileSync(resolvedPath);
      return {
        mimeType,
        data: buffer.toString('base64'),
      };
    }

    // 2. Strictly allowlisted Firebase Storage URLs (prevents SSRF)
    if (imageUrl.startsWith('https://')) {
      const parsed = new URL(imageUrl);
      const allowedHosts = new Set([
        'firebasestorage.googleapis.com',
        'storage.googleapis.com',
      ]);
      if (!allowedHosts.has(parsed.hostname)) return null;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const resp = await fetch(imageUrl, { signal: controller.signal });
        if (!resp.ok) return null;
        const contentType = (resp.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) return null;
        const arrBuf = await resp.arrayBuffer();
        if (arrBuf.byteLength === 0 || arrBuf.byteLength > 3 * 1024 * 1024) return null;
        return {
          mimeType: contentType,
          data: Buffer.from(arrBuf).toString('base64'),
        };
      } finally {
        clearTimeout(timer);
      }
    }

    return null;
  } catch {
    return null;
  }
}

interface ReportSummaryInput {
  id: string;
  type: 'lost' | 'found';
  itemName: string;
  category: string;
  description: string;
  eventDate: string;
  location: string;
  color: string;
  identifyingFeatures: string;
  imageUrl?: string;
}

function isValidReportInput(obj: unknown): obj is ReportSummaryInput {
  if (!obj || typeof obj !== 'object') return false;
  const r = obj as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    r.id.length > 0 &&
    r.id.length <= 128 &&
    (r.type === 'lost' || r.type === 'found') &&
    typeof r.itemName === 'string' &&
    r.itemName.length > 0
  );
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Health & AI availability check (never exposes key)
  app.get('/api/ai/status', (_req: Request, res: Response) => {
    res.json(getActiveModelStatus());
  });

  // Safe image upload endpoint (keeps Firestore docs lightweight without base64 blobs)
  app.post('/api/uploads', (req: Request, res: Response) => {
    const dataUrl = req.body?.dataUrl;
    if (typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Missing image data.' });
      return;
    }

    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
      return;
    }

    const mimeType = match[1];
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
      res.status(413).json({ error: 'Image must be under 4 MB.' });
      return;
    }

    const ext = mimeType === 'image/png' ? '.png' : mimeType === 'image/webp' ? '.webp' : '.jpg';
    const fileName = `${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(UPLOAD_DIR, fileName);

    if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ url: `/api/uploads/${fileName}` });
  });

  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const targetPath = path.resolve(UPLOAD_DIR, filename);
    if (!targetPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(targetPath);
  });

  // 1. Gemini AI SmartMatch Endpoint (multimodal: compares text + image appearance)
  app.post('/api/ai/smartmatch', async (req: Request, res: Response) => {
    if (!getApiKey()) {
      res.status(503).json({
        code: 'AI_UNCONFIGURED',
        error: 'Live Gemini AI is not configured on the server. Add GEMINI_API_KEY in environment secrets or use Demo Matching Mode.',
        retryable: false,
      });
      return;
    }

    const target = req.body?.targetReport;
    const candidatesRaw = req.body?.candidateReports;

    if (!isValidReportInput(target) || !Array.isArray(candidatesRaw)) {
      res.status(400).json({ error: 'Invalid targetReport or candidateReports payload.' });
      return;
    }

    const candidates = candidatesRaw.filter(isValidReportInput).slice(0, 10);
    if (candidates.length === 0) {
      res.json({ mode: 'gemini', matches: [] });
      return;
    }

    try {
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      const targetSummary = {
        id: target.id,
        type: target.type,
        itemName: sanitizeText(target.itemName, 120),
        category: sanitizeText(target.category, 60),
        description: sanitizeText(target.description, 1000),
        eventDate: sanitizeText(target.eventDate, 20),
        location: sanitizeText(target.location, 180),
        color: sanitizeText(target.color, 80),
        identifyingFeatures: sanitizeText(target.identifyingFeatures, 500),
      };

      const candidateSummaries = candidates.map((c) => ({
        id: c.id,
        type: c.type,
        itemName: sanitizeText(c.itemName, 120),
        category: sanitizeText(c.category, 60),
        description: sanitizeText(c.description, 1000),
        eventDate: sanitizeText(c.eventDate, 20),
        location: sanitizeText(c.location, 180),
        color: sanitizeText(c.color, 80),
        identifyingFeatures: sanitizeText(c.identifyingFeatures, 500),
      }));

      parts.push({
        text: `You are MineAgain's AI SmartMatch analyst for a lost-and-found platform.
Compare the TARGET report against each CANDIDATE report using:
1. Item name & category alignment
2. Visual appearance (when images are attached below)
3. Colour and physical identifying features
4. Detailed description cues
5. Date proximity (a found item should generally be found on or after the lost date, or within a plausible window)
6. Approximate location proximity

CRITICAL INTEGRITY RULE:
- NEVER claim a match is confirmed or verified just because descriptions or images look similar.
- Always phrase findings as "possible match", "strong similarity", or "worth reviewing", and emphasize that private ownership verification is required before handover.
- Only return candidates with matchPercentage >= 25, sorted highest to lowest.

TARGET REPORT:
${JSON.stringify(targetSummary, null, 2)}

CANDIDATE REPORTS:
${JSON.stringify(candidateSummaries, null, 2)}`,
      });

      // Attach target image if locally available or on allowlisted Firebase Storage
      if (target.imageUrl) {
        const img = await loadImageInlineData(target.imageUrl);
        if (img) {
          parts.push({ text: `Image for TARGET report (${target.id} - ${targetSummary.itemName}):` });
          parts.push({ inlineData: img });
        }
      }

      // Attach up to 5 candidate images for genuine multimodal visual comparison
      let attachedCount = 0;
      for (const c of candidates) {
        if (attachedCount >= 5) break;
        if (c.imageUrl) {
          const img = await loadImageInlineData(c.imageUrl);
          if (img) {
            parts.push({ text: `Image for CANDIDATE report (${c.id} - ${sanitizeText(c.itemName, 80)}):` });
            parts.push({ inlineData: img });
            attachedCount++;
          }
        }
      }

      const { response, model } = await generateWithResilience({
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    candidateId: { type: Type.STRING },
                    matchPercentage: { type: Type.INTEGER },
                    confidenceLabel: {
                      type: Type.STRING,
                      description: 'Must be one of: "Strong Similarity", "Possible Match", "Worth Reviewing". Never say "Confirmed".',
                    },
                    reasons: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    explanation: { type: Type.STRING },
                    visualComparisonNote: { type: Type.STRING },
                    cautionNote: { type: Type.STRING },
                    suggestedVerificationQuestions: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: [
                    'candidateId',
                    'matchPercentage',
                    'confidenceLabel',
                    'reasons',
                    'explanation',
                    'visualComparisonNote',
                    'cautionNote',
                    'suggestedVerificationQuestions',
                  ],
                },
              },
            },
            required: ['matches'],
          },
        },
        primaryTimeoutMs: 9000,
        fallbackTimeoutMs: 20000,
      });

      const parsed = JSON.parse((response.text ?? '{"matches":[]}').trim());
      const validIds = new Set(candidates.map((c) => c.id));
      const cleanMatches = (Array.isArray(parsed.matches) ? parsed.matches : [])
        .filter((m: Record<string, unknown>) => typeof m.candidateId === 'string' && validIds.has(m.candidateId))
        .map((m: Record<string, unknown>) => ({
          candidateId: String(m.candidateId),
          matchPercentage: Math.max(0, Math.min(98, Math.round(Number(m.matchPercentage) || 0))),
          confidenceLabel:
            m.confidenceLabel === 'Strong Similarity' ||
            m.confidenceLabel === 'Possible Match' ||
            m.confidenceLabel === 'Worth Reviewing'
              ? m.confidenceLabel
              : 'Possible Match',
          reasons: Array.isArray(m.reasons) ? m.reasons.slice(0, 5).map(String) : [],
          explanation: String(m.explanation || ''),
          visualComparisonNote: String(m.visualComparisonNote || ''),
          cautionNote: String(
            m.cautionNote ||
              'Similarity does not confirm ownership. Complete private verification before arranging recovery.'
          ),
          suggestedVerificationQuestions: Array.isArray(m.suggestedVerificationQuestions)
            ? m.suggestedVerificationQuestions.slice(0, 3).map(String)
            : [],
        }))
        .sort((a: { matchPercentage: number }, b: { matchPercentage: number }) => b.matchPercentage - a.matchPercentage);

      res.json({ mode: 'gemini', model, matches: cleanMatches });
    } catch (error) {
      console.error('Gemini SmartMatch error:', error);
      const classified = classifyGeminiError(error);
      res.status(classified.status).json({
        code: classified.code,
        error: classified.error,
        retryable: classified.retryable,
      });
    }
  });

  // 2. Memory Clues Generator
  app.post('/api/ai/memory-clues', async (req: Request, res: Response) => {
    if (!getApiKey()) {
      res.status(503).json({
        code: 'AI_UNCONFIGURED',
        error: 'Live Gemini AI is not configured on the server. Add GEMINI_API_KEY in environment secrets.',
        retryable: false,
      });
      return;
    }

    const itemName = sanitizeText(req.body?.itemName, 120);
    const lastSeenWhere = sanitizeText(req.body?.lastSeenWhere, 300);
    const placesVisited = sanitizeText(req.body?.placesVisited, 500);
    const lastUsedWhen = sanitizeText(req.body?.lastUsedWhen, 200);
    const wasTravelling = sanitizeText(req.body?.wasTravelling, 200);
    const activityAtTime = sanitizeText(req.body?.activityAtTime, 400);
    const language = sanitizeText(req.body?.language, 10) || 'en';

    if (!itemName || !lastSeenWhere) {
      res.status(400).json({ error: 'Please enter the item name and where you last saw it.' });
      return;
    }

    const langName = language === 'te' ? 'Telugu' : language === 'hi' ? 'Hindi' : 'English';

    try {
      const { response, model } = await generateWithResilience({
        contents: `A user lost an item and wants Memory Clues to retrace where it could be.
Respond in ${langName}.
- Item: ${itemName}
- Last seen where: ${lastSeenWhere}
- Places visited afterwards: ${placesVisited || 'Not specified'}
- When they last used it: ${lastUsedWhen || 'Not specified'}
- Travelling / transit details: ${wasTravelling || 'Not specified'}
- What they were doing when they last had it: ${activityAtTime || 'Not specified'}

Generate practical, empathetic, specific location clues, a retracing checklist, and a clean suggested location + description string they can use when filing a Lost Report on MineAgain.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              probableLocations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    place: { type: Type.STRING },
                    likelihood: { type: Type.STRING, description: 'High, Medium, or Worth Checking' },
                    why: { type: Type.STRING },
                    actionToTake: { type: Type.STRING },
                  },
                  required: ['place', 'likelihood', 'why', 'actionToTake'],
                },
              },
              retracingSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedReportLocation: { type: Type.STRING },
              suggestedReportNotes: { type: Type.STRING },
            },
            required: [
              'summary',
              'probableLocations',
              'retracingSteps',
              'suggestedReportLocation',
              'suggestedReportNotes',
            ],
          },
        },
        primaryTimeoutMs: 8500,
        fallbackTimeoutMs: 18000,
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ mode: 'gemini', model, clues: parsed });
    } catch (error) {
      console.error('Memory Clues error:', error);
      const classified = classifyGeminiError(error);
      res.status(classified.status).json({
        code: classified.code,
        error: classified.error,
        retryable: classified.retryable,
      });
    }
  });

  // 3. AI Assistant (MineAgain Detective Assistant)
  app.post('/api/ai/assistant', async (req: Request, res: Response) => {
    if (!getApiKey()) {
      res.status(503).json({
        code: 'AI_UNCONFIGURED',
        error:
          'Live Gemini AI is not configured on the server (GEMINI_API_KEY is missing). Add GEMINI_API_KEY in AI Studio Secrets or use Guided Fallback below.',
        retryable: false,
      });
      return;
    }

    const message = sanitizeText(req.body?.message, 1500);
    const language = sanitizeText(req.body?.language, 10) || 'en';
    const historyRaw = Array.isArray(req.body?.history) ? req.body.history.slice(-12) : [];

    if (!message) {
      res.status(400).json({ code: 'INVALID_INPUT', error: 'Message cannot be empty.', retryable: false });
      return;
    }

    const langName = language === 'te' ? 'Telugu' : language === 'hi' ? 'Hindi' : 'English';

    // Build clean multi-turn Gemini contents array (alternating user / model, skipping fallback guides)
    const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const entry of historyRaw) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as { role?: string; content?: string; isFallback?: boolean };
      if (e.isFallback) continue;
      const text = sanitizeText(e.content, 1200);
      if (!text) continue;
      const role: 'user' | 'model' = e.role === 'assistant' || e.role === 'model' ? 'model' : 'user';

      // Ensure conversation history starts with a user turn
      if (contents.length === 0 && role === 'model') continue;

      const lastTurn = contents[contents.length - 1];
      if (lastTurn && lastTurn.role === role) {
        lastTurn.parts[0].text = `${lastTurn.parts[0].text}\n\n${text}`;
      } else {
        contents.push({ role, parts: [{ text }] });
      }
    }

    // Append current user prompt cleanly
    const lastTurn = contents[contents.length - 1];
    if (lastTurn && lastTurn.role === 'user') {
      lastTurn.parts[0].text = `${lastTurn.parts[0].text}\n\n${message}`;
    } else {
      contents.push({ role: 'user', parts: [{ text: message }] });
    }

    const systemInstruction = `You are MineAgain Detective Assistant, an AI helper for a lost-and-found recovery platform. Help users write accurate lost and found reports, organize item descriptions, understand possible matches, use Memory Clues, and follow safe recovery procedures. Never claim an item belongs to someone without verification. Never ask users to reveal passwords, OTPs, full bank details, or unnecessary sensitive identity information. Explain that ownership must be verified privately. Do not invent matching records or claim that a recovery has happened unless the app's actual data confirms it.

Respond clearly, warmly, and practically in ${langName}. Use concise paragraphs or short bullet points so users can act on your guidance right away.`;

    try {
      const { response, model } = await generateWithResilience({
        contents,
        config: {
          systemInstruction,
        },
        primaryTimeoutMs: 7500,
        fallbackTimeoutMs: 15000,
      });

      const replyText = (response.text || '').trim();
      if (!replyText) {
        res.status(502).json({
          code: 'AI_EMPTY_RESPONSE',
          error: 'Gemini returned an empty response. Please click Retry.',
          retryable: true,
        });
        return;
      }

      res.json({
        mode: 'gemini',
        model,
        reply: replyText,
      });
    } catch (error) {
      console.error('AI Assistant error:', error);
      const classified = classifyGeminiError(error);
      res.status(classified.status).json({
        code: classified.code,
        error: classified.error,
        retryable: classified.retryable,
      });
    }
  });

  // 4. Privacy-Preserving Ownership Verification Readiness Summary
  // Generates a sanitized non-PII readiness note for the finder WITHOUT exposing the claimant's private answers.
  app.post('/api/ai/verify-readiness', async (req: Request, res: Response) => {
    const itemName = sanitizeText(req.body?.itemName, 120);
    const category = sanitizeText(req.body?.category, 60);
    const answers = Array.isArray(req.body?.answers)
      ? req.body.answers.slice(0, 4).map((a: unknown) => sanitizeText(a, 300)).filter(Boolean)
      : [];

    if (!itemName || answers.length === 0) {
      res.status(400).json({ error: 'Item name and at least one private verification answer are required.' });
      return;
    }

    if (!getApiKey()) {
      // Deterministic non-leaking structural summary when AI key isn't set
      const detailCount = answers.filter((a: string) => a.length >= 12).length;
      res.json({
        mode: 'heuristic',
        readinessSummary: `Claimant submitted ${answers.length} private verification response(s) (${detailCount} detailed). Private answers remain sealed from the finder; ready for verification review.`,
      });
      return;
    }

    try {
      const { response } = await generateWithResilience({
        contents: `You are evaluating the completeness and specificity of a claimant's private ownership verification answers for a lost-and-found item (${itemName}, category: ${category}).
CRITICAL PRIVACY RULE:
- NEVER repeat, quote, paraphrase, or leak ANY specific fact, number, name, color, brand, contents, scratch, or personal detail from the claimant's answers!
- Write ONLY a 1-2 sentence generic readiness assessment (under 240 characters) telling the finder how thorough the sealed answers are (e.g., "Claimant provided detailed, concrete private identifying answers across all verification prompts. Sealed answers are stored privately for moderator verification.").

Sealed Claimant Answers (DO NOT REVEAL ANY CONTENT):
${answers.map((a: string, i: number) => `Answer ${i + 1}: ${a}`).join('\n')}`,
        primaryTimeoutMs: 7000,
        fallbackTimeoutMs: 12000,
      });

      const summary = sanitizeText(response.text, 340) ||
        'Claimant submitted sealed private verification responses. Raw answers are hidden to protect ownership privacy.';
      res.json({ mode: 'gemini', readinessSummary: summary });
    } catch {
      res.json({
        mode: 'heuristic',
        readinessSummary: `Claimant submitted ${answers.length} sealed private verification response(s). Raw answers remain hidden from the finder.`,
      });
    }
  });

  const httpServer = http.createServer(app);

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';

    // Explicitly allowlist only the configured preview host(s) for Vite's
    // WebSocket host check without disabling host validation or token auth.
    const allowedHosts: string[] = [];
    if (process.env.APP_URL) {
      try {
        const previewHost = new URL(process.env.APP_URL).hostname;
        if (previewHost) {
          allowedHosts.push(previewHost);
          if (previewHost.startsWith('ais-dev-')) {
            allowedHosts.push(previewHost.replace(/^ais-dev-/, 'ais-pre-'));
          }
        }
      } catch {
        // Ignore malformed APP_URL
      }
    }

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: allowedHosts.length > 0 ? allowedHosts : undefined,
        hmr: !disableHmr,
        ws: {
          server: httpServer,
        },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MineAgain server running on http://0.0.0.0:${PORT}`);
  });
}

createServer();
