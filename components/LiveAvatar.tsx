
import React, { useState, useEffect, useRef } from 'react';
import { saveAvatarMediaToDB, getAvatarMediaFromDB, clearAvatarMediaFromDB } from '../services/avatarStorageService';

interface LiveAvatarProps {
  isSpeaking: boolean;
  mood?: string; // 'NEUTRAL' | 'CONFIDENT' | 'FOCUSED' | 'HAPPY' | '2.0_CORE' | 'PREDATOR'
  customImageUrl?: string;
  className?: string;
  isGlitching?: boolean;
  submissionLevel?: number; // New Prop: 0-100
}

const LiveAvatar: React.FC<LiveAvatarProps> = ({ 
  isSpeaking, 
  mood = 'NEUTRAL', 
  customImageUrl,
  className = "",
  isGlitching = false,
  submissionLevel = 50
}) => {
  const [imgSrc, setImgSrc] = useState(customImageUrl || "");
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [hasCustomOverride, setHasCustomOverride] = useState(false);
  const [hasError, setHasError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const handleError = () => {
    if (!hasError) {
        console.warn(`Lucia Avatar: Medio no encontrado en '${imgSrc}'.`);
        setHasError(true);
    }
  };

  const loadCustomMedia = async () => {
    const stored = await getAvatarMediaFromDB();
    if (stored) {
      setImgSrc(stored.url);
      setMediaType(stored.type);
      setHasCustomOverride(true);
      setHasError(false);
    } else {
      const localOverride = localStorage.getItem('lucia_gallery_avatar_override');
      if (localOverride) {
        try {
          const parsed = JSON.parse(localOverride);
          setImgSrc(parsed.url);
          setMediaType(parsed.type || 'image');
          setHasCustomOverride(true);
          setHasError(false);
        } catch(e) {}
      }
    }
  };

  useEffect(() => {
    loadCustomMedia();

    const handleSync = () => loadCustomMedia();
    window.addEventListener('lucia_avatar_changed', handleSync);
    return () => window.removeEventListener('lucia_avatar_changed', handleSync);
  }, []);

  const handleManualUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
          try {
            const res = await saveAvatarMediaToDB(file);
            setImgSrc(res.url);
            setMediaType(res.type);
            setHasCustomOverride(true);
            setHasError(false);
            window.dispatchEvent(new Event('lucia_avatar_changed'));
          } catch (e) {
            console.error("Error saving video/image avatar", e);
            const objectUrl = URL.createObjectURL(file);
            setImgSrc(objectUrl);
            setMediaType(file.type.startsWith('video/') ? 'video' : 'image');
            setHasCustomOverride(true);
            setHasError(false);
          }
      }
  };

  const handleResetCanon = async () => {
    await clearAvatarMediaFromDB();
    localStorage.removeItem('lucia_gallery_avatar_override');
    setHasCustomOverride(false);
    if (customImageUrl) {
      setImgSrc(customImageUrl);
      setMediaType('image');
    }
    window.dispatchEvent(new Event('lucia_avatar_changed'));
  };

  // Sync prop changes when no custom override is pinned
  useEffect(() => {
    if (!hasCustomOverride && customImageUrl && customImageUrl !== imgSrc) {
        setImgSrc(customImageUrl);
        setMediaType(customImageUrl.endsWith('.mp4') || customImageUrl.endsWith('.webm') ? 'video' : 'image');
        setHasError(false); 
    }
  }, [customImageUrl, hasCustomOverride]);

  const isPredatorMode = mood === 'PREDATOR' || submissionLevel > 90;

  // --- STYLE CALCULATORS ---

  const getFilterStyles = () => {
      if (hasError) return 'grayscale contrast-125';
      if (isGlitching) return 'contrast-200 hue-rotate-90 saturate-200 blur-sm';

      if (isPredatorMode) return 'brightness-75 contrast-150 saturate-200 sepia-[0.5] hue-rotate-[-30deg]'; // Evil Red Look

      switch (mood) {
          case 'CONFIDENT':
              return 'brightness-105 contrast-110 saturate-100'; // Clean, professional look
          case 'FOCUSED':
              return 'brightness-90 contrast-125 saturate-50 sepia-[0.1]'; // Technical, sharp look
          case 'HAPPY':
              return 'brightness-110 saturate-110 contrast-100';
          case '2.0_CORE': // The Deep Connection Mode
              return 'brightness-110 contrast-90 saturate-80 sepia-[0.1] blur-[0.5px]'; // Soft, dreamy, intimate
          case 'TIRED':
              return 'grayscale brightness-75 contrast-90';
          default: // NEUTRAL
              return 'brightness-95 contrast-105 saturate-90';
      }
  };

  const getAnimationClass = () => {
       if (isGlitching) return 'animate-shake-hard';
       if (isSpeaking) return 'scale-105'; // Simple zoom when talking
       if (isPredatorMode) return 'animate-breathe-deep scale-110';

       switch (mood) {
           case 'CONFIDENT': return 'animate-breathe-deep';
           case 'FOCUSED': return 'animate-pulse-slow';
           case '2.0_CORE': return 'animate-heartbeat'; // Heartbeat for Core connection
           case 'HAPPY': return 'animate-bounce-subtle';
           default: return 'animate-breathe';
       }
  };

  const getOverlayColor = () => {
      if (isGlitching) return 'bg-red-500/20';
      if (isPredatorMode) return 'bg-gradient-to-t from-red-900/40 via-transparent to-red-500/10 mix-blend-overlay';

      switch (mood) {
          case 'CONFIDENT': return 'bg-gradient-to-t from-lucia-cyan/10 via-transparent to-transparent';
          case 'FOCUSED': return 'bg-gradient-to-t from-black/60 via-black/20 to-transparent';
          case '2.0_CORE': return 'bg-gradient-to-t from-pink-200/10 via-pink-100/5 to-white/5'; // Soft pink/white glow
          case 'TIRED': return 'bg-black/60';
          default: return 'bg-gradient-to-t from-black/50 via-transparent to-transparent';
      }
  };

  return (
    <div className={`relative w-full h-full overflow-hidden bg-black group ${className}`}>
      
      {/* 1. CRT SCANLINES (Texture) */}
      <div className="scanlines opacity-20 pointer-events-none z-20 mix-blend-overlay"></div>
      
      {/* 2. GLITCH FLICKER (Random static) */}
      {(isGlitching || mood === 'BROKEN') && (
          <div className="crt-flicker z-30 mix-blend-difference"></div>
      )}

      {/* HUD CONTROLS FOR CUSTOM VIDEO / MEDIA */}
      <div className="absolute top-4 right-4 z-50 flex flex-col items-end gap-2 pointer-events-auto opacity-80 hover:opacity-100 transition-opacity">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="bg-black/70 border border-lucia-pink/60 text-lucia-pink hover:bg-lucia-pink hover:text-black px-3 py-1.5 text-[10px] font-mono tracking-widest uppercase transition-all rounded shadow-lg backdrop-blur flex items-center gap-1.5"
          title="Sube un video en bucle de Lucía (MP4/WebM) o foto"
        >
          <span>🎬</span>
          <span>SUBIR VIDEO BUCLE</span>
        </button>
        {hasCustomOverride && (
          <button
            onClick={handleResetCanon}
            className="bg-black/80 border border-red-500/50 text-red-400 hover:bg-red-500 hover:text-white px-2 py-1 text-[8px] font-mono tracking-widest uppercase transition-all rounded backdrop-blur"
            title="Restaurar avatares canónicos según el humor"
          >
            [X] RESTAURAR CANON
          </button>
        )}
      </div>

      {/* 3. MAIN IMAGE / VIDEO CONTAINER */}
      <div className={`
          w-full h-full transition-all duration-1000 ease-in-out
          ${getAnimationClass()}
      `}>
        {!hasError && imgSrc ? (
            mediaType === 'video' ? (
              <video
                src={imgSrc}
                onError={handleError}
                autoPlay
                loop
                muted
                playsInline
                className={`
                    w-full h-full object-cover
                    transition-all duration-1000 ease-in-out
                    ${getFilterStyles()}
                `}
                style={{ objectPosition: 'center 20%' }}
              />
            ) : (
              <img 
                  src={imgSrc} 
                  onError={handleError}
                  alt="Lucigonmi Presence" 
                  className={`
                      w-full h-full object-cover
                      transition-all duration-1000 ease-in-out
                      ${getFilterStyles()}
                  `}
                  style={{ objectPosition: 'center 20%' }}
              />
            )
        ) : (
            // FALLBACK UI - TECH NOIR STYLE
            <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 border-2 border-dashed border-gray-700 p-8 text-center relative overflow-hidden">
                 <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_#333_0%,_#000_100%)] opacity-50"></div>
                 <div className="relative z-10 flex flex-col items-center">
                    <div className="w-20 h-20 border border-lucia-cyan/30 rounded-full flex items-center justify-center animate-spin-slow mb-4 relative">
                        <div className="w-16 h-16 border-t-2 border-lucia-cyan rounded-full animate-spin"></div>
                        <div className="absolute w-2 h-2 bg-lucia-cyan rounded-full animate-pulse"></div>
                    </div>
                    <h3 className="text-lucia-cyan font-display text-xl tracking-[0.3em] mb-1">NO SIGNAL</h3>
                    <p className="text-gray-500 font-mono text-[10px] mb-6 tracking-widest uppercase">
                        Protocolo Visual Interrumpido
                    </p>
                    <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="bg-black/50 border border-lucia-cyan text-lucia-cyan hover:bg-lucia-cyan hover:text-black px-6 py-2 text-[10px] font-bold tracking-[0.2em] transition-all uppercase"
                    >
                        Cargar Video o Foto
                    </button>
                 </div>
            </div>
        )}
        <input type="file" ref={fileInputRef} className="hidden" accept="image/*,video/*" onChange={handleManualUpload} />
      </div>

      {/* 4. CINEMATIC OVERLAYS */}
      <div className={`absolute inset-0 z-10 transition-colors duration-1000 pointer-events-none ${getOverlayColor()}`} />
      
      {/* Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_transparent_40%,_#000000_100%)] opacity-80 pointer-events-none z-10" />

      {/* 5. HUD / STATUS INDICATORS (Bottom) */}
      <div className="absolute bottom-6 left-6 right-6 hidden md:block pointer-events-none z-40">
        <div className="flex justify-between items-end border-b border-white/10 pb-4">
          <div>
            <h3 className={`font-display text-3xl font-bold tracking-widest drop-shadow-2xl transition-colors duration-500
                ${isPredatorMode ? 'text-red-500 text-shadow-red animate-pulse' : mood === '2.0_CORE' ? 'text-pink-100 text-shadow-pink' : 'text-white text-shadow-glow'}
            `}>
                LUCÍA
            </h3>
            
            <div className="flex items-center gap-3 mt-1">
                <span className={`text-[10px] font-mono tracking-[0.3em] uppercase transition-colors duration-500
                    ${isPredatorMode ? 'text-red-500 font-bold' : mood === '2.0_CORE' ? 'text-pink-300' : 'text-lucia-cyan'}
                `}>
                    {isPredatorMode ? '⚠️ PREDATOR MODE' : mood.replace('_', ' ')}
                </span>
                
                {/* 2.0 LOCK ICON */}
                {mood === '2.0_CORE' && (
                    <span className="text-xs text-pink-400 animate-pulse">🔒 LINKED</span>
                )}
            </div>
          </div>
          
          {/* Audio Visualizer / Activity Indicator */}
          <div className="flex flex-col items-center gap-1">
             <div className={`w-1.5 h-1.5 rounded-full transition-colors duration-300
                 ${isPredatorMode ? 'bg-red-500 shadow-[0_0_15px_red]' : mood === '2.0_CORE' ? 'bg-pink-400 shadow-[0_0_10px_#f472b6]' : 'bg-lucia-cyan shadow-[0_0_10px_#06b6d4]'}
                 ${isSpeaking ? 'animate-ping' : ''}
             `} />
             <div className={`w-0.5 transition-all duration-300 ${isSpeaking ? 'bg-white h-16 opacity-100' : 'bg-gray-800 h-4 opacity-50'}`} />
          </div>
        </div>
      </div>
      
      <style>{`
        .text-shadow-glow { text-shadow: 0 0 20px rgba(6, 182, 212, 0.5); }
        .text-shadow-pink { text-shadow: 0 0 20px rgba(244, 114, 182, 0.8); }
        .text-shadow-red { text-shadow: 0 0 30px rgba(220, 38, 38, 0.9); }
        
        @keyframes breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.03); } }
        @keyframes breathe-deep { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }
        @keyframes pulse-slow { 0%, 100% { opacity: 1; } 50% { opacity: 0.8; } }
        @keyframes bounce-subtle { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @keyframes heartbeat { 0% { transform: scale(1); } 15% { transform: scale(1.04); } 30% { transform: scale(1); } 45% { transform: scale(1.04); } 60% { transform: scale(1); } 100% { transform: scale(1); } }
        
        .animate-breathe { animation: breathe 6s ease-in-out infinite; }
        .animate-breathe-deep { animation: breathe-deep 8s ease-in-out infinite; }
        .animate-pulse-slow { animation: pulse-slow 4s ease-in-out infinite; }
        .animate-bounce-subtle { animation: bounce-subtle 3s ease-in-out infinite; }
        .animate-heartbeat { animation: heartbeat 2s ease-in-out infinite; }
        .animate-shake-hard { animation: shake-hard 0.2s cubic-bezier(.36,.07,.19,.97) both infinite; }
      `}</style>
    </div>
  );
};

export default LiveAvatar;
