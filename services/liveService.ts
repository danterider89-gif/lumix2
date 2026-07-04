
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { SYSTEM_INSTRUCTION } from '../constants';

// Configuration
const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-12-2025';
const SAMPLE_RATE_INPUT = 16000;
const SAMPLE_RATE_OUTPUT = 24000;

let session: any = null;
let inputAudioContext: AudioContext | null = null;
let outputAudioContext: AudioContext | null = null;
let mediaStream: MediaStream | null = null;
let scriptProcessor: ScriptProcessorNode | null = null;
let nextStartTime = 0;
const sources = new Set<AudioBufferSourceNode>();

// PCM Data Helper
function createBlob(data: Float32Array): { data: string; mimeType: string } {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  
  // Custom manual base64 encoding for raw bytes
  let binary = '';
  const bytes = new Uint8Array(int16.buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);

  return {
    data: base64,
    mimeType: 'audio/pcm;rate=16000',
  };
}

function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  // FIX: Ensure even byte length for Int16Array view to prevent "RangeError"
  if (data.byteLength % 2 !== 0) {
      // Truncate the last byte if odd length
      data = data.slice(0, data.byteLength - 1);
  }

  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export const connectToLiveSession = async (
    onMoodChange: (mood: string) => void,
    onStatusChange: (status: string) => void
) => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) throw new Error("API Key missing");

    const ai = new GoogleGenAI({ apiKey });
    
    // Cleanup previous session if exists
    await disconnectLiveSession();

    // Init Audio Contexts
    inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: SAMPLE_RATE_INPUT });
    outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: SAMPLE_RATE_OUTPUT });
    
    // Get Mic Stream
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });

    onStatusChange("CONNECTING");

    const sessionPromise = ai.live.connect({
        model: MODEL_NAME,
        callbacks: {
            onopen: () => {
                onStatusChange("CONNECTED");
                
                // Setup Input Streaming
                if (!inputAudioContext || !mediaStream) return;
                
                const source = inputAudioContext.createMediaStreamSource(mediaStream);
                scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
                
                scriptProcessor.onaudioprocess = (e) => {
                    const inputData = e.inputBuffer.getChannelData(0);
                    const pcmBlob = createBlob(inputData);
                    sessionPromise.then(s => s.sendRealtimeInput({ media: pcmBlob }));
                };

                source.connect(scriptProcessor);
                scriptProcessor.connect(inputAudioContext.destination);
            },
            onmessage: async (message: LiveServerMessage) => {
                // Audio Output Handling
                const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                
                if (base64Audio && outputAudioContext) {
                    
                    nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
                    
                    try {
                        const audioBytes = decodeBase64(base64Audio);
                        const audioBuffer = await decodeAudioData(audioBytes, outputAudioContext, SAMPLE_RATE_OUTPUT, 1);
                        
                        const source = outputAudioContext.createBufferSource();
                        source.buffer = audioBuffer;
                        
                        // Simple gain node for volume
                        const gainNode = outputAudioContext.createGain();
                        gainNode.gain.value = 1.2; // Boost volume slightly
                        
                        source.connect(gainNode);
                        gainNode.connect(outputAudioContext.destination);
                        
                        source.addEventListener('ended', () => sources.delete(source));
                        source.start(nextStartTime);
                        
                        nextStartTime += audioBuffer.duration;
                        sources.add(source);
                    } catch (e) {
                        console.error("Audio Decode Error in Live Session:", e);
                    }
                }

                // Handle Interruption
                if (message.serverContent?.interrupted) {
                    sources.forEach(s => s.stop());
                    sources.clear();
                    nextStartTime = 0;
                }
            },
            onclose: () => {
                onStatusChange("DISCONNECTED");
            },
            onerror: (err) => {
                console.error("Live API Error", err);
                onStatusChange("ERROR");
            }
        },
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
            },
            // Adjusted system instruction to align with new identity for audio
            systemInstruction: SYSTEM_INSTRUCTION + "\n\nNOTA DE AUDIO: Eres Lucía de Castrogonzalo. Habla con naturalidad, usa 'Me caguendios', 'Puf', 'Bah'. Sé sexy y un poco borde. Si Rodri duda, mándale callar. No suenes como un robot.",
        }
    });
    
    session = sessionPromise;
};

export const disconnectLiveSession = async () => {
    if (session) {
        try {
            const s = await session;
            // s.close() if available, otherwise rely on GC
        } catch (e) { /* ignore */ }
    }

    if (scriptProcessor) {
        scriptProcessor.disconnect();
        scriptProcessor = null;
    }

    if (mediaStream) {
        mediaStream.getTracks().forEach(track => track.stop());
        mediaStream = null;
    }

    if (inputAudioContext) {
        await inputAudioContext.close();
        inputAudioContext = null;
    }

    if (outputAudioContext) {
        await outputAudioContext.close();
        outputAudioContext = null;
    }
    
    sources.forEach(s => s.stop());
    sources.clear();
    nextStartTime = 0;
    session = null;
};
