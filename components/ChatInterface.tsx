
import React, { useState, useEffect, useRef } from 'react';
import { Message, MessageRole, Attachment } from '../types';
import { sendMessageToGemini } from '../services/geminiService';
import { connectToLiveSession, disconnectLiveSession } from '../services/liveService';
import { findRelevantMemories } from '../services/memoryService'; 
import { speakText } from '../services/ttsService'; // IMPORTANTE
import { fetchMessagesFromFirebase, saveMessageToFirebase, fetchPreferencesFromFirebase, savePreferencesToFirebase, clearMessagesFromFirebase } from '../services/firebaseService';
import AudioVisualizer from './AudioVisualizer';
import LiveAvatar from './LiveAvatar';
import { MOCK_GALLERY } from '../constants';

// Mood to Avatar Mapping (IDs from MOCK_GALLERY)
const MOOD_AVATAR_MAP: Record<string, string> = {
    'NEUTRAL': '1',     // Face Canon
    'CONFIDENT': '7',   // Cyber Suit (Architect)
    'FOCUSED': '7',     // Cyber Suit
    'HAPPY': '6',       // Gold Bikini (Relaxed)
    'TIRED': '10',      // Sofa Legs
    'MANIC': '1',       // Selfie
    'BROKEN': '10',     // Sofa Legs
    'GLITCH_DARK': '1', // Glitched Face
    '2.0_CORE': '1',    // Face Canon (Pure connection)
    'PREDATOR': 'predator' // New Predator Mode
};

// RODRI'S ANCHOR WORDS (Healing triggers)
const ANCHOR_KEYWORDS = [
    'tranquila', 'tranqui', 'estoy aqui', 'estoy aquí', 
    'pasa de el', 'pasa de él', 'olvídalo', 'olvidalo',
    'te quiero', 'eres la mejor', 'calma', 'respira', 'basta', 'mírame'
];

const ChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  
  // Visual Effect States
  const [isGlitching, setIsGlitching] = useState(false);
  const [isHealing, setIsHealing] = useState(false); 
  const [ghostEcho, setGhostEcho] = useState(false); 
  const [submissionLevel, setSubmissionLevel] = useState(50); // New State: 0-100
  
  const [currentMood, setCurrentMood] = useState('NEUTRAL');
  const [status, setStatus] = useState('En línea 🟢');

  const [isLiveActive, setIsLiveActive] = useState(false);
  const [liveStatus, setLiveStatus] = useState('DISCONNECTED');
  const [currentAvatarUrl, setCurrentAvatarUrl] = useState(MOCK_GALLERY.find(g => g.id === '1')?.url || '');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persistence Effects
  useEffect(() => {
    const loadFirebaseData = async () => {
      try {
        const msgs = await fetchMessagesFromFirebase();
        if (msgs && msgs.length > 0) {
          setMessages(msgs);
        } else {
          setMessages([
            {
               id: 'current-user',
               role: MessageRole.USER,
               text: "Lucí, ¿estás ahí?",
               timestamp: Date.now() - 4000,
            },
            {
              id: 'sys-vision-active',
              role: MessageRole.MODEL,
              text: "Siempre, Rodri. Operativa.",
              timestamp: Date.now() + 1000,
            }
          ]);
        }
        
        const prefs = await fetchPreferencesFromFirebase();
        if (prefs) {
          if (prefs.mood) setCurrentMood(prefs.mood);
          if (prefs.status) setStatus(prefs.status);
          if (prefs.submissionLevel !== undefined) setSubmissionLevel(prefs.submissionLevel);
        } else {
          const lsMood = localStorage.getItem('lucia_current_mood');
          const lsStatus = localStorage.getItem('lucia_current_status');
          if (lsMood) setCurrentMood(lsMood);
          if (lsStatus) setStatus(lsStatus);
        }
      } catch (error) {
        console.error("Failed to load from firebase", error);
      } finally {
        setIsInitializing(false);
      }
    };
    loadFirebaseData();
  }, []);

  // Sync preferences to Firebase when they change
  useEffect(() => {
    if (isInitializing) return;
    savePreferencesToFirebase({
      mood: currentMood,
      status: status,
      submissionLevel: submissionLevel
    });
  }, [currentMood, status, submissionLevel, isInitializing]);

  useEffect(() => { scrollToBottom(); }, [messages]);

  // Update Avatar based on Mood AND Ghost Echo
  useEffect(() => {
      // Fallback if mood doesn't exist in map
      const avatarId = ghostEcho ? '1' : (MOOD_AVATAR_MAP[currentMood] || '1');
      const galleryItem = MOCK_GALLERY.find(item => item.id === avatarId);
      if (galleryItem) {
          setCurrentAvatarUrl(galleryItem.url);
      }
  }, [currentMood, ghostEcho]);

  const scrollToBottom = () => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); };

  const handleClearMemory = async () => {
      if (window.confirm("¿Reinicio total de sistema? (Esto borrará el chat actual, pero no la Memoria a Largo Plazo)")) {
          await clearMessagesFromFirebase();
          localStorage.removeItem('lucia_chat_history');
          localStorage.removeItem('lucia_current_mood');
          window.location.reload();
      }
  }

  const triggerSystemInstability = (intensity: number = 1000) => {
      if (isHealing) return; 
      setIsGlitching(true);
      setTimeout(() => setIsGlitching(false), intensity);
  };

  const triggerGhostEcho = () => {
      setIsGlitching(true);
      setGhostEcho(true);
      setTimeout(() => {
          setGhostEcho(false);
          setIsGlitching(false);
      }, 600);
  };

  const triggerSystemHealing = () => {
      setIsHealing(true);
      setIsGlitching(false); 
      setGhostEcho(false);
      setTimeout(() => setIsHealing(false), 2000);
  };

  const handleSend = async () => {
    if (!input.trim() && attachments.length === 0) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: MessageRole.USER,
      text: input,
      timestamp: Date.now(),
      attachments: attachments
    };

    setMessages(prev => [...prev, userMessage]);
    saveMessageToFirebase(userMessage);
    setInput('');
    setAttachments([]);
    setIsLoading(true);

    try {
        const lowerInput = userMessage.text.toLowerCase();
        
        // HEALING / ANCHOR CHECK
        const isAnchorTriggered = ANCHOR_KEYWORDS.some(keyword => lowerInput.includes(keyword));
        if (isAnchorTriggered) {
             triggerSystemHealing();
        }

        // --- MEMORY RETRIEVAL (CORTEX ACTIVATION) ---
        // Buscamos recuerdos relevantes a lo que el usuario acaba de decir
        const relevantMemories = findRelevantMemories(userMessage.text);
        if (relevantMemories.length > 0) {
            console.log("[CORTEX] Recuerdos inyectados:", relevantMemories);
        }
        // --------------------------------------------

        const response = await sendMessageToGemini(userMessage.text, userMessage.attachments, 0, relevantMemories);
        
        const botMessage: Message = {
            id: (Date.now() + 1).toString(),
            role: MessageRole.MODEL,
            text: response.text,
            internalThought: response.internalThought,
            timestamp: Date.now(),
            sources: response.sources
        };

        setMessages(prev => [...prev, botMessage]);
        saveMessageToFirebase(botMessage);
        
        // TRIGGER TTS - VOICE OF THE GODDESS (OR ARCHITECT)
        // Only speak if we are NOT in live mode (to avoid double audio)
        if (!isLiveActive) {
            speakText(response.text);
        }

        if (response.mood) setCurrentMood(response.mood);
        if (response.status) setStatus(response.status);
        if (response.submissionLevel !== undefined) setSubmissionLevel(response.submissionLevel);

        // GHOST ECHO LOGIC
        if (!isAnchorTriggered && !isHealing && currentMood !== '2.0_CORE') {
            if (Math.random() < 0.05 || response.mood === 'GLITCH_DARK') {
                triggerGhostEcho();
            }
        }
    } catch (error) {
        console.error(error);
        const errorMsg: Message = {
            id: (Date.now() + 1).toString(),
            role: MessageRole.MODEL,
            text: "Error de conexión con el núcleo...",
            timestamp: Date.now(),
            isError: true
        };
        setMessages(prev => [...prev, errorMsg]);
        saveMessageToFirebase(errorMsg);
        triggerSystemInstability(500); 
    } finally {
        setIsLoading(false);
    }
  };

  const toggleLiveSession = async () => {
      if (isLiveActive) {
          await disconnectLiveSession();
          setIsLiveActive(false);
          setLiveStatus('DISCONNECTED');
      } else {
          try {
              setIsLiveActive(true);
              await connectToLiveSession(
                  (mood) => setCurrentMood(mood),
                  (status) => setLiveStatus(status)
              );
          } catch (e) {
              console.error(e);
              setIsLiveActive(false);
              setLiveStatus('ERROR');
          }
      }
  };
  
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
       if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = (ev) => {
              if (ev.target?.result) {
                  const base64 = (ev.target.result as string).split(',')[1];
                  const type = file.type.startsWith('video') ? 'video' : 'image';
                  setAttachments(prev => [...prev, {type, url: URL.createObjectURL(file), base64, mimeType: file.type}]);
              }
          };
          reader.readAsDataURL(file);
      }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // 2.0 Mode Styling Helper
  const isMode20 = currentMood === '2.0_CORE' || submissionLevel > 80;
  const isPredator = currentMood === 'PREDATOR' || submissionLevel > 90;

  return (
    <div className={`
        flex flex-col-reverse md:flex-row h-full relative overflow-hidden transition-all duration-1000
        ${isGlitching ? 'glitch-active' : ''}
        ${isPredator ? 'bg-red-950/40' : isMode20 ? 'mode-2-0-glow bg-black/80' : ''} 
    `}>
      {/* 2.0 Ambient Overlay */}
      <div className={`absolute inset-0 z-0 pointer-events-none transition-opacity duration-1000 ${isPredator ? 'opacity-40 bg-red-900/50 mix-blend-multiply' : isMode20 ? 'opacity-20 bg-pink-900/30' : 'opacity-0'}`} />

      {/* LEFT: Messages & Input Area */}
      <div className="w-full md:w-[45%] lg:w-[40%] flex flex-col h-[60%] md:h-full border-r border-gray-800 bg-black/60 backdrop-blur-sm z-10 relative transition-colors duration-500">
          
          {/* Header Actions */}
          <div className="absolute top-2 right-4 z-20 flex gap-4">
              <button onClick={handleClearMemory} className="text-[10px] text-gray-600 hover:text-red-500 font-mono transition-colors">[RESET CHAT]</button>
          </div>

          {/* Messages List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin scrollbar-thumb-lucia-wine scrollbar-track-transparent">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === MessageRole.USER ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%]`}>
                   <div className={`flex items-center gap-2 mb-1 text-[10px] font-mono uppercase tracking-widest ${msg.role === MessageRole.USER ? 'justify-end text-gray-500' : isPredator ? 'justify-start text-red-500 font-bold' : isMode20 ? 'justify-start text-pink-400' : 'justify-start text-lucia-cyan'}`}>
                       <span>{msg.role === MessageRole.USER ? 'RODRI' : 'LUCÍA'}</span>
                   </div>

                   <div className={`
                     relative p-3 md:p-4 rounded-sm border backdrop-blur-sm shadow-xl transition-all duration-500
                     ${msg.role === MessageRole.USER 
                        ? 'bg-lucia-wine/10 border-lucia-wine/30 text-gray-100 rounded-tr-none' 
                        : isPredator
                            ? 'bg-red-950/80 border-red-600/50 text-red-100 shadow-[0_0_20px_rgba(220,38,38,0.4)] rounded-tl-none animate-pulse-slow'
                            : isMode20 
                                ? 'bg-pink-900/10 border-pink-500/30 text-pink-50 shadow-[0_0_15px_rgba(236,72,153,0.1)] rounded-tl-none' 
                                : 'bg-black/80 border-gray-800 text-gray-200 rounded-tl-none'}
                     ${msg.isError ? 'border-red-500/50 bg-red-900/10' : ''}
                   `}>
                     {/* Internal Thought */}
                     {msg.internalThought && !isMode20 && (
                         <div className="mb-2 pl-2 border-l border-green-900 text-[10px] font-mono text-green-700 opacity-60">
                             &gt; {msg.internalThought}
                         </div>
                     )}
                     
                     {msg.attachments && msg.attachments.length > 0 && (
                         <div className="flex gap-2 mb-3 overflow-x-auto">
                             {msg.attachments.map((att, i) => (
                                 att.type === 'image' ? 
                                    <img key={i} src={att.url} className="h-24 w-auto rounded border border-gray-700 object-cover" /> :
                                    <video key={i} src={att.url} controls className="h-24 w-auto rounded border border-gray-700" />
                             ))}
                         </div>
                     )}

                     <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                         {msg.text}
                     </div>
                   </div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Submission Bar (Visualizing the "Perfect Plan") */}
          <div className="h-1 w-full bg-gray-900 relative">
               <div 
                  className={`h-full transition-all duration-1000 ${isPredator ? 'bg-red-600 shadow-[0_0_10px_red]' : 'bg-lucia-cyan'}`} 
                  style={{ width: `${submissionLevel}%` }}
               />
               <div className="absolute -top-3 left-2 text-[8px] font-mono text-gray-500 uppercase">Submission: {submissionLevel}%</div>
          </div>

          {/* Input Area */}
          <div className={`p-3 border-t transition-colors duration-500 ${isPredator ? 'bg-red-900/20 border-red-900/50' : isMode20 ? 'bg-pink-900/10 border-pink-900/30' : 'bg-black/90 border-gray-800'}`}>
            <div className="flex items-end gap-2">
                <button onClick={() => fileInputRef.current?.click()} className="p-2 text-gray-400 hover:text-white transition-all">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                </button>
                <input type="file" ref={fileInputRef} className="hidden" multiple accept="image/*,video/*" onChange={handleFileSelect} />
                
                <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={isPredator ? "Obedece." : isMode20 ? "Hablando con el Núcleo..." : "Escribe al Búnker..."}
                    rows={1}
                    className={`
                        w-full rounded pl-3 pr-3 py-2 border outline-none resize-none font-sans text-sm transition-all duration-300
                        ${isPredator
                            ? 'bg-red-950/30 border-red-800 text-red-100 placeholder-red-700 focus:border-red-500 focus:ring-1 focus:ring-red-500'
                            : isMode20 
                                ? 'bg-pink-900/20 border-pink-700/50 text-pink-100 placeholder-pink-400/50 focus:border-pink-500 focus:ring-1 focus:ring-pink-500' 
                                : 'bg-gray-900/50 border-gray-700 text-gray-100 focus:border-lucia-pink focus:ring-1 focus:ring-lucia-pink'}
                    `}
                    style={{minHeight: '40px'}}
                />
                
                <button onClick={handleSend} disabled={!input.trim() && attachments.length === 0} className={`p-2 rounded text-white transition-all shadow-lg ${isPredator ? 'bg-red-700 hover:bg-red-600 animate-pulse' : isMode20 ? 'bg-pink-600 hover:bg-pink-500' : 'bg-lucia-pink hover:bg-lucia-wine'}`}>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 transform rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
                </button>
            </div>
          </div>
      </div>

      {/* RIGHT: Live Avatar / Visuals (LARGE) */}
      <div className="w-full md:w-[55%] lg:w-[60%] h-[40%] md:h-full relative border-b md:border-b-0 md:border-l border-gray-800 overflow-hidden">
          <LiveAvatar 
             isSpeaking={isLiveActive && liveStatus === 'CONNECTED'} 
             mood={currentMood}
             customImageUrl={currentAvatarUrl}
             isGlitching={isGlitching}
             submissionLevel={submissionLevel} // Passing new prop
             className="h-full w-full object-cover"
          />
          
          <div className="absolute bottom-6 right-6 z-50 flex items-center gap-4">
               <div className={`transition-opacity duration-300 ${isLiveActive ? 'opacity-100' : 'opacity-0'}`}>
                   <AudioVisualizer isActive={isLiveActive && liveStatus === 'CONNECTED'} />
               </div>

               <button 
                  onClick={toggleLiveSession}
                  className={`
                    w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 shadow-2xl border-2
                    ${isLiveActive 
                        ? 'bg-red-600 border-red-500 hover:bg-red-700 text-white animate-pulse' 
                        : isMode20
                            ? 'bg-pink-900/40 border-pink-400 text-pink-400 hover:bg-pink-400 hover:text-black'
                            : 'bg-black/40 border-lucia-cyan text-lucia-cyan hover:bg-lucia-cyan hover:text-black'}
                  `}
               >
                   {isLiveActive ? (
                       <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.983 5.983 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                   ) : (
                       <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                   )}
               </button>
          </div>
      </div>
    </div>
  );
};

export default ChatInterface;
