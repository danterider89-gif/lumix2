// services/avatarStorageService.ts

export interface AvatarMedia {
  url: string;
  type: 'image' | 'video';
  isIndexedDB?: boolean;
}

const DB_NAME = 'LuciaSupremeMediaDB';
const STORE_NAME = 'avatars';
const KEY_NAME = 'current_custom_avatar';

export const saveAvatarMediaToDB = (file: File): Promise<AvatarMedia> => {
  return new Promise((resolve, reject) => {
    const isVideo = file.type.startsWith('video/');
    const type: 'image' | 'video' = isVideo ? 'video' : 'image';

    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({ file, type }, KEY_NAME);

      tx.oncomplete = () => {
        const url = URL.createObjectURL(file);
        resolve({ url, type, isIndexedDB: true });
      };
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  });
};

export const getAvatarMediaFromDB = (): Promise<AvatarMedia | null> => {
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        resolve(null);
        return;
      }
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(KEY_NAME);

      getReq.onsuccess = () => {
        const res = getReq.result;
        if (res && res.file) {
          const url = URL.createObjectURL(res.file);
          resolve({ url, type: res.type || 'image', isIndexedDB: true });
        } else {
          resolve(null);
        }
      };
      getReq.onerror = () => resolve(null);
    };
    req.onerror = () => resolve(null);
  });
};

export const clearAvatarMediaFromDB = (): Promise<void> => {
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onsuccess = () => {
      const db = req.result;
      if (db.objectStoreNames.contains(STORE_NAME)) {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(KEY_NAME);
        tx.oncomplete = () => resolve();
      } else {
        resolve();
      }
    };
    req.onerror = () => resolve();
  });
};
