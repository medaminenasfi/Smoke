export function getSessionConnectionMessage(supabaseUrl: string): string {
  try {
    const url = new URL(supabaseUrl);
    if (isPrivateNetworkHost(url.hostname)) {
      return `Local Supabase at ${url.hostname}:${url.port || '80'} is not responding. Start Docker Desktop, then run “npx supabase start” in this project. For Expo Go, keep your phone and computer on the same Wi-Fi and use the computer’s current LAN IP in .env.`;
    }
  } catch {
    // App configuration validation reports malformed URLs before this point.
  }

  return 'Could not connect to Supabase. Check your internet connection and the project URL in .env, then retry.';
}

export function isAuthConnectionFailure(error: unknown): boolean {
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String(error.message).toLowerCase()
      : error instanceof Error
        ? error.message.toLowerCase()
        : '';
  return /authretryablefetcherror|fetch failed|network|timed? ?out|timeout/i.test(
    message,
  );
}

function isPrivateNetworkHost(host: string): boolean {
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.startsWith('127.') ||
    host.startsWith('169.254.')
  ) {
    return true;
  }
  const octets = host.split('.').map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet))) {
    return false;
  }
  return (
    octets[0] === 10 ||
    (octets[0] === 192 && octets[1] === 168) ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
  );
}
