import React, { useState, useEffect } from 'react';
import { formatTime, formatMoney } from '../utils/format';
import { getSavedFirebaseConfig, parseFirebaseConfigInput, saveFirebaseConfig } from '../services/dataService';

export function UserModal({ isOpen, staff, currentUserId, onSelectUser, onUpdateNickname, onClose }) {
  const [draftNames, setDraftNames] = useState({});

  useEffect(() => {
    if (isOpen) {
      const map = {};
      staff.forEach((u) => {
        map[u.id] = u.nickname;
      });
      setDraftNames(map);
    }
  }, [isOpen, staff]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-4 space-y-3.5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">選擇操作人員</h2>
          <button
            onClick={onClose}
            className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
          >
            關閉
          </button>
        </div>
        <p className="text-xs text-slate-500">
          點選您的人員代號登入，隨時可修改顯示暱稱（例如：老闆、阿明）。
        </p>
        <div className="space-y-2.5">
          {staff.map((u) => {
            const active = u.id === currentUserId;
            return (
              <div
                key={u.id}
                className={`p-3 rounded-xl border space-y-2 ${
                  active ? 'border-emerald-600 bg-emerald-50/50' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => onSelectUser(u.id)}
                    className="flex-1 text-left font-bold text-sm flex items-center gap-2 text-slate-900"
                  >
                    <span className="w-6 h-6 rounded-full bg-emerald-700 text-white text-xs flex items-center justify-center font-bold">
                      {u.id}
                    </span>
                    <span>{u.nickname}</span>
                  </button>
                  {active ? (
                    <span className="text-xs font-semibold text-emerald-700">使用中</span>
                  ) : (
                    <button
                      onClick={() => onSelectUser(u.id)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700"
                    >
                      切換
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={draftNames[u.id] ?? u.nickname}
                    onChange={(e) => setDraftNames((p) => ({ ...p, [u.id]: e.target.value }))}
                    placeholder="輸入自訂暱稱"
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <button
                    onClick={() => onUpdateNickname(u.id, draftNames[u.id])}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    改名
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ConfirmDeleteModal({ tx, onConfirm, onCancel }) {
  if (!tx) return null;
  const isOut = tx.type === 'out';
  const condText = tx.condition === 'surplus' ? '賰貨' : '新貨';
  const targetText = isOut ? `客人：${tx.customer || '散客'}` : `果農：${tx.farmer || '未指定'}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-4 space-y-3.5 shadow-xl">
        <div className="flex items-center gap-2 text-rose-600">
          <span className="text-lg">⚠️</span>
          <h2 className="text-base font-bold">確定要撤銷這筆紀錄嗎？</h2>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
          <div className="font-bold text-sm text-slate-900">
            {isOut ? '🛒 出貨紀錄' : '📦 進貨紀錄'} · {tx.grade}（{condText}）× {tx.qty} 件
          </div>
          <div className="text-slate-700">
            {targetText} · 單價 {formatMoney(tx.price)}
          </div>
          <div className="text-slate-500">
            時間：{formatTime(tx.createdAt)} · 登記人：{tx.userName || tx.userId}
          </div>
        </div>
        <p className="text-xs text-slate-500">
          撤銷後系統會自動更新庫存數量，此動作無法復原。
        </p>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            onClick={onCancel}
            className="py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700"
          >
            取消
          </button>
          <button
            onClick={() => onConfirm(tx.id)}
            className="py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
          >
            確定撤銷
          </button>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  isOpen,
  mode,
  farmers,
  fruits,
  customers,
  onSaveFarmers,
  onClearCustomers,
  onAddFruit,
  onReconnectFirebase,
  onClose,
  onNotify,
}) {
  const [section, setSection] = useState('farmers'); // 'farmers' | 'fruits' | 'cloud'
  const [farmerText, setFarmerText] = useState('');
  const [fruitName, setFruitName] = useState('');
  const [fruitIcon, setFruitIcon] = useState('🍑');
  const [fruitGrades, setFruitGrades] = useState('特大, 大果, 中果, 小果');
  const [fbInput, setFbInput] = useState('');

  useEffect(() => {
    if (isOpen) {
      setFarmerText(farmers.join('\n'));
      const saved = getSavedFirebaseConfig();
      setFbInput(saved ? JSON.stringify(saved, null, 2) : '');
    }
  }, [isOpen, farmers]);

  if (!isOpen) return null;

  const handleSaveFarmerList = () => {
    const list = farmerText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.length === 0) {
      onNotify('請至少保留 1 位果農');
      return;
    }
    onSaveFarmers(list);
    onNotify('已更新果農名單！');
  };

  const handleCreateFruit = () => {
    const name = fruitName.trim();
    const grades = fruitGrades
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!name || grades.length === 0) {
      onNotify('請填寫水果名稱與至少一個規格');
      return;
    }
    onAddFruit({
      id: 'fruit_' + Date.now(),
      name,
      icon: fruitIcon || '🍑',
      grades,
      defaultPrices: {},
    });
    setFruitName('');
    onNotify(`已新增品項「${name}」！`);
  };

  const handleSaveFirebase = async () => {
    if (!fbInput.trim()) {
      saveFirebaseConfig(null);
      await onReconnectFirebase();
      onNotify('已切換回本機試用模式');
      return;
    }
    try {
      const parsed = parseFirebaseConfigInput(fbInput);
      if (!parsed || !parsed.apiKey || !parsed.projectId) {
        onNotify('設定格式缺少 apiKey 或 projectId，請確認後再試');
        return;
      }
      saveFirebaseConfig(parsed);
      await onReconnectFirebase();
      onClose();
    } catch {
      onNotify('設定格式無法解析，請貼上完整的 firebaseConfig 物件');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-4 space-y-3.5 shadow-xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">系統設定與擴充管理</h2>
          <button
            onClick={onClose}
            className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 text-slate-500"
          >
            關閉
          </button>
        </div>

        {/* 分頁切換 */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 text-xs font-semibold">
          <button
            onClick={() => setSection('farmers')}
            className={`py-1.5 rounded-lg ${section === 'farmers' ? 'bg-white shadow-xs text-emerald-700' : 'text-slate-600'}`}
          >
            配合果農
          </button>
          <button
            onClick={() => setSection('fruits')}
            className={`py-1.5 rounded-lg ${section === 'fruits' ? 'bg-white shadow-xs text-emerald-700' : 'text-slate-600'}`}
          >
            水果品項
          </button>
          <button
            onClick={() => setSection('cloud')}
            className={`py-1.5 rounded-lg ${section === 'cloud' ? 'bg-white shadow-xs text-emerald-700' : 'text-slate-600'}`}
          >
            雲端同步
          </button>
        </div>

        {section === 'farmers' && (
          <div className="space-y-2.5 text-xs">
            <p className="text-slate-500">每行一位果農名稱（預設 8 位，可直接改成實際姓名或綽號）：</p>
            <textarea
              rows={8}
              value={farmerText}
              onChange={(e) => setFarmerText(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 font-medium text-sm"
            />
            <button
              onClick={handleSaveFarmerList}
              className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-bold"
            >
              儲存果農名單
            </button>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">
                  常用客人快選（目前 {customers?.length || 0} 筆）
                </span>
                <button
                  onClick={async () => {
                    await onClearCustomers();
                    onNotify('已清空全部客人快選名單！');
                  }}
                  disabled={!customers || customers.length === 0}
                  className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 font-semibold disabled:opacity-40"
                >
                  清空快選名單
                </button>
              </div>
              {customers && customers.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {customers.map((c) => (
                    <span key={c} className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px]">
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'fruits' && (
          <div className="space-y-3 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-semibold text-slate-700 mb-1">現有品項</div>
              <div className="flex flex-wrap gap-1.5">
                {fruits.map((f) => (
                  <span key={f.id} className="px-2.5 py-1 rounded-full bg-white border border-slate-200 font-medium">
                    {f.icon} {f.name} ({f.grades.length} 規格)
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1 border-t border-slate-100">
              <div className="font-bold text-slate-800">新增其他水果品項</div>
              <div className="grid grid-cols-4 gap-2">
                <input
                  type="text"
                  value={fruitIcon}
                  onChange={(e) => setFruitIcon(e.target.value)}
                  className="col-span-1 px-2 py-2 rounded-lg border border-slate-300 text-center text-base"
                  placeholder="🍑"
                />
                <input
                  type="text"
                  value={fruitName}
                  onChange={(e) => setFruitName(e.target.value)}
                  className="col-span-3 px-3 py-2 rounded-lg border border-slate-300"
                  placeholder="水果名稱（如：蓮霧、芒果）"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">規格清單（用逗號分隔）</label>
                <input
                  type="text"
                  value={fruitGrades}
                  onChange={(e) => setFruitGrades(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <button
                onClick={handleCreateFruit}
                className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-bold"
              >
                ＋ 新增水果品項
              </button>
            </div>
          </div>
        )}

        {section === 'cloud' && (
          <div className="space-y-2.5 text-xs">
            <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="font-semibold text-slate-700">目前連線狀態：</span>
              {mode === 'firebase' ? (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold">
                  ● Firebase 雲端即時同步中
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                  ○ 本機試用模式（尚未連雲端）
                </span>
              )}
            </div>
            <p className="text-slate-500 leading-relaxed">
              若要讓 3 支手機即時同步，請將 Firebase Console 產生的 <code className="bg-slate-100 px-1 rounded">firebaseConfig</code> 貼入下方（清空並儲存可切回本機模式）：
            </p>
            <textarea
              rows={6}
              value={fbInput}
              onChange={(e) => setFbInput(e.target.value)}
              placeholder={'{\n  "apiKey": "...",\n  "authDomain": "...",\n  "projectId": "..."\n}'}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono text-[11px]"
            />
            <button
              onClick={handleSaveFirebase}
              className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-bold"
            >
              儲存並連線 Firebase
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
