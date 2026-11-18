import type { AssistantHandoff, AssistantHandoffType } from '@waims/types';

interface HandoffRule {
  type: AssistantHandoffType;
  patterns: RegExp[];
  actionLabelEn: string;
  actionLabelHi: string;
  defaultPath: string;
  reasonEn: string;
  reasonHi: string;
}

const HANDOFF_RULES: HandoffRule[] = [
  {
    type: 'consultation',
    patterns: [
      /(talk|speak)\s+to\s+(a\s+)?(human|consultant|advisor|expert|person)/i,
      /book\s+(an\s+)?(appointment|meeting|consultation|call)/i,
      /schedule\s+(a\s+)?call/i,
      /सलाहकार\s+से\s+बात/i,
      /मीटिंग\s+बुक\s+कर/i,
    ],
    actionLabelEn: 'Book a 1-on-1 Publishing Consultation',
    actionLabelHi: 'प्रकाशन सलाहकार से 1-on-1 मीटिंग बुक करें',
    defaultPath: '/schedule?type=consultation',
    reasonEn: 'You requested to speak with a human publishing advisor.',
    reasonHi: 'आपने प्रकाशन सलाहकार से बात करने का अनुरोध किया है।',
  },
  {
    type: 'editorial_review',
    patterns: [
      /(request|need)\s+(an\s+)?editorial\s+review/i,
      /speak\s+with\s+(the\s+)?editor/i,
      /editorial\s+assistance/i,
      /संपादक\s+से\s+बात/i,
      /संपादकीय\s+समीक्षा/i,
    ],
    actionLabelEn: 'Request Senior Editorial Review Call',
    actionLabelHi: 'वरिष्ठ संपादक के साथ समीक्षा सत्र बुक करें',
    defaultPath: '/schedule?type=editorial_review',
    reasonEn: 'You requested an in-depth editorial review session.',
    reasonHi: 'आपने संपादकीय समीक्षा सत्र का अनुरोध किया है।',
  },
  {
    type: 'custom_publishing',
    patterns: [
      /custom\s+(book|monograph|anthology)\s+publishing/i,
      /institutional\s+publishing\s+contract/i,
      /bespoke\s+edition/i,
      /कस्टम\s+पुस्तक\s+प्रकाशन/i,
    ],
    actionLabelEn: 'Contact Institutional Publishing Team',
    actionLabelHi: 'संस्थागत प्रकाशन टीम से संपर्क करें',
    defaultPath: '/schedule?type=institutional',
    reasonEn: 'Custom book programs require institutional coordination.',
    reasonHi: 'कस्टम पुस्तक कार्यक्रमों के लिए संस्थागत समन्वय की आवश्यकता होती है।',
  },
];

export function detectHandoff(query: string, language: string = 'en'): AssistantHandoff | null {
  const isHindi = language === 'hi' || /[\u0900-\u097F]/.test(query);

  for (const rule of HANDOFF_RULES) {
    for (const pat of rule.patterns) {
      if (pat.test(query)) {
        return {
          needed: true,
          type: rule.type,
          reason: isHindi ? rule.reasonHi : rule.reasonEn,
          actionLabel: isHindi ? rule.actionLabelHi : rule.actionLabelEn,
          bookingUrl: rule.defaultPath,
        };
      }
    }
  }

  return null;
}

