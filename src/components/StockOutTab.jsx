import React, { useState, useEffect } from 'react';
import { formatMoney } from '../utils/format';

export default function StockOutTab({
  fruit,
  inventoryData,
  recentCustomers,
  onSubmitOut,
  onNotify,
}) {
  const { byGrade } = inventoryData;
  const [grade, setGrade] = useState(fruit.grades[0] || '');
  const [condition, setCondition] = useState('fresh');
  const [customer, setCustomer] = useState(recentCustomers[0] || '散客');
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState(0);

  // 切換品項時重設預設規格
  useEffect(() => {
    if (!fruit.grades.includes(grade)) {
      setGrade(fruit.grades[0] || '');
    }
  }, [fruit.id, fruit.grades, grade]);

  // 規格或貨況改變時自動帶入今日牌價
  useEffect(() => {
    const row = byGrade[grade];
    if (!row) return;
    setPrice(condition === 'fresh' ? row.freshPrice : row.surplusPrice);
  }, [grade, condition, byGrade]);

  const currentRow = byGrade[grade] || { freshRem: 0, surplusRem: 0, freshPrice: 0, surplusPrice: 0 };
  const currentRem = condition === 'fresh' ? currentRow.freshRem : currentRow.surplusRem;

  const handleSubmit = async () => {
    if (qty <= 0) {
      onNotify('請輸入大於 0 的出貨件數');
      return;
    }
    if (qty > currentRem) {
      onNotify(`⚠️ 庫存不足！${grade}（${condition === 'fresh' ? '新貨' : '賰貨'}）目前僅剩 ${currentRem} 件`);
      return;
    }
    const listPrice = condition === 'fresh' ? currentRow.freshPrice : currentRow.surplusPrice;
    const customerName = customer.trim() || '散客';
    await onSubmitOut({
      grade,
      condition,
      customer: customerName,
      qty,
      price,
      note: price !== listPrice ? '現場議價' : '',
    });
    setQty(1);
  };

  return (
    <div className="space-y-3">
      {/* 1. 選擇規格 */}
      <div>
        <div className="text-xs font-semibold text-slate-500 mb-1.5">1. 選擇規格</div>
        <div className="grid grid-cols-4 gap-2">
          {fruit.grades.map((g) => {
            const row = byGrade[g];
            const rem = row ? row.totalRem : 0;
            const active = g === grade;
            return (
              <button
                key={g}
                onClick={() => setGrade(g)}
                className={`p-2 rounded-xl border text-center transition ${
                  active
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-bold">{g}</div>
                <div className={`text-xs ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                  剩 {rem}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. 選擇貨況 */}
      <div>
        <div className="text-xs font-semibold text-slate-500 mb-1.5">2. 選擇貨況</div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setCondition('fresh')}
            className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition ${
              condition === 'fresh'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            🟢 今日新貨（剩 {currentRow.freshRem}）
          </button>
          <button
            onClick={() => setCondition('surplus')}
            className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition ${
              condition === 'surplus'
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            🏷️ 賰貨（剩 {currentRow.surplusRem}）
          </button>
        </div>
      </div>

      {/* 3. 購買客人 */}
      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
        <div className="text-xs font-semibold text-slate-500">3. 購買客人</div>
        <input
          type="text"
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
          placeholder="輸入客人名稱（留空預設為散客）"
          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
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
      </div>

      {/* 4. 件數與 5. 成交價 */}
      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-3">
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-500 font-semibold">4. 出貨件數</span>
            <span className="text-slate-500">目前可賣：{currentRem} 件</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="w-11 h-11 rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold active:bg-slate-200"
            >
              -
            </button>
            <input
              type="number"
              min="1"
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-full text-center py-2 rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold tabular-nums"
            />
            <button
              onClick={() => setQty((q) => q + 1)}
              className="w-11 h-11 rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold active:bg-slate-200"
            >
              +
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5 mt-2">
            {[1, 2, 5, 10].map((n) => (
              <button
                key={n}
                onClick={() => setQty(n)}
                className="py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium hover:bg-slate-100"
              >
                {n} 件
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2.5 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-500 font-semibold">5. 每件成交價（可議價修改）</span>
            <span className="font-bold text-slate-900">小計：{formatMoney(qty * price)}</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              value={price}
              onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-base font-bold tabular-nums"
            />
            <button
              onClick={() => setPrice((p) => Math.max(0, p - 50))}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold shrink-0 active:bg-slate-200"
            >
              -50
            </button>
            <button
              onClick={() => setPrice((p) => Math.max(0, p - 100))}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold shrink-0 active:bg-slate-200"
            >
              -100
            </button>
          </div>
        </div>
      </div>

      <button
        onClick={handleSubmit}
        className="w-full py-3.5 rounded-xl bg-emerald-700 text-white text-sm font-bold shadow-sm active:scale-[0.99] transition"
      >
        ✓ 確認出貨給「{customer.trim() || '散客'}」（{grade} × {qty} 件）
      </button>
    </div>
  );
}
