import { TelegramBotAdapter, TelegramBotConfig } from '../implementations/messaging/telegram-bot.js';

export interface TelegramVerificationResult {
  success: boolean;
  botTokenValid: boolean;
  botInfo?: {
    id: number;
    is_bot: boolean;
    first_name: string;
    username: string;
  };
  webhookConfigured: boolean;
  errors: string[];
  details: {
    hasToken: boolean;
    tokenPrefix: string;
  };
}

export async function verifyTelegramAdapter(
  config: TelegramBotConfig
): Promise<TelegramVerificationResult> {
  const adapter = new TelegramBotAdapter(config);
  const result: TelegramVerificationResult = {
    success: false,
    botTokenValid: false,
    webhookConfigured: false,
    errors: [],
    details: {
      hasToken: !!config.botToken,
      tokenPrefix: config.botToken?.substring(0, 10) || '',
    },
  };

  try {
    // 1. Verify bot token and get bot info
    result.botInfo = await adapter.getMe();
    result.botTokenValid = true;
  } catch (error: any) {
    if (error.error_code === 401) {
      result.errors.push('Invalid bot token - check TELEGRAM_BOT_TOKEN');
    } else if (error.error_code === 404) {
      result.errors.push('Bot not found - token may be invalid');
    } else {
      result.errors.push(`Bot API error: ${error.description || error.message}`);
    }
    return result;
  }

  // 2. Check webhook info
  try {
    const webhookInfo = await adapter.getWebhookInfo();
    result.webhookConfigured = !!webhookInfo.url;
  } catch (error: any) {
    // Non-critical error - webhook check is optional
    result.errors.push(`Webhook check failed: ${error.message}`);
  }

  result.success = result.botTokenValid;

  return result;
}

/**
 * Telegram Troubleshooting Guide
 */
export const TELEGRAM_TROUBLESHOOTING = {
  '401 unauthorized': {
    symptom: 'Invalid bot token',
    cause: 'TELEGRAM_BOT_TOKEN is incorrect or revoked',
    solution: 'Get a new token from @BotFather. Format should be: 123456789:ABCdefGHIjklMNOpqrSTUvwxyz123456789',
  },
  '400 bad request: chat not found': {
    symptom: 'Cannot send message to user',
    cause: 'User has blocked the bot or bot was restarted',
    solution: 'User must start chat with bot first. Cannot initiate conversation.',
  },
  'bot was blocked by the user': {
    symptom: 'Cannot reach user',
    cause: 'User blocked the bot',
    solution: 'Cannot send to blocked users. Handle gracefully in your code.',
  },
  'wrong description string_conversion': {
    symptom: 'Inline keyboard callback error',
    cause: 'Invalid callback_data format',
    solution: 'callback_data must be a string, not object or number.',
  },
  'message is not modified': {
    symptom: 'Edit message failed',
    cause: 'New text is same as current text',
    solution: 'This is normal - just catch and ignore this specific error.',
  },
  'message to edit not found': {
    symptom: 'Cannot edit message',
    cause: 'Message was deleted or already edited too many times',
    solution: 'Track message IDs. Cannot edit messages older than 48 hours.',
  },
  'callback query timeout': {
    symptom: 'Callback query not answered',
    cause: 'Handler took too long (>25 seconds)',
    solution: 'Always call answerCallbackQuery quickly, do heavy work after.',
  },
};

export default verifyTelegramAdapter;
