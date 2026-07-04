
import React, { useEffect, useState } from 'react';
import { Tab } from '../types';

interface SidebarProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const [mood, setMood] = useState('NEUTRAL');
  const [status, setStatus] = useState('En línea 🟢');

  useEffect(() => {
    // Poll for mood and status changes in localStorage
    const checkState = () => {
        const storedMood = localStorage.getItem('lucia_current_mood');
        const storedStatus = localStorage.getItem('lucia_current_status');
        
        if (storedMood && storedMood !== mood) {
            setMood(storedMood);
        }
        if (storedStatus && storedStatus !== status) {
            setStatus(storedStatus);
        }
    };
    const interval = setInterval(checkState, 1000);
    return () => clearInterval(interval);
  }, [mood, status]);

  const navItems = [
    { id: Tab.CHAT, label: 'CHAT // CONEXIÓN', icon: '💬' },
    { id: Tab.DASHBOARD, label: 'MEMORIA // ALMA', icon: '🧠' },
    { id: Tab.GALLERY, label: 'VISUALS // ESTILO', icon: '👁️' },
  ];

  const getBatteryLevel = () => {
      switch(mood) {
          case 'BROKEN': return { w: '10%', c: 'bg-red-600', t: 'CRÍTICA' };
          case 'SEDATED': return { w: '30%', c: 'bg-yellow-600', t: 'BAJA (MEDICADA)' };
          case 'NEUTRAL': return { w: '60%', c: 'bg-lucia-cyan', t: 'ESTABLE' };
          case 'HAPPY': return { w: '100%', c: 'bg-lucia-pink', t: 'ALTA' };
          case 'MANIC': return { w: '100%', c: 'bg-white animate-pulse', t: 'SOBRECARGA' };
          case 'SEDUCTIVE': return { w: '80%', c: 'bg-purple-500', t: 'INTENSA' };
          case 'SHE-VENOM': return { w: '90%', c: 'bg-red-500', t: 'AGRESIVA' };
          default: return { w: '50%', c: 'bg-gray-500', t: 'DESCONOCIDA' };
      }
  };

  const bat = getBatteryLevel();

  return (
    <aside className="w-full md:w-64 h-20 md:h-full bg-lucia-dark border-b md:border-b-0 md:border-r border-lucia-wine/30 flex md:flex-col justify-between p-4 z-50">
      <div>
        <div className="mb-8 hidden md:block">
          <h1 className="font-display text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-lucia-pink to-lucia-wine tracking-widest drop-shadow-[0_0_5px_rgba(219,39,119,0.5)]">
            LUCÍA
          </h1>
          <p className="text-xs text-lucia-cyan tracking-[0.2em] mt-1">DIGITAL SOUL</p>
        </div>

        <nav className="flex md:flex-col justify-around md:justify-start space-x-4 md:space-x-0 md:space-y-4 w-full">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`
                group flex items-center w-full p-3 rounded-lg transition-all duration-300 relative overflow-hidden
                ${activeTab === item.id 
                  ? 'bg-lucia-wine/20 border border-lucia-pink/50 text-lucia-pink shadow-[0_0_10px_rgba(219,39,119,0.2)]' 
                  : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'}
              `}
            >
              <span className="mr-3 text-lg md:text-xl group-hover:scale-110 transition-transform duration-300">{item.icon}</span>
              <span className={`text-sm font-display tracking-wider hidden md:block ${activeTab === item.id ? 'font-bold' : 'font-normal'}`}>
                {item.label}
              </span>
              {activeTab === item.id && (
                <div className="absolute left-0 top-0 h-full w-1 bg-lucia-pink animate-pulse" />
              )}
            </button>
          ))}
        </nav>
      </div>

      <div className="hidden md:block space-y-4">
         {/* Social Battery Widget */}
        <div className="p-3 border border-gray-800 rounded bg-black/40">
           <div className="flex justify-between items-center mb-2">
             <span className="text-[10px] text-gray-500 font-mono uppercase">BATERÍA SOCIAL</span>
             <span className={`text-[10px] font-bold ${bat.c.replace('bg-', 'text-')}`}>{bat.t}</span>
           </div>
           <div className="w-full bg-gray-900 rounded-sm h-2 border border-gray-700 p-0.5">
              <div 
                className={`h-full rounded-sm transition-all duration-1000 ${bat.c}`} 
                style={{ width: bat.w }}
              />
           </div>
        </div>

        <div className="p-3 border border-lucia-cyan/20 rounded bg-black/40 relative overflow-hidden group">
          <div className="flex justify-between items-center mb-1">
             <span className="text-xs text-lucia-cyan font-mono">ESTADO ACTUAL</span>
          </div>
          <div className="text-sm text-white font-display font-bold truncate">
              {status}
          </div>
          {/* Subtle glow effect */}
          <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-lucia-cyan/10 to-transparent pointer-events-none" />
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
