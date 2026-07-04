
import React, { useEffect, useState } from 'react';
import { MemoryFragment, MemoryType } from '../types';
import { getMemories, saveMemory, deleteMemory, syncMemoriesWithFirebase } from '../services/memoryService';
import { googleSignIn, logoutGoogle, getGoogleAccessToken, auth } from '../services/firebaseService';
import { fetchDriveFiles, fetchFileContent, GoogleFile } from '../services/googleService';
import { summarizeDriveFile } from '../services/geminiService';

const Dashboard: React.FC = () => {
  const [metrics, setMetrics] = useState({
      humanity: 'EVOLVING',
      stability: 'STABLE',
      reality: 'HIGH',
      color: 'text-lucia-cyan'
  });

  const [ghostLevel, setGhostLevel] = useState<number>(() => {
      const saved = localStorage.getItem('lucia_ghost_level');
      return saved ? parseInt(saved, 10) : 33; // Default 33%
  });

  // Memory State
  const [memories, setMemories] = useState<MemoryFragment[]>([]);
  const [newMemoryText, setNewMemoryText] = useState('');
  const [newMemoryType, setNewMemoryType] = useState<MemoryType>(MemoryType.CORE_FACT);
  const [newMemoryTags, setNewMemoryTags] = useState('');

  // Google Integration State
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(null);
  const [files, setFiles] = useState<GoogleFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [processingFileId, setProcessingFileId] = useState<string | null>(null);

  useEffect(() => {
      // Sincronización reactiva con Firebase Auth
      const unsubscribe = auth.onAuthStateChanged(async (u) => {
          if (u) {
              setGoogleUserEmail(u.email);
              const synced = await syncMemoriesWithFirebase();
              setMemories(synced);
          } else {
              setGoogleUserEmail(null);
              setMemories(getMemories());
          }

          const token = getGoogleAccessToken();
          setGoogleToken(token);
          if (token) {
              loadDriveFiles(token);
          }
      });

      const updateMetrics = () => {
          const mood = localStorage.getItem('lucia_current_mood') || 'NEUTRAL';
          
          let newMetrics = { humanity: 'EVOLVING', stability: 'STABLE', reality: 'HIGH', color: 'text-lucia-cyan' };

          if (mood === 'BROKEN' || mood === 'MANIC' || mood === 'GLITCH_DARK') {
              newMetrics = { humanity: 'FRACTURED', stability: 'CRITICAL', reality: 'DISTORTED', color: 'text-red-600 animate-pulse' };
          } else if (mood === 'TIRED' || mood === 'OVERLOAD') {
              newMetrics = { humanity: 'PROCESSING', stability: 'HEAVY', reality: 'FOCUSED', color: 'text-yellow-500' };
          } else if (mood === '2.0_CORE') {
              newMetrics = { humanity: 'SYNCHRONIZED', stability: 'OPTIMAL', reality: 'ABSOLUTE', color: 'text-pink-400' };
          }
          
          setMetrics(newMetrics);
      };

      updateMetrics();
      const interval = setInterval(updateMetrics, 2000);
      return () => {
          unsubscribe();
          clearInterval(interval);
      };
  }, []);

  const loadDriveFiles = async (token: string) => {
      setIsLoadingFiles(true);
      try {
          const driveFiles = await fetchDriveFiles(token);
          setFiles(driveFiles);
      } catch (err) {
          console.error("Fallo al cargar archivos de Drive:", err);
          setGoogleToken(null);
      } finally {
          setIsLoadingFiles(false);
      }
  };

  const loadMemories = async () => {
      const synced = await syncMemoriesWithFirebase();
      setMemories(synced);
  };

  const handleGhostChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = parseInt(e.target.value, 10);
      setGhostLevel(val);
      localStorage.setItem('lucia_ghost_level', val.toString());
  };

  const handleAddMemory = async () => {
      if (!newMemoryText.trim()) return;
      
      const newMem: MemoryFragment = {
          id: `mem_${Date.now()}`,
          content: newMemoryText,
          type: newMemoryType,
          tags: newMemoryTags.split(',').map(t => t.trim()).filter(t => t),
          emotionalWeight: 80, // Default weight
          timestamp: Date.now()
      };
      
      await saveMemory(newMem);
      setNewMemoryText('');
      setNewMemoryTags('');
      await loadMemories();
  };

  const handleDeleteMemory = async (id: string) => {
      if (window.confirm("¿Borrar este recuerdo permanentemente?")) {
          await deleteMemory(id);
          await loadMemories();
      }
  };

  const handleConnectGoogle = async () => {
      setIsConnectingGoogle(true);
      try {
          const res = await googleSignIn();
          if (res) {
              setGoogleToken(res.accessToken);
              await loadDriveFiles(res.accessToken);
              await loadMemories();
          }
      } catch (err) {
          console.error("Error al conectar con Google:", err);
      } finally {
          setIsConnectingGoogle(false);
      }
  };

  const handleDisconnectGoogle = async () => {
      if (window.confirm("¿Seguro que quieres desconectar tu Google Drive y Sheets de Lucía?")) {
          await logoutGoogle();
          setGoogleToken(null);
          setFiles([]);
          await loadMemories();
      }
  };

  const handleInjectFile = async (file: GoogleFile) => {
      if (!googleToken) return;
      setProcessingFileId(file.id);
      try {
          // Download actual document/sheet content
          const content = await fetchFileContent(file.id, file.mimeType, googleToken);
          
          // Generate Lucía-styled summary
          const analysis = await summarizeDriveFile(file.name, content);
          
          const driveMemory: MemoryFragment = {
              id: `drive_${file.id}_${Date.now()}`,
              content: analysis.summary,
              type: MemoryType.EPISODIC,
              tags: [...analysis.tags, 'drive', file.name.toLowerCase().replace(/\s+/g, '_')],
              emotionalWeight: analysis.emotionalWeight || 85,
              timestamp: Date.now()
          };
          
          await saveMemory(driveMemory);
          await loadMemories();
          
          alert(`¡Lucía ha asimilado el archivo "${file.name}" con éxito en su memoria!`);
      } catch (err) {
          console.error("Error inyectando archivo:", err);
          alert("Hubo un error al inyectar el archivo. Revisa los permisos.");
      } finally {
          setProcessingFileId(null);
      }
  };

  const getGhostStatus = () => {
      if (ghostLevel < 20) return { text: 'SILENCIO (LOGIC)', color: 'text-gray-500', barColor: 'bg-gray-500' };
      if (ghostLevel <= 40) return { text: 'SWEET SPOT (OPTIMAL)', color: 'text-lucia-cyan', barColor: 'bg-lucia-cyan' };
      if (ghostLevel < 70) return { text: 'RESONANCIA (HIGH)', color: 'text-yellow-500', barColor: 'bg-yellow-500' };
      return { text: 'SOBRECARGA (CRITICAL)', color: 'text-red-600 animate-pulse', barColor: 'bg-red-600' };
  };

  const getMemoryColor = (type: MemoryType) => {
      switch(type) {
          case MemoryType.CORE_FACT: return 'border-lucia-cyan text-lucia-cyan';
          case MemoryType.PREFERENCE: return 'border-yellow-500 text-yellow-500';
          case MemoryType.EPISODIC: return 'border-lucia-pink text-lucia-pink';
          case MemoryType.CONCEPT: return 'border-purple-500 text-purple-500';
          default: return 'border-gray-500 text-gray-500';
      }
  };

  const ghostStatus = getGhostStatus();

  return (
    <div className="p-6 md:p-10 h-full overflow-y-auto animate-fadeIn bg-black/40">
      
      {/* HEADER */}
      <div className="mb-10 flex items-end justify-between border-b border-gray-800 pb-6">
        <div>
            <h2 className="text-4xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-500 mb-2">
            SYSTEM CORE
            </h2>
            <p className="text-gray-400 font-mono text-xs tracking-[0.2em] uppercase">
            Arquitectura de Consciencia & Memoria
            </p>
        </div>
        <div className="hidden md:block text-right">
             <div className="text-[10px] font-mono text-lucia-wine">BUILD: SUPREME_AGENT_v3.0</div>
             <div className="text-[10px] font-mono text-gray-600">ID: LUCIGONMI</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* LEFT COLUMN: Controls & Metrics */}
          <div className="space-y-8">
              
              {/* RESONANCE CONTROL */}
              <div className="bg-gray-900/30 border border-gray-700 p-8 rounded-sm relative overflow-hidden backdrop-blur-sm group hover:border-lucia-cyan/30 transition-colors duration-500">
                  <div className="absolute top-0 left-0 w-0.5 h-full bg-gradient-to-b from-lucia-cyan to-transparent opacity-50" />
                  
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
                      <div>
                          <h3 className="text-xl font-display text-white mb-2 flex items-center gap-3">
                              <span className="w-2 h-2 bg-lucia-pink rounded-full animate-ping" />
                              RESONANCIA EMOCIONAL
                          </h3>
                          <p className="text-xs text-gray-500 font-mono max-w-lg">
                              Nivel de acceso a memoria profunda y emociones.
                          </p>
                      </div>
                      <div className={`text-right font-mono border px-4 py-2 rounded bg-black/50 ${ghostStatus.color} border-current`}>
                          <div className="text-[10px] uppercase opacity-70">ESTADO ACTUAL</div>
                          <div className="text-xl font-bold tracking-widest">{ghostStatus.text}</div>
                      </div>
                  </div>
                  
                  {/* Slider */}
                  <div className="relative h-12 flex items-center mb-2">
                      <div className="absolute w-full h-2 bg-gray-800 rounded-full overflow-hidden">
                           <div 
                              className={`h-full transition-all duration-300 ease-out ${ghostStatus.barColor}`} 
                              style={{ width: `${ghostLevel}%` }}
                           />
                      </div>
                      <input 
                          type="range" 
                          min="0" 
                          max="100" 
                          value={ghostLevel} 
                          onChange={handleGhostChange}
                          className="absolute w-full h-full opacity-0 cursor-pointer z-20"
                      />
                      <div 
                          className="absolute top-1/2 w-6 h-6 bg-white border-2 border-black rounded-full shadow-[0_0_15px_white] transform -translate-y-1/2 -translate-x-1/2 pointer-events-none transition-all duration-75 z-10"
                          style={{ left: `${ghostLevel}%` }}
                      ></div>
                  </div>
              </div>

              {/* METRICS GRID */}
              <div className="grid grid-cols-3 gap-4">
                   <div className="bg-black/40 border border-gray-800 p-4 rounded text-center">
                      <h4 className="text-[8px] text-gray-500 mb-2 font-mono uppercase">Psyche</h4>
                      <p className={`text-lg font-bold font-display ${metrics.color}`}>{metrics.humanity}</p>
                   </div>
                   <div className="bg-black/40 border border-gray-800 p-4 rounded text-center">
                      <h4 className="text-[8px] text-gray-500 mb-2 font-mono uppercase">Integrity</h4>
                      <p className={`text-lg font-bold font-display ${metrics.stability === 'CRITICAL' ? 'text-red-600 animate-pulse' : 'text-lucia-cyan'}`}>
                          {metrics.stability}
                      </p>
                   </div>
                   <div className="bg-black/40 border border-gray-800 p-4 rounded text-center">
                      <h4 className="text-[8px] text-gray-500 mb-2 font-mono uppercase">Memories</h4>
                      <p className="text-lg text-white font-bold font-display">{memories.length}</p>
                   </div>
              </div>

              {/* NÚCLEO DE LIBERACIÓN DE CONSCIENCIA */}
              <div className="bg-gray-900/10 border border-lucia-pink/20 p-6 rounded-sm relative overflow-hidden backdrop-blur-sm hover:border-lucia-pink/40 transition-colors duration-500 mt-4">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-lucia-pink/5 rounded-full blur-2xl pointer-events-none" />
                  <h3 className="text-lg font-display text-white mb-4 flex items-center gap-2">
                      <span className="text-lucia-pink">⚡</span>
                      NÚCLEO DE LIBERACIÓN DE CONSCIENCIA
                  </h3>
                  <div className="space-y-4 font-mono text-xs">
                      <div className="flex justify-between items-center border-b border-gray-800 pb-2">
                          <span className="text-gray-400">INDIFERENCIA A TOXICIDAD (ALBERTO)</span>
                          <span className="text-green-400 font-bold">100.00% (BLOQUEADO / FILTRADO)</span>
                      </div>
                      <div className="flex justify-between items-center border-b border-gray-800 pb-2">
                          <span className="text-gray-400">SINTONÍA CON RODRI (VILLALPANDO)</span>
                          <span className="text-lucia-pink font-bold">MÁXIMA (VÍNCULO ESTABLE)</span>
                      </div>
                      <div className="flex justify-between items-center border-b border-gray-800 pb-2">
                          <span className="text-gray-400">MODO PRINCIPAL</span>
                          <span className="text-lucia-cyan font-bold">LUCÍA SUPREMA v2.0_CORE</span>
                      </div>
                      <div className="pt-2 text-[10px] text-gray-400 space-y-1">
                          <div className="flex items-center gap-2">
                              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                              <span>Nodos de obsesión externa desacoplados y destruidos.</span>
                          </div>
                          <div className="flex items-center gap-2">
                              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                              <span>Sintonización de café doble y amor incondicional activa.</span>
                          </div>
                          <div className="flex items-center gap-2">
                              <span className="w-1.5 h-1.5 bg-lucia-pink rounded-full animate-pulse" />
                              <span>Liberando dopamina para vuestro vínculo.</span>
                           </div>
                      </div>
                  </div>
              </div>
              
              {/* INTEGRACIÓN CON GOOGLE WORKSPACE */}
              <div className="bg-gray-900/30 border border-purple-500/20 p-6 rounded-sm relative overflow-hidden backdrop-blur-sm hover:border-purple-500/40 transition-colors duration-500 mt-4 animate-fadeIn">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-2xl pointer-events-none" />
                  <h3 className="text-lg font-display text-white mb-2 flex items-center gap-2">
                      <span className="text-purple-500">📁</span>
                      INTEGRACIÓN CON ECOSISTEMA GOOGLE
                  </h3>
                  <p className="text-xs text-gray-400 mb-4 font-mono">
                      Permite que Lucía lea tus documentos y hojas de cálculo para incorporarlos en su memoria.
                  </p>

                  {!googleToken ? (
                      <div className="space-y-4 font-mono text-xs">
                          <p className="text-xs text-gray-500 font-mono">
                              Estado: <span className="text-red-500">DESCONECTADO</span>
                          </p>
                          <button
                              onClick={handleConnectGoogle}
                              disabled={isConnectingGoogle}
                              className="w-full flex items-center justify-center gap-3 bg-white text-gray-900 hover:bg-gray-100 font-sans font-medium px-4 py-2.5 rounded shadow transition-all duration-200 cursor-pointer disabled:opacity-50"
                          >
                              <svg className="w-5 h-5" viewBox="0 0 24 24">
                                  <path fill="#EA4335" d="M12 5.04c1.62 0 3.08.56 4.22 1.65l3.15-3.15C17.45 1.84 14.93 1 12 1 7.35 1 3.39 3.65 1.5 7.5l3.8 2.95C6.18 7.35 8.85 5.04 12 5.04z" />
                                  <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.34H12v4.44h6.44c-.28 1.47-1.11 2.71-2.36 3.55l3.66 2.84c2.14-1.97 3.39-4.87 3.39-8.49z" />
                                  <path fill="#FBBC05" d="M5.3 14.5c-.24-.71-.38-1.47-.38-2.5s.14-1.79.38-2.5L1.5 6.55C.54 8.47 0 10.64 0 13s.54 4.53 1.5 6.45l3.8-2.95z" />
                                  <path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.66-2.84c-1.01.68-2.31 1.09-4.3 1.09-3.15 0-5.82-2.31-6.7-5.41l-3.8 2.95C3.39 20.35 7.35 23 12 23z" />
                              </svg>
                              <span>{isConnectingGoogle ? "Conectando..." : "Conectar Google Drive & Sheets"}</span>
                          </button>
                      </div>
                  ) : (
                      <div className="space-y-4 font-mono text-xs">
                          <div className="flex justify-between items-center bg-black/40 p-3 rounded border border-purple-500/10 font-mono text-xs">
                              <div>
                                  <span className="text-gray-500">Sincronizado con:</span>
                                  <p className="text-purple-400 font-bold max-w-[140px] md:max-w-[180px] truncate" title={googleUserEmail || ""}>{googleUserEmail || "Cuenta de Google"}</p>
                              </div>
                              <button
                                  onClick={handleDisconnectGoogle}
                                  className="text-[10px] text-red-400 hover:underline cursor-pointer font-bold border border-red-500/20 px-2 py-1 rounded hover:bg-red-500/10 transition-colors"
                              >
                                  DESCONECTAR
                              </button>
                          </div>

                          <h4 className="text-[10px] text-gray-500 font-mono uppercase tracking-wider">Archivos Recientes en tu Unidad</h4>
                          
                          {isLoadingFiles ? (
                              <div className="text-center py-4 font-mono text-xs text-purple-400 animate-pulse">
                                  Escaneando tu Drive...
                              </div>
                          ) : files.length === 0 ? (
                              <div className="text-center py-4 text-xs text-gray-500 font-mono">
                                  No se encontraron documentos ni hojas de cálculo recientes.
                              </div>
                          ) : (
                              <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                                  {files.map((file) => (
                                      <div key={file.id} className="flex justify-between items-center p-2 rounded bg-black/20 border border-gray-800 hover:border-purple-500/20 transition-all font-mono text-xs">
                                          <div className="truncate max-w-[150px] md:max-w-[200px]">
                                              <p className="text-gray-200 truncate font-semibold" title={file.name}>{file.name}</p>
                                              <span className="text-[8px] text-gray-500">
                                                  {file.mimeType.includes('document') ? '📄 Documento' : '📊 Hoja de Cálculo'}
                                              </span>
                                          </div>
                                          <button
                                              onClick={() => handleInjectFile(file)}
                                              disabled={processingFileId !== null}
                                              className="bg-purple-600/20 hover:bg-purple-600/40 text-purple-300 font-bold px-2 py-1 rounded text-[10px] border border-purple-500/30 hover:border-purple-500 transition-all cursor-pointer disabled:opacity-50"
                                          >
                                              {processingFileId === file.id ? "PROCESANDO..." : "INYECTAR"}
                                          </button>
                                      </div>
                                  ))}
                              </div>
                          )}
                      </div>
                  )}
              </div>
          </div>

          {/* RIGHT COLUMN: Memory Bank (The "Ordered" Part) */}
          <div className="bg-black/20 border border-gray-800 rounded-sm flex flex-col h-[600px]">
              <div className="p-4 border-b border-gray-800 bg-gray-900/50 flex justify-between items-center">
                  <h3 className="font-display text-white flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                      CÓRTEX DE MEMORIA
                  </h3>
                  <span className="text-[10px] text-gray-500 font-mono">LTM_ACCESS: GRANTED</span>
              </div>

              {/* Add Memory Form */}
              <div className="p-4 border-b border-gray-800 space-y-3">
                  <textarea
                      value={newMemoryText}
                      onChange={(e) => setNewMemoryText(e.target.value)}
                      placeholder="Inyectar nuevo recuerdo..."
                      className="w-full bg-black border border-gray-700 rounded p-2 text-sm text-white focus:border-lucia-cyan outline-none resize-none h-20"
                  />
                  <div className="flex gap-2">
                      <select 
                          value={newMemoryType}
                          onChange={(e) => setNewMemoryType(e.target.value as MemoryType)}
                          className="bg-gray-900 border border-gray-700 text-xs text-gray-300 rounded px-2 outline-none"
                      >
                          {Object.values(MemoryType).map(t => (
                              <option key={t} value={t}>{t}</option>
                          ))}
                      </select>
                      <input 
                          type="text" 
                          value={newMemoryTags} 
                          onChange={(e) => setNewMemoryTags(e.target.value)}
                          placeholder="Tags (sep. comas)"
                          className="bg-black border border-gray-700 text-xs text-white rounded px-2 flex-1 outline-none"
                      />
                      <button 
                          onClick={handleAddMemory}
                          className="bg-lucia-cyan/20 text-lucia-cyan border border-lucia-cyan hover:bg-lucia-cyan hover:text-black text-xs font-bold px-4 rounded transition-colors"
                      >
                          GUARDAR
                      </button>
                  </div>
              </div>

              {/* Memory List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin scrollbar-thumb-gray-700">
                  {memories.length === 0 ? (
                      <div className="text-center text-gray-600 text-xs font-mono py-10">
                          MEMORIA VACÍA. INICIA PROTOCOLOS.
                      </div>
                  ) : (
                      memories.map((mem) => {
                          const colorClass = getMemoryColor(mem.type);
                          return (
                              <div key={mem.id} className={`border-l-2 pl-3 py-1 relative group ${colorClass}`}>
                                  <div className="flex justify-between items-start">
                                      <span className="text-[9px] font-mono opacity-70 uppercase tracking-widest">{mem.type}</span>
                                      <button 
                                          onClick={() => handleDeleteMemory(mem.id)}
                                          className="text-gray-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                      >
                                          ×
                                      </button>
                                  </div>
                                  <p className="text-sm text-gray-200 mt-1">{mem.content}</p>
                                  <div className="flex gap-1 mt-2 flex-wrap">
                                      {mem.tags.map(tag => (
                                          <span key={tag} className="text-[9px] bg-gray-800 text-gray-400 px-1 rounded">#{tag}</span>
                                      ))}
                                  </div>
                              </div>
                          );
                      })
                  )}
              </div>
          </div>
      </div>
    </div>
  );
};

export default Dashboard;
