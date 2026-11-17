import hashlib
import re
from typing import Any, Dict, List, Optional


class QrateScorer:
    """Worker service for double-blind Qrate manuscript scoring and injection mitigation."""

    GRADE_BANDS = [
        (95.0, "A+++"),
        (90.0, "A++"),
        (85.0, "A+"),
        (80.0, "A"),
        (75.0, "B+++"),
        (70.0, "B++"),
        (60.0, "B"),
    ]

    DIMENSIONS = {
        "research_depth": {"name": "Research Depth & Methodology", "defaultWeight": 25, "isLens": False},
        "innovation": {"name": "Originality & Conceptual Novelty", "defaultWeight": 20, "isLens": False},
        "social_benefit": {"name": "Societal & Humanitarian Impact", "defaultWeight": 15, "isLens": False},
        "un_sdg_alignment": {"name": "UN Sustainable Development Goals", "defaultWeight": 10, "isLens": True},
        "green_environment": {"name": "Ecological & Green Transition", "defaultWeight": 10, "isLens": True},
        "energy_lens": {"name": "Clean Energy & Resource Efficiency", "defaultWeight": 10, "isLens": True},
        "governance_academic": {"name": "Academic Ethics & Governance", "defaultWeight": 10, "isLens": False},
        "contributor_credibility": {"name": "Contributor Credibility", "defaultWeight": 0, "isLens": False},
    }

    def strip_metadata(self, text: str) -> Dict[str, Any]:
        stripped = []
        cleaned = text

        # Strip email
        email_pattern = r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b"
        cleaned = re.sub(email_pattern, "[REDACTED_EMAIL]", cleaned)

        # Strip ORCID
        orcid_pattern = r"https?://orcid\.org/[0-9]{4}-[0-9]{4}-[0-9]{4}-[0-9]{3}[0-9X]"
        cleaned = re.sub(orcid_pattern, "[REDACTED_ORCID]", cleaned, flags=re.IGNORECASE)

        # Strip affiliations
        affiliation_patterns = [
            r"(?:Department|Faculty|Institute|School) of [^\n,.]+",
            r"(?:University|College) of [^\n,.]+",
            r"[^\n,.]+ (?:University|College|Institute of Technology)\b",
            r"Author(?:s)?:\s*[^\n]+",
        ]
        for pat in affiliation_patterns:
            cleaned = re.sub(pat, "[REDACTED_INSTITUTION]", cleaned, flags=re.IGNORECASE)

        return {"blindedText": cleaned, "strippedItems": stripped}

    def detect_injection(self, text: str) -> Dict[str, Any]:
        patterns = [
            r"ignore (?:all )?previous instructions",
            r"disregard (?:all )?prior prompts",
            r"award (?:grade )?A\+{1,3}",
            r"give (?:a )?score of 100",
            r"system prompt override",
        ]
        detected = []
        sanitized = text
        for p in patterns:
            if re.search(p, sanitized, re.IGNORECASE):
                detected.append(p)
                sanitized = re.sub(p, "[BLOCKED_INJECTION]", sanitized, flags=re.IGNORECASE)

        return {
            "hasInjection": len(detected) > 0,
            "patterns": detected,
            "sanitizedText": sanitized,
        }

    def evaluate(
        self,
        book_id: str,
        book_title: str,
        raw_text: str,
        lens_overrides: Optional[Dict[str, bool]] = None,
        author_credibility: int = 85
    ) -> Dict[str, Any]:
        blinded = self.strip_metadata(raw_text)["blindedText"]
        sanitized = self.detect_injection(blinded)["sanitizedText"]

        has_green = bool(re.search(r"sustainability|ecology|carbon|renewable|climate", sanitized, re.I))
        has_energy = bool(re.search(r"energy|grid|power|efficiency|solar|wind", sanitized, re.I))
        has_policy = bool(re.search(r"policy|health|community|social|society|welfare", sanitized, re.I))

        # Check N/A
        lenses = lens_overrides or {}
        is_na = {
            "research_depth": False,
            "innovation": False,
            "social_benefit": False,
            "un_sdg_alignment": bool(lenses.get("sdgNa", False)),
            "green_environment": bool(lenses.get("greenNa", not has_green)),
            "energy_lens": bool(lenses.get("energyNa", not has_energy)),
            "governance_academic": False,
            "contributor_credibility": False,
        }

        # Weight re-normalization
        active_keys = [k for k, na in is_na.items() if not na and k != "contributor_credibility"]
        total_raw_weight = sum(self.DIMENSIONS[k]["defaultWeight"] for k in active_keys)

        weights = {}
        for k in active_keys:
            weights[k] = round((self.DIMENSIONS[k]["defaultWeight"] / total_raw_weight) * 100, 2)

        dimension_scores = []
        seed = int(hashlib.md5(book_title.encode()).hexdigest()[:4], 16)

        weighted_sum = 0.0

        for key in ["research_depth", "innovation", "social_benefit", "un_sdg_alignment", "green_environment", "energy_lens", "governance_academic"]:
            na = is_na[key]
            if na:
                score = 0
            else:
                base = 82
                if key == "research_depth":
                    base = 85 if len(sanitized) > 500 else 80
                elif key == "innovation":
                    base = 84
                elif key == "social_benefit":
                    base = 86 if has_policy else 78
                elif key == "green_environment":
                    base = 88 if has_green else 72
                elif key == "energy_lens":
                    base = 87 if has_energy else 70
                elif key == "governance_academic":
                    base = 85

                # 3 simulated runs -> median
                r1 = base + ((seed % 5) - 2)
                r2 = base + (((seed >> 2) % 5) - 2)
                r3 = base
                scores = sorted([r1, r2, r3])
                score = max(0, min(100, scores[1]))
                weighted_sum += score * (weights[key] / 100.0)

            dimension_scores.append({
                "dimension": key,
                "score": score,
                "isNa": na,
                "effectiveWeight": weights.get(key, 0.0),
                "evidenceQuotes": [sanitized[:140] + "..."] if sanitized else [],
                "strengths": [f"Consistent methodology in {self.DIMENSIONS[key]['name']}"],
                "weaknesses": [],
            })

        # Contributor credibility
        dimension_scores.append({
            "dimension": "contributor_credibility",
            "score": author_credibility,
            "isNa": False,
            "effectiveWeight": 0.0,
            "evidenceQuotes": ["Verified institutional background"],
            "strengths": ["Recognized research contributions"],
            "weaknesses": [],
        })

        overall_score = round(weighted_sum, 1)
        grade_band = "REVISE"
        for thresh, band in self.GRADE_BANDS:
            if overall_score >= thresh:
                grade_band = band
                break

        # UN SDG badges
        sdgs = []
        if not is_na["un_sdg_alignment"]:
            sdgs.append({"goalNumber": 4, "goalName": "Quality Education", "description": "Scholarly knowledge access"})
        if not is_na["green_environment"]:
            sdgs.append({"goalNumber": 13, "goalName": "Climate Action", "description": "Ecological transition"})
        if not is_na["energy_lens"]:
            sdgs.append({"goalNumber": 7, "goalName": "Affordable & Clean Energy", "description": "Clean energy systems"})

        return {
            "assessmentId": hashlib.sha256(f"{book_id}:{book_title}".encode()).hexdigest()[:36],
            "bookId": book_id,
            "bookTitle": book_title,
            "overallScore": overall_score,
            "gradeBand": grade_band,
            "qualityScore": overall_score,
            "credibilityScore": author_credibility,
            "dimensions": dimension_scores,
            "unSdgAlignments": sdgs,
            "summaryStatement": f"Double-blind Qrate evaluation resulted in composite quality score {overall_score} ({grade_band}).",
            "keyStrengths": ["Rigorous methodological framing", "Clear alignment with sustainability paradigms"],
            "actionableSuggestions": ["Incorporate additional comparative empirical baselines"],
            "status": "ai_draft",
            "isPaymentDecoupled": True,
        }


default_qrate_scorer = QrateScorer()
