import { ExternalAdapter } from '../types.js';

export const telegramAdapter: ExternalAdapter = {
  id: 'telegram',
  name: 'Telegram Bot API',
  category: 'messaging',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Telegram Bot API',
    description: 'Telegram Bot API is a HTTP-based interface for creating chatbots that can interact with users on the Telegram platform, supporting messages, media, inline queries, and more.',
    useCases: [
      'Customer support chatbots',
      'Notification delivery',
      'Interactive menu systems',
      'Newsletter broadcasts',
      'Team communication bots',
      'Payment integration',
    ],
    whenToPrefer: [
      'Building chatbot interfaces',
      'Need real-time user interaction',
      'Want built-in keyboard interfaces',
      'Need Telegram channel broadcasting',
      'Simple notification needs',
    ],
    website: 'https://core.telegram.org/bots',
    documentationUrl: 'https://core.telegram.org/bots/api',
  },

  envVars: [
    {
      name: 'TELEGRAM_BOT_TOKEN',
      description: 'Bot API token from BotFather',
      required: true,
      sensitive: true,
      example: '1234567890:ABCdefGHIjklMNOpqrSTUvwxyz123456789',
    },
    {
      name: 'TELEGRAM_WEBHOOK_SECRET',
      description: 'Secret for webhook verification',
      required: false,
      sensitive: true,
    },
  ],

  envVarSecrets: ['TELEGRAM_BOT_TOKEN'],

  setupSteps: [
    {
      order: 1,
      title: 'Create Bot with BotFather',
      description: 'Message @BotFather on Telegram and follow prompts to create bot',
      command: 'Send "/newbot" to @BotFather',
      estimatedTime: '5 minutes',
    },
    {
      order: 2,
      title: 'Get Bot Token',
      description: 'Copy the token provided by BotFather',
      estimatedTime: '1 minute',
    },
    {
      order: 3,
      title: 'Configure Webhook',
      description: 'Set webhook URL for your bot or use polling',
      command: 'curl -F "url=https://your-domain.com/webhooks/telegram" https://api.telegram.org/bot<token>/setWebhook',
      estimatedTime: '10 minutes',
    },
    {
      order: 4,
      title: 'Test Bot',
      description: 'Send /start to your bot on Telegram',
      estimatedTime: '2 minutes',
    },
  ],

  setupNotes: [
    'Bots cannot initiate conversations - users must first message them',
    'Use webhook mode for production, polling for development',
    'Implement proper error handling for robustness',
    'Consider using a bot framework like grammY or Telegraf',
  ],

  testStrategy: {
    unitTests: [
      'Message parsing logic',
      'Command handling',
      'Inline keyboard generation',
      'Callback query processing',
    ],
    integrationTests: [
      'Send message operations',
      'Webhook handling',
      'Command responses',
      'Inline query handling',
    ],
    mockStrategy: 'Use Telegram test environment or mock bot API',
    fixtures: ['telegram-test-users.json'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Test bot connection',
      command: 'curl "https://api.telegram.org/bot<token>/getMe"',
    },
    {
      type: 'connection-test',
      description: 'Get bot info',
      command: 'curl "https://api.telegram.org/bot<token>/getWebhookInfo"',
    },
  ],

  failureModes: [
    {
      symptom: 'Bot not responding',
      cause: 'Webhook not configured, token invalid, or server down',
      solution: 'Verify TELEGRAM_BOT_TOKEN, check webhook URL, ensure server is running',
      severity: 'critical',
    },
    {
      symptom: 'API request failed',
      cause: 'Rate limiting or invalid method call',
      solution: 'Implement exponential backoff, check API documentation',
      severity: 'medium',
    },
    {
      symptom: 'Message too long',
      cause: 'Exceeding Telegram message length limits',
      solution: 'Split messages or use document instead',
      severity: 'low',
    },
    {
      symptom: 'Bot blocked by user',
      cause: 'User blocked the bot',
      solution: 'Cannot send to blocked users; handle gracefully',
      severity: 'low',
    },
  ],

  localCaveats: {
    limitations: [
      'Webhooks need public URL (use ngrok)',
      'Polling can miss messages during development',
    ],
    requiredServices: ['ngrok for webhook testing', 'Telegram app'],
    emulationOptions: ['Use polling in dev', 'Use Telegram test environment'],
  },

  productionCaveats: {
    requirements: [
      'Configure HTTPS webhook endpoint',
      'Implement proper error handling',
      'Set up message queuing for high volume',
    ],
    monitoring: [
      'Track message delivery',
      'Monitor API error rates',
      'Set up alerts for bot failures',
    ],
    scalingConsiderations: [
      'Telegram handles message delivery',
      'Consider message queuing for high traffic bots',
      'Use long polling as fallback',
    ],
    securityConsiderations: [
      'Never expose bot token publicly',
      'Validate all incoming webhook data',
      'Implement rate limiting to prevent abuse',
      'Sanitize user inputs',
    ],
  },

  integrationTemplate: {
    packageName: 'grammy',
    imports: [
      "import { Bot } from 'grammy';",
    ],
    clientSetup: `import { Bot, Keyboard, InlineKeyboard } from 'grammy';

export const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN!);

// Set up webhook in production
if (process.env.NODE_ENV === 'production') {
  bot.api.setWebhook(\`https://your-domain.com/webhooks/telegram/\${process.env.TELEGRAM_BOT_TOKEN}\`);
}`,
    basicUsage: `// Handle commands
bot.command('start', async (ctx) => {
  await ctx.reply('Welcome! I am your bot.');
});

// Handle messages
bot.on('message', async (ctx) => {
  const text = ctx.message.text;
  await ctx.reply(\`You said: \${text}\`);
});

// Handle callbacks (inline keyboard)
bot.callbackQuery('confirm', async (ctx) => {
  await ctx.answerCallbackQuery({ text: 'Confirmed!' });
  await ctx.editMessageText('Order confirmed!');
});

// Inline keyboard example
bot.command('menu', async (ctx) => {
  const keyboard = new InlineKeyboard()
    .text('Option 1', 'opt1')
    .text('Option 2', 'opt2')
    .row()
    .url('Open Website', 'https://example.com');

  await ctx.reply('Choose an option:', { reply_markup: keyboard });
});

// Send notification (proactive)
const chatId = '123456789';
await bot.api.sendMessage(chatId, 'This is a notification!');

// Webhook handler (Express)
app.post('/webhooks/telegram/:token', async (req, res) => {
  if (req.params.token !== process.env.TELEGRAM_BOT_TOKEN) {
    return res.status(403).send('Forbidden');
  }
  // Grammy auto-handles webhook updates
  res.sendStatus(200);
});

// Use with Express
import { hydrateApi } from 'grammy';
const hydratedBot = hydrateApi(bot);
app.use(hydratedBot.middleware());`,
    envExample: `# Telegram Bot Configuration
TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrSTUvwxyz123456789
TELEGRAM_WEBHOOK_SECRET=your_webhook_secret`,
  },
};

export default telegramAdapter;
