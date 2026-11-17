import { createHash } from 'node:crypto';
import type { GstTaxInvoice, Currency } from '@waims/types';
import { calculateGstBreakdown, SELLER_GST_CONFIG, INDIAN_STATES } from './tax';

export interface CreateInvoiceItem {
  description: string;
  sacCode?: string;
  quantity?: number;
  unitPrice: number;
  discountAmount?: number;
}

export interface CreateInvoiceParams {
  buyer: {
    name: string;
    email: string;
    phone?: string;
    gstin?: string;
    address: string;
    stateCode?: string;
    countryCode?: string;
  };
  items: CreateInvoiceItem[];
  currency?: Currency;
  paymentDetails: {
    orderId: string;
    paymentId: string;
    paymentProvider: string;
    paidAt?: string;
  };
  invoiceDate?: Date;
  sequenceNumber?: number; // consecutive sequence for the FY
}

export class GstInvoiceGenerator {
  private static sequenceCounter = 1;

  /**
   * Derives Indian Financial Year string (e.g. "2026-27").
   */
  public static getFinancialYear(date: Date = new Date()): string {
    const year = date.getFullYear();
    const month = date.getMonth(); // 0-indexed: 3 = April
    if (month >= 3) {
      const nextYearTwoDigits = String((year + 1) % 100).padStart(2, '0');
      return `${year}-${nextYearTwoDigits}`;
    } else {
      const currentYearTwoDigits = String(year % 100).padStart(2, '0');
      return `${year - 1}-${currentYearTwoDigits}`;
    }
  }

  /**
   * Generates a consecutive invoice number (e.g. "WAIMS/2026-27/0001").
   */
  public static formatInvoiceNumber(seq: number, date: Date = new Date()): string {
    const fy = this.getFinancialYear(date);
    const padded = String(seq).padStart(4, '0');
    return `WAIMS/${fy}/${padded}`;
  }

  /**
   * Creates a fully compliant GST Tax Invoice.
   */
  public static createInvoice(params: CreateInvoiceParams): GstTaxInvoice {
    const invoiceDate = params.invoiceDate || new Date();
    const fy = this.getFinancialYear(invoiceDate);
    const seq = params.sequenceNumber ?? this.sequenceCounter++;
    const invoiceNumber = this.formatInvoiceNumber(seq, invoiceDate);

    // Compute total taxable amount
    let totalTaxableAmount = 0;
    const computedItems = params.items.map((item) => {
      const qty = item.quantity ?? 1;
      const discount = item.discountAmount ?? 0;
      const taxable = Math.max(0, item.unitPrice * qty - discount);
      totalTaxableAmount += taxable;
      return {
        description: item.description,
        sacCode: item.sacCode || SELLER_GST_CONFIG.sacCode,
        quantity: qty,
        unitPrice: item.unitPrice,
        discountAmount: discount,
        taxableAmount: taxable,
      };
    });

    const buyerCountry = (params.buyer.countryCode || 'IN').toUpperCase();
    const buyerStateCode = params.buyer.stateCode;
    const buyerGstin = params.buyer.gstin;

    const taxBreakdown = calculateGstBreakdown({
      taxableAmount: totalTaxableAmount,
      buyerCountry,
      buyerStateCode,
      buyerGstin,
      sacCode: computedItems[0]?.sacCode || SELLER_GST_CONFIG.sacCode,
    });

    // Generate cryptographic digital seal hash
    const sealData = [
      invoiceNumber,
      invoiceDate.toISOString(),
      SELLER_GST_CONFIG.gstin,
      buyerGstin || params.buyer.email,
      taxBreakdown.totalInvoiceAmount.toFixed(2),
      params.paymentDetails.paymentId,
    ].join('|');
    const digitalSealHash = createHash('sha256').update(sealData).digest('hex');

    const buyerStateName = buyerStateCode ? INDIAN_STATES[buyerStateCode] : undefined;

    return {
      invoiceNumber,
      invoiceDate: invoiceDate.toISOString(),
      financialYear: fy,
      seller: {
        legalName: SELLER_GST_CONFIG.legalName,
        tradeName: SELLER_GST_CONFIG.tradeName,
        gstin: SELLER_GST_CONFIG.gstin,
        pan: SELLER_GST_CONFIG.pan,
        address: SELLER_GST_CONFIG.address,
        stateCode: SELLER_GST_CONFIG.stateCode,
        stateName: SELLER_GST_CONFIG.stateName,
        email: SELLER_GST_CONFIG.email,
      },
      buyer: {
        name: params.buyer.name,
        email: params.buyer.email,
        phone: params.buyer.phone,
        gstin: buyerGstin,
        address: params.buyer.address,
        stateCode: buyerStateCode,
        stateName: buyerStateName,
        countryCode: buyerCountry,
      },
      items: computedItems,
      tax: taxBreakdown,
      currency: params.currency || (buyerCountry === 'IN' ? 'INR' : 'USD'),
      paymentDetails: {
        orderId: params.paymentDetails.orderId,
        paymentId: params.paymentDetails.paymentId,
        paymentProvider: params.paymentDetails.paymentProvider,
        paidAt: params.paymentDetails.paidAt || invoiceDate.toISOString(),
      },
      digitalSealHash,
    };
  }

