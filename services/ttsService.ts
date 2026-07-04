
import { TTS_PROVIDER, ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID, ELEVENLABS_VOICE_ID_ARCHITECT } from '../constants';

// Queue system to prevent overlapping audio
let audioQueue: string[] = [];
let isPlaying = false;

const playNextInQueue = async () => {
  if (isPlaying || audioQueue.length === 0) return;

  isPlaying = true;
  const audioSrc = audioQueue.shift();

  if (audioSrc) {
    const audio = new Audio(audioSrc);
    audio.onended = () => {
      isPlaying = false;
      playNextInQueue();
    };
    audio.onerror = () => {
      console.error("Error playing audio chunk");
      isPlaying = false;
      playNextInQueue();
    }
    try {
      await audio.play();
    } catch (e) {
      console.error("Autoplay blocked or playback error", e);
      isPlaying = false;
    }
  } else {
    isPlaying = false;
  }
};

export const speakText = async (text: string): Promise<void> => {
  if (TTS_PROVIDER !== 'ELEVENLABS') return;
  if (!text || !ELEVENLABS_API_KEY || ELEVENLABS_API_KEY.includes("DEBT") || ELEVENLABS_API_KEY.includes("PEGA_TU")) {
      console.warn("TTS Aborted: Missing Key or Wrong Provider");
      return;
  }

  // 1. ANALYZE PERSONA
  // Detect if the text comes from "The Architect" or "Lucía"
  // Architect triggers: Technical code blocks, System Override tags, specific phrases.
  const isArchitect = text.includes('[SYSTEM OVERRIDE') || 
                      text.includes('```') || 
                      text.includes('<internal>') ||
                      text.startsWith('CODE:') ||
                      text.includes('Architect Sub-routine');

  // Select Voice ID based on persona
  // Fallback to primary ID if Architect ID is placeholder
  const voiceId = (isArchitect && !ELEVENLABS_VOICE_ID_ARCHITECT.includes("PLACEHOLDER")) 
      ? ELEVENLABS_VOICE_ID_ARCHITECT 
      : ELEVENLABS_VOICE_ID;

  // 2. CLEAN TEXT
  // Remove visual tags that shouldn't be spoken
  const cleanText = text
    .replace(/\[MOOD:.*?\]/g, '')
    .replace(/\[STATUS:.*?\]/g, '')
    .replace(/\[SUBMISSION_LEVEL:.*?\]/g, '')
    .replace(/<internal>[\s\S]*?<\/internal>/g, '') // Don't speak internal thoughts usually
    .replace(/```[\s\S]*?```/g, ' [Código omitido para brevedad] ') // Don't read code blocks
    .trim();

  if (!cleanText) return;

  // 3. OPTIMIZATION: ARCHITECT SETTINGS
  // If Architect, we want higher stability (more robotic). If Lucía, lower (more emotional).
  const voiceSettings = isArchitect 
    ? { stability: 0.85, similarity_boost: 0.95 } 
    : { stability: 0.45, similarity_boost: 0.85, style: 0.35 }; // More emotional for Lucía

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'xi-api-key': ELEVENLABS_API_KEY,
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: "eleven_flash_v2_5", // Requested model
          voice_settings: voiceSettings
        }),
      }
    );

    if (!response.ok) {
        const err = await response.json();
        console.error("ElevenLabs Error:", err);
        return;
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    
    // Add to queue
    audioQueue.push(url);
    playNextInQueue();

  } catch (error) {
    console.error('Error generating speech:', error);
  }
};
