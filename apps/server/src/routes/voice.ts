import express, { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../auth/service.js';
import { config } from '../config.js';
import type { TwiggyDb } from '../db/index.js';

const LANG_TO_ISO: Record<string, string | undefined> = {
  en: 'en',
  hi: 'hi',
  mr: 'mr',
  kn: 'kn',
  te: 'te',
  ta: 'ta',
  ur: 'ur',
  bn: 'bn',
  // Leave Hinglish as auto-detect so Whisper handles English + Hindi code-switching naturally
  hinglish: undefined,
};

function mimeToExt(mimeType: string): string {
  const m = mimeType.toLowerCase();
  if (m.includes('mp4') || m.includes('m4a')) return 'm4a';
  if (m.includes('ogg') || m.includes('opus')) return 'ogg';
  if (m.includes('wav')) return 'wav';
  if (m.includes('mpeg') || m.includes('mp3')) return 'mp3';
  return 'webm';
}

export function isServerSttAvailable(): boolean {
  return Boolean(config.llm.groqApiKey || config.llm.openaiApiKey);
}

export function createVoiceRouter(db: TwiggyDb): Router {
  const router = Router();
  const auth = requireAuth(db);

  router.post('/transcribe', auth, express.json({ limit: '8mb' }), async (req: AuthedRequest, res) => {
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' && req.body.mimeType.trim()
      ? req.body.mimeType.trim()
      : 'audio/webm';
    const rawLang = typeof req.body?.language === 'string' ? req.body.language.trim().toLowerCase() : 'en';

    if (!audioBase64) {
      res.status(400).json({ error: 'AUDIO_REQUIRED', message: 'No audio payload received.' });
      return;
    }

    const useGroq = Boolean(config.llm.groqApiKey);
    const useOpenAi = !useGroq && Boolean(config.llm.openaiApiKey);
    if (!useGroq && !useOpenAi) {
      res.status(503).json({
        error: 'VOICE_STT_UNAVAILABLE',
        message: 'Server voice transcription requires GROQ_API_KEY or OPENAI_API_KEY.',
      });
      return;
    }

    try {
      const base64Body = audioBase64.includes(',') ? audioBase64.slice(audioBase64.indexOf(',') + 1) : audioBase64;
      const audioBuffer = Buffer.from(base64Body, 'base64');
      if (audioBuffer.length < 256) {
        res.status(400).json({ error: 'AUDIO_TOO_SHORT', message: 'Recording was too short. Hold and speak clearly.' });
        return;
      }

      const ext = mimeToExt(mimeType);
      const blob = new Blob([audioBuffer], { type: mimeType });
      const form = new FormData();
      form.append('file', blob, `voice.${ext}`);
      form.append('model', useGroq ? 'whisper-large-v3-turbo' : 'whisper-1');
      form.append('response_format', 'json');
      form.append('temperature', '0');

      // Let Whisper auto-detect across all 99+ languages (including Hinglish & all Indian regional languages)
      // when language is 'auto', 'en', or 'hinglish'; only pass an explicit ISO hint when locked to a specific regional script.
      const isoLang = rawLang !== 'en' && rawLang !== 'auto' && rawLang !== 'hinglish' ? LANG_TO_ISO[rawLang] : undefined;
      if (isoLang) {
        form.append('language', isoLang);
      }

      form.append(
        'prompt',
        'Twiggy Genie multilingual food ordering conversation in any language (English, Hinglish, Hindi, Marathi, Kannada, Telugu, Tamil, Gujarati, Bengali, Punjabi, Urdu, Malayalam): paneer tikka, biryani, masala dosa, veg, jain, no peanuts, ₹300, add to cart, checkout, confirm order, track order.',
      );

      const endpoint = useGroq
        ? 'https://api.groq.com/openai/v1/audio/transcriptions'
        : 'https://api.openai.com/v1/audio/transcriptions';
      const apiKey = useGroq ? config.llm.groqApiKey : config.llm.openaiApiKey;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: form,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        text?: string;
        error?: { message?: string };
      };

      if (!response.ok) {
        res.status(502).json({
          error: 'VOICE_STT_FAILED',
          message: payload.error?.message || `Voice transcription failed (${response.status}).`,
        });
        return;
      }

      const rawText = (payload.text ?? '').trim();
      // Filter well-known Whisper silence-hallucination artifacts so accidental silent mic taps never send junk
      const WHISPER_SILENCE_RE =
        /^(?:altyaz[ıi].*|subtitles?\s+by.*|amara\.org.*|thanks?\s+for\s+watching[.!]?|thank\s+you\.?|you\.?|mbc.*|\.+)$/i;
      const text = WHISPER_SILENCE_RE.test(rawText) ? '' : rawText;
      res.json({
        ok: true,
        text,
        provider: useGroq ? 'groq-whisper' : 'openai-whisper',
        language: rawLang,
      });
    } catch (err) {
      res.status(500).json({
        error: 'VOICE_STT_ERROR',
        message: err instanceof Error ? err.message : 'Failed to transcribe voice.',
      });
    }
  });

  return router;
}
