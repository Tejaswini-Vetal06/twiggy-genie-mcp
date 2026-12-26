import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { LANGUAGES, t as translateKey, type AppLanguage } from '../i18n';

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
      return 'Microphone permission denied. Click the lock icon in your address bar → Allow Microphone.';
    case 'no-speech':
      return 'No speech detected. Tap the mic and speak clearly.';
    case 'audio-capture':
      return 'No microphone found. Check that your mic is connected and enabled.';
    case 'network':
      return 'Browser speech service unavailable. Switching to AI Whisper voice capture.';
    case 'language-not-supported':
      return `Browser voice engine does not support "${lang}".`;
    case 'aborted':
      return 'Listening stopped.';
    default:
      return `Voice input error: ${code || 'unknown'}.`;
  }
}

export function inferSpeechLangFromText(text: string, defaultSpeechLang: string): string {
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN'; // Kannada
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te-IN'; // Telugu
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta-IN'; // Tamil
  if (/[\u0980-\u09FF]/.test(text)) return 'bn-IN'; // Bengali
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu-IN'; // Gujarati
  if (/[\u0A00-\u0A7F]/.test(text)) return 'pa-IN'; // Punjabi
  if (/[\u0D00-\u0D7F]/.test(text)) return 'ml-IN'; // Malayalam
  if (/[\u0600-\u06FF]/.test(text)) return 'ur-IN'; // Urdu / Arabic script
  if (/[\u3040-\u30FF]/.test(text)) return 'ja-JP'; // Japanese
  if (/[\uAC00-\uD7AF]/.test(text)) return 'ko-KR'; // Korean
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh-CN'; // Chinese
  if (/[\u0900-\u097F]/.test(text)) {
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

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read recorded audio'));
    reader.readAsDataURL(blob);
  });
}

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      // Ignore unsupported probe
    }
  }
  return '';
}

