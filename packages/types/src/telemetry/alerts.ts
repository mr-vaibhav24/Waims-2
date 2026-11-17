export type AlertSeverity = 'warning' | 'critical';

export interface SecurityAlert {
  alertType: 'BRUTE_FORCE_LOGIN' | 'PAYMENT_AMOUNT_MISMATCH' | 'ERROR_SPIKE_5XX';
  severity: AlertSeverity;
  description: string;
  metadata: Record<string, unknown>;
  triggeredAt: string;
}

export class AlertEngine {
  private failedLoginsPerIp: Map<string, number> = new Map();
  private alerts: SecurityAlert[] = [];

  public registerFailedLogin(ip: string, threshold = 5): SecurityAlert | null {
    const current = (this.failedLoginsPerIp.get(ip) || 0) + 1;
    this.failedLoginsPerIp.set(ip, current);

    if (current >= threshold) {
      const alert: SecurityAlert = {
        alertType: 'BRUTE_FORCE_LOGIN',
        severity: 'critical',
        description: `Potential brute force attack detected from IP: ${ip} (${current} failed attempts)`,
        metadata: { ip, attempts: current },
        triggeredAt: new Date().toISOString()
      };
      this.alerts.push(alert);
      return alert;
    }
    return null;
  }

  public checkPaymentConsistency(orderAmount: number, invoiceAmount: number, orderId: string): SecurityAlert | null {
    if (orderAmount !== invoiceAmount) {
      const alert: SecurityAlert = {
        alertType: 'PAYMENT_AMOUNT_MISMATCH',
        severity: 'critical',
        description: `Payment mismatch detected for order ${orderId}: expected ₹${orderAmount}, got ₹${invoiceAmount}`,
        metadata: { orderId, orderAmount, invoiceAmount },
        triggeredAt: new Date().toISOString()
      };
      this.alerts.push(alert);
      return alert;
    }
    return null;
  }

  public getAlerts(): SecurityAlert[] {
    return this.alerts;
  }
}
