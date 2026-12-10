export const REMOTE_PAGES = {
  usage: 'https://junki-t.net/SmartPhoneApps/SeatChange/usage.html',
  info: 'https://junki-t.net/SmartPhoneApps/SeatChange/info.php',
} as const;

export type PageNavigation = { action: 'allow' } | { action: 'block' } | { action: 'navigate'; uri: string };

// No navigation is handed to Linking / the external browser.
export function pageNavigation(url: string, isTopFrame = true): PageNavigation {
  if (url === 'about:blank') return { action: 'allow' };
  try {
    const target = new URL(url);
    if (target.protocol === 'https:') return { action: 'allow' };
    if (isTopFrame && target.protocol === 'http:' && ['junki-t.net', 'www.junki-t.net'].includes(target.hostname)) {
      target.protocol = 'https:';
      return { action: 'navigate', uri: target.toString() };
    }
  } catch { /* Block malformed / non-web URLs. */ }
  return { action: 'block' };
}