export function useVoice(
  onTranscript: (text: string, meta: { speechLang: string; editBeforeSend: boolean }) => void,
  langCode: AppLanguage = 'en',
  preferServerStt = true,
) {
  const langCfg = LANGUAGES[langCode] ?? LANGUAGES.en;
  const speechLang = langCfg.speechLang;

  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceChatActive, setVoiceChatActive] = useState(false);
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
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const silenceIntervalRef = useRef<number | null>(null);
  const maxRecordTimerRef = useRef<number | null>(null);
  const cancelUploadRef = useRef(false);

  const userStoppedRef = useRef(false);
  const latestInterimRef = useRef('');
  const dispatchedFinalRef = useRef(false);

  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;
  const editBeforeSendRef = useRef(editBeforeSend);
  editBeforeSendRef.current = editBeforeSend;
  const voiceChatActiveRef = useRef(voiceChatActive);
  voiceChatActiveRef.current = voiceChatActive;
  const ttsEnabledRef = useRef(ttsEnabled);
  ttsEnabledRef.current = ttsEnabled;
  const startListeningFnRef = useRef<() => void>(() => {});

  const w = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  const SpeechCtor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => SpeechRecLike) | undefined;
  const mediaRecorderSupported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);
  const supported = Boolean(SpeechCtor) || mediaRecorderSupported;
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

  const cleanupMediaMonitor = useCallback(() => {
    if (silenceIntervalRef.current !== null) {
      window.clearInterval(silenceIntervalRef.current);
      silenceIntervalRef.current = null;
    }
    if (maxRecordTimerRef.current !== null) {
      window.clearTimeout(maxRecordTimerRef.current);
      maxRecordTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, []);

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

  const stopListening = useCallback(
    (discardAudio = false) => {
      userStoppedRef.current = true;

      // Stop Whisper MediaRecorder (if active)
      const mr = mediaRecRef.current;
      if (mr) {
        cancelUploadRef.current = discardAudio;
        mediaRecRef.current = null;
        try {
          if (mr.state !== 'inactive') mr.stop();
        } catch {
          cleanupMediaMonitor();
        }
      } else {
        cleanupMediaMonitor();
      }

      // Stop browser Web Speech API (if active)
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
        // If user already spoke interim words before stopping, deliver them instead of discarding!
        if (!discardAudio && !dispatchedFinalRef.current && latestInterimRef.current.trim()) {
          const fallbackText = latestInterimRef.current.trim();
          dispatchedFinalRef.current = true;
          setLastTranscript(fallbackText);
          onTranscriptRef.current(fallbackText, {
            speechLang,
            editBeforeSend: editBeforeSendRef.current,
          });
        }
      }

      latestInterimRef.current = '';
      setListening(false);
      setInterimText('');
    },
    [cleanupMediaMonitor, speechLang],
  );

  // Clicking Stop / turning mic off stops hands-free talk mode, recording, AND Genie's speech
  const stopAll = useCallback(() => {
    setVoiceChatActive(false);
    voiceChatActiveRef.current = false;
    stopListening(false);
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

  const startWhisperRecording = useCallback(async () => {
    if (!mediaRecorderSupported) {
      setError('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      cancelUploadRef.current = false;

      const mimeType = pickRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const effectiveMime = recorder.mimeType || mimeType || 'audio/webm';
      mediaRecRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        cleanupMediaMonitor();
        setListening(false);
        setInterimText('');
        if (cancelUploadRef.current) return;

        const blob = new Blob(audioChunksRef.current, { type: effectiveMime });
        audioChunksRef.current = [];
        if (blob.size < 400) {
          setError('No voice captured — tap the mic, speak clearly, then tap Stop (or pause 2 seconds).');
          return;
        }

        setTranscribing(true);
        setError(null);
        try {
          const base64 = await blobToBase64(blob);
          const res = await api.transcribeVoice(base64, effectiveMime, langCode);
          const text = (res.text ?? '').trim();
          if (!text) {
            setError('Could not hear clear words. Tap the mic and try speaking closer to the microphone.');
            return;
          }
          setLastTranscript(text);
          // In live voice conversation mode, always send directly to Twiggy Genie without waiting for manual Enter!
          onTranscriptRef.current(text, {
            speechLang,
            editBeforeSend: voiceChatActiveRef.current ? false : editBeforeSendRef.current,
          });
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Voice transcription failed. Please try again.');
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start(250);
      setListening(true);
      setInterimText(translateKey(langCode, 'voice.speakNowHint'));
      setError(null);

      // Smart silence auto-stop: once speech starts, auto-stop after ~1.8s of quiet
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          src.connect(analyser);
          const samples = new Uint8Array(analyser.fftSize);
          let heardSpeech = false;
          let silentSince: number | null = null;
          const startedAt = Date.now();

          silenceIntervalRef.current = window.setInterval(() => {
            if (!mediaRecRef.current || mediaRecRef.current.state !== 'recording') return;
            analyser.getByteTimeDomainData(samples);
            let sum = 0;
            for (let i = 0; i < samples.length; i++) {
              const v = (samples[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / samples.length);
            const now = Date.now();
            if (rms > 0.025) {
              heardSpeech = true;
              silentSince = null;
            } else if (heardSpeech) {
              if (silentSince === null) silentSince = now;
              else if (now - silentSince > 1700 && now - startedAt > 1200) {
                stopListening(false);
              }
            }
          }, 150);
        }
      } catch {
        // Silence detector is optional; manual Stop and 15s cap still work
      }

      // Safety cap at 15 seconds per utterance
      maxRecordTimerRef.current = window.setTimeout(() => {
        if (mediaRecRef.current && mediaRecRef.current.state === 'recording') {
          stopListening(false);
        }
      }, 15_000);
    } catch (permErr) {
      cleanupMediaMonitor();
      setListening(false);
      const name = permErr instanceof Error ? permErr.name : 'PermissionError';
      setError(`Microphone access failed (${name}). Click the lock icon in your browser bar → Allow Microphone.`);
    }
  }, [cleanupMediaMonitor, langCode, mediaRecorderSupported, speechLang, stopListening]);

  const startWebSpeech = useCallback(() => {
    if (!SpeechCtor) {
      void startWhisperRecording();
      return;
    }

    try {
      userStoppedRef.current = false;
      latestInterimRef.current = '';
      dispatchedFinalRef.current = false;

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
        if (interim) {
          latestInterimRef.current = interim.trim();
          setInterimText(interim.trim());
        }
        if (finalTranscript.trim()) {
          const cleaned = finalTranscript.trim();
          dispatchedFinalRef.current = true;
          latestInterimRef.current = '';
          setInterimText('');
          setLastTranscript(cleaned);
          onTranscriptRef.current(cleaned, {
            speechLang,
            editBeforeSend: voiceChatActiveRef.current ? false : editBeforeSendRef.current,
          });
        }
      };

      rec.onerror = (event) => {
        const code = event?.error;
        if (userStoppedRef.current && code === 'aborted') return;
        recRef.current = null;
        setListening(false);
        setInterimText('');
        // Automatically fall back to Groq Whisper if browser Web Speech API fails with network/unsupported error!
        if ((code === 'network' || code === 'service-not-allowed' || code === 'language-not-supported') && mediaRecorderSupported) {
          void startWhisperRecording();
          return;
        }
        setError(describeSpeechError(code, speechLang));
      };

      rec.onend = () => {
        recRef.current = null;
        setListening(false);
        if (!userStoppedRef.current && !dispatchedFinalRef.current && latestInterimRef.current.trim()) {
          const fallbackText = latestInterimRef.current.trim();
          dispatchedFinalRef.current = true;
          setLastTranscript(fallbackText);
          onTranscriptRef.current(fallbackText, {
            speechLang,
            editBeforeSend: editBeforeSendRef.current,
          });
        }
        latestInterimRef.current = '';
        setInterimText('');
      };

      recRef.current = rec;
      // Start synchronously inside user click gesture (never await getUserMedia before rec.start())
      rec.start();
    } catch {
      recRef.current = null;
      setListening(false);
      if (mediaRecorderSupported) {
        void startWhisperRecording();
      } else {
        setError('Could not start voice recognition.');
      }
    }
  }, [SpeechCtor, mediaRecorderSupported, speechLang, startWhisperRecording]);

  const toggleListening = useCallback(async () => {
    if (listening || speaking) {
      stopAll();
      return;
    }

    if (transcribing) return;

    setError(null);
    if (!supported) {
      setError('Microphone voice input is not supported in this browser.');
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
    // Whenever user speaks via mic, auto-enable spoken replies so Genie talks back naturally!
    if (!ttsEnabled) {
      setTtsEnabled(true);
    }

    // Prefer Groq Whisper server STT when available (works in 100% of browsers & embedded webviews + auto-detects 99+ languages!)
    if (preferServerStt && mediaRecorderSupported) {
      await startWhisperRecording();
      return;
    }

    startWebSpeech();
  }, [
    listening,
    speaking,
    transcribing,
    supported,
    ttsEnabled,
    preferServerStt,
    mediaRecorderSupported,
    stopAll,
    stopSpeaking,
    setTtsEnabled,
    startWhisperRecording,
    startWebSpeech,
  ]);

  startListeningFnRef.current = () => {
    if (preferServerStt && mediaRecorderSupported) {
      void startWhisperRecording();
    } else {
      startWebSpeech();
    }
  };

  const toggleVoiceChat = useCallback(async () => {
    if (voiceChatActive) {
      stopAll();
      return;
    }
    setError(null);
    setVoiceChatActive(true);
    voiceChatActiveRef.current = true;
    setTtsEnabled(true);
    stopSpeaking();
    if (preferServerStt && mediaRecorderSupported) {
      await startWhisperRecording();
    } else {
      startWebSpeech();
    }
  }, [voiceChatActive, stopAll, setTtsEnabled, stopSpeaking, preferServerStt, mediaRecorderSupported, startWhisperRecording, startWebSpeech]);

  const speakMessage = useCallback(
    (messageId: string | null, text: string, forceSpeak = false, overrideLangCode?: AppLanguage) => {
      if ((!ttsEnabledRef.current && !voiceChatActiveRef.current && !forceSpeak) || !ttsApiSupported) return;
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
          // In Hands-Free "Talk to Genie" mode, automatically start listening again once Genie finishes speaking!
          if (voiceChatActiveRef.current) {
            window.setTimeout(() => {
              if (voiceChatActiveRef.current) {
                startListeningFnRef.current();
              }
            }, 350);
          }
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
      stopListening(true);
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    supported,
    speechLang,
    voiceCapability,
    listening,
    transcribing,
    speaking,
    voiceChatActive,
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
    toggleVoiceChat,
    stopAll,
    stopSpeaking,
    speak,
    speakMessage,
  };
}
