from typing import Dict, Any

MANDATORY_AI_DISCLOSURE_TEXT = "This audiobook was generated using WAIMS AI narration technology."


def verify_spoken_ai_disclosure(transcript_or_lead_text: str) -> bool:
    """Verifies that the audio lead contains the mandatory spoken AI disclosure."""
    if not transcript_or_lead_text:
        return False
    normalized = transcript_or_lead_text.lower()
    return (
        "generated using waims ai narration technology" in normalized
        or "waims ai narration" in normalized
        or "synthesized using ai" in normalized
        or "narrated with synthetic speech" in normalized
    )


def evaluate_audio_distribution_eligibility(
    narration_type: str,
    spoken_disclosure_verified: bool,
) -> Dict[str, Any]:
    """Evaluates channel eligibility for audio distribution."""
    open_channels = ["google_play_audio", "spotify", "kobo"]
    result = {}

    # Audible: strictly human only
    if narration_type == "human_recorded":
        result["audible"] = {
            "channel": "audible",
            "eligible": True,
            "reason": "Eligible for Audible distribution (100% human-recorded performance).",
            "ai_disclosure_required": False,
            "spoken_disclosure_verified": spoken_disclosure_verified,
        }
    else:
        result["audible"] = {
            "channel": "audible",
            "eligible": False,
            "reason": "Audible policy strictly requires 100% human-performed narration. Synthetic and AI-generated voices are ineligible.",
            "ai_disclosure_required": False,
            "spoken_disclosure_verified": spoken_disclosure_verified,
        }

    # Open platforms
    for ch in openChannels if (openChannels := open_channels) else []:
        if narration_type == "human_recorded":
            result[ch] = {
                "channel": ch,
                "eligible": True,
                "reason": "Eligible for distribution without AI disclosure requirements.",
                "ai_disclosure_required": False,
                "spoken_disclosure_verified": spoken_disclosure_verified,
            }
        elif spoken_disclosure_verified:
            result[ch] = {
                "channel": ch,
                "eligible": True,
                "reason": "Eligible for distribution with verified spoken and metadata AI disclosure tags.",
                "ai_disclosure_required": True,
                "spoken_disclosure_verified": True,
            }
        else:
            result[ch] = {
                "channel": ch,
                "eligible": False,
                "reason": "Mandatory spoken AI narration disclosure is missing from opening audio chapter.",
                "ai_disclosure_required": True,
                "spoken_disclosure_verified": False,
            }

    return result

