import type {
  AskThisBookRequest,
  AskThisBookResponse,
} from '@waims/types';
import { RagHybridRetriever } from '../rag/retriever';
import { checkQuerySafety } from './safety_guard';
import { matchFaq } from './faq_engine';
import { detectHandoff } from './handoff_engine';

const STOPWORDS_SET = new Set([
  'the', 'was', 'were', 'what', 'when', 'where', 'which', 'who', 'how', 'why', 'and', 'for', 'with', 'from',
  'that', 'this', 'there', 'they', 'their', 'them', 'then', 'than', 'into', 'over', 'some', 'such', 'does',
  'did', 'doing', 'have', 'has', 'had', 'been', 'being', 'about', 'more', 'most', 'year', 'years', 'time',
  'exact', 'tell', 'give', 'make', 'made', 'know', 'like', 'also', 'under', 'down', 'between', 'through'
]);

export class AskThisBookEngine {
  constructor(private retriever: RagHybridRetriever) {}

  public async ask(request: AskThisBookRequest): Promise<AskThisBookResponse> {
    const startTime = Date.now();
    const {
      query = '',
      bookId,
      language = 'auto',
      isMember = false,
    } = request;

    const isHindi = language === 'hi' || (language === 'auto' && /[\u0900-\u097F]/.test(query));
    const langCode = isHindi ? 'hi' : 'en';

    // 1. Safety Guardrail & Prompt-Injection Defense (OWASP LLM01)
    const safety = checkQuerySafety(query);
    if (!safety.isSafe) {
      return {
        answer: isHindi
          ? 'सुरक्षा चेतावनी: यह प्रश्न हमारे सुरक्षा नियमों का उल्लंघन करता है। कृपया पुस्तकों अथवा अकादमिक विषयों से संबंधित प्रश्न पूछें।'
          : 'Security Warning: This query violates system safety guardrails. Please ask factual questions related to published books and academic content.',
        citations: [],
        citationsFormatted: [],
        isFaq: false,
        refusedToInvent: true,
        processingTimeMs: Date.now() - startTime,
        isMember,
      };
    }

    const cleanQuery = safety.sanitizedQuery;

    // 2. Audio summary intent check (checked before general FAQ to prioritize playback)
    if (/(?:audio|listen|play)\s+summary/i.test(cleanQuery) || /ऑडियो\s+सारांश/i.test(cleanQuery)) {
      const summaryUrl = `/api/audio/books/${bookId || 'default'}/summary`;
      return {
        answer: isHindi
          ? 'इस पुस्तक का 3 मिनट का संक्षिप्त कार्यकारी ऑडियो सारांश तैयार है। आप नीचे दिए गए प्लेयर से सुन सकते हैं:'
          : 'The 3-minute executive audio summary for this title is ready. You can listen using the player below:',
        citations: [],
        citationsFormatted: [],
        audioSummaryUrl: summaryUrl,
        isFaq: false,
        refusedToInvent: false,
        processingTimeMs: Date.now() - startTime,
        isMember,
      };
    }

    // 3. Check for human consultation / booking handoff
    const handoff = detectHandoff(cleanQuery, langCode);
    if (handoff) {
      return {
        answer: isHindi
          ? `${handoff.reason}\n\nआप नीचे दिए गए लिंक पर क्लिक करके हमारे सलाहकार अथवा संपादक के साथ सीधा सत्र बुक कर सकते हैं:`
          : `${handoff.reason}\n\nYou can book a direct session with our publishing advisor or editorial team using the link below:`,
        citations: [],
        citationsFormatted: [],
        handoff,
        isFaq: false,
        refusedToInvent: false,
        processingTimeMs: Date.now() - startTime,
        isMember,
      };
    }

    // 4. Check for official WAIMS Platform FAQ match
    const faqResult = matchFaq(cleanQuery, langCode);
    if (faqResult.isMatch && faqResult.answer) {
      return {
        answer: faqResult.answer,
        citations: [],
        citationsFormatted: ['WAIMS Platform Official Knowledgebase'],
        isFaq: true,
        refusedToInvent: false,
        processingTimeMs: Date.now() - startTime,
        isMember,
      };
    }

    // 5. RAG Retrieval via RagHybridRetriever (P7-T01)
    const ragResponse = this.retriever.retrieve({
      query: cleanQuery,
      bookIds: bookId ? [bookId] : undefined,
      isMember,
      limit: 3,
      minScore: 0.008,
    });

    const citations = ragResponse.citations;

    // 6. Refusal to invent facts when context is missing (Faithfulness Guard)
    const significantQueryTerms = cleanQuery
      .toLowerCase()
      .split(/\s+/)
      .map(w => w.replace(/[^a-z0-9\u0900-\u097F]/g, ''))
      .filter(w => w.length > 2 && !STOPWORDS_SET.has(w));

    const topCitation = citations[0];
    let hasGroundedMatch = false;

    if (topCitation && significantQueryTerms.length > 0) {
      const combinedText = `${topCitation.bookTitle} ${topCitation.chapterTitle || ''} ${topCitation.snippet}`.toLowerCase();
      const matchCount = significantQueryTerms.filter(term => combinedText.includes(term)).length;
      const matchRatio = matchCount / significantQueryTerms.length;

      // Grounded if at least 2 substantive terms match AND ratio >= 0.4
      if (matchCount >= 2 && matchRatio >= 0.4) {
        hasGroundedMatch = true;
      }
    }

    if (!hasGroundedMatch || citations.length === 0) {
      return {
        answer: isHindi
          ? 'मुझे प्रकाशित पुस्तकों में इस प्रश्न का सटीक उत्तर देने के लिए पर्याप्त जानकारी नहीं मिली। मैं तथ्यों का आविष्कार नहीं कर सकता। क्या आप किसी पुस्तक विशेषज्ञ या संपादक से संपर्क करना चाहेंगे?'
          : 'I do not have sufficient information in the published catalog to answer this question accurately. I cannot invent facts. Would you like to consult an editorial advisor or explore our catalog?',
        citations: [],
        citationsFormatted: [],
        handoff: {
          needed: true,
          type: 'unresolved_question',
          actionLabel: isHindi ? 'संपादक से परामर्श करें' : 'Consult Editorial Advisory',
          bookingUrl: '/schedule?type=consultation',
        },
        isFaq: false,
        refusedToInvent: true,
        processingTimeMs: Date.now() - startTime,
        isMember,
      };
    }

    // 7. Answer synthesis citing retrieved passages
    const formattedCitations: string[] = citations.map((c, i) => {
      const chPart = c.chapterTitle ? `, ${c.chapterTitle}` : '';
      const pPart = c.pageNumber ? ` (Page ${c.pageNumber})` : '';
      return `[${i + 1}] "${c.bookTitle}" by ${c.authorName}${chPart}${pPart}`;
    });

    let answerText = '';
    if (isHindi) {
      answerText = `${topCitation.snippet}\n\nसंदर्भ:\n${formattedCitations.join('\n')}`;
    } else {
      answerText = `${topCitation.snippet}\n\nReferences:\n${formattedCitations.join('\n')}`;
    }

    return {
      answer: answerText,
      citations,
      citationsFormatted: formattedCitations,
      isFaq: false,
      refusedToInvent: false,
      processingTimeMs: Date.now() - startTime,
      isMember,
    };
  }
}
