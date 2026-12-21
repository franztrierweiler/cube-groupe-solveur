// Voix de synthèse (API Web Speech).
export const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

let voice = null;
function pickVoice() {
  const voices = speechSynthesis.getVoices();
  voice =
    voices.find((v) => v.lang === 'fr-FR' && /natural|google|microsoft/i.test(v.name)) ||
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('fr')) ||
    null;
}
if (speechAvailable) {
  pickVoice();
  speechSynthesis.addEventListener('voiceschanged', pickVoice);
}

export function speak(text, onEnd) {
  if (!speechAvailable) {
    onEnd?.();
    return;
  }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  if (voice) u.voice = voice;
  u.onend = () => onEnd?.();
  speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (speechAvailable) speechSynthesis.cancel();
}
