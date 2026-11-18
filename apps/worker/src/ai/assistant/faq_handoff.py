import re
from typing import Optional, Dict, Any, Tuple

FAQS = [
    {
        "id": "faq-publishing",
        "patterns": [
            r"how\s+(can\s+i|to)\s+publish",
            r"submit\s+(a\s+)?(chapter|book|manuscript)",
            r"publishing\s+process",
            r"isbn",
            r"पुस्तक\s+(कैसे\s+)?प्रकाशित\s+कर",
            r"अध्याय\s+जमा\s+कर",
        ],
        "answer_en": "To publish on WAIMS, you can either submit a chapter to a curated thematic blank book or publish an independent monograph. All submissions undergo our Qrate v1 academic quality assessment and editorial review before receiving an ISBN, DOI, and global catalog distribution.",
        "answer_hi": "वाइम्स (WAIMS) पर प्रकाशन के लिए आप किसी क्यूरेटेड विषयगत पुस्तक में अध्याय जमा कर सकते हैं या अपनी स्वतंत्र पुस्तक प्रकाशित कर सकते हैं। सभी पांडुलिपियों का क्यूरेट (Qrate v1) गुणवत्ता परीक्षण और संपादकीय समीक्षा की जाती है जिसके बाद आईएसबीएन और डीओआई आवंटित होता है।",
    },
    {
        "id": "faq-royalties",
        "patterns": [
            r"author\s+royalt",
            r"royalties",
            r"royalty",
            r"how\s+much\s+do\s+authors\s+earn",
            r"payout\s+cycle",
            r"रॉयल्टी",
            r"लेखक\s+को\s+कितना\s+मिलेगा",
        ],
        "answer_en": "WAIMS pays authors up to 70% net royalties on digital ebook and read-along editions, with transparent print-on-demand margins. Royalties are calculated monthly and transferred directly to your registered bank account via automated payment runs.",
        "answer_hi": "वाइम्स डिजिटल ई-बुक और ऑडियो संस्करणों पर लेखकों को 70% तक शुद्ध रॉयल्टी प्रदान करता है। प्रिंट-ऑन-डिमांड प्रतियों पर भी पारदर्शी मार्जिन दिया जाता है। रॉयल्टी का हिसाब मासिक रूप से होता है और सीधे बैंक खाते में भुगतान किया जाता है।",
    },
    {
        "id": "faq-membership",
        "patterns": [
            r"membership.*(plans?|cost|pricing|price)",
            r"how\s+much\s+does.*membership",
            r"subscription.*(pricing|plans?|cost|price)",
            r"सदस्यता\s+(शुल्क|योजना)",
            r"सब्सक्रिप्शन\s+प्लान",
        ],
        "answer_en": "WAIMS reader memberships include: (1) Monthly Reader at INR 299 ($4.99 USD) with unlimited catalog reading and audio summaries; (2) Annual Scholar at INR 2,499 ($39.99 USD) with offline read-along, synchronized timings, and watermarked academic PDF downloads; and (3) Institutional Library access for universities.",
        "answer_hi": "वाइम्स पाठक सदस्यता योजनाएं: (1) मासिक पाठक योजना ₹299 ($4.99 USD) में असीमित पठन और ऑडियो सारांश के साथ; (2) वार्षिक स्कॉलर योजना ₹2,499 ($39.99 USD) में ऑफलाइन रीड-अलॉन्ग, सटीक ऑडियो टाइमिंग और वाटरमार्क पीडीएफ डाउनलोड के साथ; एवं (3) विश्वविद्यालयों के लिए संस्थागत योजना उपलब्ध है।",
    },
]

HANDOFF_RULES = [
    {
        "type": "consultation",
        "patterns": [
            r"(talk|speak)\s+(to|with)\s+(a\s+)?(human|consultant|advisor|expert|person)",
            r"book\s+(an\s+)?(appointment|meeting|consultation|call)",
            r"schedule\s+(a\s+)?call",
            r"सलाहकार\s+से\s+बात",
            r"मीटिंग\s+बुक\s+कर",
        ],
        "action_en": "Book a 1-on-1 Publishing Consultation",
        "action_hi": "प्रकाशन सलाहकार से 1-on-1 मीटिंग बुक करें",
        "url": "/schedule?type=consultation",
        "reason_en": "You requested to speak with a human publishing advisor.",
        "reason_hi": "आपने प्रकाशन सलाहकार से बात करने का अनुरोध किया है।",
    },
    {
        "type": "editorial_review",
        "patterns": [
            r"(request|need)\s+(an\s+)?editorial\s+review",
            r"speak\s+with\s+(the\s+)?editor",
            r"संपादक\s+से\s+बात",
            r"संपादकीय\s+समीक्षा",
        ],
        "action_en": "Request Senior Editorial Review Call",
        "action_hi": "वरिष्ठ संपादक के साथ समीक्षा सत्र बुक करें",
        "url": "/schedule?type=editorial_review",
        "reason_en": "You requested an in-depth editorial review session.",
        "reason_hi": "आपने संपादकीय समीक्षा सत्र का अनुरोध किया है।",
    },
]


def match_faq(query: str, language: str = "en") -> Tuple[bool, Optional[str]]:
    is_hindi = language == "hi" or bool(re.search(r"[\u0900-\u097F]", query))
    for faq in FAQS:
        for pat in faq["patterns"]:
            if re.search(pat, query, re.IGNORECASE):
                ans = faq["answer_hi"] if is_hindi else faq["answer_en"]
                return True, ans
    return False, None


def detect_handoff(query: str, language: str = "en") -> Optional[Dict[str, Any]]:
    is_hindi = language == "hi" or bool(re.search(r"[\u0900-\u097F]", query))
    for rule in HANDOFF_RULES:
        for pat in rule["patterns"]:
            if re.search(pat, query, re.IGNORECASE):
                return {
                    "needed": True,
                    "type": rule["type"],
                    "reason": rule["reason_hi"] if is_hindi else rule["reason_en"],
                    "action_label": rule["action_hi"] if is_hindi else rule["action_en"],
                    "booking_url": rule["url"],
                }
    return None

