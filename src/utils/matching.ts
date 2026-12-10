import { ItemReport, MemoryCluesResult, SmartMatchResult } from '../types/mineagain';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'that', 'this', 'was', 'were',
  'have', 'has', 'lost', 'found', 'item', 'inside', 'around', 'some', 'very',
  'left', 'into', 'onto', 'over', 'under', 'small', 'large',
]);

function tokenize(text: string): Set<string> {
  const words = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(words);
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function daysBetween(dateA: string, dateB: string): number {
  const a = Date.parse(dateA);
  const b = Date.parse(dateB);
  if (Number.isNaN(a) || Number.isNaN(b)) return 30;
  return Math.abs(Math.round((a - b) / (1000 * 60 * 60 * 24)));
}

export interface DuplicateCandidate {
  report: ItemReport;
  similarityScore: number;
  reason: string;
}

/**
 * Detects probable duplicate reports of the same type before submission.
 */
export function detectPossibleDuplicates(
  draft: {
    type: 'lost' | 'found';
    itemName: string;
    category: string;
    location: string;
    color: string;
    eventDate: string;
  },
  existingReports: ItemReport[]
): DuplicateCandidate[] {
  if (!draft.itemName.trim() || draft.itemName.trim().length < 3) return [];

  const draftTokens = tokenize(`${draft.itemName} ${draft.color} ${draft.location}`);
  const results: DuplicateCandidate[] = [];

  for (const report of existingReports) {
    if (report.type !== draft.type || report.moderationStatus === 'removed') continue;

    const repTokens = tokenize(`${report.itemName} ${report.color} ${report.location}`);
    const textSim = jaccardSimilarity(draftTokens, repTokens);
    const sameCategory = report.category === draft.category ? 0.22 : 0;
    const dayDiff = daysBetween(draft.eventDate, report.eventDate);
    const dateBoost = dayDiff <= 2 ? 0.18 : dayDiff <= 5 ? 0.08 : 0;
    const score = Math.min(0.99, textSim * 0.65 + sameCategory + dateBoost);

    if (score >= 0.52) {
      const pct = Math.round(score * 100);
      results.push({
        report,
        similarityScore: pct,
        reason: `Same category (${report.category}), overlapping name/location terms, and reported within ${dayDiff} day(s).`,
      });
    }
  }

  return results.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, 3);
}

/**
 * Explicitly opt-in Demo Matching Mode heuristic (ONLY used when server Gemini AI is unconfigured
 * and clearly labelled as Demo Matching Mode in the UI).
 */
export function runDemoHeuristicSmartMatch(
  target: ItemReport,
  candidates: ItemReport[]
): SmartMatchResult[] {
  const targetNameTokens = tokenize(`${target.itemName} ${target.identifyingFeatures}`);
  const targetDescTokens = tokenize(`${target.description} ${target.identifyingFeatures}`);
  const targetColorTokens = tokenize(target.color);
  const targetLocTokens = tokenize(target.location);

  const scored: SmartMatchResult[] = [];

  for (const cand of candidates) {
    if (cand.id === target.id || cand.type === target.type) continue;

    const reasons: string[] = [];
    let points = 0;

    if (cand.category === target.category) {
      points += 26;
      reasons.push(`Matching category: ${cand.category}`);
    }

    const nameSim = jaccardSimilarity(
      targetNameTokens,
      tokenize(`${cand.itemName} ${cand.identifyingFeatures}`)
    );
    if (nameSim > 0.1) {
      points += Math.round(nameSim * 28);
      reasons.push('Similar item name and physical descriptors');
    }

    const colorSim = jaccardSimilarity(targetColorTokens, tokenize(cand.color));
    if (colorSim > 0.1) {
      points += Math.round(colorSim * 18);
      reasons.push(`Overlapping colour profile (${cand.color})`);
    }

    const locSim = jaccardSimilarity(targetLocTokens, tokenize(cand.location));
    if (locSim > 0.1) {
      points += Math.round(locSim * 16);
      reasons.push(`Nearby approximate location (${cand.location})`);
    }

    const descSim = jaccardSimilarity(
      targetDescTokens,
      tokenize(`${cand.description} ${cand.identifyingFeatures}`)
    );
    if (descSim > 0.08) {
      points += Math.round(descSim * 14);
      reasons.push('Shared details across item descriptions');
    }

    const dayDiff = daysBetween(target.eventDate, cand.eventDate);
    if (dayDiff <= 3) {
      points += 10;
      reasons.push(`Dates within ${dayDiff} day(s) of each other`);
    } else if (dayDiff <= 7) {
      points += 5;
    }

    const pct = Math.min(92, Math.max(0, points));
    if (pct >= 28) {
      scored.push({
        candidateId: cand.id,
        matchPercentage: pct,
        confidenceLabel:
          pct >= 72 ? 'Strong Similarity' : pct >= 48 ? 'Possible Match' : 'Worth Reviewing',
        reasons: reasons.length > 0 ? reasons : ['Category and general attribute overlap'],
        explanation:
          'Demo Matching Mode heuristic comparison found overlapping category, colour, timeline, and location keywords. This is not live visual AI analysis and does not confirm ownership.',
        visualComparisonNote:
          'Demo mode compares text metadata only. Configure server-side Gemini API for multimodal image comparison.',
        cautionNote:
          'Similarity never confirms ownership. Always complete Private Ownership Verification before arranging recovery.',
        suggestedVerificationQuestions: [
          'What specific mark, scratch, or personal accessory is inside or attached to the item?',
          'Approximately what time of day and exact spot do you recall having it last?',
        ],
      });
    }
  }

  return scored.sort((a, b) => b.matchPercentage - a.matchPercentage);
}

