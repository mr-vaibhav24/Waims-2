import { describe, it, expect } from 'vitest';
import {
  calculatePodSpine,
  validatePodSpecifications,
  generateOnix3Xml,
  evaluateAudioDistributionEligibility,
  verifySpokenAiDisclosure,
  DistributionManager,
} from './index';
import type { OnixProduct } from '@waims/types';

describe('P7-T08 Multi-Channel Distribution Engine', () => {
  describe('P7-T08-S1: Print-On-Demand (POD) Spine & PDF Validator', () => {
    it('calculates spine width and full cover wrap dimensions accurately', () => {
      // 200 pages, Royal Octavo (156 x 234 mm), 70gsm cream (0.055 mm/page)
      const spine = calculatePodSpine(200, 'royal_octavo', 'cream_70gsm');
      expect(spine.pageCount).toBe(200);
      expect(spine.spineWidthMm).toBe(11); // 200 * 0.055 = 11.0 mm
      expect(spine.trimWidthMm).toBe(156);
      expect(spine.trimHeightMm).toBe(234);
      expect(spine.bleedMm).toBe(3.175);
      // fullCoverWidth = 156 + 11 + 156 + (2 * 3.175) = 329.35 mm
      expect(spine.fullCoverWidthMm).toBe(329.35);
      // fullCoverHeight = 234 + (2 * 3.175) = 240.35 mm
      expect(spine.fullCoverHeightMm).toBe(240.35);
    });

    it('throws error when page count is less than 24 pages for perfect binding', () => {
      expect(() => calculatePodSpine(16, 'royal_octavo')).toThrow(
        /Minimum page count for perfect binding POD is 24 pages/
      );
    });

    it('validates interior and cover resolutions against 300 DPI threshold', () => {
      const validReport = validatePodSpecifications({
        pageCount: 160,
        interiorDpi: 300,
        coverDpi: 350,
      });
      expect(validReport.isValid).toBe(true);
      expect(validReport.errors.length).toBe(0);

      const invalidReport = validatePodSpecifications({
        pageCount: 160,
        interiorDpi: 150, // Low resolution
        coverDpi: 300,
      });
      expect(invalidReport.isValid).toBe(false);
      expect(invalidReport.errors[0]).toMatch(/below the mandatory 300 DPI threshold/);
    });

    it('issues warnings for odd page count and narrow spine', () => {
      const oddReport = validatePodSpecifications({
        pageCount: 25, // Odd and narrow (< 4.0mm)
        interiorDpi: 300,
      });
      expect(oddReport.isValid).toBe(true);
      expect(oddReport.warnings.some((w) => w.includes('odd'))).toBe(true);
      expect(oddReport.warnings.some((w) => w.includes('too narrow'))).toBe(true);
    });
  });

  describe('P7-T08-S2: Ebook Distribution & ONIX 3.0 Metadata Generator', () => {
    const sampleProduct: OnixProduct = {
      recordReference: 'waims-vedic-astronomy-vol1',
      isbn13: '9781601420015',
      title: 'Foundations of Vedic Astronomy & Mathematics',
      subtitle: 'Surya Siddhanta & Aryabhata Commentary',
      contributors: [
        {
          sequence: 'first',
          role: 'author',
          name: 'Somayaji, K. S.',
          biography: 'Professor of Ancient Astronomy and Mathematical Sciences.',
        },
      ],
      publicationDate: '20260315',
      publisher: 'WAIMS Academic Press',
      subjectCodeBisac: 'SCI004000', // Science / Astronomy
      subjectCodeThema: 'PBD', // Astronomical & space sciences
      description: 'Comprehensive critical analysis of classical Indian astronomical calculations with modern astrophysics correlations.',
      priceInr: 899.0,
      priceUsd: 24.99,
      language: 'en',
      productForm: 'EA', // Digital eBook
    };

    it('generates valid ONIX Release 3.0 XML metadata', () => {
      const xml = generateOnix3Xml(sampleProduct, {
        senderName: 'WAIMS Distribution Engine',
        senderEmail: 'dist@waims.org',
      });

      expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(xml).toContain('<ONIXMessage release="3.0"');
      expect(xml).toContain('<SenderName>WAIMS Distribution Engine</SenderName>');
      expect(xml).toContain('<IDValue>9781601420015</IDValue>');
      expect(xml).toContain('<ProductForm>EA</ProductForm>');
      expect(xml).toContain('<TitleText>Foundations of Vedic Astronomy &amp; Mathematics</TitleText>');
      expect(xml).toContain('<PersonName>Somayaji, K. S.</PersonName>');
      expect(xml).toContain('<SubjectCode>SCI004000</SubjectCode>');
      expect(xml).toContain('<SubjectCode>PBD</SubjectCode>');
      expect(xml).toContain('<PriceAmount>899.00</PriceAmount>');
      expect(xml).toContain('<CurrencyCode>INR</CurrencyCode>');
      expect(xml).toContain('<PriceAmount>24.99</PriceAmount>');
      expect(xml).toContain('<CurrencyCode>USD</CurrencyCode>');
    });
  });

  describe('P7-T08-S3: Audio Distribution & AI Narration Disclosure Policy', () => {
    it('verifies presence of mandatory spoken AI disclosure in transcripts', () => {
      expect(
        verifySpokenAiDisclosure(
          'Welcome. This audiobook was generated using WAIMS AI narration technology with Indic Parler TTS.'
        )
      ).toBe(true);
      expect(
        verifySpokenAiDisclosure('Chapter 1. Foundations of ancient medicine.')
      ).toBe(false);
    });

    it('allows open platforms (Google Play, Spotify, Kobo) with verified AI disclosure', () => {
      const eligibility = evaluateAudioDistributionEligibility('ai_generated', true);
      expect(eligibility.google_play_audio.eligible).toBe(true);
      expect(eligibility.spotify.eligible).toBe(true);
      expect(eligibility.kobo.eligible).toBe(true);
      expect(eligibility.google_play_audio.aiDisclosureRequired).toBe(true);
    });

    it('strictly marks Audible as ineligible when narration is AI-generated', () => {
      const eligibility = evaluateAudioDistributionEligibility('ai_generated', true);
      expect(eligibility.audible.eligible).toBe(false);
      expect(eligibility.audible.reason).toContain('Audible policy strictly requires 100% human-performed narration');
    });

    it('permits Audible only for 100% human-recorded narrations', () => {
      const eligibility = evaluateAudioDistributionEligibility('human_recorded', false);
      expect(eligibility.audible.eligible).toBe(true);
      expect(eligibility.google_play_audio.eligible).toBe(true);
      expect(eligibility.google_play_audio.aiDisclosureRequired).toBe(false);
    });

    it('blocks open platforms when spoken AI disclosure is missing', () => {
      const eligibility = evaluateAudioDistributionEligibility('ai_generated', false);
      expect(eligibility.google_play_audio.eligible).toBe(false);
      expect(eligibility.spotify.eligible).toBe(false);
      expect(eligibility.kobo.eligible).toBe(false);
      expect(eligibility.google_play_audio.reason).toContain('Mandatory spoken AI narration disclosure is missing');
    });
  });

  describe('DistributionManager Multi-Channel State Machine', () => {
    it('tracks multi-channel distribution state across all 7 channels', async () => {
      const manager = new DistributionManager();
      const summary = manager.getSummary('test-book-01', 'Test Academic Monograph');
      expect(Object.keys(summary.channels).length).toBe(7);
      expect(summary.channels.pod_india.status).toBe('draft');

      // Dispatch to Google Play Books
      const dispatchRes = await manager.dispatchToChannel('test-book-01', 'google_play_books', {
        isbn: '9781601420015',
      });
      expect(dispatchRes.status).toBe('submitted');
      expect(dispatchRes.externalTrackingId).toBeDefined();

      // Dispatch AI audio to Audible -> must be blocked
      const audibleRes = await manager.dispatchToChannel('test-book-01', 'audible', {
        isbn: '9781601420015',
        narrationType: 'ai_generated',
      });
      expect(audibleRes.status).toBe('ineligible');
      expect(audibleRes.message).toContain('Audible distribution requires 100% human-recorded performance');
    });
  });
});

