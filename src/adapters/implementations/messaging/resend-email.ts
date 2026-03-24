import { Resend } from 'resend';

export interface ResendConfig {
  apiKey: string;
  fromEmail: string;
  fromName?: string;
}

export interface EmailOptions {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  react?: React.ReactElement;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
  }>;
  scheduledAt?: Date;
  tags?: string[];
  unsubscribeTag?: string;
}

export interface BatchEmailItem {
  to: string;
  subject: string;
  html?: string;
  text?: string;
  react?: React.ReactElement;
}

export interface EmailSendResult {
  id: string;
  success: boolean;
  error?: string;
}

export interface BatchSendResult {
  sent: number;
  failed: number;
  results: Array<{
    to: string;
    id?: string;
    success: boolean;
    error?: string;
  }>;
}

export interface DomainVerification {
  id: string;
  object: string;
  domain: string;
  status: 'pending' | 'verified' | 'failed';
  created_at: string;
  DNS?: {
    records: Array<{
      type: string;
      name: string;
      value: string;
    }>;
    dkim_verified: boolean;
    spf_verified: boolean;
  };
}

export class ResendEmailAdapter {
  private client: Resend;
  private fromEmail: string;
  private fromName: string;

  constructor(config: ResendConfig) {
    this.client = new Resend(config.apiKey);
    this.fromEmail = config.fromEmail;
    this.fromName = config.fromName || 'Your App';
  }

  /**
   * Get the configured from address
   */
  private getFrom(): string {
    return this.fromName ? `${this.fromName} <${this.fromEmail}>` : this.fromEmail;
  }

  /**
   * Normalize recipient list
   */
  private normalizeTo(to: string | string[]): string[] {
    return Array.isArray(to) ? to : [to];
  }

  // ============================================================================
  // Email Sending
  // ============================================================================

  /**
   * Send a single email
   */
  async send(options: EmailOptions): Promise<EmailSendResult> {
    try {
      const from = options.text?.includes('From:') ? undefined : this.getFrom();
      const to = this.normalizeTo(options.to);

      const { data, error } = await this.client.emails.send({
        from,
        to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        react: options.react,
        attachments: options.attachments,
        scheduled_at: options.scheduledAt?.toISOString(),
        tags: options.tags,
        unsubscribe_tag: options.unsubscribeTag,
      });

      if (error) {
        return { id: '', success: false, error: error.message };
      }

      return { id: data?.id || '', success: true };
    } catch (error: any) {
      return { id: '', success: false, error: error.message };
    }
  }

  /**
   * Send email to multiple recipients
   */
  async sendBatch(items: BatchEmailItem[]): Promise<BatchSendResult> {
    const results: BatchSendResult['results'] = [];
    let sent = 0;
    let failed = 0;

    for (const item of items) {
      const result = await this.send({
        to: item.to,
        subject: item.subject,
        html: item.html,
        text: item.text,
        react: item.react,
      });

      if (result.success) {
        sent++;
      } else {
        failed++;
      }

      results.push({
        to: item.to,
        id: result.id || undefined,
        success: result.success,
        error: result.error,
      });
    }

    return { sent, failed, results };
  }

  /**
   * Send batch using Resend's batch API (more efficient)
   */
  async sendBatchEfficient(items: BatchEmailItem[]): Promise<BatchSendResult> {
    try {
      const from = this.getFrom();
      const { data, error } = await this.client.batch.send(
        items.map((item) => ({
          from,
          to: item.to,
          subject: item.subject,
          html: item.html,
          text: item.text,
          react: item.react,
        }))
      );

      if (error) {
        return {
          sent: 0,
          failed: items.length,
          results: items.map((item) => ({
            to: item.to,
            success: false,
            error: error.message,
          })),
        };
      }

      // Batch API returns array of results
      const results: BatchSendResult['results'] = [];
      let sent = 0;
      let failed = 0;

      for (let i = 0; i < items.length; i++) {
        const result = data?.[i];
        if (result && 'id' in result) {
          sent++;
          results.push({ to: items[i].to, id: result.id, success: true });
        } else if (result && 'error' in result) {
          failed++;
          results.push({ to: items[i].to, success: false, error: (result.error as any)?.message });
        }
      }

      return { sent, failed, results };
    } catch (error: any) {
      return {
        sent: 0,
        failed: items.length,
        results: items.map((item) => ({
          to: item.to,
          success: false,
          error: error.message,
        })),
      };
    }
  }

  // ============================================================================
  // Domain Management
  // ============================================================================

  /**
   * List all domains
   */
  async listDomains(): Promise<DomainVerification[]> {
    const { data, error } = await this.client.domains.list();
    if (error) throw error;
    return (data?.data || []) as DomainVerification[];
  }

