from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

class QualityReport(BaseModel):
    quality_score: float
    passed: bool
    flagged_for_review: bool
    median_word_error_ms: Optional[float] = None
    issues: List[str] = Field(default_factory=list)
    recommendation: str

class AlignmentQualityAssessor:
    """
    Evaluates forced alignment accuracy, timing drift, and flagging thresholds.
    Acceptance criterion: Flag low-quality chapters (< 0.70 quality or > 120ms error)
    so they are not silently shipped.
    """

    QUALITY_THRESHOLD = 0.70
    MAX_MEDIAN_ERROR_MS = 120.0

    @classmethod
    def evaluate(
        cls,
        quality_score: float,
        issues: List[str] = None,
        reference_word_errors_ms: List[float] = None
    ) -> QualityReport:
        issues_list = list(issues or [])
        median_error = None

        if reference_word_errors_ms:
            sorted_errors = sorted(reference_word_errors_ms)
            mid = len(sorted_errors) // 2
            if len(sorted_errors) % 2 == 0:
                median_error = (sorted_errors[mid - 1] + sorted_errors[mid]) / 2.0
            else:
                median_error = sorted_errors[mid]

            if median_error > cls.MAX_MEDIAN_ERROR_MS:
                issues_list.append(
                    f"Median word-start error of {median_error:.1f}ms exceeds {cls.MAX_MEDIAN_ERROR_MS}ms limit"
                )

        passed = quality_score >= cls.QUALITY_THRESHOLD and (
            median_error is None or median_error <= cls.MAX_MEDIAN_ERROR_MS
        ) and len(issues_list) == 0

        flagged = not passed

        recommendation = (
            "Ready for read-along playback"
            if passed
            else "Flagged for re-alignment or manual editorial inspection before public release"
        )

        return QualityReport(
            quality_score=round(quality_score, 2),
            passed=passed,
            flagged_for_review=flagged,
            median_word_error_ms=round(median_error, 2) if median_error is not None else None,
            issues=issues_list,
            recommendation=recommendation
        )

