/**
 * Voice Service for FarmDirect Multilingual Voice Assistant
 * Implements Web Speech API (SpeechRecognition) and SpeechSynthesis (TTS)
 * with robust browser support, language fallbacks, and simulation utilities.
 */

// Supported language codes and names
export const SUPPORTED_LANGUAGES = [
  { code: 'auto', name: 'Auto Detect (தானியங்கு / स्वचालित)', script: 'Multilingual' },
  { code: 'ta-IN', name: 'Tamil (தமிழ்)', script: 'Tamil', flag: '🌾' },
  { code: 'en-IN', name: 'English (India)', script: 'Latin', flag: '🇮🇳' },
  { code: 'hi-IN', name: 'Hindi (हिन्दी)', script: 'Devanagari', flag: '🇮🇳' },
  { code: 'te-IN', name: 'Telugu (తెలుగు)', script: 'Telugu', flag: '🇮🇳' },
  { code: 'kn-IN', name: 'Kannada (ಕನ್ನಡ)', script: 'Kannada', flag: '🇮🇳' },
  { code: 'ml-IN', name: 'Malayalam (മലയാളം)', script: 'Malayalam', flag: '🇮🇳' },
  { code: 'mr-IN', name: 'Marathi (मराठी)', script: 'Devanagari', flag: '🇮🇳' },
  { code: 'bn-IN', name: 'Bengali (বাংলা)', script: 'Bengali', flag: '🇮🇳' },
];

class VoiceService {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.isSpeaking = false;
    this.synthesis = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.availableVoices = [];
    this.loadVoices();
  }

  loadVoices() {
    if (!this.synthesis) return;
    this.availableVoices = this.synthesis.getVoices();
    if (this.synthesis.onvoiceschanged !== undefined) {
      this.synthesis.onvoiceschanged = () => {
        this.availableVoices = this.synthesis.getVoices();
      };
    }
  }

  isSpeechRecognitionSupported() {
    if (typeof window === 'undefined') return false;
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  isSpeechSynthesisSupported() {
    if (typeof window === 'undefined') return false;
    return !!window.speechSynthesis;
  }

  /**
   * Start listening to farmer's voice
   * @param {Object} options - { lang, onStart, onResult, onError, onEnd }
   */
  startListening({ lang = 'ta-IN', onStart, onResult, onError, onEnd }) {
    if (this.isListening) {
      this.stopListening();
    }

    if (!this.isSpeechRecognitionSupported()) {
      if (onError) onError(new Error('Speech recognition is not supported in this browser. You can use direct voice simulation or text input.'));
      return false;
    }

    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.lang = lang === 'auto' ? 'ta-IN' : lang;

      this.recognition.onstart = () => {
        this.isListening = true;
        if (onStart) onStart();
      };

      this.recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        const text = finalTranscript.trim() || interimTranscript.trim();
        const isFinal = !!finalTranscript.trim();
        if (onResult) onResult({ transcript: text, isFinal, rawEvent: event });
      };

      this.recognition.onerror = (event) => {
        this.isListening = false;
        let errorMessage = event.error || 'Voice recognition error';
        if (event.error === 'not-allowed') {
          errorMessage = 'Microphone permission denied. Please allow microphone access or use voice test simulator.';
        } else if (event.error === 'no-speech') {
          errorMessage = 'No speech detected. Please speak closer to the microphone.';
        }
        if (onError) onError(new Error(errorMessage));
      };

      this.recognition.onend = () => {
        this.isListening = false;
        if (onEnd) onEnd();
      };

      this.recognition.start();
      return true;
    } catch (err) {
      this.isListening = false;
      if (onError) onError(err);
      return false;
    }
  }

  stopListening() {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch (e) {
        // Ignore stop errors
      }
    }
    this.isListening = false;
  }

  /**
   * Speak a phrase in the specified language using SpeechSynthesis
   * @param {string} text - text to speak
   * @param {string} lang - BCP 47 language code (e.g. 'ta-IN', 'hi-IN', 'en-IN')
   * @param {Function} onStart - callback when speech starts
   * @param {Function} onEnd - callback when speech finishes
   */
  speak(text, lang = 'ta-IN', onStart, onEnd) {
    if (!this.synthesis || !text) {
      if (onEnd) setTimeout(onEnd, 300);
      return;
    }

    // Cancel any previous utterance
    this.synthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.95; // slightly slower for clearer farmer understanding
    utterance.pitch = 1.0;

    // Find best voice match
    const voices = this.availableVoices.length > 0 ? this.availableVoices : this.synthesis.getVoices();
    const primaryCode = lang.split('-')[0].toLowerCase();

    let matchedVoice = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
    if (!matchedVoice) {
      matchedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(primaryCode));
    }
    if (!matchedVoice && (primaryCode === 'ta' || primaryCode === 'hi' || primaryCode === 'te')) {
      // Fall back to Indian English voice or general voice if Indian language not installed
      matchedVoice = voices.find((v) => v.lang.toLowerCase() === 'en-in' || v.lang.toLowerCase().includes('india'));
    }

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => {
      this.isSpeaking = true;
      if (onStart) onStart();
    };

    utterance.onend = () => {
      this.isSpeaking = false;
      if (onEnd) onEnd();
    };

    utterance.onerror = (e) => {
      this.isSpeaking = false;
      if (onEnd) onEnd(e);
    };

    this.synthesis.speak(utterance);
  }

  stopSpeaking() {
    if (this.synthesis) {
      this.synthesis.cancel();
      this.isSpeaking = false;
    }
  }
}

export const voiceService = new VoiceService();
export default voiceService;