  /**
   * Generates a clean HTML tax invoice suitable for printing or converting to PDF.
   */
  public static renderHtmlInvoice(invoice: GstTaxInvoice): string {
    const isDomestic = invoice.buyer.countryCode === 'IN';
    const isIntraState = invoice.tax.taxType === 'intra_state';
    const curr = invoice.currency === 'INR' ? '₹' : '$';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Tax Invoice - ${invoice.invoiceNumber}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1a1a1a; margin: 0; padding: 40px; background: #fff; }
    .invoice-card { max-width: 800px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111827; padding-bottom: 20px; }
    .header h1 { margin: 0; font-size: 24px; color: #111827; }
    .header .subtitle { font-size: 14px; color: #6b7280; margin-top: 4px; }
    .meta-box { text-align: right; }
    .meta-box .inv-num { font-size: 18px; font-weight: 700; color: #1f2937; }
    .party-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin: 24px 0; }
    .party-col h3 { margin: 0 0 8px 0; font-size: 12px; text-transform: uppercase; color: #6b7280; letter-spacing: 0.05em; }
    .party-col p { margin: 2px 0; font-size: 13px; line-height: 1.4; }
    table { width: 100%; border-collapse: collapse; margin: 24px 0; font-size: 13px; }
    th { background: #f9fafb; text-align: left; padding: 10px; border-bottom: 1px solid #e5e7eb; color: #374151; font-weight: 600; }
    td { padding: 12px 10px; border-bottom: 1px solid #f3f4f6; }
    .num { text-align: right; }
    .summary-box { display: flex; justify-content: flex-end; margin-top: 16px; }
    .summary-table { width: 340px; }
    .summary-table td { padding: 6px 0; border: none; }
    .summary-table .total-row { font-size: 16px; font-weight: 700; border-top: 2px solid #111827; padding-top: 8px; color: #111827; }
    .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #6b7280; display: flex; justify-content: space-between; }
    .seal-box { font-family: monospace; word-break: break-all; max-width: 450px; font-size: 10px; }
  </style>
</head>
<body>
  <div class="invoice-card">
    <div class="header">
      <div>
        <h1>TAX INVOICE</h1>
        <div class="subtitle">Issued in accordance with Rule 46 of the CGST Rules, 2017</div>
      </div>
      <div class="meta-box">
        <div class="inv-num">${invoice.invoiceNumber}</div>
        <div>Date: ${invoice.invoiceDate.split('T')[0]}</div>
        <div>Place of Supply: ${invoice.tax.placeOfSupply}</div>
      </div>
    </div>

    <div class="party-grid">
      <div class="party-col">
        <h3>Supplier (Seller)</h3>
        <p><strong>${invoice.seller.legalName}</strong></p>
        <p>${invoice.seller.address}</p>
        <p><strong>GSTIN:</strong> ${invoice.seller.gstin} | <strong>PAN:</strong> ${invoice.seller.pan}</p>
        <p>State: ${invoice.seller.stateName} (Code: ${invoice.seller.stateCode})</p>
        <p>Email: ${invoice.seller.email}</p>
      </div>
      <div class="party-col">
        <h3>Billed To (Buyer)</h3>
        <p><strong>${invoice.buyer.name}</strong></p>
        <p>${invoice.buyer.address || 'Online Checkout Customer'}</p>
        <p>${invoice.buyer.gstin ? `<strong>GSTIN:</strong> ${invoice.buyer.gstin}` : '<strong>Consumer (B2C)</strong>'}</p>
        ${invoice.buyer.stateName ? `<p>State: ${invoice.buyer.stateName} (Code: ${invoice.buyer.stateCode || 'N/A'})</p>` : ''}
        <p>Country: ${invoice.buyer.countryCode}</p>
        <p>Email: ${invoice.buyer.email}</p>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Description</th>
          <th>HSN / SAC</th>
          <th class="num">Qty</th>
          <th class="num">Unit Price</th>
          <th class="num">Discount</th>
          <th class="num">Taxable Value</th>
        </tr>
      </thead>
      <tbody>
        ${invoice.items
          .map(
            (item, idx) => `<tr>
          <td>${idx + 1}</td>
          <td><strong>${item.description}</strong></td>
          <td>${item.sacCode}</td>
          <td class="num">${item.quantity}</td>
          <td class="num">${curr}${item.unitPrice.toFixed(2)}</td>
          <td class="num">${curr}${item.discountAmount.toFixed(2)}</td>
          <td class="num"><strong>${curr}${item.taxableAmount.toFixed(2)}</strong></td>
        </tr>`
          )
          .join('')}
      </tbody>
    </table>

    <div class="summary-box">
      <table class="summary-table">
        <tr>
          <td>Taxable Subtotal:</td>
          <td class="num">${curr}${invoice.tax.taxableAmount.toFixed(2)}</td>
        </tr>
        ${
          isIntraState
            ? `<tr>
          <td>CGST (${(invoice.tax.cgstRate * 100).toFixed(0)}%):</td>
          <td class="num">${curr}${invoice.tax.cgstAmount.toFixed(2)}</td>
        </tr>
        <tr>
          <td>SGST (${(invoice.tax.sgstRate * 100).toFixed(0)}%):</td>
          <td class="num">${curr}${invoice.tax.sgstAmount.toFixed(2)}</td>
        </tr>`
            : isDomestic
              ? `<tr>
          <td>IGST (${(invoice.tax.igstRate * 100).toFixed(0)}%):</td>
          <td class="num">${curr}${invoice.tax.igstAmount.toFixed(2)}</td>
        </tr>`
              : `<tr>
          <td>GST (Zero-rated export):</td>
          <td class="num">${curr}0.00</td>
        </tr>`
        }
        <tr class="total-row">
          <td>Total Payable:</td>
          <td class="num">${curr}${invoice.tax.totalInvoiceAmount.toFixed(2)}</td>
        </tr>
      </table>
    </div>

    <div class="footer">
      <div>
        <p><strong>Payment Status: PAID</strong> (${invoice.paymentDetails.paymentProvider.toUpperCase()} Ref: ${invoice.paymentDetails.paymentId})</p>
        <p>Whether reverse charge is applicable: <strong>NO</strong></p>
        <div class="seal-box">Digital Seal: ${invoice.digitalSealHash}</div>
      </div>
      <div style="text-align: right;">
        <p>For <strong>${invoice.seller.tradeName}</strong></p>
        <div style="height: 40px;"></div>
        <p>Authorized Signatory</p>
      </div>
    </div>
  </div>
</body>
</html>`;
  }
}
