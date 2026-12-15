// Unified API Client for AssetOrbit
// Dynamically resolves production Vercel /api vs local development, attaching JWT auth tokens

export const PROD_API = 'https://asset-orbit-app.vercel.app/api';

export const getBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/$/, '');
  }
  if (typeof window !== 'undefined') {
    // 1. Check if running inside Capacitor Android/iOS Native Webview or mobile app
    const isNativeMobile = Boolean(
      window.Capacitor || 
      window.Android || 
      window.location.protocol === 'capacitor:' || 
      window.location.protocol === 'ionic:' ||
      (window.location.hostname === 'localhost' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent))
    );
    if (isNativeMobile) {
      return PROD_API;
    }

    // 2. In production Vercel or custom domain deployment
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return `${window.location.origin}/api`;
    }
  }
  return '/api';
};

export const API_BASE = getBaseUrl();

export function getAuthToken() {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem('assetorbit_session_token') || localStorage.getItem('assetorbit_token') || null;
}

export async function apiRequest(endpoint, options = {}) {
  const currentBase = getBaseUrl();
  const url = endpoint.startsWith('http') ? endpoint : `${currentBase}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const token = getAuthToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Configurable client-side timeout (default 8s, larger for image uploads)
  const timeoutMs = options.timeoutMs || 8000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal
    }).catch(() => null);

    // Only fallback to PROD_API on localhost when local fetch failed, timed out, returned 404, or returned non-JSON (Vite HTML error)
    const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const localContentType = response ? (response.headers.get('content-type') || '') : '';
    const shouldFallback = !response || response.status === 404 || (response.status >= 500 && !localContentType.includes('application/json'));
    if (shouldFallback && isLocalhost && !url.startsWith(PROD_API)) {
      const fallbackUrl = `${PROD_API}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
      try {
        const fallbackCtrl = new AbortController();
        const fallbackTimeout = setTimeout(() => fallbackCtrl.abort(), timeoutMs);
        const cloudResponse = await fetch(fallbackUrl, {
          ...options,
          headers,
          signal: fallbackCtrl.signal
        });
        clearTimeout(fallbackTimeout);
        if (cloudResponse) {
          response = cloudResponse;
        }
      } catch (err) {}
    }

    if (!response) {
      return { ok: false, status: 0, offline: true, error: 'Network request failed' };
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, status: response.status, offline: true, error: 'Non-JSON response' };
    }

    const data = await response.json().catch(() => ({}));
    return {
      ok: response.ok,
      status: response.status,
      data: data.data !== undefined ? data.data : data,
      raw: data,
      error: data.message || data.error || ''
    };
  } catch (error) {
    console.warn(`[AssetOrbit API] Request notice for ${endpoint}:`, error.message);
    return {
      ok: false,
      status: 0,
      offline: true,
      error: error.message
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export const api = {
  get: (endpoint, opts = {}) => apiRequest(endpoint, { method: 'GET', ...opts }),
  post: (endpoint, body, opts = {}) => apiRequest(endpoint, { method: 'POST', body: JSON.stringify(body), ...opts }),
  put: (endpoint, body, opts = {}) => apiRequest(endpoint, { method: 'PUT', body: JSON.stringify(body), ...opts }),
  patch: (endpoint, body, opts = {}) => apiRequest(endpoint, { method: 'PATCH', body: JSON.stringify(body), ...opts }),
  delete: (endpoint, opts = {}) => apiRequest(endpoint, { method: 'DELETE', ...opts })
};
