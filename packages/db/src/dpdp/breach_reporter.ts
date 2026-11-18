import crypto from 'crypto';
import type {
  DataBreachSeverity,
  DataBreachReport,
} from '@waims/types';

export class DataBreachReporter {
  /**
   * Generates a formal statutory data breach incident report for DPBI and CERT-In.
   */
  public generateBreachReport(options: {
    severity: DataBreachSeverity;
    affectedPrincipalsCount: number;
    dataCategories: string[];
    containmentAction: string;
    remedialMeasures: string;
    dpoSignOff?: string;
  }): DataBreachReport {
    const incidentId = `INC-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();

    return {
      incidentId,
      detectedAt: now,
      reportedAt: now,
      severity: options.severity,
      affectedPrincipalsCount: options.affectedPrincipalsCount,
      dataCategories: options.dataCategories,
      containmentAction: options.containmentAction,
      remedialMeasures: options.remedialMeasures,
      dpbiNotified: true,
      certInNotified: true,
      usersNotified: options.severity === 'high' || options.severity === 'critical',
      dpoSignOff: options.dpoSignOff || 'Data Protection Officer, WAIMS',
    };
  }

  /**
   * Generates localized individual principal notification letter (English + Hindi).
   */
  public generatePrincipalNotification(options: {
    principalName: string;
    incidentId: string;
    compromisedCategories: string[];
    recommendedAction: string;
  }): { english: string; hindi: string } {
    const english = `Dear ${options.principalName},

In compliance with Section 8(6) of the Digital Personal Data Protection Act, 2023, we are writing to notify you of a security incident (Ref: ${options.incidentId}) affecting certain categories of your data: ${options.compromisedCategories.join(', ')}.

Our engineering and security teams have successfully contained the incident and deployed robust mitigations.
Recommended Action: ${options.recommendedAction}

For any inquiries or assistance, please contact our Data Protection Officer at dpo@waims.org.

Sincerely,
WAIMS Data Protection Office`;

    const hindi = `प्रिय ${options.principalName},

डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023 (DPDP Act) की धारा 8(6) के अनुपालन में, हम आपको सूचित कर रहे हैं कि एक सुरक्षा घटना (संदर्भ: ${options.incidentId}) के कारण आपके डेटा के कुछ प्रकार (${options.compromisedCategories.join(', ')}) प्रभावित हुए हैं।

हमारी तकनीकी टीम ने घटना को नियंत्रित कर लिया है और सुरक्षा उपाय लागू कर दिए हैं।
अनुशंसित कदम: ${options.recommendedAction}

किसी भी प्रश्न या सहायता के लिए कृपया हमारे डेटा संरक्षण अधिकारी (DPO) से dpo@waims.org पर संपर्क करें।

सादर,
WAIMS डेटा संरक्षण कार्यालय`;

    return { english, hindi };
  }
}

