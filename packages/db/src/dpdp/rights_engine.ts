import crypto from 'crypto';
import type {
  DataPrincipalRightType,
  DataPrincipalRequest,
} from '@waims/types';

export interface UserPersonalDataMock {
  userId: string;
  name: string;
  email: string;
  role: string;
  affiliation?: string;
  publishedBooks: string[];
  readingTelemetryMinutes: number;
}

export class DataPrincipalRightsEngine {
  private requests: Map<string, DataPrincipalRequest> = new Map();

  public submitRequest(
    userId: string,
    userEmail: string,
    rightType: DataPrincipalRightType,
    details: string
  ): DataPrincipalRequest {
    const id = `dpr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const req: DataPrincipalRequest = {
      id,
      userId,
      userEmail,
      rightType,
      status: 'pending',
      details,
      submittedAt: new Date().toISOString(),
      fulfilledAt: null,
      exportPayload: null,
      auditTombstone: null,
    };
    this.requests.set(id, req);
    return req;
  }

  /**
   * Fulfills Right to Access (Section 11) by generating an itemized personal data summary.
   */
  public fulfillAccessRequest(
    requestId: string,
    personalData: UserPersonalDataMock
  ): DataPrincipalRequest {
    const req = this.requests.get(requestId);
    if (!req) throw new Error(`Request ${requestId} not found`);

    const exportPayload = {
      dataPrincipal: {
        userId: personalData.userId,
        name: personalData.name,
        email: personalData.email,
        role: personalData.role,
        affiliation: personalData.affiliation || 'None',
      },
      publishingRecord: {
        titlesAuthored: personalData.publishedBooks,
      },
      activitySummary: {
        totalReadingMinutes: personalData.readingTelemetryMinutes,
      },
      fiduciaryDisclosure: {
        dataFiduciary: 'WAIMS Academic Press',
        contactDpo: 'dpo@waims.org',
        thirdPartiesSharedWith: ['Crossref (DOI)', 'Google Scholar (Indexing)'],
      },
    };

    req.status = 'fulfilled';
    req.fulfilledAt = new Date().toISOString();
    req.exportPayload = exportPayload;
    this.requests.set(requestId, req);
    return req;
  }

  /**
   * Fulfills Right to Erasure / Right to be Forgotten (Section 12(3)).
   * Anonymizes user records and generates a cryptographically verifiable SHA-256 audit tombstone.
   */
  public fulfillErasureRequest(
    requestId: string,
    onScrubPersonalData: (userId: string) => void
  ): DataPrincipalRequest {
    const req = this.requests.get(requestId);
    if (!req) throw new Error(`Request ${requestId} not found`);

    // Perform callback to scrub user personal data in storage
    onScrubPersonalData(req.userId);

    // Generate irreversible tombstone hash
    const tombstone = crypto
      .createHash('sha256')
      .update(`erased:${req.userId}:${req.submittedAt}:${Date.now()}`)
      .digest('hex');

    req.status = 'fulfilled';
    req.fulfilledAt = new Date().toISOString();
    req.auditTombstone = tombstone;
    this.requests.set(requestId, req);
    return req;
  }

  /**
   * Fulfills Right of Grievance Redressal (Section 13).
   */
  public resolveGrievance(requestId: string, resolutionNotes: string): DataPrincipalRequest {
    const req = this.requests.get(requestId);
    if (!req) throw new Error(`Request ${requestId} not found`);

    req.status = 'fulfilled';
    req.fulfilledAt = new Date().toISOString();
    req.details = `${req.details} | Resolution: ${resolutionNotes}`;
    this.requests.set(requestId, req);
    return req;
  }

  public getRequest(requestId: string): DataPrincipalRequest | undefined {
    return this.requests.get(requestId);
  }

  public listUserRequests(userId: string): DataPrincipalRequest[] {
    return Array.from(this.requests.values()).filter((r) => r.userId === userId);
  }
}

