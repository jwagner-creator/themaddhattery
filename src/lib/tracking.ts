// Ad-conversion tracking for event quote requests.
// Fill in the label from Google Ads (Goals → Conversions → your action → Tag setup),
// e.g. 'AW-18542539113/AbC123xyz'. Leave '' until then; nothing is sent to Google Ads.
const QUOTE_CONVERSION_SEND_TO = 'AW-18542539113/ZmDwCMKFrdMdEOni4olF';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackQuoteRequest(value?: number) {
  try {
    // For Google Tag Manager triggers (event name: quote_request)
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'quote_request', value: value ?? undefined, currency: 'USD' });
    // Direct Google Ads conversion (only when a label has been set)
    if (QUOTE_CONVERSION_SEND_TO && typeof window.gtag === 'function') {
      window.gtag('event', 'conversion', {
        send_to: QUOTE_CONVERSION_SEND_TO,
        value: value ?? undefined,
        currency: 'USD',
      });
    }
  } catch { /* tracking must never break the form */ }
}

// Funnel events for Google Analytics 4 (quote_builder_start, quote_form_open)
const fired = new Set<string>();
export function trackOnce(name: string) {
  try {
    if (fired.has(name)) return;
    fired.add(name);
    if (typeof window.gtag === 'function') window.gtag('event', name);
  } catch { /* never break the page */ }
}
