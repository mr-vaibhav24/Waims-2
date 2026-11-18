import type {
  DistributionChannelKey,
  ChannelDistributionStatus,
  ChannelState,
  TitleDistributionSummary,
} from '@waims/types';

export const ALL_DISTRIBUTION_CHANNELS: DistributionChannelKey[] = [
  'pod_india',
  'google_play_books',
  'amazon_partner',
  'google_play_audio',
  'spotify',
  'kobo',
  'audible',
];

export class DistributionManager {
  private titleRecords: Map<string, { title: string; channels: Record<DistributionChannelKey, ChannelState> }> = new Map();

  constructor() {
    // Seed an initial published book for testing & demo
    this.initializeBook('charaka-samhita-critical-vol1', 'Charaka Samhita: Critical Edition');
  }

  public initializeBook(bookId: string, title: string): TitleDistributionSummary {
    const now = new Date().toISOString();
    const channels: Record<DistributionChannelKey, ChannelState> = {} as Record<DistributionChannelKey, ChannelState>;

    for (const ch of ALL_DISTRIBUTION_CHANNELS) {
      channels[ch] = {
        channel: ch,
        status: 'draft',
        lastUpdated: now,
      };
    }

    this.titleRecords.set(bookId, { title, channels });
    return { bookId, title, channels };
  }

  public getSummary(bookId: string, titleFallback = 'Untitled Book'): TitleDistributionSummary {
    let rec = this.titleRecords.get(bookId);
    if (!rec) {
      return this.initializeBook(bookId, titleFallback);
    }
    return { bookId, title: rec.title, channels: rec.channels };
  }

  public updateChannelStatus(
    bookId: string,
    channel: DistributionChannelKey,
    status: ChannelDistributionStatus,
    message?: string,
    externalTrackingId?: string
  ): ChannelState {
    const summary = this.getSummary(bookId);
    const updated: ChannelState = {
      channel,
      status,
      lastUpdated: new Date().toISOString(),
      message,
      externalTrackingId,
    };
    summary.channels[channel] = updated;
    this.titleRecords.set(bookId, { title: summary.title, channels: summary.channels });
    return updated;
  }

  public async dispatchToChannel(
    bookId: string,
    channel: DistributionChannelKey,
    payload: {
      isbn: string;
      narrationType?: 'ai_generated' | 'human_recorded';
      hasAiDisclosure?: boolean;
    }
  ): Promise<ChannelState> {
    // Check Audible prohibition
    if (channel === 'audible' && payload.narrationType !== 'human_recorded') {
      return this.updateChannelStatus(
        bookId,
        channel,
        'ineligible',
        'Audible distribution requires 100% human-recorded performance. AI speech is prohibited.'
      );
    }

    // Check Open Audio AI disclosure
    if (
      (channel === 'google_play_audio' || channel === 'spotify' || channel === 'kobo') &&
      payload.narrationType === 'ai_generated' &&
      !payload.hasAiDisclosure
    ) {
      return this.updateChannelStatus(
        bookId,
        channel,
        'rejected',
        'Spoken AI disclosure is missing from the opening audio chapter.'
      );
    }

    // Successful simulated submission
    const trackingId = `waims_dist_${channel}_${Date.now()}`;
    return this.updateChannelStatus(
      bookId,
      channel,
      'submitted',
      `Successfully queued with distribution partner. Tracking ID: ${trackingId}`,
      trackingId
    );
  }
}