  /**
   * Get a specific domain
   */
  async getDomain(domainId: string): Promise<DomainVerification | null> {
    const { data, error } = await this.client.domains.get(domainId);
    if (error) return null;
    return data as DomainVerification;
  }

  /**
   * Verify a domain (check DNS records)
   */
  async verifyDomain(domainId: string): Promise<{ verified: boolean; dns?: DomainVerification['DNS'] }> {
    const { data, error } = await this.client.domains.verify(domainId);
    if (error) throw error;

    const domain = data as DomainVerification;
    return {
      verified: domain.status === 'verified',
      dns: domain.DNS,
    };
  }

  /**
   * Add a domain (returns DNS records to add)
   */
  async addDomain(domain: string): Promise<{ id: string; records: DomainVerification['DNS'] }> {
    const { data, error } = await this.client.domains.create({ domain });
    if (error) throw error;

    const domainData = data as DomainVerification;
    return {
      id: domainData.id,
      records: domainData.DNS,
    };
  }

  /**
   * Remove a domain
   */
  async removeDomain(domainId: string): Promise<void> {
    const { error } = await this.client.domains.remove(domainId);
    if (error) throw error;
  }

  // ============================================================================
  // Email Management
  // ============================================================================

  /**
   * Get email by ID
   */
  async getEmail(emailId: string): Promise<{
    id: string;
    to: string[];
    from: string;
    subject: string;
    created_at: string;
  } | null> {
    const { data, error } = await this.client.emails.get(emailId);
    if (error) return null;
    return data as any;
  }

  /**
   * List recent emails (last 20)
   */
  async listEmails(): Promise<Array<{ id: string; to: string[]; subject: string; created_at: string }>> {
    const { data, error } = await this.client.emails.list({ limit: 20 });
    if (error) throw error;
    return (data?.data || []) as any[];
  }

  // ============================================================================
  // Webhooks
  // ============================================================================

  /**
   * List webhooks
   */
  async listWebhooks(): Promise<Array<{ id: string; endpoint: string; events: string[] }>> {
    const { data, error } = await this.client.webhooks.list();
    if (error) throw error;
    return (data?.data || []) as any[];
  }

  // ============================================================================
  // Utility
  // ============================================================================

  /**
   * Get the underlying Resend client for advanced operations
   */
  getClient(): Resend {
    return this.client;
  }

  /**
   * Verify email deliverability
   */
  async verifyEmail(email: string): Promise<{ valid: boolean; deliverable?: boolean; reason?: string }> {
    try {
      // Check if domain has valid DNS
      const domain = email.split('@')[1];
      const domains = await this.listDomains();
      const domainData = domains.find((d) => d.domain === domain);

      if (!domainData) {
        return { valid: false, reason: 'Domain not configured in Resend' };
      }

      if (domainData.status === 'pending') {
        return { valid: true, deliverable: false, reason: 'DNS records not fully propagated' };
      }

      if (domainData.status === 'failed') {
        return { valid: false, reason: 'Domain verification failed' };
      }

      return {
        valid: true,
        deliverable: domainData.DNS?.dkim_verified && domainData.DNS?.spf_verified,
      };
    } catch (error: any) {
      return { valid: false, reason: error.message };
    }
  }
}

/**
 * Usage Examples
 *
 * // Basic setup
 * const resend = new ResendEmailAdapter({
 *   apiKey: process.env.RESEND_API_KEY!,
 *   fromEmail: 'your-domain.com',
 *   fromName: 'Your App Name',
 * });
 *
 * // Send email
 * const result = await resend.send({
 *   to: 'user@example.com',
 *   subject: 'Hello',
 *   html: '<h1>Hello World</h1>',
 * });
 *
 * // Send with React Email template
 * import { WelcomeEmail } from './emails/welcome';
 *
 * await resend.send({
 *   to: 'user@example.com',
 *   subject: 'Welcome!',
 *   react: <WelcomeEmail name="John" />,
 * });
 *
 * // Batch sending
 * await resend.sendBatch([
 *   { to: 'user1@example.com', subject: 'Subject 1', html: '...' },
 *   { to: 'user2@example.com', subject: 'Subject 2', html: '...' },
 * ]);
 *
 * // Verify domain setup
 * const domains = await resend.listDomains();
 * const myDomain = domains.find(d => d.domain === 'your-domain.com');
 * if (myDomain) {
 *   console.log('DKIM verified:', myDomain.DNS?.dkim_verified);
 *   console.log('SPF verified:', myDomain.DNS?.spf_verified);
 * }
 */

export default ResendEmailAdapter;
