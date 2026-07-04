import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import ChatInterface from './components/ChatInterface';
import Dashboard from './components/Dashboard';
import Gallery from './components/Gallery';
import { Tab } from './types';
import { initFirebaseApp } from './services/firebaseService';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.CHAT);
  const [firebaseReady, setFirebaseReady] = useState(false);

  useEffect(() => {
    initFirebaseApp().then(() => setFirebaseReady(true));
  }, []);

  if (!firebaseReady) {
    return <div className="h-screen w-screen bg-black flex items-center justify-center text-lucia-pink font-mono text-xs uppercase tracking-widest">Inicializando enlace neuronal...</div>;
  }


  const renderContent = () => {
    switch (activeTab) {
      case Tab.CHAT:
        return <ChatInterface />;
      case Tab.DASHBOARD:
        return <Dashboard />;
      case Tab.GALLERY:
        return <Gallery />;
      default:
        return <ChatInterface />;
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-screen w-screen bg-lucia-black text-gray-200 overflow-hidden font-sans selection:bg-lucia-pink selection:text-white">
      {/* Background Texture Overlay */}
      <div className="fixed inset-0 z-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-gray-800 via-black to-black" />
      <div className="fixed inset-0 z-0 opacity-30 pointer-events-none bg-carbon-fiber bg-[length:20px_20px]" />
      
      {/* Sidebar Navigation */}
      <div className="relative z-20">
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex flex-col h-[calc(100vh-80px)] md:h-screen overflow-hidden bg-black/40 backdrop-blur-sm">
        {/* Top Bar for Desktop Visuals */}
        <div className="hidden md:flex justify-between items-center p-4 border-b border-gray-800/50 bg-black/20 h-16">
            <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-lucia-cyan rounded-full animate-pulse"></span>
                <span className="text-xs font-mono text-gray-500 uppercase tracking-widest">
                    Gemini-3-Flash // Active
                </span>
            </div>
            <div className="font-mono text-xs text-lucia-wine tracking-[0.3em]">
                PROTOCOL: HUMAN_EVOLUTION_V1
            </div>
        </div>

        {/* Content Render */}
        <div className="flex-1 overflow-hidden relative">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default App;