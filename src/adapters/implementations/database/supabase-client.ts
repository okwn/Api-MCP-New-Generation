import { createClient, SupabaseClient, SupabaseClientOptions } from '@supabase/supabase-js';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
  authOptions?: {
    persistSession?: boolean;
    autoRefreshToken?: boolean;
    detectSessionInUrl?: boolean;
  };
}

export interface SupabaseAuthConfig {
  email: string;
  password: string;
  options?: {
    data?: Record<string, unknown>;
    emailRedirectTo?: string;
  };
}

export interface SupabaseOAuthConfig {
  provider: 'google' | 'github' | 'facebook' | 'twitter' | 'apple' | 'azure';
  redirectTo?: string;
}

export interface SupabaseUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
  created_at: string;
}

export class SupabaseAdapter {
  private client: SupabaseClient;
  private adminClient?: SupabaseClient;

  constructor(config: SupabaseConfig) {
    const clientOptions: SupabaseClientOptions = {
      auth: {
        persistSession: config.authOptions?.persistSession ?? true,
        autoRefreshToken: config.authOptions?.autoRefreshToken ?? true,
      },
    };

    if (config.authOptions?.detectSessionInUrl) {
      clientOptions.auth = {
        ...clientOptions.auth,
        detectSessionInUrl: true,
      };
    }

    this.client = createClient(config.url, config.anonKey, clientOptions);

    if (config.serviceRoleKey) {
      this.adminClient = createClient(config.url, config.serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });
    }
  }

  // ============================================================================
  // Client Access
  // ============================================================================

  /**
   * Get the client (respects RLS based on user session)
   * Use this for client-side operations and authenticated requests
   */
  getClient(): SupabaseClient {
    return this.client;
  }

  /**
   * Get admin client (bypasses RLS)
   * Use this for server-side operations that need elevated privileges
   */
  getAdminClient(): SupabaseClient {
    if (!this.adminClient) {
      throw new Error('Service role key not configured');
    }
    return this.adminClient;
  }

  // ============================================================================
  // Auth Operations
  // ============================================================================

  /**
   * Sign in with email and password
   */
  async signInWithPassword(email: string, password: string) {
    return this.client.auth.signInWithPassword({ email, password });
  }

  /**
   * Sign up with email and password
   */
  async signUp(email: string, password: string, metadata?: Record<string, unknown>) {
    return this.client.auth.signUp({
      email,
      password,
      options: {
        data: metadata,
      },
    });
  }

  /**
   * Sign in with OAuth provider
   */
  async signInWithOAuth(config: SupabaseOAuthConfig) {
    return this.client.auth.signInWithOAuth({
      provider: config.provider,
      options: {
        redirectTo: config.redirectTo,
      },
    });
  }

  /**
   * Sign out current user
   */
  async signOut() {
    return this.client.auth.signOut();
  }

  /**
   * Get current session
   */
  async getSession() {
    return this.client.auth.getSession();
  }

  /**
   * Get current user
   */
  async getUser() {
    return this.client.auth.getUser();
  }

  /**
   * Get current user from session (synchronous)
   */
  getCurrentUser() {
    return this.client.auth.getUser();
  }

  /**
   * Refresh session
   */
  async refreshSession() {
    const { data, error } = await this.client.auth.refreshSession();
    return { data, error };
  }

  /**
   * Send password reset email
   */
  async resetPasswordForEmail(email: string) {
    return this.client.auth.resetPasswordForEmail(email);
  }

  /**
   * Update user metadata
   */
  async updateUser(attributes: { data?: Record<string, unknown>; email?: string }) {
    return this.client.auth.updateUser(attributes);
  }

  // ============================================================================
  // Admin Auth Operations (requires service role key)
  // ============================================================================

  /**
   * List all users (admin only)
   */
  async adminListUsers() {
    if (!this.adminClient) throw new Error('Admin client not available');
    const { data, error } = await this.adminClient.auth.admin.listUsers();
    if (error) throw error;
    return data.users;
  }

  /**
   * Get user by ID (admin only)
   */
  async adminGetUserById(userId: string) {
    if (!this.adminClient) throw new Error('Admin client not available');
    const { data, error } = await this.adminClient.auth.admin.getUserById(userId);
    if (error) throw error;
    return data.user;
  }

  /**
   * Create user (admin only)
   */
  async adminCreateUser(config: { email: string; password?: string; email_confirm?: boolean; user_metadata?: Record<string, unknown> }) {
    if (!this.adminClient) throw new Error('Admin client not available');
    const { data, error } = await this.adminClient.auth.admin.createUser(config);
    if (error) throw error;
    return data.user;
  }

  /**
   * Delete user (admin only)
   */
  async adminDeleteUser(userId: string) {
    if (!this.adminClient) throw new Error('Admin client not available');
    const { error } = await this.adminClient.auth.admin.deleteUser(userId);
    if (error) throw error;
  }

  // ============================================================================
  // Database Operations
  // ============================================================================

  /**
   * Get a table reference for queries
   */
  from(table: string) {
    return this.client.from(table);
  }

  /**
   * Get admin table reference (bypasses RLS)
   */
  adminFrom(table: string) {
    if (!this.adminClient) throw new Error('Admin client not available');
    return this.adminClient.from(table);
  }

  // ============================================================================
  // Storage Operations
  // ============================================================================

  /**
   * Get a storage bucket reference
   */
  storage(bucket: string) {
    return this.client.storage.from(bucket);
  }

  /**
   * Get admin storage (bypasses RLS)
   */
  adminStorage(bucket: string) {
    if (!this.adminClient) throw new Error('Admin client not available');
    return this.adminClient.storage.from(bucket);
  }

  /**
   * List storage buckets
   */
  async listBuckets() {
    return this.client.storage.listBuckets();
  }

  /**
   * Create storage bucket
   */
  async createBucket(name: string, options?: { public?: boolean; fileSizeLimit?: number }) {
    return this.client.storage.createBucket(name, options);
  }

  // ============================================================================
  // Real-time Subscriptions
  // ============================================================================

  /**
   * Create a real-time channel
   */
  channel(name: string) {
    return this.client.channel(name);
  }

  /**
   * Remove a channel
   */
  removeChannel(channel: ReturnType<SupabaseClient['channel']>) {
    return this.client.removeChannel(channel);
  }

  // ============================================================================
  // Verification
  // ============================================================================

  /**
   * Verify connection to Supabase
   */
  async verifyConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      // Try a simple query
      const { error } = await this.client.from('pg_tables').select('tablename').limit(1);

      // If error is not permission-related, it's a real problem
      if (error && !error.message.includes('permission denied')) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Verify auth service is working
   */
  async verifyAuth(): Promise<{ success: boolean; error?: string }> {
    try {
      // Try to get session (will return null if not authenticated but proves endpoint works)
      const { error } = await this.client.auth.getSession();
      if (error && !error.message.includes('session')) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Get service URL
   */
  getUrl(): string {
    return this.client.supabaseUrl;
  }
}

/**
 * Usage Examples
 *
 * // Client-side (browser)
 * const supabase = new SupabaseAdapter({
 *   url: process.env.SUPABASE_URL!,
 *   anonKey: process.env.SUPABASE_ANON_KEY!,
 *   authOptions: { persistSession: true, detectSessionInUrl: true }
 * });
 *
 * // Server-side (admin)
 * const supabaseAdmin = new SupabaseAdapter({
 *   url: process.env.SUPABASE_URL!,
 *   anonKey: process.env.SUPABASE_ANON_KEY!,
 *   serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY!
 * });
 *
 * // Auth from API route
 * const authHeader = req.headers.authorization;
 * const token = authHeader?.replace('Bearer ', '');
 * const { data: { user } } = await supabaseAdmin.getClient().auth.getUser(token);
 *
 * // Database query
 * const { data, error } = await supabase.from('posts').select('*').eq('published', true);
 *
 * // Storage upload
 * const { data, error } = await supabase.storage('avatars').upload('user-123.jpg', fileBuffer);
 *
 * // Real-time subscription
 * const channel = supabase.channel('posts')
 *   .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, handleChange)
 *   .subscribe();
 */

export default SupabaseAdapter;
