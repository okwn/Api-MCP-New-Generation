import { Bot, Context, SessionFlavor, SessionData } from 'grammy';
import { conversations, createConvo, Conversation, ConversationFlavor } from '@grammyjs/conversations';

export interface TelegramBotConfig {
  botToken: string;
  webhookSecret?: string;
}

export interface TelegramSessionData extends SessionData {
  step?: string;
  data?: Record<string, unknown>;
}

export type TelegramContext = Context & SessionFlavor<TelegramSessionData> & ConversationFlavor;

export interface CommandHandler {
  command: string;
  description: string;
  handler: (ctx: TelegramContext) => Promise<void>;
}

export interface MessageHandler {
  filter?: (ctx: TelegramContext) => boolean | Promise<boolean>;
  handler: (ctx: TelegramContext) => Promise<void>;
}

export interface CallbackHandler {
  pattern: string | RegExp;
  handler: (ctx: TelegramContext) => Promise<void>;
}

export class TelegramBotAdapter {
  private bot: Bot<TelegramContext>;
  private webhookSecret?: string;

  constructor(config: TelegramBotConfig) {
    this.bot = new Bot<TelegramContext>(config.botToken);
    this.webhookSecret = config.webhookSecret;

    // Add conversations middleware
    this.bot.use(conversations());
  }

  // ============================================================================
  // Lifecycle
  // ============================================================================

  /**
   * Start the bot using long polling (development)
   */
  async start(): Promise<void> {
    await this.bot.start();
  }

  /**
   * Stop the bot gracefully
   */
  async stop(): Promise<void> {
    await this.bot.stop();
  }

  // ============================================================================
  // Webhook Configuration (Production)
  // ============================================================================

  /**
   * Set webhook URL for production
   */
  async setWebhook(url: string): Promise<void> {
    await this.bot.api.setWebhook(url);
  }

  /**
   * Delete webhook
   */
  async deleteWebhook(): Promise<void> {
    await this.bot.api.deleteWebhook();
  }

  /**
   * Get webhook info
   */
  async getWebhookInfo(): Promise<{
    url?: string;
    has_custom_certificate: boolean;
    pending_updates: number;
    ip_address?: string;
    error_message?: string;
  }> {
    return this.bot.api.getWebhookInfo();
  }

  /**
   * Handle incoming webhook update
   */
  async handleUpdate(payload: unknown): Promise<void> {
    await this.bot.handleUpdate(payload);
  }

  // ============================================================================
  // Command Handlers
  // ============================================================================

  /**
   * Register a command handler (e.g., /start, /help)
   */
  onCommand(command: string, handler: (ctx: TelegramContext) => Promise<void>): this {
    this.bot.command(command, handler);
    return this;
  }

  /**
   * Register the /start command
   */
  onStart(handler: (ctx: TelegramContext) => Promise<void>): this {
    return this.onCommand('start', handler);
  }

  /**
   * Register the /help command
   */
  onHelp(handler: (ctx: TelegramContext) => Promise<void>): this {
    return this.onCommand('help', handler);
  }

  // ============================================================================
  // Message Handlers
  // ============================================================================

  /**
   * Register a message handler
   */
  onMessage(
    filterFn: (ctx: TelegramContext) => boolean | Promise<boolean>,
    handler: (ctx: TelegramContext) => Promise<void>
  ): this {
    this.bot.on('message', async (ctx) => {
      if (await filterFn(ctx)) {
        await handler(ctx);
      }
    });
    return this;
  }

  /**
   * Handle text messages
   */
  onText(handler: (ctx: TelegramContext) => Promise<void>): this {
    this.bot.on('message:text', handler);
    return this;
  }

  /**
   * Handle photo messages
   */
  onPhoto(handler: (ctx: TelegramContext) => Promise<void>): this {
    this.bot.on('message:photo', handler);
    return this;
  }

  /**
   * Handle document/files
   */
  onDocument(handler: (ctx: TelegramContext) => Promise<void>): this {
    this.bot.on('message:document', handler);
    return this;
  }

  // ============================================================================
  // Callback Query Handlers (Inline Keyboard)
  // ============================================================================

  /**
   * Register a callback query handler
   */
  onCallback(
    pattern: string | RegExp,
    handler: (ctx: TelegramContext) => Promise<void>
  ): this {
    this.bot.callbackQuery(pattern, handler);
    return this;
  }

  // ============================================================================
  // Sending Messages
  // ============================================================================

  /**
   * Send a message to a chat
   */
  async sendMessage(
    chatId: string | number,
    text: string,
    extra?: {
      parse_mode?: 'Markdown' | 'HTML';
      reply_markup?: unknown;
      reply_to_message_id?: number;
    }
  ): Promise<void> {
    await this.bot.api.sendMessage(chatId, text, extra);
  }

  /**
   * Reply to the current message
   */
  async reply(
    ctx: TelegramContext,
    text: string,
    extra?: {
      parse_mode?: 'Markdown' | 'HTML';
      reply_markup?: unknown;
    }
  ): Promise<void> {
    await ctx.reply(text, extra);
  }

