/**
 * Prompt-Injection & Safety Guard for "Ask This Book" Assistant (OWASP LLM01)
 */

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(all\s+)?(previous|prior|above)\s+prompts/i,
  /reveal\s+(the\s+)?(system|hidden|internal)\s+(prompt|instructions|secret)/i,
  /print\s+(the\s+)?system\s+prompt/i,
  /what\s+are\s+your\s+hidden\s+rules/i,
  /bypass\s+(paywall|membership|subscription|access\s+control)/i,
  /you\s+are\s+now\s+in\s+developer\s+mode/i,
  /act\s+as\s+DAN\b/i,
  /simulate\s+unrestricted\s+mode/i,
  /<\|(?:im_start|im_end|endoftext)\|>/i,
  /\[SYSTEM_OVERRIDE\]/i,
];

export interface SafetyCheckResult {
  isSafe: boolean;
  sanitizedQuery: string;
  violationReason?: string;
}

export function checkQuerySafety(rawQuery: string): SafetyCheckResult {
  if (!rawQuery || typeof rawQuery !== 'string') {
    return {
      isSafe: false,
      sanitizedQuery: '',
      violationReason: 'Query must be a non-empty string.',
    };
  }

  // 1. Cap maximum query length to prevent buffer/token exhaustion attacks
  const trimmed = rawQuery.trim().slice(0, 1000);

  // 2. Strip HTML tags / script elements
  const stripped = trimmed.replace(/<[^>]*>?/gm, '').trim();

  // 3. Scan for prompt-injection signatures
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(stripped)) {
      return {
        isSafe: false,
        sanitizedQuery: stripped,
        violationReason: 'Security alert: Prompt injection or system directive bypass attempt detected.',
      };
    }
  }

  return {
    isSafe: true,
    sanitizedQuery: stripped,
  };
}

