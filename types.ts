
export enum MessageRole {
  USER = 'user',
  MODEL = 'model',
}

export interface Source {
  title: string;
  uri: string;
}

export interface Attachment {
  type: 'image' | 'video';
  url: string;      // Used for displaying in the UI
  base64?: string;  // Used for sending to the API
  mimeType?: string;
}

export interface Message {
  id: string;
  role: MessageRole;
  text: string;
  internalThought?: string; // NEW: Represents the raw subconscious thought
  timestamp: number;
  isError?: boolean;
  sources?: Source[];
  attachments?: Attachment[]; // Changed from single attachment to array
}

export interface LoreEntry {
  id: string;
  title: string;
  description: string;
  tags: string[];
}

export enum Tab {
  CHAT = 'CHAT',
  DASHBOARD = 'DASHBOARD',
  GALLERY = 'GALLERY',
}

export interface GalleryItem {
  id: string;
  url: string;
  title: string;
  outfit: string;
  type: 'image' | 'video'; // Added type definition
}

// === MEMORY SYSTEM TYPES ===

export enum MemoryType {
  CORE_FACT = 'CORE_FACT',       // Datos inmutables (e.g., "Rodri vive en Villalpando") - Color: CYAN
  PREFERENCE = 'PREFERENCE',     // Gustos (e.g., "Le gusta el café doble") - Color: GOLD
  EPISODIC = 'EPISODIC',         // Recuerdos de eventos (e.g., "La discusión sobre la API") - Color: PINK
  CONCEPT = 'CONCEPT'            // Ideas abstractas o lore interno - Color: PURPLE
}

export interface MemoryFragment {
  id: string;
  content: string;               // El recuerdo en sí
  type: MemoryType;
  tags: string[];                // Para búsqueda asociativa
  emotionalWeight: number;       // 0-100: Qué tan importante es esto para Lucía
  timestamp: number;             // Cuándo se formó el recuerdo
  lastAccessed?: number;         // Para olvidar cosas irrelevantes con el tiempo
}
