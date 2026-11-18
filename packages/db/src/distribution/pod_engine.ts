import type {
  PodTrimSize,
  PodPaperType,
  PodSpineCalculation,
  PodValidationReport,
} from '@waims/types';

// Standard Trim Sizes in Millimeters
export const TRIM_DIMENSIONS_MM: Record<PodTrimSize, { width: number; height: number }> = {
  royal_octavo: { width: 156, height: 234 }, // Academic standard
  crown_quarto: { width: 189, height: 246 },
  demi_octavo: { width: 140, height: 216 },
  a5: { width: 148, height: 210 },
};

// Paper thickness in mm per single page (leaf thickness / 2)
export const PAPER_BULK_PER_PAGE_MM: Record<PodPaperType, number> = {
  cream_70gsm: 0.055,
  white_80gsm: 0.049,
  bond_100gsm: 0.062,
};

// Bleed standard for Indian POD printers (3.175mm = 0.125 inches)
export const POD_BLEED_MM = 3.175;

/**
 * Calculates exact POD spine width, full wrap cover dimensions, and safe zones.
 */
export function calculatePodSpine(
  pageCount: number,
  trimSize: PodTrimSize = 'royal_octavo',
  paperType: PodPaperType = 'cream_70gsm'
): PodSpineCalculation {
  if (pageCount < 24) {
    throw new Error('Minimum page count for perfect binding POD is 24 pages');
  }

  const trim = TRIM_DIMENSIONS_MM[trimSize];
  const leafThickness = PAPER_BULK_PER_PAGE_MM[paperType];
  const rawSpine = pageCount * leafThickness;
  const spineWidthMm = Math.round(rawSpine * 100) / 100;

  // Full wrap cover = Back Cover + Spine + Front Cover + (2 * Bleed)
  const fullCoverWidthMm = Math.round((trim.width + spineWidthMm + trim.width + 2 * POD_BLEED_MM) * 100) / 100;
  // Cover height = Trim Height + (2 * Bleed)
  const fullCoverHeightMm = Math.round((trim.height + 2 * POD_BLEED_MM) * 100) / 100;

  return {
    pageCount,
    paperType,
    trimSize,
    leafThicknessMm: leafThickness,
    spineWidthMm,
    trimWidthMm: trim.width,
    trimHeightMm: trim.height,
    bleedMm: POD_BLEED_MM,
    fullCoverWidthMm,
    fullCoverHeightMm,
  };
}

export interface PodValidationOptions {
  pageCount: number;
  trimSize?: PodTrimSize;
  paperType?: PodPaperType;
  interiorDpi?: number;
  coverDpi?: number;
  cmykColorSpace?: boolean;
}

/**
 * Validates interior and cover specifications against Indian POD partner requirements.
 */
export function validatePodSpecifications(
  options: PodValidationOptions
): PodValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  const trimSize = options.trimSize || 'royal_octavo';
  const paperType = options.paperType || 'cream_70gsm';
  const pageCount = options.pageCount;

  if (pageCount < 24) {
    errors.push(`Page count (${pageCount}) is below the minimum 24 pages required for perfect binding.`);
  }

  const pageCountEven = pageCount % 2 === 0;
  if (!pageCountEven) {
    warnings.push(`Page count (${pageCount}) is odd. A blank trailing end-sheet will be inserted automatically.`);
  }

  const interiorDpi = options.interiorDpi ?? 300;
  const interiorDpiOk = interiorDpi >= 300;
  if (!interiorDpiOk) {
    errors.push(`Interior PDF resolution (${interiorDpi} DPI) is below the mandatory 300 DPI threshold.`);
  }

  const coverDpi = options.coverDpi ?? 300;
  if (coverDpi < 300) {
    errors.push(`Cover art resolution (${coverDpi} DPI) is below the mandatory 300 DPI threshold.`);
  }

  const cmykColorOk = options.cmykColorSpace ?? true;
  if (!cmykColorOk) {
    warnings.push('Color space is RGB. Professional Indian POD printers require automated CMYK conversion to avoid tint shift.');
  }

  const spineCalc = calculatePodSpine(Math.max(24, pageCount), trimSize, paperType);

  if (spineCalc.spineWidthMm < 4.0) {
    warnings.push(`Spine width (${spineCalc.spineWidthMm} mm) is too narrow for legible spine text. Plain colored spine recommended.`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    spineCalc,
    interiorDpiOk,
    cmykColorOk,
    pageCountEven,
  };
}

