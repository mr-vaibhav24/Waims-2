import { WatermarkSettings } from '@waims/types';

export class WatermarkingEngine {
  /**
   * Formats a complete watermark text from options.
   */
  public static formatText(settings?: WatermarkSettings): string {
    if (!settings) return 'WAIMS Academic Edition';

    const parts: string[] = [];
    if (settings.text) {
      parts.push(settings.text);
    }
    if (settings.memberEmail) {
      parts.push(`Licensed to ${settings.memberEmail}`);
    } else if (settings.memberId) {
      parts.push(`Member ID: ${settings.memberId}`);
    }
    if (settings.orderId) {
      parts.push(`Order #${settings.orderId}`);
    }
    if (settings.timestamp) {
      parts.push(settings.timestamp);
    }

    return parts.length > 0 ? parts.join(' · ') : 'WAIMS Academic Edition';
  }

  /**
   * Generates CSS stylesheet rules for HTML and EPUB watermarking.
   */
  public static generateCss(settings?: WatermarkSettings): string {
    if (!settings || !settings.enabled) return '';

    const opacity = settings.opacity ?? 0.15;
    const color = settings.color ?? '#666666';

    let css = `
/* Anti-Piracy Member Watermarking (P2-T12-S4) */
`;

    if (settings.layout === 'diagonal' || settings.layout === 'both') {
      css += `
.waims-watermark-diagonal {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%) rotate(-35deg);
  font-family: system-ui, -apple-system, sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: ${color};
  opacity: ${opacity};
  pointer-events: none;
  z-index: 9999;
  white-space: nowrap;
  user-select: none;
}
`;
    }

    if (settings.layout === 'footer' || settings.layout === 'both') {
      css += `
.waims-watermark-footer {
  text-align: center;
  font-family: system-ui, -apple-system, sans-serif;
  font-size: 10px;
  color: ${color};
  opacity: ${Math.min(1.0, opacity * 2.5)};
  margin-top: 2rem;
  padding-top: 0.5rem;
  border-top: 1px dashed #cccccc;
  user-select: none;
}
`;
    }

    return css;
  }

  /**
   * Generates HTML markup representing the watermark elements.
   */
  public static generateHtmlElements(settings?: WatermarkSettings): string {
    if (!settings || !settings.enabled) return '';

    const text = this.formatText(settings);
    const elements: string[] = [];

    if (settings.layout === 'diagonal' || settings.layout === 'both') {
      elements.push(`<div class="waims-watermark-diagonal" aria-hidden="true">${escapeHtml(text)}</div>`);
    }

    if (settings.layout === 'footer' || settings.layout === 'both') {
      elements.push(`<div class="waims-watermark-footer" aria-hidden="true">${escapeHtml(text)}</div>`);
    }

    return elements.join('\n');
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
