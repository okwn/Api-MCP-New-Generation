import { SupabaseAdapter, SupabaseConfig } from '../implementations/database/supabase-client.js';

export interface SupabaseVerificationResult {
  success: boolean;
  connectionValid: boolean;
  authWorking: boolean;
  storageWorking: boolean;
  databaseWorking: boolean;
  errors: string[];
  details: {
    url: string;
    hasAnonKey: boolean;
    hasServiceKey: boolean;
  };
}

export async function verifySupabaseAdapter(
  config: SupabaseConfig
): Promise<SupabaseVerificationResult> {
  const adapter = new SupabaseAdapter(config);
  const result: SupabaseVerificationResult = {
    success: false,
    connectionValid: false,
    authWorking: false,
    storageWorking: false,
    databaseWorking: false,
    errors: [],
    details: {
      url: config.url,
      hasAnonKey: !!config.anonKey,
      hasServiceKey: !!config.serviceRoleKey,
    },
  };

  // 1. Test connection (database)
  const connResult = await adapter.verifyConnection();
  if (!connResult.success) {
    result.errors.push(`Connection failed: ${connResult.error}`);
  } else {
    result.connectionValid = true;
  }

  // 2. Test database (with admin client if available)
  if (config.serviceRoleKey) {
    try {
      const { error } = await adapter.getAdminClient().from('pg_tables').select('tablename').limit(1);
      // PGRST102 means we got a response but no tables (which is fine)
      if (!error || error.code === 'PGRST102') {
        result.databaseWorking = true;
      } else if (error.message.includes('permission denied')) {
        // Permission denied means we connected but can't access tables
        result.databaseWorking = true;
      } else {
        result.errors.push(`Database query failed: ${error.message}`);
      }
    } catch (error: any) {
      result.errors.push(`Database test failed: ${error.message}`);
    }
  } else {
    // Without admin key, connection success is the best we can test
    result.databaseWorking = result.connectionValid;
  }

  // 3. Test storage (if service key available)
  if (config.serviceRoleKey) {
    try {
      const { error } = await adapter.listBuckets();
      if (error) {
        result.errors.push(`Storage test failed: ${error.message}`);
      } else {
        result.storageWorking = true;
      }
    } catch (error: any) {
      result.errors.push(`Storage test failed: ${error.message}`);
    }
  }

  // 4. Test auth endpoint
  try {
    // Use a known-invalid attempt to test if auth endpoint responds
    const { error } = await adapter.signInWithPassword('__invalid_email__test.com', '__invalid_password__');

    // We expect this to fail with invalid credentials (not a network error)
    if (error) {
      if (error.status === 400 || error.message.includes('Invalid login')) {
        result.authWorking = true;
      } else if (error.message.includes('fetch') || error.message.includes('network')) {
        result.errors.push(`Auth endpoint unreachable: ${error.message}`);
      } else {
        // Other auth errors mean the endpoint is working
        result.authWorking = true;
      }
    } else {
      // Somehow succeeded (shouldn't happen with invalid credentials)
      result.authWorking = true;
    }
  } catch (error: any) {
    if (error.message.includes('fetch') || error.message.includes('network')) {
      result.errors.push(`Auth endpoint unreachable: ${error.message}`);
    } else {
      result.authWorking = true;
    }
  }

  result.success =
    result.connectionValid &&
    result.authWorking &&
    result.errors.length === 0;

  return result;
}

/**
 * Supabase Troubleshooting Guide
 */
export const SUPABASE_TROUBLESHOOTING = {
  'invalid API key': {
    symptom: 'API key is invalid',
    cause: 'Using wrong key or key not configured',
    solution: 'Check SUPABASE_URL and SUPABASE_ANON_KEY. Keys start with eyJ...',
  },
  'JWT token has invalid signature': {
    symptom: 'Auth token validation fails',
    cause: 'Misconfigured Supabase URL or anon key',
    solution: 'Ensure SUPABASE_URL matches your project URL exactly.',
  },
  'permission denied': {
    symptom: 'RLS blocks access',
    cause: 'Row Level Security policy denies access',
    solution: 'Check RLS policies in Supabase dashboard. Use service role key for admin.',
  },
  'relation "table" does not exist': {
    symptom: 'Table not found',
    cause: 'Migration not run or wrong schema',
    solution: 'Run migrations in Supabase dashboard or supabase db push.',
  },
  'Invalid login credentials': {
    symptom: 'Sign in fails',
    cause: 'Wrong email/password or user not confirmed',
    solution: 'Check credentials. If using email confirm, check email verification.',
  },
  'Email link not valid': {
    symptom: 'Magic link or email confirm not working',
    cause: 'Link expired or wrong redirect URL',
    solution: 'Check SITE_URL in Supabase dashboard matches your app URL.',
  },
  'Storage bucket not found': {
    symptom: 'Storage upload fails',
    cause: 'Bucket not created',
    solution: 'Create bucket in Supabase dashboard or via API.',
  },
  'fetch failed': {
    symptom: 'Cannot connect to Supabase',
    cause: 'Network issue or wrong project URL',
    solution: 'Check SUPABASE_URL is correct and accessible from your environment.',
  },
};

export default verifySupabaseAdapter;
