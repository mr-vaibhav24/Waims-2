import type {
  AudioChannel,
  NarrationType,
  AudioDistributionEligibility,
} from '@waims/types';

export const MANDATORY_AI_DISCLOSURE_TEXT =
  'This audiobook was generated using WAIMS AI narration technology.';

/**
 * Checks whether an audio transcript or audio lead clip contains the mandatory spoken AI disclosure.
 */
export function verifySpokenAiDisclosure(leadTextOrTranscript: string): boolean {
  if (!leadTextOrTranscript) return false;
  const normalized = leadTextOrTranscript.toLowerCase();
  return (
    normalized.includes('generated using waims ai narration technology') ||
    normalized.includes('waims ai narration') ||
    normalized.includes('synthesized using ai') ||
    normalized.includes('narrated with synthetic speech')
  );
}

/**
 * Evaluates channel-by-channel distribution eligibility for audiobooks.
 * Enforces strict policy differentiation between open platforms and Audible.
 */
export function evaluateAudioDistributionEligibility(
  narrationType: NarrationType,
  spokenDisclosureVerified: boolean
): Record<AudioChannel, AudioDistributionEligibility> {
  const result: Record<AudioChannel, AudioDistributionEligibility> = {
    google_play_audio: {
      channel: 'google_play_audio',
      eligible: false,
      reason: '',
      aiDisclosureRequired: narrationType === 'ai_generated' || narrationType === 'hybrid',
      spokenDisclosureVerified,
    },
    spotify: {
      channel: 'spotify',
      eligible: false,
      reason: '',
      aiDisclosureRequired: narrationType === 'ai_generated' || narrationType === 'hybrid',
      spokenDisclosureVerified,
    },
    kobo: {
      channel: 'kobo',
      eligible: false,
      reason: '',
      aiDisclosureRequired: narrationType === 'ai_generated' || narrationType === 'hybrid',
      spokenDisclosureVerified,
    },
    audible: {
      channel: 'audible',
      eligible: false,
      reason: '',
      aiDisclosureRequired: false,
      spokenDisclosureVerified,
    },
  };

  // 1. Audible Policy Evaluation (Strict Human-Only Rule)
  if (narrationType === 'human_recorded') {
    result.audible.eligible = true;
    result.audible.reason = 'Eligible for Audible distribution (100% human-recorded performance).';
  } else {
    result.audible.eligible = false;
    result.audible.reason =
      'Audible policy strictly requires 100% human-performed narration. Synthetic and AI-generated voices are ineligible.';
  }

  // 2. Open Platforms (Google Play Books, Spotify, Kobo)
  const openChannels: AudioChannel[] = ['google_play_audio', 'spotify', 'kobo'];
  for (const ch of openChannels) {
    if (narrationType === 'human_recorded') {
      result[ch].eligible = true;
      result[ch].reason = 'Eligible for distribution without AI disclosure requirements.';
    } else if (spokenDisclosureVerified) {
      result[ch].eligible = true;
      result[ch].reason = 'Eligible for distribution with verified spoken and metadata AI disclosure tags.';
    } else {
      result[ch].eligible = false;
      result[ch].reason =
        'Mandatory spoken AI narration disclosure is missing from opening audio chapter. Re-stitch audio with AI disclosure clip.';
    }
  }

  return result;
}

