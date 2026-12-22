/** Actions that Ultron must never do without a clear yes from the user. */

export const SENSITIVE_ACTION_RULES = [
  'Payments, banking and any money movement',
  'Reading or entering passwords, PINs or OTPs',
  'Deleting accounts, chats, keys or models',
  'Sending messages or emails to other people',
  'Installing or uninstalling apps',
  'Changing system settings',
  'Sharing files outside this phone',
  'Granting permissions automatically',
];

export const NEVER_ALLOWED = [
  'Confirm a payment automatically',
  'Read password fields (they are masked)',
  'Auto-accept permission dialogs',
  'Auto-answer OTPs or verification codes',
  'Attack another person device, account or network',
];

export function isSensitiveAction(text: string): boolean {
  const t = text.toLowerCase();
  const words = [
    'pay', 'payment', 'bank', 'password', 'pin', 'otp', 'delete account', 'delete data',
    'send email', 'send message', 'install app', 'uninstall', 'system setting', 'share file',
  ];
  return words.some((w) => t.includes(w));
}