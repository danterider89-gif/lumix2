import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, query, where, getDocs, updateDoc, doc, setDoc, deleteDoc, orderBy, getDoc } from 'firebase/firestore';
import { getAuth, signInAnonymously, GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import config from '../firebase-applet-config.json';
import { Message } from '../types';

// Use the databaseId provided in the config
const app = initializeApp(config);
export const auth = getAuth(app);
export const db = getFirestore(app, config.firestoreDatabaseId || '(default)');

export const initFirebaseApp = async () => {
    return new Promise<void>((resolve) => {
        const unsubscribe = auth.onAuthStateChanged(async (user) => {
            unsubscribe();
            if (!user) {
                try {
                    await signInAnonymously(auth);
                } catch (e) {
                    console.error("Firebase Anonymous Auth failed", e);
                }
            }
            resolve();
        });
    });
};

export const saveMessageToFirebase = async (message: Message) => {
    // Robust local fallback so we do not lose chat history if anonymous auth is unavailable
    try {
        const localHistory = localStorage.getItem('lucia_chat_history');
        const msgs = localHistory ? JSON.parse(localHistory) : [];
        if (!msgs.some((m: any) => m.id === message.id)) {
            msgs.push(message);
            localStorage.setItem('lucia_chat_history', JSON.stringify(msgs));
        }
    } catch (e) {
        console.error("Error saving message to localStorage", e);
    }

    if (!auth.currentUser) return;
    try {
        const messagesRef = collection(db, 'chat_messages');
        await setDoc(doc(messagesRef, message.id), {
            userId: auth.currentUser.uid,
            ...message
        });
    } catch (e) {
        console.error("Error saving message to Firestore", e);
    }
};

export const fetchMessagesFromFirebase = async (): Promise<Message[]> => {
    const localHistory = localStorage.getItem('lucia_chat_history');
    let localMsgs: Message[] = [];
    try {
        localMsgs = localHistory ? JSON.parse(localHistory) : [];
    } catch (e) {
        console.error("Error parsing local chat history", e);
    }

    if (!auth.currentUser) return localMsgs;
    try {
        const q = query(
            collection(db, 'chat_messages'),
            where('userId', '==', auth.currentUser.uid),
            orderBy('timestamp', 'asc')
        );
        const querySnapshot = await getDocs(q);
        const messages: Message[] = [];
        querySnapshot.forEach((docSnap) => {
            messages.push(docSnap.data() as Message);
        });

        if (messages.length > 0) {
            // Firestore messages are authoritative, keep local cache in sync
            localStorage.setItem('lucia_chat_history', JSON.stringify(messages));
            return messages;
        } else if (localMsgs.length > 0) {
            // Upload local messages for this newly logged-in user
            for (const msg of localMsgs) {
                try {
                    await setDoc(doc(collection(db, 'chat_messages'), msg.id), {
                        userId: auth.currentUser.uid,
                        ...msg
                    });
                } catch (e) {
                    console.error("Error uploading local message to Firestore", e);
                }
            }
        }
        return localMsgs;
    } catch (e) {
        console.error("Error fetching messages from Firestore", e);
        return localMsgs;
    }
};

export const savePreferencesToFirebase = async (preferences: any) => {
    // Robust local fallback for preferences
    try {
        if (preferences.mood) localStorage.setItem('lucia_current_mood', preferences.mood);
        if (preferences.status) localStorage.setItem('lucia_current_status', preferences.status);
        if (preferences.submissionLevel !== undefined) {
            localStorage.setItem('lucia_submission_level', preferences.submissionLevel.toString());
        }
    } catch (e) {
        console.error("Error saving preferences to localStorage", e);
    }

    if (!auth.currentUser) return;
    try {
        const prefRef = doc(db, 'user_preferences', auth.currentUser.uid);
        await setDoc(prefRef, {
            userId: auth.currentUser.uid,
            preferences: JSON.stringify(preferences)
        }, { merge: true });
    } catch (e) {
        console.error("Error saving preferences to Firestore", e);
    }
};

export const clearMessagesFromFirebase = async () => {
    try {
        localStorage.removeItem('lucia_chat_history');
    } catch (e) {
        console.error("Error clearing local chat history", e);
    }

    if (!auth.currentUser) return;
    try {
        const q = query(collection(db, 'chat_messages'), where('userId', '==', auth.currentUser.uid));
        const querySnapshot = await getDocs(q);
        const deletePromises = querySnapshot.docs.map(docSnap => deleteDoc(doc(db, 'chat_messages', docSnap.id)));
        await Promise.all(deletePromises);
    } catch (e) {
        console.error("Error clearing messages from Firestore", e);
    }
};

export const fetchPreferencesFromFirebase = async (): Promise<any> => {
    const localPrefs = {
        mood: localStorage.getItem('lucia_current_mood') || 'NEUTRAL',
        status: localStorage.getItem('lucia_current_status') || 'En línea 🟢',
        submissionLevel: parseInt(localStorage.getItem('lucia_submission_level') || '50', 10)
    };

    if (!auth.currentUser) return localPrefs;
    try {
        const prefRef = doc(db, 'user_preferences', auth.currentUser.uid);
        const docSnap = await getDoc(prefRef);
        if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.preferences) {
                const parsed = JSON.parse(data.preferences);
                // Sync to local
                if (parsed.mood) localStorage.setItem('lucia_current_mood', parsed.mood);
                if (parsed.status) localStorage.setItem('lucia_current_status', parsed.status);
                if (parsed.submissionLevel !== undefined) {
                    localStorage.setItem('lucia_submission_level', parsed.submissionLevel.toString());
                }
                return parsed;
            }
        }
        return localPrefs;
    } catch (e) {
        console.error("Error fetching preferences from Firestore", e);
        return localPrefs;
    }
};

const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('https://www.googleapis.com/auth/drive.readonly');
googleProvider.addScope('https://www.googleapis.com/auth/spreadsheets.readonly');

let cachedAccessToken: string | null = null;

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (!credential?.accessToken) {
            throw new Error('Failed to get access token from Google Auth');
        }
        cachedAccessToken = credential.accessToken;
        localStorage.setItem('google_access_token', cachedAccessToken);
        return { user: result.user, accessToken: cachedAccessToken };
    } catch (error) {
        console.error("Google Sign in error:", error);
        throw error;
    }
};

export const getGoogleAccessToken = (): string | null => {
    if (!cachedAccessToken) {
        cachedAccessToken = localStorage.getItem('google_access_token');
    }
    return cachedAccessToken;
};

export const logoutGoogle = async () => {
    await signOut(auth);
    cachedAccessToken = null;
    localStorage.removeItem('google_access_token');
    // Reiniciar sesión anónima tras desloguearse de Google para mantener Firebase funcional
    try {
        await signInAnonymously(auth);
    } catch (e) {
        console.error("Firebase Anonymous Auth failed on logout", e);
    }
};