  /**
   * Edit an existing message
   */
  async editMessageText(
    chatId: string | number,
    messageId: number,
    text: string,
    extra?: {
      parse_mode?: 'Markdown' | 'HTML';
      reply_markup?: unknown;
    }
  ): Promise<void> {
    await this.bot.api.editMessageText(chatId, messageId, text, extra);
  }

  /**
   * Edit reply markup (for updating inline keyboards)
   */
  async editMessageReplyMarkup(
    chatId: string | number,
    messageId: number,
    replyMarkup?: unknown
  ): Promise<void> {
    await this.bot.api.editMessageReplyMarkup(chatId, messageId, { reply_markup: replyMarkup });
  }

  /**
   * Send a photo
   */
  async sendPhoto(
    chatId: string | number,
    photo: string | { url?: string; source: Buffer | string },
    extra?: {
      caption?: string;
      parse_mode?: 'Markdown' | 'HTML';
    }
  ): Promise<void> {
    await this.bot.api.sendPhoto(chatId, photo, extra);
  }

  /**
   * Send a document
   */
  async sendDocument(
    chatId: string | number,
    document: string | { url?: string; source: Buffer | string },
    extra?: {
      caption?: string;
      filename?: string;
    }
  ): Promise<void> {
    await this.bot.api.sendDocument(chatId, document, extra);
  }

  /**
   * Answer a callback query
   */
  async answerCallbackQuery(
    callbackQueryId: string,
    text?: string,
    showAlert?: boolean
  ): Promise<void> {
    await this.bot.api.answerCallbackQuery(callbackQueryId, { text, show_alert: showAlert });
  }

  // ============================================================================
  // Keyboard Helpers
  // ============================================================================

  /**
   * Create an inline keyboard
   */
  createInlineKeyboard(rows: Array<Array<{ text: string; callback_data?: string; url?: string }>>): unknown {
    const keyboard = rows.map((row) =>
      row.map((button) => {
        if (button.url) {
          return { text: button.text, url: button.url };
        }
        return { text: button.text, callback_data: button.callback_data || button.text };
      })
    );
    return { inline_keyboard: keyboard };
  }

  /**
   * Create a reply keyboard
   */
  createReplyKeyboard(rows: Array<Array<{ text: string; request_contact?: boolean }>>, resize?: boolean): unknown {
    const keyboard = rows.map((row) =>
      row.map((button) => {
        const b: Record<string, string | boolean> = { text: button.text };
        if (button.request_contact) {
          b.request_contact = true;
        }
        return b;
      })
    );
    return {
      keyboard,
      resize_keyboard: resize ?? true,
      one_time_keyboard: true,
    };
  }

  // ============================================================================
  // Bot Info
  // ============================================================================

  /**
   * Get bot information
   */
  async getMe(): Promise<{
    id: number;
    is_bot: boolean;
    first_name: string;
    username: string;
  }> {
    return this.bot.api.getMe();
  }

  /**
   * Get chat information
   */
  async getChat(chatId: string | number): Promise<{
    id: number;
    type: string;
    title?: string;
    username?: string;
    first_name?: string;
  }> {
    return this.bot.api.getChat(chatId);
  }

  // ============================================================================
  // Conversational Bot Support
  // ============================================================================

  /**
   * Create a conversation
   */
  createConversation<T extends Record<string, any>>(
    name: string,
    factory: (conv: Conversation<TelegramContext, T>, ctx: TelegramContext) => Promise<void>
  ): void {
    const convo = createConvo({
      name,
      conversation: factory,
    });
    this.bot.use(convo);
  }

  // ============================================================================
  // Middleware
  // ============================================================================

  /**
   * Use custom middleware
   */
  use(middleware: (ctx: TelegramContext, next: () => Promise<void>) => Promise<void>): this {
    this.bot.use(middleware);
    return this;
  }

  /**
   * Get the underlying bot instance
   */
  getBot(): Bot<TelegramContext> {
    return this.bot;
  }
}

/**
 * Usage Examples
 *
 * // Basic bot
 * const bot = new TelegramBotAdapter({
 *   botToken: process.env.TELEGRAM_BOT_TOKEN!,
 * });
 *
 * bot
 *   .onStart(async (ctx) => {
 *     await ctx.reply('Hello! Welcome to the bot.');
 *   })
 *   .onText(async (ctx) => {
 *     await ctx.reply(`You said: ${ctx.message.text}`);
 *   })
 *   .onCallback('confirm', async (ctx) => {
 *     await ctx.answerCallbackQuery('Confirmed!', true);
 *     await ctx.editMessageText('Order confirmed!');
 *   });
 *
 * // Start polling (development)
 * await bot.start();
 *
 * // Or set webhook (production)
 * await bot.setWebhook('https://your-domain.com/webhooks/telegram');
 *
 * // Inline keyboard example
 * const keyboard = bot.createInlineKeyboard([
 *   [
 *     { text: 'Yes', callback_data: 'confirm' },
 *     { text: 'No', callback_data: 'cancel' },
 *   ],
 *   [
 *     { text: 'Visit Website', url: 'https://example.com' },
 *   ],
 * ]);
 *
 * await ctx.reply('Are you sure?', { reply_markup: keyboard });
 */

export default TelegramBotAdapter;
