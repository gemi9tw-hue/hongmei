import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { DEFAULT_STORE_SETTINGS, DEFAULT_JUJUBE_GRADES, DEFAULT_FRUITS } from './config/defaults';
import { dataClient } from './services/dataService';
import { getTodayDateStr, getYesterdayDateStr } from './utils/format';
import { computeInventory, computeYesterdayRemaining } from './utils/inventory';
import DashboardTab from './components/DashboardTab';
import StockOutTab from './components/StockOutTab';
import StockInTab from './components/StockInTab';
import CustomersTab from './components/CustomersTab';
import LogsTab from './components/LogsTab';
import { UserModal, ConfirmDeleteModal, SettingsModal } from './components/Modals';

const LS_CURRENT_USER_KEY = 'cranberry_current_user_id';

export default function App() {
  const [mode, setMode] = useState('local');
  const [ready, setReady] = useState(false);
  const [dateStr, setDateStr] = useState(getTodayDateStr);
  const [settings, setSettings] = useState(DEFAULT_STORE_SETTINGS);
  const [activeFruitId, setActiveFruitId] = useState('jujube');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentUserId, setCurrentUserId] = useState(
    () => localStorage.getItem(LS_CURRENT_USER_KEY) || 'A'
  );

  const [dailyData, setDailyData] = useState(null);
  const [yesterdayDailyData, setYesterdayDailyData] = useState(null);
  const [transactions, setTransactions] = useState([]);

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingDeleteTx, setPendingDeleteTx] = useState(null);
  const [toast, setToast] = useState('');

  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => setToast(''), 2500);
  }, []);

  const initConnection = useCallback(async () => {
    const res = await dataClient.init();
    setMode(res.mode);
    setReady(true);
    if (res.mode === 'firebase') {
      notify('已連線 Firebase 雲端即時同步');
    } else if (res.error) {
      notify('Firebase 連線失敗，暫時使用本機模式');
    }
  }, [notify]);

  useEffect(() => {
    initConnection();
  }, [initConnection]);

  // 訂閱店家設定（若偵測到棗子尚未包含 5.0 或為舊排序，自動升級為 5.0 -> 小花）
  useEffect(() => {
    if (!ready) return;
    return dataClient.subscribeSettings((data) => {
      if (!data) return;
      const jujube = data.fruits?.find((f) => f.id === 'jujube');
      const needsUpgrade =
        jujube &&
        (!jujube.grades.includes('5.0') || jujube.grades[0] !== '5.0');
      if (needsUpgrade) {
        const nextFruits = data.fruits.map((f) =>
          f.id === 'jujube'
            ? {
                ...f,
                grades: DEFAULT_JUJUBE_GRADES,
                defaultPrices: DEFAULT_FRUITS[0].defaultPrices,
              }
            : f
        );
        const upgraded = { ...data, fruits: nextFruits };
        setSettings(upgraded);
        dataClient.updateSettings({ fruits: nextFruits });
      } else {
        setSettings(data);
      }
    });
  }, [ready]);

  // 訂閱當日價格設定 & 讀取昨日價格設定
  useEffect(() => {
    if (!ready) return;
    const unsubDaily = dataClient.subscribeDailyData(dateStr, activeFruitId, (data) => {
      setDailyData(data);
    });
    const yDate = getYesterdayDateStr(dateStr);
    dataClient.getDailyDataOnce(yDate, activeFruitId).then((yData) => {
      setYesterdayDailyData(yData);
    });
    return () => unsubDaily();
  }, [ready, dateStr, activeFruitId]);

  // 訂閱今日與昨日的交易紀錄
  const yesterdayStr = useMemo(() => getYesterdayDateStr(dateStr), [dateStr]);
  useEffect(() => {
    if (!ready) return;
    return dataClient.subscribeTransactionsByDates([dateStr, yesterdayStr], (list) => {
      setTransactions(list);
    });
  }, [ready, dateStr, yesterdayStr]);

  const currentFruit = useMemo(() => {
    return settings.fruits.find((f) => f.id === activeFruitId) || settings.fruits[0];
  }, [settings.fruits, activeFruitId]);

  const currentUser = useMemo(() => {
    return settings.staff.find((s) => s.id === currentUserId) || settings.staff[0];
  }, [settings.staff, currentUserId]);

  const todayTransactions = useMemo(
    () => transactions.filter((t) => t.date === dateStr),
    [transactions, dateStr]
  );

  const yesterdayTransactions = useMemo(
    () => transactions.filter((t) => t.date === yesterdayStr),
    [transactions, yesterdayStr]
  );

  const inventoryData = useMemo(
    () => computeInventory(currentFruit, todayTransactions, dailyData?.prices),
    [currentFruit, todayTransactions, dailyData]
  );

  const yesterdayRemaining = useMemo(
    () => computeYesterdayRemaining(currentFruit, yesterdayTransactions),
    [currentFruit, yesterdayTransactions]
  );

  const handleSelectUser = (uid) => {
    setCurrentUserId(uid);
    localStorage.setItem(LS_CURRENT_USER_KEY, uid);
    setUserModalOpen(false);
    const u = settings.staff.find((s) => s.id === uid);
    notify(`已切換為：${u?.nickname || uid}`);
  };

  const handleUpdateNickname = async (uid, newName) => {
    const trimmed = (newName || '').trim();
    if (!trimmed) return;
    const nextStaff = settings.staff.map((s) =>
      s.id === uid ? { ...s, nickname: trimmed } : s
    );
    await dataClient.updateSettings({ staff: nextStaff });
    notify(`已將人員 ${uid} 改名為「${trimmed}」`);
  };

  const handleTransferYesterday = async () => {
    const entries = Object.entries(yesterdayRemaining);
    if (entries.length === 0) return;

    const txList = entries.map(([grade, qty]) => {
      const row = inventoryData.byGrade[grade];
      return {
        date: dateStr,
        fruitId: currentFruit.id,
        type: 'in',
        condition: 'surplus',
        grade,
        qty,
        price: row ? row.surplusPrice : 300,
        userId: currentUser.id,
        userName: currentUser.nickname,
        farmer: '昨日結轉',
        note: '昨日剩貨轉賰貨',
      };
    });

    await dataClient.addBatchTransactions(txList);
    await dataClient.saveDailyData(dateStr, currentFruit.id, {
      prices: dailyData?.prices || {},
      transferredFromYesterday: true,
    });
    notify('已將昨日剩貨轉入今日「賰貨」庫存！');
  };

  const handleSaveBatchIn = async ({ farmer, draft }) => {
    const nextPrices = { ...(dailyData?.prices || {}) };
    const txList = [];
    let totalAdded = 0;

    currentFruit.grades.forEach((grade) => {
      const d = draft[grade];
      if (!d) return;
      nextPrices[grade] = {
        freshPrice: Number(d.freshPrice || 0),
        surplusPrice: Number(d.surplusPrice || 0),
      };
      if (d.qty > 0) {
        totalAdded += d.qty;
        txList.push({
          date: dateStr,
          fruitId: currentFruit.id,
          type: 'in',
          condition: 'fresh',
          grade,
          qty: Number(d.qty),
          price: Number(d.freshPrice || 0),
          userId: currentUser.id,
          userName: currentUser.nickname,
          farmer,
          note: '',
        });
      }
    });

    await dataClient.saveDailyData(dateStr, currentFruit.id, {
      prices: nextPrices,
      transferredFromYesterday: Boolean(dailyData?.transferredFromYesterday),
    });

    if (txList.length > 0) {
      await dataClient.addBatchTransactions(txList);
      notify(`已登記 ${farmer} 進貨共 ${totalAdded} 件，並更新今日售價！`);
    } else {
      notify('已更新今日全部規格售價！');
    }
  };

  const handleSubmitBatchOut = async ({ customer, items }) => {
    if (!items || items.length === 0) return;

    const txList = items.map((it) => ({
      date: dateStr,
      fruitId: currentFruit.id,
      type: 'out',
      condition: it.condition,
      grade: it.grade,
      qty: Number(it.qty),
      price: Number(it.price),
      userId: currentUser.id,
      userName: currentUser.nickname,
      customer,
      note: it.note || '',
    }));

    await dataClient.addBatchTransactions(txList);

    // 若為新客人，加入常用快選（最多保留 12 位）
    if (customer && !settings.customers.includes(customer)) {
      const nextCustomers = [customer, ...settings.customers].slice(0, 12);
      await dataClient.updateSettings({ customers: nextCustomers });
    }

    const totalQty = items.reduce((s, it) => s + Number(it.qty), 0);
    if (items.length === 1) {
      notify(`已出貨給 ${customer}：${items[0].grade} × ${totalQty} 件`);
    } else {
      notify(`已整單出貨給 ${customer}：共 ${items.length} 項 / ${totalQty} 件`);
    }
  };

  const handleConfirmDelete = async (txId) => {
    await dataClient.deleteTransaction(txId);
    setPendingDeleteTx(null);
    notify('已撤銷紀錄並自動更新庫存');
  };

  return (
    <div className="min-h-screen bg-slate-100 flex justify-center">
      <div className="w-full max-w-md bg-slate-50 min-h-screen flex flex-col shadow-xl border-x border-slate-200">
        {/* 頂部 Header */}
        <header className="bg-white px-4 pt-3.5 pb-2.5 border-b border-slate-200 space-y-2.5 sticky top-0 z-30">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-bold text-slate-900">小紅莓水果統計</h1>
                <span
                  title={mode === 'firebase' ? '雲端即時同步中' : '本機試用模式'}
                  className={`w-2 h-2 rounded-full ${
                    mode === 'firebase' ? 'bg-emerald-500' : 'bg-amber-400'
                  }`}
                />
              </div>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => e.target.value && setDateStr(e.target.value)}
                className="text-xs text-slate-500 bg-transparent border-none p-0 font-medium focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setUserModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-200"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                <span>{currentUser.nickname}</span>
                <span className="text-slate-400">✎</span>
              </button>
              <button
                onClick={() => setSettingsOpen(true)}
                className="px-2.5 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-xs text-slate-700 hover:bg-slate-200"
                title="設定與擴充"
              >
                ⚙️
              </button>
            </div>
          </div>

          {/* 品項切換列 */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {settings.fruits.map((f) => {
              const active = f.id === currentFruit.id;
              return (
                <button
                  key={f.id}
                  onClick={() => setActiveFruitId(f.id)}
                  className={`px-3 py-1 rounded-full text-xs shrink-0 transition ${
                    active
                      ? 'bg-emerald-700 text-white font-bold shadow-xs'
                      : 'bg-slate-100 text-slate-700 border border-slate-200 font-medium'
                  }`}
                >
                  {f.icon} {f.name}
                </button>
              );
            })}
            <button
              onClick={() => setSettingsOpen(true)}
              className="px-2.5 py-1 rounded-full text-xs shrink-0 border border-dashed border-slate-300 text-slate-500 hover:text-slate-800"
            >
              ＋ 擴充品項
            </button>
          </div>
        </header>

        {/* 主內容區 */}
        <main className="flex-1 p-3.5 pb-24">
          {activeTab === 'dashboard' && (
            <DashboardTab
              fruit={currentFruit}
              inventoryData={inventoryData}
              transactions={todayTransactions}
              yesterdayRemaining={yesterdayRemaining}
              alreadyTransferred={Boolean(dailyData?.transferredFromYesterday)}
              onTransferYesterday={handleTransferYesterday}
            />
          )}
          {activeTab === 'out' && (
            <StockOutTab
              fruit={currentFruit}
              inventoryData={inventoryData}
              recentCustomers={settings.customers}
              onSubmitBatchOut={handleSubmitBatchOut}
              onNotify={notify}
            />
          )}
          {activeTab === 'in' && (
            <StockInTab
              fruit={currentFruit}
              inventoryData={inventoryData}
              farmers={settings.farmers}
              yesterdayPrices={yesterdayDailyData?.prices}
              onSaveBatchIn={handleSaveBatchIn}
              onNotify={notify}
            />
          )}
          {activeTab === 'customers' && (
            <CustomersTab fruit={currentFruit} transactions={todayTransactions} />
          )}
          {activeTab === 'log' && (
            <LogsTab
              dateStr={dateStr}
              fruit={currentFruit}
              transactions={todayTransactions}
              onAskDelete={(tx) => setPendingDeleteTx(tx)}
            />
          )}
        </main>

        {/* 底部導覽列：看板 / 進貨 / 出貨 / 客人 / 明細 */}
        <nav className="fixed bottom-0 w-full max-w-md grid grid-cols-5 border-t border-slate-200 bg-white z-30 pb-safe">
          {[
            { id: 'dashboard', icon: '📊', label: '看板' },
            { id: 'in', icon: '📦', label: '進貨' },
            { id: 'out', icon: '🛒', label: '出貨' },
            { id: 'customers', icon: '👥', label: '客人' },
            { id: 'log', icon: '📝', label: '明細' },
          ].map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`py-2.5 flex flex-col items-center gap-0.5 text-xs ${
                  active ? 'text-emerald-700 font-bold' : 'text-slate-500 font-medium'
                }`}
              >
                <span className="text-base">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* 彈窗 */}
      <UserModal
        isOpen={userModalOpen}
        staff={settings.staff}
        currentUserId={currentUser.id}
        onSelectUser={handleSelectUser}
        onUpdateNickname={handleUpdateNickname}
        onClose={() => setUserModalOpen(false)}
      />

      <ConfirmDeleteModal
        tx={pendingDeleteTx}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDeleteTx(null)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        mode={mode}
        farmers={settings.farmers}
        fruits={settings.fruits}
        customers={settings.customers}
        onSaveFarmers={(nextFarmers) => dataClient.updateSettings({ farmers: nextFarmers })}
        onClearCustomers={() => dataClient.updateSettings({ customers: [] })}
        onAddFruit={(newFruit) => {
          dataClient.updateSettings({ fruits: [...settings.fruits, newFruit] });
          setActiveFruitId(newFruit.id);
        }}
        onReconnectFirebase={initConnection}
        onClose={() => setSettingsOpen(false)}
        onNotify={notify}
      />

      {/* Toast 提示 */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-medium shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}
