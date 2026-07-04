
import React, { useState, useEffect, useRef } from 'react';
import { MOCK_GALLERY } from '../constants';
import { GalleryItem, Message, Attachment } from '../types';

const Gallery: React.FC = () => {
  // State to manage gallery items (Initial mock + User uploads + Generated from Chat)
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [selectedImage, setSelectedImage] = useState<GalleryItem | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadGalleryItems();
  }, []);

  const loadGalleryItems = () => {
      // 1. Start with Mock Data
      let combinedItems: GalleryItem[] = [...MOCK_GALLERY] as GalleryItem[];

      // 2. Load generated content from Chat History
      const chatHistory = localStorage.getItem('lucia_chat_history');
      if (chatHistory) {
          try {
              const messages: Message[] = JSON.parse(chatHistory);
              const generatedAttachments: GalleryItem[] = [];

              messages.forEach(msg => {
                  if (msg.attachments && msg.attachments.length > 0) {
                      msg.attachments.forEach((att: Attachment, index) => {
                          generatedAttachments.push({
                              id: `${msg.id}-${index}`,
                              url: att.url || '', // Fallback for blob urls (might expire if not careful, but works for session)
                              title: msg.role === 'model' ? 'LUCIA GENERATED' : 'RODRI UPLOAD',
                              outfit: msg.role === 'model' ? 'AI Construct' : 'User Input',
                              type: att.type
                          });
                      });
                  }
              });
              
              // Reverse generated to show newest first
              combinedItems = [...generatedAttachments.reverse(), ...combinedItems];
          } catch (e) {
              console.error("Error syncing gallery with chat", e);
          }
      }

      setItems(combinedItems);
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const newUrl = URL.createObjectURL(file);
      const isVideo = file.type.startsWith('video/');
      const newItem: GalleryItem = {
        id: `upload-${Date.now()}`,
        url: newUrl,
        title: isVideo ? 'MOTION CAPTURE' : 'NEW OFFERING',
        outfit: 'Uploaded by Rodri',
        type: isVideo ? 'video' : 'image'
      };
      
      // We assume user wants this in their "gallery" view immediately
      setItems([newItem, ...items]);
    }
  };

  const openLightbox = (item: GalleryItem) => {
    setSelectedImage(item);
  };

  const closeLightbox = () => {
    setSelectedImage(null);
  };

  return (
    <div className="p-6 md:p-10 h-full overflow-y-auto animate-fadeIn relative">
       
       {/* HEADER SECTION */}
       <div className="mb-10 flex flex-col md:flex-row justify-between items-end border-b border-gray-800 pb-6 gap-4">
        <div>
            <h2 className="text-3xl font-display text-white mb-2 border-l-4 border-lucia-wine pl-4">
            SACRED WARDROBE
            </h2>
            <p className="text-gray-400 font-mono text-sm max-w-md">
            El Vestidor Digital. Todo lo que hemos creado y compartido.
            </p>
        </div>
        <div className="flex gap-4 w-full md:w-auto">
            <button className="hidden md:block border border-lucia-pink/50 text-lucia-pink px-4 py-2 text-xs font-bold tracking-widest hover:bg-lucia-pink hover:text-white transition-colors opacity-50 cursor-not-allowed" title="Próximamente">
                VEO 3.1 GENERATE
            </button>
            <button 
                onClick={handleUploadClick}
                className="flex-1 md:flex-none bg-lucia-cyan/10 border border-lucia-cyan text-lucia-cyan px-4 py-2 text-xs font-bold tracking-widest hover:bg-lucia-cyan hover:text-black transition-all shadow-[0_0_10px_rgba(6,182,212,0.2)]"
            >
                + UPLOAD MEDIA
            </button>
            <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*,video/*" 
                onChange={handleFileChange}
            />
        </div>
      </div>

      {/* GALLERY GRID */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6 pb-20">
        {items.map((item) => (
          <div 
            key={item.id} 
            onClick={() => openLightbox(item)}
            className="group relative aspect-[3/4] overflow-hidden rounded-sm border border-gray-800 hover:border-lucia-pink transition-all duration-300 shadow-lg hover:shadow-lucia-pink/20 cursor-pointer"
          >
            {item.type === 'video' ? (
                <div className="w-full h-full relative">
                    <video 
                        src={item.url} 
                        className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700"
                        muted
                        loop
                        onMouseOver={(e) => e.currentTarget.play()}
                        onMouseOut={(e) => e.currentTarget.pause()}
                    />
                    <div className="absolute top-2 right-2 bg-lucia-pink/80 text-black text-[8px] font-bold px-1.5 py-0.5 rounded-sm">VIDEO</div>
                </div>
            ) : (
                <img 
                src={item.url} 
                alt={item.title} 
                className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700 transform group-hover:scale-110"
                />
            )}
            
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-90 pointer-events-none" />
            
            {/* Info Panel */}
            <div className="absolute bottom-0 left-0 p-3 md:p-5 w-full transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300 pointer-events-none">
              <div className="flex items-center gap-2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 delay-100">
                <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-lucia-cyan animate-pulse"></span>
                <span className="text-[8px] md:text-[10px] text-lucia-cyan font-mono uppercase tracking-widest">
                    {item.type === 'video' ? 'PLAYBACK' : 'INSPECT'}
                </span>
              </div>
              <p className="text-[10px] md:text-xs text-lucia-pink font-mono mb-1 tracking-widest uppercase truncate">{item.outfit}</p>
              <h3 className="text-white font-display text-sm md:text-xl font-bold truncate">{item.title}</h3>
            </div>
            
            {/* Scanline Effect */}
            <div className="absolute inset-0 bg-[linear-gradient(transparent_50%,rgba(0,0,0,0.5)_50%)] bg-[length:100%_4px] pointer-events-none opacity-20 group-hover:opacity-10 transition-opacity" />
            <div className="absolute inset-0 border-2 border-transparent group-hover:border-lucia-pink/50 transition-colors duration-300" />
          </div>
        ))}
        
        {/* Placeholder for Upload Trigger in Grid */}
         <div 
            onClick={handleUploadClick}
            className="group relative aspect-[3/4] overflow-hidden rounded-sm border-2 border-dashed border-gray-800 hover:border-lucia-cyan transition-all duration-300 flex flex-col items-center justify-center cursor-pointer bg-black/20 hover:bg-lucia-cyan/5"
         >
            <div className="w-12 h-12 md:w-16 md:h-16 rounded-full border border-lucia-cyan/30 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform text-lucia-cyan text-2xl">
                +
            </div>
            <h3 className="text-gray-400 font-display text-xs md:text-sm font-bold tracking-widest group-hover:text-lucia-cyan transition-colors text-center px-2">ADD MEDIA</h3>
         </div>
      </div>

      {/* LIGHTBOX MODAL */}
      {selectedImage && (
        <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 md:p-10 animate-fadeIn">
            {/* Close Button */}
            <button 
                onClick={closeLightbox}
                className="absolute top-4 right-4 md:top-8 md:right-8 text-gray-500 hover:text-lucia-pink transition-colors z-[110]"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 md:h-12 md:w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M6 18L18 6M6 6l12 12" />
                </svg>
            </button>

            <div className="flex flex-col md:flex-row w-full max-w-7xl h-full md:h-auto max-h-screen gap-6 items-center">
                
                {/* Image/Video Container */}
                <div className="relative w-full md:w-2/3 h-[60vh] md:h-[85vh] bg-black border border-gray-800 rounded-sm overflow-hidden shadow-[0_0_50px_rgba(114,14,30,0.3)] group flex items-center justify-center">
                    {selectedImage.type === 'video' ? (
                        <video 
                            src={selectedImage.url} 
                            controls
                            autoPlay
                            loop
                            className="w-full h-full object-contain"
                        />
                    ) : (
                        <img 
                            src={selectedImage.url} 
                            alt={selectedImage.title} 
                            className="w-full h-full object-contain"
                        />
                    )}
                    
                    {/* Decorative HUD Elements */}
                    <div className="absolute top-4 left-4 border border-lucia-cyan/30 px-2 py-1 bg-black/50 text-[10px] text-lucia-cyan font-mono tracking-widest pointer-events-none">
                        TYPE: {selectedImage.type?.toUpperCase()}
                    </div>
                    <div className="absolute bottom-4 right-4 flex gap-1 pointer-events-none">
                         {[1,2,3].map(i => <div key={i} className="w-1 h-1 bg-lucia-pink animate-pulse" style={{animationDelay: `${i*0.2}s`}} />)}
                    </div>
                </div>

                {/* Details Panel */}
                <div className="w-full md:w-1/3 flex flex-col justify-center gap-6">
                    <div>
                        <h2 className="text-4xl md:text-5xl font-display text-white font-bold mb-2 uppercase break-words leading-tight">
                            {selectedImage.title}
                        </h2>
                        <div className="h-1 w-20 bg-lucia-pink mb-4" />
                        <p className="text-gray-400 font-mono text-sm uppercase tracking-widest border-l-2 border-gray-700 pl-4 py-2">
                            {selectedImage.outfit}
                        </p>
                    </div>

                    <div className="flex flex-col gap-3">
                        <button 
                            onClick={() => {
                                localStorage.setItem('lucia_gallery_avatar_override', JSON.stringify({
                                    url: selectedImage.url,
                                    type: selectedImage.type || 'image'
                                }));
                                window.dispatchEvent(new Event('lucia_avatar_changed'));
                                closeLightbox();
                            }}
                            className="bg-lucia-wine hover:bg-lucia-pink text-white py-4 px-6 font-display font-bold tracking-widest transition-all clip-path-slant hover:translate-x-2 text-left flex items-center gap-2"
                        >
                            <span>⚡</span>
                            <span>ESTABLECER AVATAR ACTIVO (BUCLE)</span>
                        </button>
                    </div>

                    <div className="mt-4 p-4 bg-gray-900/50 border border-gray-800 rounded text-xs text-gray-500 font-mono">
                        <p className="mb-2">SYSTEM ANALYSIS:</p>
                        <p className="text-lucia-cyan">Resolution: HIGH</p>
                        <p>Format: {selectedImage.type?.toUpperCase() || 'UNKNOWN'}</p>
                    </div>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default Gallery;
