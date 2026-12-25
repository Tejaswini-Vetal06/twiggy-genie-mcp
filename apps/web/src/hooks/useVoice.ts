import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LANGUAGES, type AppLanguage } from '../i18n';

interface SpeechRecEvent {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal?: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecEvent) => void) | null;
  onerror: ((e: { error?: string; message?: string }) => void) | null;
  onend: (() => void) | null;
}

function describeSpeechError(code: string | undefined, lang: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission denied (error: not-allowed). Click the lock icon in your browser address bar → Allow Microphone.';
    case 'no-speech':
      return 'No speech detected (error: no-speech). Tap the mic and speak clearly.';
    case 'audio-capture':
      return 'No microphone found (error: audio-capture). Check that your mic is connected and enabled.';
    case 'network':
      return 'Speech service network error (error: network). Check your internet connection or try Google Chrome.';
    case 'language-not-supported':
      return `Voice recognition language "${lang}" is not supported by this browser engine (error: language-not-supported). Try Google Chrome or Edge.`;
    case 'aborted':
      return 'Listening stopped.';
    default:
      return `Voice input error: ${code || 'unknown'}.`;
  }
}

export function inferSpeechLangFromText(text: string, defaultSpeechLang: string): string {
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN';
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te-IN';
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta-IN';
  if (/[\u0900-\u097F]/.test(text)) {
    // Distinguish Marathi vs Hindi Devanagari markers
    if (/(आहे|तुम्हाला|तुमच्या|पाहिजे|आवडेल|नक्की|माझी|पदार्थ|जेवण|शेंगदाणे|काढ)/.test(text)) {
      return 'mr-IN';
    }
    return 'hi-IN';
  }
  return defaultSpeechLang;
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\*\*/g, '')
    .replace(/[*_`#~>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/₹\s*([\d,]+)/g, '$1 rupees ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 420);
}

export function useVoice(
  onTranscript: (text: string, meta: { speechLang: string; editBeforeSend: boolean }) => void,
  langCode: AppLanguage = 'en',
) {
  const langCfg = LANGUAGES[langCode] ?? LANGUAGES.en;
  const speechLang = langCfg.speechLang;

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [ttsEnabled, setTtsEnabledState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('twiggy_tts_enabled') === '1';
  });
  const [editBeforeSend, setEditBeforeSendState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('twiggy_voice_edit_first') === '1';
  });
  const [lastTranscript, setLastTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recRef = useRef<SpeechRecLike | null>(null);
  const userStoppedRef = useRef(false);

  const w = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  const SpeechCtor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => SpeechRecLike) | undefined;
  const supported = Boolean(SpeechCtor);
  const ttsApiSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!ttsApiSupported) return;
    const loadVoices = () => {
      try {
        const list = window.speechSynthesis.getVoices() ?? [];
        setVoices(list);
      } catch {
        setVoices([]);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      if (window.speechSynthesis.onvoiceschanged === loadVoices) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, [ttsApiSupported]);

  const pickBestVoice = useCallback(
    (targetBcp47: string, fallbackList: string[] = ['en-IN']): { voice: SpeechSynthesisVoice | null; exact: boolean } => {
      if (!voices.length) return { voice: null, exact: false };
      const targetLower = targetBcp47.toLowerCase();
      const targetPrefix = targetLower.split('-')[0];

      // Prefer fast local OS voices first (avoids 1-3s cloud TTS startup latency), then remote/Google voices
      const exactMatches = voices.filter(
        (v) =>
          v.lang.toLowerCase() === targetLower ||
          v.lang.toLowerCase().replace('_', '-').startsWith(`${targetPrefix}-`) ||
          v.lang.toLowerCase() === targetPrefix,
      );
      if (exactMatches.length > 0) {
        const localExact = exactMatches.find((v) => v.localService);
        return { voice: localExact ?? exactMatches[0], exact: true };
      }

      for (const fb of fallbackList) {
        const fbLower = fb.toLowerCase();
        const fbPrefix = fbLower.split('-')[0];
        const fbMatches = voices.filter(
          (v) =>
            v.lang.toLowerCase() === fbLower ||
            v.lang.toLowerCase().replace('_', '-').startsWith(`${fbPrefix}-`),
        );
        if (fbMatches.length > 0) {
          const localFb = fbMatches.find((v) => v.localService);
          return { voice: localFb ?? fbMatches[0], exact: false };
        }
      }

      return { voice: voices.find((v) => v.localService) ?? voices[0] ?? null, exact: false };
    },
    [voices],
  );

  const voiceCapability = useMemo(() => {
    const picked = pickBestVoice(speechLang, langCfg.ttsFallbackLangs);
    return {
      sttSupported: supported,
      ttsSupported: ttsApiSupported,
      hasExactTtsVoice: picked.exact,
      matchedVoiceName: picked.voice?.name ?? null,
      matchedVoiceLang: picked.voice?.lang ?? null,
      totalSystemVoices: voices.length,
    };
  }, [pickBestVoice, speechLang, langCfg.ttsFallbackLangs, supported, ttsApiSupported, voices.length]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel error
      }
    }
    setSpeaking(false);
    setSpeakingMessageId(null);
  }, []);

  const stopListening = useCallback(() => {
    userStoppedRef.current = true;
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onstart = null;
        rec.onend = null;
        rec.stop();
      } catch {
        try {
          rec.abort?.();
        } catch {
          // Ignore already-stopped error
        }
      }
    }
    setListening(false);
    setInterimText('');
  }, []);

  const stopAll = useCallback(() => {
    stopListening();
    stopSpeaking();
  }, [stopListening, stopSpeaking]);

  const setTtsEnabled = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setTtsEnabledState((prev) => {
        const value = typeof next === 'function' ? next(prev) : next;
        if (typeof window !== 'undefined') {
          localStorage.setItem('twiggy_tts_enabled', value ? '1' : '0');
        }
        if (!value) stopSpeaking();
        return value;
      });
    },
    [stopSpeaking],
  );

  const setEditBeforeSend = useCallback((next: boolean) => {
    setEditBeforeSendState(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('twiggy_voice_edit_first', next ? '1' : '0');
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);
  const clearLastTranscript = useCallback(() => setLastTranscript(''), []);

  const toggleListening = useCallback(async () => {
    if (listening || speaking) {
      stopAll();
      return;
    }

    setError(null);
    if (!SpeechCtor) {
      setError('Web Speech API is not supported in this browser. Please use Google Chrome or Microsoft Edge.');
      return;
    }

    if (
      typeof window !== 'undefined' &&
      !window.isSecureContext &&
      location.hostname !== 'localhost' &&
      location.hostname !== '127.0.0.1'
    ) {
      setError('Microphone requires HTTPS or http://localhost.');
      return;
    }

    stopSpeaking();

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (permErr) {
        const name = permErr instanceof Error ? permErr.name : 'PermissionError';
        setError(`Microphone access failed (${name}). Allow microphone access in browser settings and retry.`);
        return;
      }
    }

    try {
      userStoppedRef.current = false;
      const rec = new SpeechCtor();
      rec.lang = speechLang;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setListening(true);
        setInterimText('');
        setError(null);
      };

      rec.onresult = (event) => {
        let interim = '';
        let finalTranscript = '';
        const startIdx = event.resultIndex ?? 0;
        for (let i = startIdx; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res?.[0]?.transcript ?? '';
          if (res?.isFinal) finalTranscript += text;
          else interim += text;
        }
        if (interim) setInterimText(interim.trim());
        if (finalTranscript.trim()) {
          const cleaned = finalTranscript.trim();
          setInterimText('');
          setLastTranscript(cleaned);
          onTranscript(cleaned, { speechLang, editBeforeSend });
        }
      };

      rec.onerror = (event) => {
        const code = event?.error;
        if (userStoppedRef.current && code === 'aborted') return;
        setError(describeSpeechError(code, speechLang));
        recRef.current = null;
        setListening(false);
        setInterimText('');
      };

      rec.onend = () => {
        recRef.current = null;
        setListening(false);
        setInterimText('');
      };

      recRef.current = rec;
      rec.start();
    } catch (startErr) {
      const msg = startErr instanceof Error ? startErr.message : 'Unable to start speech recognition';
      setError(`Could not start microphone: ${msg}`);
      recRef.current = null;
      setListening(false);
    }
  }, [SpeechCtor, speechLang, editBeforeSend, listening, speaking, onTranscript, stopAll, stopSpeaking]);

  const speakMessage = useCallback(
    (messageId: string | null, text: string, forceSpeak = false, overrideLangCode?: AppLanguage) => {
      if ((!ttsEnabled && !forceSpeak) || !ttsApiSupported) return;
      if (forceSpeak && speaking && speakingMessageId === messageId) {
        stopSpeaking();
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const plain = stripMarkdownForSpeech(text);
        if (!plain) return;

        const effectiveCfg = overrideLangCode ? (LANGUAGES[overrideLangCode] ?? langCfg) : langCfg;
        const targetSpeechLang = overrideLangCode
          ? effectiveCfg.speechLang
          : inferSpeechLangFromText(plain, effectiveCfg.speechLang);
        const picked = pickBestVoice(targetSpeechLang, effectiveCfg.ttsFallbackLangs);

        const utter = new SpeechSynthesisUtterance(plain);
        // Always set utter.lang to the target BCP-47 language so Chrome/Edge select the matching engine
        utter.lang = targetSpeechLang;
        if (picked.voice && (picked.exact || !/[\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF]/.test(plain))) {
          utter.voice = picked.voice;
        }
        utter.rate = 1.12;
        utter.onstart = () => {
          setSpeaking(true);
          setSpeakingMessageId(messageId);
        };
        utter.onend = () => {
          setSpeaking(false);
          setSpeakingMessageId(null);
        };
        utter.onerror = () => {
          setSpeaking(false);
          setSpeakingMessageId(null);
        };
        window.speechSynthesis.speak(utter);
      } catch {
        setSpeaking(false);
        setSpeakingMessageId(null);
      }
    },
    [ttsEnabled, ttsApiSupported, speaking, speakingMessageId, stopSpeaking, pickBestVoice, langCfg],
  );

  // Stop stale speech cleanly whenever selected language changes
  useEffect(() => {
    stopSpeaking();
  }, [langCode, stopSpeaking]);

  const speak = useCallback(
    (text: string) => {
      speakMessage(null, text, false);
    },
    [speakMessage],
  );

  useEffect(() => {
    return () => {
      stopAll();
    };
  }, [stopAll]);

  return {
    supported,
    speechLang,
    voiceCapability,
    listening,
    speaking,
    speakingMessageId,
    interimText,
    lastTranscript,
    clearLastTranscript,
    editBeforeSend,
    setEditBeforeSend,
    error,
    clearError,
    ttsEnabled,
    setTtsEnabled,
    toggleListening,
    stopAll,
    stopSpeaking,
    speak,
    speakMessage,
  };
}
