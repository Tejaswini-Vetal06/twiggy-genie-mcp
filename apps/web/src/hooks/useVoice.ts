import { useCallback, useEffect, useRef, useState } from 'react';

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
      return 'Microphone permission denied (error: not-allowed). Click the lock icon in Chrome address bar → Allow Microphone.';
    case 'no-speech':
      return 'No speech detected (error: no-speech). Tap the mic and speak clearly.';
    case 'audio-capture':
      return 'No microphone found (error: audio-capture). Check that your mic is connected and enabled.';
    case 'network':
      return 'Speech service network error (error: network). Check your internet connection or try Chrome.';
    case 'language-not-supported':
      return `Voice language "${lang}" is not supported by this browser (error: language-not-supported). Try English (en-IN) or Hindi (hi-IN).`;
    case 'aborted':
      return 'Listening stopped.';
    default:
      return `Voice input error: ${code || 'unknown'}.`;
  }
}

export function useVoice(onTranscript: (text: string) => void, lang = 'en-IN') {
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [ttsEnabled, setTtsEnabledState] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecLike | null>(null);
  const userStoppedRef = useRef(false);

  const w = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  const SpeechCtor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => SpeechRecLike) | undefined;
  const supported = Boolean(SpeechCtor);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel error
      }
    }
    setSpeaking(false);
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
        if (!value) stopSpeaking();
        return value;
      });
    },
    [stopSpeaking],
  );

  const clearError = useCallback(() => setError(null), []);

  const toggleListening = useCallback(async () => {
    // Second tap stops BOTH listening and speaking immediately
    if (listening || speaking) {
      stopAll();
      return;
    }

    setError(null);
    if (!SpeechCtor) {
      setError('Web Speech API is not supported in this browser. Please use Google Chrome or Edge.');
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
      setError('Microphone requires HTTPS or http://localhost.');
      return;
    }

    stopSpeaking();

    // Explicit permission preflight so Chrome surfaces exact mic errors immediately
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (permErr) {
        const name = permErr instanceof Error ? permErr.name : 'PermissionError';
        setError(`Microphone access failed (${name}). Allow microphone access in Chrome settings and retry.`);
        return;
      }
    }

    try {
      userStoppedRef.current = false;
      const rec = new SpeechCtor();
      rec.lang = lang;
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
          setInterimText('');
          onTranscript(finalTranscript.trim());
        }
      };

      rec.onerror = (event) => {
        const code = event?.error;
        if (userStoppedRef.current && code === 'aborted') return;
        setError(describeSpeechError(code, lang));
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
  }, [SpeechCtor, lang, listening, speaking, onTranscript, stopAll, stopSpeaking]);

  const speak = useCallback(
    (text: string) => {
      if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const plain = text.replace(/\*\*/g, '').replace(/[*_`#]/g, '').replace(/₹/g, 'rupees ').slice(0, 320);
        const utter = new SpeechSynthesisUtterance(plain);
        utter.lang = lang;
        utter.rate = 1.05;
        utter.onstart = () => setSpeaking(true);
        utter.onend = () => setSpeaking(false);
        utter.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setSpeaking(false);
      }
    },
    [ttsEnabled, lang],
  );

  useEffect(() => {
    return () => {
      stopAll();
    };
  }, [stopAll]);

  return {
    supported,
    listening,
    speaking,
    interimText,
    error,
    clearError,
    ttsEnabled,
    setTtsEnabled,
    toggleListening,
    stopAll,
    stopSpeaking,
    speak,
  };
}
