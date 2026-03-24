import { ResendEmailAdapter, ResendConfig } from '../implementations/messaging/resend-email.js';

export interface ResendVerificationResult {
  success: boolean;
  apiKeyValid: boolean;
  fromEmailConfigured: boolean;
  domainVerified?: boolean;
  testEmailSent: boolean;
  errors: string[];
  details: {
    apiKeyPrefix: string;
    fromEmail: string;
    fromDomain: string;
  };
}

export async function verifyResendAdapter(
  config: ResendConfig
): Promise<ResendVerificationResult> {
  const adapter = new ResendEmailAdapter(config);
  const result: ResendVerificationResult = {
    success: false,
    apiKeyValid: false,
    fromEmailConfigured: false,
    testEmailSent: false,
    errors: [],
    details: {
      apiKeyPrefix: config.apiKey?.substring(0, 8) || '',
      fromEmail: config.fromEmail,
      fromDomain: config.fromEmail.split('@')[1] || '',
    },
  };

  // 1. Test API key by listing domains
  try {
    await adapter.listDomains();
    result.apiKeyValid = true;
  } catch (error: any) {
    if (error.message?.includes('Unauthorized') || error.message?.includes('API')) {
      result.errors.push('Invalid API key');
    } else {
      result.errors.push(`API key verification failed: ${error.message}`);
    }
    return result;
  }

  // 2. Check if from email domain is configured
  try {
    const domains = await adapter.listDomains();
    const domain = config.fromEmail.split('@')[1];

    if (domain === 'resend.dev') {
      // resend.dev domains are always valid for testing
      result.fromEmailConfigured = true;
      result.domainVerified = true;
    } else {
      const domainData = domains.find((d) => d.domain === domain);
      if (domainData) {
        result.fromEmailConfigured = true;
        result.domainVerified = domainData.status === 'verified';
        if (!result.domainVerified) {
          result.errors.push(`Domain ${domain} is ${domainData.status}. Please add DNS records.`);
        }
      } else {
        result.errors.push(`Domain ${domain} not found in Resend. Add it in dashboard or via API.`);
      }
    }
  } catch (error: any) {
    result.errors.push(`Domain verification check failed: ${error.message}`);
  }

  // 3. Send test email
  try {
    // Use resend.dev for test emails - no DNS needed
    const testEmail = `test-${Date.now()}@resend.dev`;
    const sendResult = await adapter.send({
      to: testEmail,
      subject: 'Resend Verification Test',
      text: 'This is a verification test email from the Resend adapter.',
    });

    if (sendResult.success) {
      result.testEmailSent = true;
    } else {
      result.errors.push(`Test email failed: ${sendResult.error}`);
    }
  } catch (error: any) {
    result.errors.push(`Send test failed: ${error.message}`);
  }

  result.success = result.apiKeyValid && result.fromEmailConfigured && result.testEmailSent;

  return result;
}

/**
 * Resend Troubleshooting Guide
 */
export const RESEND_TROUBLESHOOTING = {
  'Unauthorized': {
    symptom: 'API key is invalid',
    cause: 'RESEND_API_KEY is incorrect or revoked',
    solution: 'Get a new API key from Resend Dashboard > API Keys.',
  },
  'Domain not found': {
    symptom: 'Domain not configured',
    cause: 'From email domain not added to Resend',
    solution: 'Add domain in Resend Dashboard > Domains > Add domain.',
  },
  'Domain pending verification': {
    symptom: 'DNS records not propagated',
    cause: 'Domain added but DNS not fully propagated',
    solution: 'Wait for DNS propagation (up to 24h). Check DNS records are correct.',
  },
  'Domain failed verification': {
    symptom: 'Domain verification failed',
    cause: 'DNS records incorrectly configured',
    solution: 'Verify DKIM and SPF records are exactly as shown in Resend dashboard.',
  },
  'Email bounced': {
    symptom: 'Recipient email rejected',
    cause: 'Invalid email address or recipient server rejected',
    solution: 'Verify recipient email. Check if inbox is full.',
  },
  'Rate limit exceeded': {
    symptom: 'Too many requests',
    cause: 'Exceeded Resend rate limits',
    solution: 'Implement exponential backoff. Check plan limits.',
  },
  '_from is required': {
    symptom: 'Missing from address',
    cause: 'fromEmail not configured in adapter',
    solution: 'Set fromEmail in ResendEmailAdapter constructor.',
  },
};

export default verifyResendAdapter;
