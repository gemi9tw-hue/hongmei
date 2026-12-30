import { initializeApp, getApps, deleteApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_STORE_SETTINGS } from '../config/defaults';

const LS_FIREBASE_CONFIG_KEY = 'cranberry_firebase_config';
const LS_LOCAL_DATA_KEY = 'cranberry_local_db_v1';

// 已自動綁定 hongmei-fruit Firebase 專案，3 支手機打開即可即時同步
const HARDCODED_FIREBASE_CONFIG = {
  projectId: 'hongmei-fruit',
  appId: '1:105453197693:web:849de9220a7affb4329414',
  storageBucket: 'hongmei-fruit.firebasestorage.app',
  apiKey: 'AIzaSyCbNOeZ5mpK8vptoudlfFJh55vs9g_mw7o',
  authDomain: 'hongmei-fruit.firebaseapp.com',
  messagingSenderId: '105453197693',
};

export function getSavedFirebaseConfig() {
  if (HARDCODED_FIREBASE_CONFIG) return HARDCODED_FIREBASE_CONFIG;
  try {
    const raw = localStorage.getItem(LS_FIREBASE_CONFIG_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveFirebaseConfig(configObj) {
  if (!configObj) {
    localStorage.removeItem(LS_FIREBASE_CONFIG_KEY);
  } else {
    localStorage.setItem(LS_FIREBASE_CONFIG_KEY, JSON.stringify(configObj));
  }
}

/**
 * 解析使用者從 Firebase Console 複製出來的 JS 物件或 JSON 字串
 */
export function parseFirebaseConfigInput(rawText) {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // 嘗試解析 JS 物件語法（含未加雙引號的 key）
    const cleaned = trimmed
      .replace(/^(const|let|var)\s+\w+\s*=\s*/, '')
      .replace(/;$/, '')
      .replace(/(['"])?([a-zA-Z0-9_]+)(['"])?\s*:/g, '"$2":')
      .replace(/'/g, '"')
      .replace(/,\s*}/g, '}');
    return JSON.parse(cleaned);
  }
}

// 本機降級儲存（未連線 Firebase 時使用）
function loadLocalDb() {
  try {
    const raw = localStorage.getItem(LS_LOCAL_DATA_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {
    settings: DEFAULT_STORE_SETTINGS,
    dailyData: {},
    transactions: [],
  };
}

function saveLocalDb(db) {
  localStorage.setItem(LS_LOCAL_DATA_KEY, JSON.stringify(db));
}

class DataClient {
  constructor() {
    this.mode = 'local'; // 'firebase' | 'local'
    this.db = null;
    this.auth = null;
    this.localListeners = new Set();
  }

  async init() {
    const cfg = getSavedFirebaseConfig();
    if (!cfg || !cfg.apiKey || !cfg.projectId) {
      this.mode = 'local';
      return { mode: 'local' };
    }

    try {
      if (getApps().length > 0) {
        await Promise.all(getApps().map((app) => deleteApp(app)));
      }
      const app = initializeApp(cfg);
      this.auth = getAuth(app);
      await signInAnonymously(this.auth);
      this.db = getFirestore(app);
      this.mode = 'firebase';

      // 確保 settings/store 存在
      const storeRef = doc(this.db, 'settings', 'store');
      const snap = await getDoc(storeRef);
      if (!snap.exists()) {
        await setDoc(storeRef, {
          ...DEFAULT_STORE_SETTINGS,
          updatedAt: Date.now(),
        });
      }
      return { mode: 'firebase', projectId: cfg.projectId };
    } catch (err) {
      console.error('Firebase 初始化失敗，切換至本機模式:', err);
      this.mode = 'local';
      return { mode: 'local', error: err.message };
    }
  }

  notifyLocal() {
    this.localListeners.forEach((fn) => fn());
  }

  subscribeSettings(callback) {
    if (this.mode === 'firebase' && this.db) {
      const ref = doc(this.db, 'settings', 'store');
      return onSnapshot(ref, (snap) => {
        if (snap.exists()) {
          callback(snap.data());
        } else {
          callback(DEFAULT_STORE_SETTINGS);
        }
      });
    }
    const emit = () => callback(loadLocalDb().settings);
    emit();
    this.localListeners.add(emit);
    return () => this.localListeners.delete(emit);
  }

  async updateSettings(partialSettings) {
    if (this.mode === 'firebase' && this.db) {
      const ref = doc(this.db, 'settings', 'store');
      await setDoc(ref, { ...partialSettings, updatedAt: Date.now() }, { merge: true });
      return;
    }
    const db = loadLocalDb();
    db.settings = { ...db.settings, ...partialSettings, updatedAt: Date.now() };
    saveLocalDb(db);
    this.notifyLocal();
  }

  subscribeDailyData(dateStr, fruitId, callback) {
    const docId = `${dateStr}_${fruitId}`;
    if (this.mode === 'firebase' && this.db) {
      const ref = doc(this.db, 'daily_data', docId);
      return onSnapshot(ref, (snap) => {
        callback(snap.exists() ? snap.data() : null);
      });
    }
    const emit = () => {
      const db = loadLocalDb();
      callback(db.dailyData[docId] || null);
    };
    emit();
    this.localListeners.add(emit);
    return () => this.localListeners.delete(emit);
  }

  async getDailyDataOnce(dateStr, fruitId) {
    const docId = `${dateStr}_${fruitId}`;
    if (this.mode === 'firebase' && this.db) {
      const snap = await getDoc(doc(this.db, 'daily_data', docId));
      return snap.exists() ? snap.data() : null;
    }
    return loadLocalDb().dailyData[docId] || null;
  }

  async saveDailyData(dateStr, fruitId, data) {
    const docId = `${dateStr}_${fruitId}`;
    const payload = {
      date: dateStr,
      fruitId,
      ...data,
      updatedAt: Date.now(),
    };
    if (this.mode === 'firebase' && this.db) {
      await setDoc(doc(this.db, 'daily_data', docId), payload, { merge: true });
      return;
    }
    const db = loadLocalDb();
    db.dailyData[docId] = { ...(db.dailyData[docId] || {}), ...payload };
    saveLocalDb(db);
    this.notifyLocal();
  }

  subscribeTransactionsByDates(dates, callback) {
    if (this.mode === 'firebase' && this.db) {
      const q = query(collection(this.db, 'transactions'), where('date', 'in', dates));
      return onSnapshot(q, (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        callback(list);
      });
    }
    const emit = () => {
      const db = loadLocalDb();
      const list = db.transactions
        .filter((t) => dates.includes(t.date))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      callback(list);
    };
    emit();
    this.localListeners.add(emit);
    return () => this.localListeners.delete(emit);
  }

  async addTransaction(tx) {
    const payload = {
      ...tx,
      createdAt: Date.now(),
    };
    if (this.mode === 'firebase' && this.db) {
      await addDoc(collection(this.db, 'transactions'), payload);
      return;
    }
    const db = loadLocalDb();
    db.transactions.unshift({ id: 'local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), ...payload });
    saveLocalDb(db);
    this.notifyLocal();
  }

  async addBatchTransactions(txList) {
    if (txList.length === 0) return;
    if (this.mode === 'firebase' && this.db) {
      const batch = writeBatch(this.db);
      const colRef = collection(this.db, 'transactions');
      const now = Date.now();
      txList.forEach((tx, idx) => {
        const docRef = doc(colRef);
        batch.set(docRef, { ...tx, createdAt: now + idx });
      });
      await batch.commit();
      return;
    }
    const db = loadLocalDb();
    const now = Date.now();
    txList.forEach((tx, idx) => {
      db.transactions.unshift({
        id: 'local_' + (now + idx) + '_' + Math.random().toString(36).slice(2, 6),
        ...tx,
        createdAt: now + idx,
      });
    });
    saveLocalDb(db);
    this.notifyLocal();
  }

  async deleteTransaction(txId) {
    if (this.mode === 'firebase' && this.db) {
      await deleteDoc(doc(this.db, 'transactions', txId));
      return;
    }
    const db = loadLocalDb();
    db.transactions = db.transactions.filter((t) => t.id !== txId);
    saveLocalDb(db);
    this.notifyLocal();
  }
}

export const dataClient = new DataClient();
