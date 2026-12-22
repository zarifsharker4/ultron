/** Browser text-to-speech helpers. Native Android uses TextToSpeech; this is the web fallback. */

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' code block ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*_>~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speakText(text: string, lang?: string): void {
  if (!ttsSupported() || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(stripMarkdown(text).slice(0, 4000));
    utterance.lang = lang || (typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US');
    utterance.rate = 1;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Speech is optional. Never break chat because of it.
  }
}

export function stopTts(): void {
  try {
    if (ttsSupported()) window.speechSynthesis.cancel();
  } catch {
    // Ignore.
  }
}