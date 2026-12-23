import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function useVoice(onTranscript: (text: string) => void, lang = 'en-IN') {
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [ttsEnabled, setTtsEnabledState] = useState(false);
  const recRef = useRef<SpeechRecLike | null>(null);

  const w = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  const SpeechCtor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => SpeechRecLike) | undefined;
  const supported = Boolean(SpeechCtor);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const stopListening = useCallback(() => {
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        if (typeof rec.abort === 'function') rec.abort();
        rec.stop();
      } catch {
        // Ignore already-stopped recognition errors
      }
    }
    setListening(false);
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

  const toggleListening = useCallback(() => {
    if (listening || speaking) {
      // Mic off instantly stops BOTH listening and speaking
      stopAll();
      return;
    }
    if (!SpeechCtor) return;
    stopSpeaking();
    try {
      const rec = new SpeechCtor();
      rec.lang = lang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) onTranscript(transcript);
      };
      rec.onerror = () => {
        recRef.current = null;
        setListening(false);
      };
      rec.onend = () => {
        recRef.current = null;
        setListening(false);
      };
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      recRef.current = null;
      setListening(false);
    }
  }, [SpeechCtor, lang, listening, speaking, onTranscript, stopAll, stopSpeaking]);

  const speak = useCallback(
    (text: string) => {
      if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const plain = text.replace(/\*\*/g, '').replace(/[*_`#]/g, '').replace(/₹/g, 'rupees ').slice(0, 320);
      const utter = new SpeechSynthesisUtterance(plain);
      utter.lang = lang;
      utter.rate = 1.05;
      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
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
    ttsEnabled,
    setTtsEnabled,
    toggleListening,
    stopAll,
    stopSpeaking,
    speak,
  };
}