/**
 * Clearly-labelled Demo Memory Clues fallback if user explicitly activates demo mode when server AI is unavailable.
 */
export function buildDemoMemoryClues(params: {
  itemName: string;
  lastSeenWhere: string;
  placesVisited: string;
  lastUsedWhen?: string;
  wasTravelling: string;
  activityAtTime: string;
}): MemoryCluesResult {
  const places = params.placesVisited
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const timeContext = params.lastUsedWhen?.trim()
    ? ` around ${params.lastUsedWhen.trim()}`
    : '';

  const probableLocations = [
    {
      place: params.lastSeenWhere,
      likelihood: 'High',
      why: `Your last confirmed memory of the ${params.itemName} was here${timeContext} while ${params.activityAtTime || 'handling your belongings'}.`,
      actionToTake: 'Call or visit the staff counter / security desk and ask specifically about items turned in around that time.',
    },
    ...(places.slice(0, 2).map((p) => ({
      place: p,
      likelihood: 'Medium',
      why: 'Items often slip out when transitioning pockets, seating, or bags at the very next stop.',
      actionToTake: 'Check reception, lost-and-found logbooks, and adjacent seating areas.',
    }))),
    ...(params.wasTravelling.trim()
      ? [
          {
            place: `Transit / Travel: ${params.wasTravelling.trim()}`,
            likelihood: 'Worth Checking',
            why: 'Commute vehicles, seat crevices, and boarding gates are the #1 transition point for misplaced belongings.',
            actionToTake: 'Contact the cab/ride-share driver or station lost-property office with your trip timestamp.',
          },
        ]
      : []),
  ];

  return {
    summary: `Demo Clue Map for "${params.itemName}": Focus first on ${params.lastSeenWhere}${timeContext} and immediate transition stops.`,
    probableLocations,
    retracingSteps: [
      `Re-check every secondary pocket, lining, and side sleeve of the bag or jacket you carried at ${params.lastSeenWhere}.`,
      params.lastUsedWhen?.trim()
        ? `Check payment receipts, messages, or photo timestamps near ${params.lastUsedWhen.trim()} to pin down your exact route.`
        : 'Review payment receipts, transit passes, or map timeline timestamps to narrow the exact 30-minute window.',
      'File a MineAgain Lost Report with clear visible details (while keeping one secret detail private for verification).',
    ],
    suggestedReportLocation: [params.lastSeenWhere, places[0]].filter(Boolean).join(' / '),
    suggestedReportNotes: `Last seen at ${params.lastSeenWhere}${timeContext}${params.activityAtTime ? ` while ${params.activityAtTime}` : ''}${params.wasTravelling ? `. Travel context: ${params.wasTravelling}` : ''}.`,
  };
}

/**
 * Clearly-labelled guided fallback for the AI Assistant when the user explicitly opts in
 * because server-side Gemini is unavailable.
 */
export function buildFallbackAssistantReply(userText: string): string {
  const lower = userText.toLowerCase();

  if (lower.includes('found') || lower.includes('wallet') || lower.includes('id card')) {
    return (
      '[Guided Fallback — Not Live AI]\n' +
      'When filing a Found Item report on MineAgain:\n' +
      '1. Share visible exterior traits (category, colour, approximate area, and a clear photo).\n' +
      '2. NEVER publish full names on IDs, card numbers, serial numbers, or private contents.\n' +
      '3. Add 1–3 Private Verification Questions in the Report Found form so only the true owner can verify details.'
    );
  }

  if (lower.includes('memory') || lower.includes('retrace') || lower.includes('commute') || lower.includes('remember')) {
    return (
      '[Guided Fallback — Not Live AI]\n' +
      'Open Memory Clues from the left sidebar to trace your last 5 checkpoints:\n' +
      '• Where you last saw the item & when you last used it\n' +
      '• Stops visited afterwards and transit legs\n' +
      '• What you were doing at that moment\n' +
      'Memory Clues will rank the best spots to check and pre-fill your Lost Report.'
    );
  }

  if (lower.includes('match') || lower.includes('search') || lower.includes('smartmatch')) {
    return (
      '[Guided Fallback — Not Live AI]\n' +
      'Open Discover Matches to search by keyword or category, then select any report and click "Run Gemini SmartMatch".\n' +
      'Match percentages show similarity across category, colours, features, dates, locations, and photos—never confirmed ownership. Always complete Private Ownership Verification before handover.'
    );
  }

  if (lower.includes('handover') || lower.includes('verify') || lower.includes('recover') || lower.includes('safe')) {
    return (
      '[Guided Fallback — Not Live AI]\n' +
      'Safe Recovery Steps on MineAgain:\n' +
      '1. Click "Request Recovery" on a matching item and answer the private verification prompts.\n' +
      '2. Track status in My Reports (Pending → Verification Pending → Approved → Recovered).\n' +
      '3. Once approved, meet at a well-lit public venue (metro info desk, campus security, or cafe counter) during daytime hours.'
    );
  }

  return (
    '[Guided Fallback — Not Live AI]\n' +
    'Here is how I can help you right now on MineAgain:\n' +
    '• Report Lost: Log item name, category, colour, approximate location, photo, and keep one secret mark private.\n' +
    '• Report Found: Post exterior details plus 1–3 private verification questions.\n' +
    '• Discover Matches: Search reports and run SmartMatch to compare Lost vs Found listings.\n' +
    '• Memory Clues: Retrace where and when you last had your item.'
  );
}
