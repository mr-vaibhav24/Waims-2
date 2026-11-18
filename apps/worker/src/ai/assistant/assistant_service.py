import time
import base64
from typing import Dict, Any, Optional, List
from .safety import check_query_safety
from .faq_handoff import match_faq, detect_handoff
from .stt import WhisperSTTAdapter
from ..rag.retriever import RagHybridRetriever
from ..tts import IndicParlerTTSAdapter, TTSRequest


class AskThisBookService:
    def __init__(self, retriever: RagHybridRetriever):
        self.retriever = retriever
        self.stt = WhisperSTTAdapter()
        self.tts = IndicParlerTTSAdapter()

    async def ask(
        self,
        query: Optional[str] = None,
        audio_base64: Optional[str] = None,
        audio_format: str = "wav",
        book_id: Optional[str] = None,
        language: str = "auto",
        is_member: bool = False,
        include_voice_output: bool = False,
    ) -> Dict[str, Any]:
        start_time = time.time()
        transcription = None

        # 1. Voice In: Speech to Text (if audio is provided)
        if audio_base64:
            stt_result = self.stt.transcribe_base64(audio_base64, audio_format, language)
            query = stt_result.get("text", "")
            transcription = query
            if language == "auto" and stt_result.get("language"):
                language = stt_result["language"]

        if not query:
            return {
                "answer": "No query or audio provided.",
                "citations": [],
                "citations_formatted": [],
                "refused_to_invent": True,
                "is_faq": False,
                "processing_time_ms": round((time.time() - start_time) * 1000, 2),
                "is_member": is_member,
            }

        is_hindi = language == "hi" or bool(__import__("re").search(r"[\u0900-\u097F]", query))
        lang_code = "hi" if is_hindi else "en"

        # 2. Safety Guardrail & Prompt-Injection Defense (OWASP LLM01)
        is_safe, sanitized_query, violation_reason = check_query_safety(query)
        if not is_safe:
            return {
                "answer": (
                    "सुरक्षा चेतावनी: यह प्रश्न हमारे सुरक्षा नियमों का उल्लंघन करता है।"
                    if is_hindi
                    else "Security Warning: This query violates system safety guardrails."
                ),
                "citations": [],
                "citations_formatted": [],
                "transcription": transcription,
                "refused_to_invent": True,
                "is_faq": False,
                "processing_time_ms": round((time.time() - start_time) * 1000, 2),
                "is_member": is_member,
            }

        # 3. Audio summary check (checked before general FAQ to prioritize playback)
        if __import__("re").search(r"(?:audio|listen|play)\s+summary", sanitized_query, __import__("re").IGNORECASE):
            summary_url = f"/api/audio/books/{book_id or 'default'}/summary"
            return {
                "answer": (
                    "इस पुस्तक का 3 मिनट का संक्षिप्त कार्यकारी ऑडियो सारांश तैयार है:"
                    if is_hindi
                    else "The 3-minute executive audio summary for this title is ready:"
                ),
                "citations": [],
                "citations_formatted": [],
                "audio_summary_url": summary_url,
                "transcription": transcription,
                "is_faq": False,
                "refused_to_invent": False,
                "processing_time_ms": round((time.time() - start_time) * 1000, 2),
                "is_member": is_member,
            }

        # 4. Check for human consultation / booking handoff
        handoff = detect_handoff(sanitized_query, lang_code)
        if handoff:
            return {
                "answer": (
                    f"{handoff['reason']}\n\nआप नीचे दिए गए लिंक पर क्लिक करके हमारे सलाहकार के साथ सीधा सत्र बुक कर सकते हैं:"
                    if is_hindi
                    else f"{handoff['reason']}\n\nYou can book a direct session with our publishing advisor using the link below:"
                ),
                "citations": [],
                "citations_formatted": [],
                "transcription": transcription,
                "handoff": handoff,
                "refused_to_invent": False,
                "is_faq": False,
                "processing_time_ms": round((time.time() - start_time) * 1000, 2),
                "is_member": is_member,
            }

        # 5. Check for official WAIMS Platform FAQ match
        is_faq_match, faq_ans = match_faq(sanitized_query, lang_code)
        if is_faq_match and faq_ans:
            return {
                "answer": faq_ans,
                "citations": [],
                "citations_formatted": ["WAIMS Platform Official Knowledgebase"],
                "transcription": transcription,
                "is_faq": True,
                "refused_to_invent": False,
                "processing_time_ms": round((time.time() - start_time) * 1000, 2),
                "is_member": is_member,
            }

        # 6. RAG Retrieval via RagHybridRetriever
        rag_res = self.retriever.retrieve(
            query=sanitized_query,
            book_ids=[book_id] if book_id else None,
            is_member=is_member,
            limit=3,
            min_score=0.008,
        )

        citations = rag_res.get("citations", [])

        # 7. Refusal to invent facts if no grounded context found (Faithfulness Guard)
        stopwords = {
            "the", "was", "were", "what", "when", "where", "which", "who", "how", "why", "and", "for", "with", "from",
            "that", "this", "there", "they", "their", "them", "then", "than", "into", "over", "some", "such", "does",
            "did", "doing", "have", "has", "had", "been", "being", "about", "more", "most", "year", "years", "time",
            "exact", "tell", "give", "make", "made", "know", "like", "also", "under", "down", "between", "through",
            # Common Hindi stopwords
            "क्या", "हैं", "और", "नियम", "मुख्य", "होता", "होती", "होते"
        }
        raw_words = [__import__("re").sub(r"[^a-z0-9\u0900-\u097F]", "", w) for w in sanitized_query.lower().split()]
        significant_terms = [w for w in raw_words if len(w) > 2 and w not in stopwords]

        grounded_cit = None
        if citations and significant_terms:
            for cit in citations:
                combined_text = f"{cit.get('book_title', '')} {cit.get('chapter_title', '')} {cit.get('snippet', '')}".lower()
                match_count = sum(1 for term in significant_terms if term in combined_text)
                match_ratio = match_count / len(significant_terms)
                if match_count >= 2 and match_ratio >= 0.35:
                    grounded_cit = cit
                    # Move the grounded citation to the front
                    if cit != citations[0]:
                        citations.remove(cit)
                        citations.insert(0, cit)
                    break

        if not grounded_cit or not citations:
            return {
                "answer": (
                    "मुझे प्रकाशित पुस्तकों में इस प्रश्न का सटीक उत्तर देने के लिए पर्याप्त जानकारी नहीं मिली। मैं तथ्यों का आविष्कार नहीं कर सकता।"
                    if is_hindi
                    else "I do not have sufficient information in the published catalog to answer this question accurately. I cannot invent facts."
                ),
                "citations": [],
                "citations_formatted": [],
                "transcription": transcription,
                "handoff": {
                    "needed": True,
                    "type": "unresolved_question",
                    "action_label": "संपादक से संपर्क करें" if is_hindi else "Consult Editorial Advisory",
                    "booking_url": "/schedule?type=consultation",
                },
                "refused_to_invent": True,
                "is_faq": False,
                "processing_time_ms": round((time.time() - start_time) * 1000, 2),
                "is_member": is_member,
            }

        # 8. Synthesize cited answer
        top_citation = citations[0]
        formatted_cits = []
        for i, c in enumerate(citations):
            ch_str = f", {c.get('chapter_title')}" if c.get("chapter_title") else ""
            p_str = f" (Page {c.get('page_number')})" if c.get("page_number") else ""
            formatted_cits.append(f"[{i + 1}] \"{c.get('book_title')}\" by {c.get('author_name')}{ch_str}{p_str}")

        if is_hindi:
            answer_text = f"{top_citation.get('snippet')}\n\nसंदर्भ:\n" + "\n".join(formatted_cits)
        else:
            answer_text = f"{top_citation.get('snippet')}\n\nReferences:\n" + "\n".join(formatted_cits)

        # 9. Voice Out: TTS synthesis (if requested)
        audio_out_base64 = None
        if include_voice_output:
            tts_res = await self.tts.synthesize(
                TTSRequest(
                    text=top_citation.get("snippet", answer_text)[:250],
                    language=lang_code,
                    voice_gender="female",
                )
            )
            audio_out_base64 = base64.b64encode(tts_res.audio_bytes).decode("utf-8")

        total_elapsed_ms = round((time.time() - start_time) * 1000, 2)

        return {
            "answer": answer_text,
            "citations": citations,
            "citations_formatted": formatted_cits,
            "transcription": transcription,
            "audio_base64": audio_out_base64,
            "is_faq": False,
            "refused_to_invent": False,
            "processing_time_ms": total_elapsed_ms,
            "is_member": is_member,
        }

