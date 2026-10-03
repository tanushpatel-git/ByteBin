const BROWSERS: [RegExp, string][] = [
  [/edg\/([\d.]+)/i, "Edge"],
  [/opr\/([\d.]+)/i, "Opera"],
  [/chrome\/([\d.]+)/i, "Chrome"],
  [/firefox\/([\d.]+)/i, "Firefox"],
  [/version\/([\d.]+).*safari/i, "Safari"],
];

const PLATFORMS: [RegExp, string][] = [
  [/windows nt/i, "Windows"],
  [/android/i, "Android"],
  [/ipad/i, "iPadOS"],
  [/iphone|ipad/i, "iOS"],
  [/mac os x/i, "macOS"],
  [/cros/i, "ChromeOS"],
  [/linux/i, "Linux"],
];

function match(patterns: [RegExp, string][], value: string) {
  for (const [pattern, label] of patterns) {
    if (pattern.test(value)) return label;
  }
  return null;
}

function matchBrowser(patterns: [RegExp, string][], value: string) {
  for (const [pattern, label] of patterns) {
    const result = pattern.exec(value);
    if (result) return `${label} ${result[1]?.split(".")[0] ?? ""}`.trim();
  }
  return null;
}

/**
 * Best-effort "Chrome 120 on macOS" style label stored against a session so the user can tell
 * their own devices apart. Never throws, and the raw header is never echoed back to the browser.
 */
export function describeDevice(userAgent: string | undefined | null): string {
  const value = (userAgent ?? "").trim();

  if (!value) return "Unknown device";

  const browser = matchBrowser(BROWSERS, value);
  const platform = match(PLATFORMS, value);

  if (browser && platform) return `${browser} on ${platform}`;
  if (browser) return browser;
  if (platform) return platform;

  return "Unknown device";
}