import type { DealQuote, DealRecord } from '@waims/types';
import { SELLER_GST_CONFIG } from '../commerce/tax';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(amount: number, currency: string): string {
  return `${currency} ${amount.toFixed(2)}`;
}

/**
 * Generates an XSS-safe printable HTML quotation document suitable for browser PDF print
 * or downstream headless PDF rendering.
 */
export function renderPrintableQuoteHtml(deal: DealRecord, quote: DealQuote): string {
  const rows = quote.items
    .map(
      (item, idx) => `<tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(item.description)}</td>
        <td>${escapeHtml(item.sacCode)}</td>
        <td>${item.quantity}</td>
        <td>${escapeHtml(formatMoney(item.unitPrice, quote.currency))}</td>
        <td>${escapeHtml(formatMoney(item.discountAmount, quote.currency))}</td>
        <td>${escapeHtml(formatMoney(item.taxableAmount, quote.currency))}</td>
      </tr>`
    )
    .join('\n');

  const taxLines =
    quote.tax.taxType === 'intra_state'
      ? `<p>CGST (${(quote.tax.cgstRate * 100).toFixed(0)}%): ${escapeHtml(formatMoney(quote.tax.cgstAmount, quote.currency))}</p>
         <p>SGST (${(quote.tax.sgstRate * 100).toFixed(0)}%): ${escapeHtml(formatMoney(quote.tax.sgstAmount, quote.currency))}</p>`
      : quote.tax.taxType === 'inter_state'
        ? `<p>IGST (${(quote.tax.igstRate * 100).toFixed(0)}%): ${escapeHtml(formatMoney(quote.tax.igstAmount, quote.currency))}</p>`
        : `<p>Tax (${escapeHtml(quote.tax.taxType)}): ${escapeHtml(formatMoney(0, quote.currency))}</p>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Quotation ${escapeHtml(quote.quoteNumber)}</title>
</head>
<body>
  <header>
    <h1>${escapeHtml(SELLER_GST_CONFIG.tradeName)} — Service Quotation</h1>
    <p>${escapeHtml(SELLER_GST_CONFIG.legalName)} · GSTIN: ${escapeHtml(SELLER_GST_CONFIG.gstin)}</p>
    <p>Quote #: ${escapeHtml(quote.quoteNumber)} · Deal #: ${escapeHtml(deal.dealNumber)} · Version: ${quote.version}</p>
    <p>Valid Until: ${escapeHtml(quote.validUntil)}</p>
  </header>
  <section>
    <h2>Prepared For</h2>
    <p>${escapeHtml(deal.customerName)} (${escapeHtml(deal.customerEmail)})</p>
    ${deal.organizationName ? `<p>Organization: ${escapeHtml(deal.organizationName)}</p>` : ''}
    ${deal.buyerGstin ? `<p>Buyer GSTIN: ${escapeHtml(deal.buyerGstin)}</p>` : ''}
    <p>Service: ${escapeHtml(deal.title)} (${escapeHtml(deal.serviceType)})</p>
    <p>Place of Supply: ${escapeHtml(quote.tax.placeOfSupply)}</p>
  </section>
  <section>
    <h2>Line Items</h2>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Description</th>
          <th>SAC</th>
          <th>Qty</th>
          <th>Unit Price</th>
          <th>Discount</th>
          <th>Taxable</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </section>
  <section>
    <h2>Totals</h2>
    <p>Taxable Subtotal: ${escapeHtml(formatMoney(quote.tax.taxableAmount, quote.currency))}</p>
    ${taxLines}
    <p><strong>Grand Total: ${escapeHtml(formatMoney(quote.tax.totalInvoiceAmount, quote.currency))}</strong></p>
    ${quote.notes ? `<p>Notes: ${escapeHtml(quote.notes)}</p>` : ''}
  </section>
</body>
</html>`;
}
