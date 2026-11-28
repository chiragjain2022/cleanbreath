import type { Language } from '../types';

export type ApiErrorContext = 'aqi' | 'plan' | 'chat' | 'community' | 'search';

/**
 * Converts network, timeout, HTTP, or upstream API errors into warm,
 * plain-language messages without exposing raw stack traces or JSON syntax errors.
 */
export function formatFriendlyApiError(
  err: unknown,
  context: ApiErrorContext,
  language: Language = 'en'
): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const lower = raw.toLowerCase();

  const isBlocked =
    lower.includes('blocked') ||
    lower.includes('safety') ||
    lower.includes('prohibited_content') ||
    lower.includes('content_blocked');

  const isOffline =
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    lower.includes('offline');

  const isTimeout =
    (err instanceof DOMException && err.name === 'AbortError') ||
    lower.includes('aborterror') ||
    lower.includes('timed out') ||
    lower.includes('timeout');

  const isNetwork =
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed');

  const isQuota =
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted') ||
    lower.includes('429');

  const isKeyIssue =
    lower.includes('api key') ||
    lower.includes('api_key') ||
    lower.includes('permission_denied') ||
    lower.includes('403');

  const isTechnicalParse =
    lower.includes('unexpected token') ||
    lower.includes('json') ||
    lower.includes('syntaxerror') ||
    lower.includes('http 5');

  if (isBlocked) {
    return language === 'hi'
      ? 'सुरक्षा नीति के कारण यह उत्तर रोका गया। कृपया अपना प्रश्न वायु गुणवत्ता या घरेलू सुरक्षा के संदर्भ में दोबारा लिखें।'
      : 'That response was filtered for safety. Please rephrase your question around air quality or household smog protection.';
  }

  if (isOffline) {
    if (context === 'aqi') {
      return language === 'hi'
        ? 'आप अभी ऑफ़लाइन हैं। सहेजा गया डेटा दिखाया जा रहा है, या आप AQI स्वयं दर्ज कर सकते हैं।'
        : 'You appear to be offline. Showing saved data where available, or you can enter your local AQI manually.';
    }
    return language === 'hi'
      ? 'आप अभी ऑफ़लाइन हैं। ऑनलाइन आते ही कृपया फिर से कोशिश करें।'
      : 'You appear to be offline. Please reconnect and try again.';
  }

  if (isTimeout) {
    if (context === 'aqi') {
      return language === 'hi'
        ? 'लाइव वायु डेटा लाने में उम्मीद से अधिक समय लग रहा है। कृपया फिर से कोशिश करें या अपना AQI स्वयं दर्ज करें।'
        : 'Live air-quality data is taking longer than expected. Please try again or enter your local AQI manually.';
    }
    return language === 'hi'
      ? 'अनुरोध में समय अधिक लग गया। कृपया कुछ सेकंड बाद फिर से कोशिश करें।'
      : 'That request timed out. Please wait a moment and try again.';
  }

  if (isNetwork) {
    if (context === 'aqi') {
      return language === 'hi'
        ? 'इंटरनेट कनेक्शन या Open-Meteo सर्वर तक पहुँच नहीं हो पाई। आप फिर से कोशिश कर सकते हैं या AQI स्वयं दर्ज कर सकते हैं।'
        : 'Could not reach the Open-Meteo air-quality service. Check your connection, try again, or enter your AQI manually.';
    }
    return language === 'hi'
      ? 'कनेक्शन में समस्या आ रही है। कृपया अपना इंटरनेट जांचें और फिर से कोशिश करें।'
      : 'We could not connect right now. Please check your internet connection and try again.';
  }

  if (isQuota) {
    return language === 'hi'
      ? 'अभी AI सेवा की कोटा सीमा पूरी हो गई है। कृपया थोड़ी देर बाद फिर प्रयास करें या Settings > Secrets में बिलिंग-सक्षम API कुंजी चुनें।'
      : 'The AI service has reached its temporary quota limit. Please retry shortly or select a billing-enabled API key in Settings > Secrets.';
  }

  if (isKeyIssue) {
    return language === 'hi'
      ? 'Gemini API कुंजी उपलब्ध या मान्य नहीं है। कृपया Settings > Secrets में अपनी कुंजी जांचें।'
      : 'Gemini API access is not configured right now. Please check your key in Settings > Secrets.';
  }

  // If the server already returned a clean human-readable message, preserve it
  if (raw && !isTechnicalParse && !lower.startsWith('open-meteo returned http') && raw.length <= 240) {
    return raw;
  }

  switch (context) {
    case 'aqi':
      return language === 'hi'
        ? 'लाइव Open-Meteo वायु डेटा अभी उपलब्ध नहीं है। आप फिर से कोशिश कर सकते हैं या स्थानीय AQI स्वयं दर्ज कर सकते हैं।'
        : 'Live Open-Meteo air-quality readings are temporarily unavailable. You can retry or enter your local AQI manually.';
    case 'search':
      return language === 'hi'
        ? 'शहर खोज सेवा अभी व्यस्त है — नीचे दिए गए प्रमुख शहरों में से चुनें।'
        : 'City search is temporarily busy — you can pick from the quick cities below.';
    case 'chat':
      return language === 'hi'
        ? 'अभी CleanBreath से उत्तर नहीं मिल सका। कृपया कुछ सेकंड बाद अपना सवाल फिर भेजें।'
        : 'CleanBreath could not reply right now. Please try sending your question again in a moment.';
    case 'community':
      return language === 'hi'
        ? 'अभी समुदाय कार्य योजना तैयार नहीं हो सकी। कृपया कुछ क्षण बाद फिर से प्रयास करें।'
        : 'Could not build the community action plan right now. Please try again in a moment.';
    case 'plan':
    default:
      return language === 'hi'
        ? 'अभी आपकी व्यक्तिगत योजना तैयार नहीं हो सकी। कृपया "फिर से कोशिश करें" पर क्लिक करें।'
        : 'Could not build your personalised plan right now. Please tap Try again in a moment.';
  }
}
