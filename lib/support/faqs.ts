export const SUPPORT_CATEGORIES = [
  'Account & Profile',
  'Stocks & Market Data',
  'Watchlist',
  'Paper Trading',
  'Portfolio',
  'Price Alerts',
  'Notifications',
  'Technical Issues',
  'Security & Privacy',
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export interface FaqEntry {
  id: string;
  category: SupportCategory;
  question: string;
  answer: string;
}

export const DEFAULT_FAQS: FaqEntry[] = [
  {
    id: 'acc-1',
    category: 'Account & Profile',
    question: 'How do I update my profile details or profile picture?',
    answer:
      'Open My Account from the sidebar or top-right avatar, then select "View personal profile details" to update your name, avatar, or account preferences.',
  },
  {
    id: 'acc-2',
    category: 'Account & Profile',
    question: 'How do I reset my password if I forgot it?',
    answer:
      'Go to the Sign In page and click "Forgot password". Enter your registered email address to receive a password reset link.',
  },
  {
    id: 'mkt-1',
    category: 'Stocks & Market Data',
    question: 'Which Indian stocks and indices are supported?',
    answer:
      'EquityWars supports NSE stocks (.NS), BSE stocks (.BO), and major Indian indices including NIFTY 50, NIFTY BANK, NIFTY IT, and SENSEX.',
  },
  {
    id: 'mkt-2',
    category: 'Stocks & Market Data',
    question: 'Are market quotes live or delayed?',
    answer:
      'During NSE/BSE market hours (9:15 AM – 3:30 PM IST), quotes are fetched from the configured market data provider and may be delayed. Outside market hours, the latest closing data is displayed.',
  },
  {
    id: 'wl-1',
    category: 'Watchlist',
    question: 'How do I organize stocks into different watchlists?',
    answer:
      'Click the watchlist icon on any stock to open the "Add Stock to" selector, where you can assign the stock to existing lists or create a new watchlist tab.',
  },
  {
    id: 'pt-1',
    category: 'Paper Trading',
    question: 'Does Paper Trading use real money?',
    answer:
      'No. Paper Trading uses a virtual INR balance so you can practice Market, Limit, and Stop-Loss orders without any real financial risk.',
  },
  {
    id: 'pt-2',
    category: 'Paper Trading',
    question: 'What happens to Limit or Stop-Loss orders when the market is closed?',
    answer:
      'Pending Limit and Stop-Loss simulated orders remain in your Order Book until market conditions match your trigger/limit price or you cancel them.',
  },
  {
    id: 'pf-1',
    category: 'Portfolio',
    question: 'How is Portfolio P&L calculated?',
    answer:
      'Portfolio P&L compares your average buy price against the latest market price (LTP) for each recorded holding.',
  },
  {
    id: 'al-1',
    category: 'Price Alerts',
    question: 'How do I create a price alert for a stock?',
    answer:
      'Open any stock chart and click the Alerts button in the toolbar, or visit the Alerts page to set crosses above, crosses below, or percentage movement alerts.',
  },
  {
    id: 'nt-1',
    category: 'Notifications',
    question: 'Where can I manage my notification preferences?',
    answer:
      'Go to My Account → Settings to configure your notification preferences.',
  },
  {
    id: 'tech-1',
    category: 'Technical Issues',
    question: 'What should I do if a chart or page fails to load?',
    answer:
      'Try refreshing the page or switching timeframes. If the issue persists, submit a Bug Report ticket with a screenshot from this Support Center.',
  },
  {
    id: 'sec-1',
    category: 'Security & Privacy',
    question: 'Who can view my support tickets and attachments?',
    answer:
      'Only you and authorized EquityWars support administrators can access your tickets, conversation messages, and uploaded attachments.',
  },
];
