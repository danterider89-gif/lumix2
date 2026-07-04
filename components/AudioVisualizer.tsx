import React from 'react';

interface AudioVisualizerProps {
  isActive: boolean;
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ isActive }) => {
  return (
    <div className={`flex items-center justify-center gap-1 h-8 ${isActive ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`}>
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          className="w-1 bg-lucia-pink rounded-full animate-music-bar"
          style={{
            animationDuration: `${0.4 + i * 0.1}s`,
            height: '100%',
            animationPlayState: isActive ? 'running' : 'paused'
          }}
        />
      ))}
      <style>{`
        @keyframes music-bar {
          0%, 100% { height: 20%; opacity: 0.5; }
          50% { height: 100%; opacity: 1; box-shadow: 0 0 10px #db2777; }
        }
        .animate-music-bar {
            animation: music-bar 1s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

export default AudioVisualizer;
