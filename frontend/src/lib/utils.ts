/**
 * Get full URL for an attachment
 * Handles both relative and absolute URLs
 */
export function getAttachmentUrl(url: string): string {
  // If already absolute, return as is
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }

  // Get API URL
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  
  // Server-side: use env or default
  if (typeof window === 'undefined') {
    const baseUrl = envUrl || 'http://localhost:5000';
    return url.startsWith('/') ? `${baseUrl}${url}` : `${baseUrl}/${url}`;
  }

  // Client-side: detect environment
  const currentOrigin = window.location.origin;
  const isLocalhost = currentOrigin.includes('localhost') || currentOrigin.includes('127.0.0.1');

  // Priority 1: Use env URL if set (production)
  if (envUrl && envUrl !== 'http://localhost:5000' && !isLocalhost) {
    return url.startsWith('/') ? `${envUrl}${url}` : `${envUrl}/${url}`;
  }

  // Priority 2: Localhost development
  if (isLocalhost) {
    const baseUrl = 'http://localhost:5000';
    return url.startsWith('/') ? `${baseUrl}${url}` : `${baseUrl}/${url}`;
  }

  // Priority 3: Same origin (for reverse proxy)
  return url.startsWith('/') ? `${currentOrigin}${url}` : `${currentOrigin}/${url}`;
}

