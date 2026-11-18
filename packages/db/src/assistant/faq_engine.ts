/**
 * WAIMS Platform FAQ Knowledge Engine
 * Fast deterministic intent matching for official platform questions.
 */

export interface FaqItem {
  id: string;
  category: string;
  keywords: string[];
  patterns: RegExp[];
  answerEn: string;
  answerHi: string;
}

export const WAIMS_FAQS: FaqItem[] = [
  {
    id: 'faq-publishing-process',
    category: 'Publishing',
    keywords: ['publish', 'submission', 'how to publish', 'submit chapter', 'publish book', 'प्रकाशन', 'पुस्तक कैसे प्रकाशित करें'],
    patterns: [
      /how\s+(can\s+i|to)\s+publish/i,
      /submit\s+(a\s+)?(chapter|book|manuscript)/i,
      /publishing\s+process/i,
      /पुस्तक\s+(कैसे\s+)?प्रकाशित\s+कर/i,
      /अध्याय\s+जमा\s+कर/i,
    ],
    answerEn: 'To publish on WAIMS, you can either submit a chapter to a curated thematic blank book or publish an independent monograph. All submissions undergo our Qrate v1 academic quality assessment and editorial review before receiving an ISBN, DOI, and global catalog distribution.',
    answerHi: 'वाइम्स (WAIMS) पर प्रकाशन के लिए आप किसी क्यूरेटेड विषयगत पुस्तक में अध्याय जमा कर सकते हैं या अपनी स्वतंत्र पुस्तक प्रकाशित कर सकते हैं। सभी पांडुलिपियों का क्यूरेट (Qrate v1) गुणवत्ता परीक्षण और संपादकीय समीक्षा की जाती है जिसके बाद आईएसबीएन (ISBN) और डीओआई (DOI) आवंटित होता है।',
  },
  {
    id: 'faq-royalties',
    category: 'Commerce',
    keywords: ['royalty', 'royalties', 'earnings', 'author payment', 'रॉयल्टी', 'कमाई'],
    patterns: [
      /author\s+royalt/i,
      /how\s+much\s+do\s+authors\s+earn/i,
      /payout\s+cycle/i,
      /रॉयल्टी/i,
      /लेखक\s+को\s+कितना\s+मिलेगा/i,
    ],
    answerEn: 'WAIMS pays authors up to 70% net royalties on digital ebook and read-along editions, with transparent print-on-demand margins. Royalties are calculated monthly and transferred directly to your registered bank account via automated payment runs.',
    answerHi: 'वाइम्स डिजिटल ई-बुक और ऑडियो संस्करणों पर लेखकों को 70% तक शुद्ध रॉयल्टी प्रदान करता है। प्रिंट-ऑन-डिमांड प्रतियों पर भी पारदर्शी मार्जिन दिया जाता है। रॉयल्टी का हिसाब मासिक रूप से होता है और सीधे बैंक खाते में भुगतान किया जाता है।',
  },
  {
    id: 'faq-membership',
    category: 'Membership',
    keywords: ['membership', 'pricing', 'subscription', 'monthly plan', 'annual plan', 'सब्सक्रिप्शन', 'सदस्यता'],
    patterns: [
      /membership\s+(plans?|cost|pricing)/i,
      /how\s+much\s+does\s+membership\s+cost/i,
      /subscription\s+pricing/i,
      /सदस्यता\s+(शुल्क|योजना)/i,
      /सब्सक्रिप्शन\s+प्लान/i,
    ],
    answerEn: 'WAIMS reader memberships include: (1) Monthly Reader at INR 299 ($4.99 USD) with unlimited catalog reading and audio summaries; (2) Annual Scholar at INR 2,499 ($39.99 USD) with offline read-along, synchronized timings, and watermarked academic PDF downloads; and (3) Institutional Library access for universities.',
    answerHi: 'वाइम्स पाठक सदस्यता योजनाएं: (1) मासिक पाठक योजना ₹299 ($4.99 USD) में असीमित पठन और ऑडियो सारांश के साथ; (2) वार्षिक स्कॉलर योजना ₹2,499 ($39.99 USD) में ऑफलाइन रीड-अलॉन्ग, सटीक ऑडियो टाइमिंग और वाटरमार्क पीडीएफ डाउनलोड के साथ; एवं (3) विश्वविद्यालयों के लिए संस्थागत योजना उपलब्ध है।',
  },
  {
    id: 'faq-audio-summary',
    category: 'Audio',
    keywords: ['audiobook', 'audio summary', 'read along', 'listen', 'ऑडियो', 'सुनना', 'सारांश'],
    patterns: [
      /(listen|play)\s+(to\s+)?(audio|summary|audiobook)/i,
      /how\s+does\s+(the\s+)?audio\s+pipeline\s+work/i,
      /audio\s+generation/i,
      /ऑडियो\s+कैसे\s+सुन/i,
      /ऑडियोबुक/i,
    ],
    answerEn: 'WAIMS generates high-fidelity bilingual audiobooks and 3-minute executive summaries in Hindi and English using our cascading neural TTS engine. The read-along feature highlights every sentence and word in real time with acoustic energy forced alignment.',
    answerHi: 'वाइम्स हमारे न्यूरल टीटीएस इंजन द्वारा हिंदी और अंग्रेजी में उच्च गुणवत्ता वाली ऑडियोबुक और 3 मिनट के सारांश तैयार करता है। रीड-अलॉन्ग तकनीक के माध्यम से पुस्तक पढ़ते समय ऑडियो के साथ प्रत्येक शब्द स्क्रीन पर हाइलाइट होता है।',
  },
];

export function matchFaq(query: string, language: string = 'en'): { isMatch: boolean; faq?: FaqItem; answer?: string } {
  const isHindi = language === 'hi' || /[\u0900-\u097F]/.test(query);

  for (const faq of WAIMS_FAQS) {
    for (const pat of faq.patterns) {
      if (pat.test(query)) {
        return {
          isMatch: true,
          faq,
          answer: isHindi ? faq.answerHi : faq.answerEn,
        };
      }
    }
  }

  return { isMatch: false };
}

