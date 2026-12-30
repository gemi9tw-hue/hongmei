import React, { useState, useEffect, useMemo } from 'react';
import { formatMoney } from '../utils/format';

export default function StockOutTab({
  fruit,
  inventoryData,
  recentCustomers,
  onSubmitBatchOut,
  onNotify,
}) {
  const { byGrade } = inventoryData;
  const [customer, setCustomer] = useState('');
  const [activeGrade, setActiveGrade] = useState(fruit.grades[0] || '');
  const [activeCondition, setActiveCondition] = useState('fresh');

  // 以 `${grade}_${condition}` 為 key，儲存所有已選規格的件數與成交價
  const [selectedMap, setSelectedMap] = useState({});

  useEffect(() => {
    setActiveGrade(fruit.grades[0] || '');
    setActiveCondition('fresh');
    setSelectedMap({});
  }, [fruit.id, fruit.grades]);

  const activeKey = `${activeGrade}_${activeCondition}`;
  const activeRow = byGrade[activeGrade] || {
    freshRem: 0,
    surplusRem: 0,
    freshPrice: 0,
    surplusPrice: 0,
  };
  const activeRem = activeCondition === 'fresh' ? activeRow.freshRem : activeRow.surplusRem;
  const defaultPrice =
    activeCondition === 'fresh' ? activeRow.freshPrice : activeRow.surplusPrice;

  const currentItem = selectedMap[activeKey] || {
    grade: activeGrade,
    condition: activeCondition,
    qty: 0,
    price: defaultPrice,
  };

  // 更新指定規格+貨況的件數或單價
  const updateItem = (grade, condition, patch) => {
    const key = `${grade}_${condition}`;
    const row = byGrade[grade] || { freshPrice: 0, surplusPrice: 0 };
    const listPrice = condition === 'fresh' ? row.freshPrice : row.surplusPrice;

    setSelectedMap((prev) => {
      const existing = prev[key] || {
        grade,
        condition,
        qty: 0,
        price: listPrice,
      };
      const next = { ...existing, ...patch };
      if (next.qty <= 0) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      next.note = next.price !== listPrice ? '現場議價' : '';
      return { ...prev, [key]: next };
    });
  };

  // 點選規格按鈕：切換焦點，若該規格尚未選取則自動設為 1 件（不會清掉其他已選規格）
  const handleSelectGrade = (g) => {
    setActiveGrade(g);
    const row = byGrade[g] || { freshRem: 0, surplusRem: 0, freshPrice: 0, surplusPrice: 0 };
    const rem = activeCondition === 'fresh' ? row.freshRem : row.surplusRem;
    const key = `${g}_${activeCondition}`;
    if (!selectedMap[key]) {
      if (rem > 0) {
        updateItem(g, activeCondition, {
          qty: 1,
          price: activeCondition === 'fresh' ? row.freshPrice : row.surplusPrice,
        });
      } else {
        onNotify(`⚠️ ${g}（${activeCondition === 'fresh' ? '新貨' : '賰貨'}）目前無庫存`);
      }
    }
  };

  // 切換貨況（新貨 / 賰貨）：切換焦點，若新貨況尚未選取且有庫存則自動設為 1 件
  const handleSelectCondition = (cond) => {
    setActiveCondition(cond);
    const rem = cond === 'fresh' ? activeRow.freshRem : activeRow.surplusRem;
    const key = `${activeGrade}_${cond}`;
    if (!selectedMap[key] && rem > 0) {
      updateItem(activeGrade, cond, {
        qty: 1,
        price: cond === 'fresh' ? activeRow.freshPrice : activeRow.surplusPrice,
      });
    }
  };

  const handleSetQty = (newQty) => {
    const q = Math.max(0, Number(newQty) || 0);
    if (q > activeRem) {
      onNotify(`⚠️ 庫存不足！${activeGrade}（${activeCondition === 'fresh' ? '新貨' : '賰貨'}）僅剩 ${activeRem} 件`);
      updateItem(activeGrade, activeCondition, { qty: activeRem });
      return;
    }
    updateItem(activeGrade, activeCondition, { qty: q });
  };

  const selectedList = useMemo(() => Object.values(selectedMap), [selectedMap]);

  const summary = useMemo(() => {
    const totalQty = selectedList.reduce((s, it) => s + it.qty, 0);
    const totalAmount = selectedList.reduce((s, it) => s + it.qty * it.price, 0);
    return { totalQty, totalAmount };
  }, [selectedList]);

  const handleSubmitOrder = async () => {
    if (selectedList.length === 0) {
      onNotify('請至少點選一個要出貨的規格與件數');
      return;
    }
    const customerName = customer.trim() || '散客';
    await onSubmitBatchOut({
      customer: customerName,
      items: selectedList,
    });
    setSelectedMap({});
  };

  return (
    <div className="space-y-3">
      {/* 1. 購買客人 */}
      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2 shadow-xs">
        <div className="text-xs font-semibold text-slate-500">1. 購買客人</div>
        <input
          type="text"
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
          placeholder="輸入客人名稱（留空預設為散客）"
          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
        {recentCustomers.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-slate-500">快選：</span>
            {recentCustomers.map((c) => (
              <button
                key={c}
                onClick={() => setCustomer(c)}
                className={`px-2.5 py-1 rounded-full text-xs border transition ${
                  customer === c
                    ? 'bg-emerald-700 text-white border-emerald-700 font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2. 點選規格（可連續點選多個規格，不會覆蓋前面選好的） */}
      <div>
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="font-semibold text-slate-500">2. 點選規格（可直接點多個）</span>
          {selectedList.length > 0 && (
            <button
              onClick={() => setSelectedMap({})}
              className="text-slate-400 hover:text-rose-600 underline"
            >
              清除重選
            </button>
          )}
        </div>
        <div className="grid grid-cols-4 gap-2">
          {fruit.grades.map((g) => {
            const row = byGrade[g];
            const rem = row ? row.totalRem : 0;
            const pickedQty =
              (selectedMap[`${g}_fresh`]?.qty || 0) +
              (selectedMap[`${g}_surplus`]?.qty || 0);
            const isEditing = g === activeGrade;

            return (
              <button
                key={g}
                onClick={() => handleSelectGrade(g)}
                className={`relative p-2 rounded-xl border text-center transition ${
                  isEditing
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm ring-2 ring-emerald-300'
                    : pickedQty > 0
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                    : 'bg-white border-slate-200 text-slate-900 hover:bg-slate-50'
                }`}
              >
                {pickedQty > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold shadow-xs ${
                      isEditing
                        ? 'bg-amber-400 text-slate-900'
                        : 'bg-emerald-700 text-white'
                    }`}
                  >
                    {pickedQty}件
                  </span>
                )}
                <div className="text-sm font-bold">{g}</div>
                <div className={`text-xs ${isEditing ? 'text-emerald-100' : 'text-slate-500'}`}>
                  剩 {rem}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. 目前編輯規格的貨況 / 件數 / 成交價 */}
      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800">
            正在調整：<span className="text-sm text-emerald-700">{activeGrade}</span>
          </span>
          <span className="text-xs text-slate-500">可賣：{activeRem} 件</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => handleSelectCondition('fresh')}
            className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
              activeCondition === 'fresh'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            🟢 今日新貨（剩 {activeRow.freshRem}）
          </button>
          <button
            onClick={() => handleSelectCondition('surplus')}
            className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
              activeCondition === 'surplus'
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            🏷️ 賰貨（剩 {activeRow.surplusRem}）
          </button>
        </div>

        {/* 件數 */}
        <div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleSetQty(currentItem.qty - 1)}
              className="w-11 h-11 rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold active:bg-slate-200"
            >
              -
            </button>
            <input
              type="number"
              min="0"
              value={currentItem.qty}
              onChange={(e) => handleSetQty(e.target.value)}
              className="w-full text-center py-2 rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold tabular-nums"
            />
            <button
              onClick={() => handleSetQty(currentItem.qty + 1)}
              className="w-11 h-11 rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold active:bg-slate-200"
            >
              +
            </button>
          </div>
          <div className="grid grid-cols-5 gap-1.5 mt-2">
            {[0, 1, 2, 5, 10].map((n) => (
              <button
                key={n}
                onClick={() => handleSetQty(n)}
                className={`py-1.5 rounded-lg border text-xs font-medium ${
                  n === 0
                    ? 'border-rose-200 bg-rose-50 text-rose-600'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {n === 0 ? '取消' : `${n} 件`}
              </button>
            ))}
          </div>
        </div>

        {/* 成交單價 */}
        <div className="pt-2.5 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-500 font-semibold">每件成交價（可議價修改）</span>
            <span className="font-bold text-slate-900">
              本項小計：{formatMoney(currentItem.qty * currentItem.price)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              value={currentItem.price}
              onChange={(e) =>
                updateItem(activeGrade, activeCondition, {
                  price: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-base font-bold tabular-nums"
            />
            <button
              onClick={() =>
                updateItem(activeGrade, activeCondition, {
                  price: Math.max(0, currentItem.price - 50),
                })
              }
              className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold shrink-0 active:bg-slate-200"
            >
              -50
            </button>
            <button
              onClick={() =>
                updateItem(activeGrade, activeCondition, {
                  price: Math.max(0, currentItem.price - 100),
                })
              }
              className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold shrink-0 active:bg-slate-200"
            >
              -100
            </button>
          </div>
        </div>
      </div>

      {/* 本單已選明細即時預覽 */}
      {selectedList.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
          <div className="text-xs font-bold text-amber-900">
            🧾 「{customer.trim() || '散客'}」本單出貨明細（{selectedList.length} 項）
          </div>
          <div className="space-y-1.5">
            {selectedList.map((it) => (
              <div
                key={`${it.grade}_${it.condition}`}
                onClick={() => {
                  setActiveGrade(it.grade);
                  setActiveCondition(it.condition);
                }}
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white border border-amber-200 text-xs cursor-pointer"
              >
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-slate-900">{it.grade}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                      it.condition === 'surplus'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {it.condition === 'surplus' ? '賰貨' : '新貨'}
                  </span>
                  <span className="font-semibold">× {it.qty} 件</span>
                  <span className="text-slate-400">({formatMoney(it.price)})</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatMoney(it.qty * it.price)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      updateItem(it.grade, it.condition, { qty: 0 });
                    }}
                    className="text-rose-600 font-bold px-1.5 py-0.5 rounded hover:bg-rose-50"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 主送出按鈕 */}
      <button
        onClick={handleSubmitOrder}
        disabled={selectedList.length === 0}
        className="w-full py-3.5 rounded-xl bg-emerald-700 text-white text-sm font-bold shadow-sm disabled:opacity-40 active:scale-[0.99] transition"
      >
        {selectedList.length > 0
          ? `✓ 確認出貨給「${customer.trim() || '散客'}」（共 ${summary.totalQty} 件 / ${formatMoney(summary.totalAmount)}）`
          : '請點選上方規格開始出貨'}
      </button>
    </div>
  );
}
