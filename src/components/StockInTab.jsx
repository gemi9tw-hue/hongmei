import React, { useState, useEffect } from 'react';

export default function StockInTab({
  fruit,
  inventoryData,
  farmers,
  yesterdayPrices,
  onSaveBatchIn,
  onNotify,
}) {
  const { byGrade } = inventoryData;
  const [selectedFarmer, setSelectedFarmer] = useState(farmers[0] || '果農 1');
  const [draft, setDraft] = useState({});

  useEffect(() => {
    const next = {};
    fruit.grades.forEach((g) => {
      const row = byGrade[g];
      next[g] = {
        qty: 0,
        freshPrice: row ? row.freshPrice : 500,
        surplusPrice: row ? row.surplusPrice : 350,
      };
    });
    setDraft(next);
  }, [fruit.id, fruit.grades, byGrade]);

  const handleApplyYesterday = () => {
    if (!yesterdayPrices) {
      onNotify('昨日尚無價格紀錄，維持目前售價');
      return;
    }
    setDraft((prev) => {
      const next = { ...prev };
      fruit.grades.forEach((g) => {
        if (yesterdayPrices[g]) {
          next[g] = {
            ...next[g],
            freshPrice: Number(yesterdayPrices[g].freshPrice ?? next[g].freshPrice),
            surplusPrice: Number(yesterdayPrices[g].surplusPrice ?? next[g].surplusPrice),
          };
        }
      });
      return next;
    });
    onNotify('已套用昨日全部規格售價！');
  };

  const updateRow = (grade, field, value) => {
    const num = Math.max(0, Number(value) || 0);
    setDraft((prev) => ({
      ...prev,
      [grade]: { ...prev[grade], [field]: num },
    }));
  };

  const handleSave = async () => {
    await onSaveBatchIn({
      farmer: selectedFarmer,
      draft,
    });
    setDraft((prev) => {
      const resetQty = { ...prev };
      Object.keys(resetQty).forEach((g) => {
        resetQty[g] = { ...resetQty[g], qty: 0 };
      });
      return resetQty;
    });
  };

  return (
    <div className="space-y-3">
      {/* 果農選擇 + 沿用昨日售價 */}
      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2 text-xs shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <label className="font-semibold text-slate-600">進貨果農來源（共 {farmers.length} 位）</label>
          <button
            onClick={handleApplyYesterday}
            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            ↺ 沿用昨日價
          </button>
        </div>
        <select
          value={selectedFarmer}
          onChange={(e) => setSelectedFarmer(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-bold text-slate-900"
        >
          {farmers.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>

      {/* 整頁一次列出所有規格 */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="grid grid-cols-12 gap-1.5 px-2.5 py-2 bg-slate-100 text-xs font-semibold text-slate-600">
          <div className="col-span-2">規格</div>
          <div className="col-span-3 text-center">進貨件數</div>
          <div className="col-span-4 text-right">新貨售價</div>
          <div className="col-span-3 text-right text-amber-700">賰貨價</div>
        </div>
        <div>
          {fruit.grades.map((g) => {
            const d = draft[g] || { qty: 0, freshPrice: 0, surplusPrice: 0 };
            return (
              <div
                key={g}
                className="grid grid-cols-12 gap-1.5 items-center py-2 px-2.5 border-b border-slate-100 last:border-b-0 text-xs"
              >
                <div className="col-span-2 font-bold text-sm text-slate-900">{g}</div>
                <div className="col-span-3">
                  <input
                    type="number"
                    min="0"
                    value={d.qty}
                    onChange={(e) => updateRow(g, 'qty', e.target.value)}
                    className="w-full px-1.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-center font-bold tabular-nums"
                  />
                </div>
                <div className="col-span-4">
                  <input
                    type="number"
                    min="0"
                    value={d.freshPrice}
                    onChange={(e) => updateRow(g, 'freshPrice', e.target.value)}
                    className="w-full px-1.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-right font-bold tabular-nums"
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    min="0"
                    value={d.surplusPrice}
                    onChange={(e) => updateRow(g, 'surplusPrice', e.target.value)}
                    className="w-full px-1.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50/50 text-right font-semibold tabular-nums text-amber-700"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <button
        onClick={handleSave}
        className="w-full py-3.5 rounded-xl bg-emerald-700 text-white text-sm font-bold shadow-sm active:scale-[0.99] transition"
      >
        ✓ 一鍵儲存本次進貨與全部價格
      </button>
    </div>
  );
}
