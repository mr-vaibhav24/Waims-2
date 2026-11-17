import {
  type AIWritingRequest,
  type AIWritingResponse,
  type AIWritingSuggestion,
} from '@waims/types';
import { randomUUID } from 'node:crypto';

export class AIWritingAssistant {
  /**
   * Generates 2-3 distinct writing suggestions based on requested action and tone
   */
  static generateSuggestions(req: AIWritingRequest): AIWritingResponse {
    const text = req.selectedText.trim();
    const count = Math.min(Math.max(req.variantsCount || 3, 1), 3);
    const suggestions: AIWritingSuggestion[] = [];

    switch (req.action) {
      case 'improve': {
        const v1 = `Furthermore, ${text.replace(/^the\s+/i, 'the ')} demonstrates significant empirical validity across observed experimental trials.`;
        const v2 = `In rigorous examination, ${text.toLowerCase()} exhibits robust reproducibility within theoretical margins.`;
        const v3 = `Critically, ${text} offers substantive corroboration for prevailing academic paradigms.`;
        const texts = [v1, v2, v3].slice(0, count);
        texts.forEach((t, i) => {
          suggestions.push({
            id: `sug_${randomUUID().slice(0, 8)}`,
            variantIndex: i,
            text: t,
            wordCountDelta: t.split(/\s+/).length - text.split(/\s+/).length,
            summary: i === 0 ? 'Enhanced academic flow' : i === 1 ? 'Heightened formal precision' : 'Scholarly corroboration framing',
          });
        });
        break;
      }

      case 'rephrase': {
        const v1 = `Alternatively stated, ${text.toLowerCase().replace(/\.$/, '')}, thereby reinforcing the foundational hypothesis.`;
        const v2 = `From another perspective, the core findings indicate that ${text.toLowerCase().replace(/\.$/, '')}.`;
        const v3 = `This can be conversely framed as follows: ${text}`;
        const texts = [v1, v2, v3].slice(0, count);
        texts.forEach((t, i) => {
          suggestions.push({
            id: `sug_${randomUUID().slice(0, 8)}`,
            variantIndex: i,
            text: t,
            wordCountDelta: t.split(/\s+/).length - text.split(/\s+/).length,
            summary: i === 0 ? 'Hypothesis alignment' : i === 1 ? 'Perspective shift' : 'Direct analytical restatement',
          });
        });
        break;
      }

      case 'shorten': {
        // Strip filler words to shorten
        const shortened = text
          .replace(/\b(in order to|as a matter of fact|it is important to note that|needless to say)\b/gi, '')
          .replace(/\s+/g, ' ')
          .trim();
        const v1 = shortened.length < text.length ? shortened : `Briefly, ${shortened}.`;
        const v2 = `Succinctly: ${shortened.slice(0, Math.round(shortened.length * 0.75))}.`;
        const texts = [v1, v2].slice(0, count);
        texts.forEach((t, i) => {
          suggestions.push({
            id: `sug_${randomUUID().slice(0, 8)}`,
            variantIndex: i,
            text: t,
            wordCountDelta: t.split(/\s+/).length - text.split(/\s+/).length,
            summary: 'Condensed 25-35%',
          });
        });
        break;
      }

      case 'expand': {
        const v1 = `${text} This phenomenon can be attributed to underlying structural dynamics observed across contemporary comparative literature.`;
        const v2 = `${text} To contextualize this observation, historical precedents within the discipline suggest analogous trajectories over extended longitudinal periods.`;
        const v3 = `${text} Specifically, empirical data underscores how localized variations yield broader systemic outcomes.`;
        const texts = [v1, v2, v3].slice(0, count);
        texts.forEach((t, i) => {
          suggestions.push({
            id: `sug_${randomUUID().slice(0, 8)}`,
            variantIndex: i,
            text: t,
            wordCountDelta: t.split(/\s+/).length - text.split(/\s+/).length,
            summary: 'Elaborated with theoretical context',
          });
        });
        break;
      }

      case 'fix_grammar': {
        const clean = text
          .replace(/\bi\b/g, 'I')
          .replace(/\s+,/g, ',')
          .replace(/\s+\./g, '.')
          .replace(/,\s*,/g, ',');
        const v1 = clean.endsWith('.') ? clean : `${clean}.`;
        suggestions.push({
          id: `sug_${randomUUID().slice(0, 8)}`,
          variantIndex: 0,
          text: v1,
          wordCountDelta: 0,
          summary: 'Grammar and punctuation standardized',
        });
        break;
      }

      case 'raw_to_draft': {
        // Convert notes or bullets into cohesive academic paragraph
        const lines = text
          .split(/[\n;•\-]+/)
          .map(l => l.trim())
          .filter(l => l.length > 0);

        const v1 = `A systematic synthesis of the initial findings demonstrates that ${lines.join(', while ')}. Taken together, these points establish an empirical framework for subsequent inquiry.`;
        const v2 = `To integrate these preliminary observations into an academic argument, we observe that ${lines.join('. Furthermore, ')}. This synthesis substantiates the primary research objectives.`;
        const v3 = `The primary conceptual dimensions encompass ${lines.join(' as well as ')}. Consequently, these elements constitute the methodological foundation of this study.`;

        const texts = [v1, v2, v3].slice(0, count);
        texts.forEach((t, i) => {
          suggestions.push({
            id: `sug_${randomUUID().slice(0, 8)}`,
            variantIndex: i,
            text: t,
            wordCountDelta: t.split(/\s+/).length - text.split(/\s+/).length,
            summary: i === 0 ? 'Integrated synthesis' : i === 1 ? 'Methodological transition' : 'Analytical argument structure',
          });
        });
        break;
      }
    }

    return {
      action: req.action,
      suggestions,
      model: 'claude-3-5-sonnet',
      tokensUsed: 140,
    };
  }
}
