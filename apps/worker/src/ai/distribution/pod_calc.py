from typing import Dict, Any, List

TRIM_DIMENSIONS_MM = {
    "royal_octavo": {"width": 156, "height": 234},
    "crown_quarto": {"width": 189, "height": 246},
    "demi_octavo": {"width": 140, "height": 216},
    "a5": {"width": 148, "height": 210},
}

PAPER_BULK_PER_PAGE_MM = {
    "cream_70gsm": 0.055,
    "white_80gsm": 0.049,
    "bond_100gsm": 0.062,
}

POD_BLEED_MM = 3.175


def calculate_pod_spine(
    page_count: int,
    trim_size: str = "royal_octavo",
    paper_type: str = "cream_70gsm",
) -> Dict[str, Any]:
    """Calculates POD spine width and full wrap cover dimensions."""
    if page_count < 24:
        raise ValueError("Minimum page count for perfect binding POD is 24 pages")

    trim = TRIM_DIMENSIONS_MM.get(trim_size, TRIM_DIMENSIONS_MM["royal_octavo"])
    leaf_thickness = PAPER_BULK_PER_PAGE_MM.get(paper_type, 0.055)
    spine_width = round(page_count * leaf_thickness, 2)

    full_cover_width = round(trim["width"] + spine_width + trim["width"] + (2 * POD_BLEED_MM), 2)
    full_cover_height = round(trim["height"] + (2 * POD_BLEED_MM), 2)

    return {
        "page_count": page_count,
        "paper_type": paper_type,
        "trim_size": trim_size,
        "leaf_thickness_mm": leaf_thickness,
        "spine_width_mm": spine_width,
        "trim_width_mm": trim["width"],
        "trim_height_mm": trim["height"],
        "bleed_mm": POD_BLEED_MM,
        "full_cover_width_mm": full_cover_width,
        "full_cover_height_mm": full_cover_height,
    }


def validate_pod_specifications(
    page_count: int,
    trim_size: str = "royal_octavo",
    paper_type: str = "cream_70gsm",
    interior_dpi: int = 300,
    cover_dpi: int = 300,
    cmyk_color_space: bool = True,
) -> Dict[str, Any]:
    """Validates print-ready specifications for Indian POD printers."""
    errors: List[str] = []
    warnings: List[str] = []

    if page_count < 24:
        errors.append(f"Page count ({page_count}) is below the minimum 24 pages required for perfect binding.")

    page_count_even = page_count % 2 == 0
    if not page_count_even:
        warnings.append(f"Page count ({page_count}) is odd. Blank end-sheet will be inserted automatically.")

    interior_dpi_ok = interior_dpi >= 300
    if not interior_dpi_ok:
        errors.append(f"Interior PDF resolution ({interior_dpi} DPI) is below the mandatory 300 DPI threshold.")

    if cover_dpi < 300:
        errors.append(f"Cover art resolution ({cover_dpi} DPI) is below the mandatory 300 DPI threshold.")

    if not cmyk_color_space:
        warnings.append("Color space is RGB. Professional Indian POD printers require automated CMYK conversion.")

    spine_calc = calculate_pod_spine(max(24, page_count), trim_size, paper_type)

    if spine_calc["spine_width_mm"] < 4.0:
        warnings.append(f"Spine width ({spine_calc['spine_width_mm']} mm) is too narrow for legible spine text.")

    return {
        "is_valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        "spine_calc": spine_calc,
        "interior_dpi_ok": interior_dpi_ok,
        "cmyk_color_ok": cmyk_color_space,
        "page_count_even": page_count_even,
    }

