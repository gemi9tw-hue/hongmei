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
  const [grade, setGrade] = useState(fruit.grades[0] || '');
  const [condition, setCondition] = useState('fresh');
  const [customer, setCustomer] = useState(recentCustomers[0] || '散客');
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState(0);
  // 同客人多規格待出貨清單（購物車）
  const [cart, setCart] = useState([]);

  useEffect(() => {
    if (!fruit.grades.includes(grade)) {
      setGrade(fruit.grades[0] || '');
    }
    setCart([]);
  }, [fruit.id, fruit.grades, grade]);

  useEffect(() => {
    const row = byGrade[grade];
    if (!row) return;
    setPrice(condition === 'fresh' ? row.freshPrice : row.surplusPrice);
  }, [grade, condition, byGrade]);

  // 計算購物車中已佔用的件數，避免同規格超賣
  const getCartUsedQty = (g, cond) =>
    cart
      .filter((item) => item.grade === g && item.condition === cond)
      .reduce((sum, item) => sum + item.qty, 0);

  const currentRow = byGrade[grade] || { freshRem: 0, surplusRem: 0, freshPrice: 0, surplusPrice: 0 };
  const rawRem = condition === 'fresh' ? currentRow.freshRem : currentRow.surplusRem;
  const currentRem = Math.max(0, rawRem - getCartUsedQty(grade, condition));

  const cartSummary = useMemo(() => {
    const totalQty = cart.reduce((s, it) => s + it.qty, 0);
    const totalAmount = cart.reduce((s, it) => s + it.qty * it.price, 0);
    return { totalQty, totalAmount };
  }, [cart]);

  const buildCurrentItem = () => {
    const listPrice = condition === 'fresh' ? currentRow.freshPrice : currentRow.surplusPrice;
    return {
      id: Date.now() + Math.random(),
      grade,
      condition,
      qty,
      price,
      note: price !== listPrice ? '現場議價' : '',
    };
  };

  // 加入待出貨清單（同客人繼續選下一個規格）
  const handleAddToCart = () => {
    if (qty <= 0) {
      onNotify('請輸入大於 0 的出貨件數');
      return;
    }
    if (qty > currentRem) {
      onNotify(`⚠️ 庫存不足！${grade}（${condition === 'fresh' ? '新貨' : '賰貨'}）僅剩 ${currentRem} 件可加`);
      return;
    }
    const newItem = buildCurrentItem();
    setCart((prev) => [...prev, newItem]);
    setQty(1);
    onNotify(`已加入「${grade} × ${newItem.qty} 件」，可繼續選其他規格`);
  };

  const handleRemoveFromCart = (id) => {
    setCart((prev) => prev.filter((it) => it.id !== id));
  };

  // 一氣呵成送出（若購物車有東西則整單送出；若購物車為空則直接送出當前所選）
  const handleSubmitOrder = async () => {
    const customerName = customer.trim() || '散客';

    if (cart.length === 0) {
      if (qty <= 0) {
        onNotify('請輸入大於 0 的出貨件數');
        return;
      }
      if (qty > currentRem) {
        onNotify(`⚠️ 庫存不足！${grade}（${condition === 'fresh' ? '新貨' : '賰貨'}）目前僅剩 ${currentRem} 件`);
        return;
      }
      await onSubmitBatchOut({
        customer: customerName,
        items: [buildCurrentItem()],
      });
      setQty(1);
      return;
    }

    await onSubmitBatchOut({
      customer: customerName,
      items: cart,
    });
    setCart([]);
    setQty(1);
  };

  return (
    <div className="space-y-3">
      {/* 1. 購買客人（放在最上方，方便先決定這張單要出給誰） */}
      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2 shadow-xs">
        <div className="text-xs font-semibold text-slate-500">1. 購買客人</div>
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

      {/* 2. 選擇規格 */}
      <div>
        <div className="text-xs font-semibold text-slate-500 mb-1.5">2. 選擇規格</div>
        <div className="grid grid-cols-4 gap-2">
          {fruit.grades.map((g) => {
            const row = byGrade[g];
            const used = getCartUsedQty(g, 'fresh') + getCartUsedQty(g, 'surplus');
            const rem = Math.max(0, (row ? row.totalRem : 0) - used);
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

      {/* 3. 選擇貨況 */}
      <div>
        <div className="text-xs font-semibold text-slate-500 mb-1.5">3. 選擇貨況</div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setCondition('fresh')}
            className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition ${
              condition === 'fresh'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            🟢 今日新貨（剩 {Math.max(0, currentRow.freshRem - getCartUsedQty(grade, 'fresh'))}）
          </button>
          <button
            onClick={() => setCondition('surplus')}
            className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition ${
              condition === 'surplus'
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            🏷️ 賰貨（剩 {Math.max(0, currentRow.surplusRem - getCartUsedQty(grade, 'surplus'))}）
          </button>
        </div>
      </div>

      {/* 4. 件數與 5. 成交價 */}
      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-3 shadow-xs">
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

        {/* 加入待出貨清單按鈕 */}
        <button
          onClick={handleAddToCart}
          className="w-full py-2.5 rounded-xl border-2 border-dashed border-emerald-600 text-emerald-700 bg-emerald-50/50 text-xs font-bold hover:bg-emerald-50 active:scale-[0.99] transition"
        >
          ＋ 加入「{customer.trim() || '散客'}」待出貨清單（要選多個規格請按此）
        </button>
      </div>

      {/* 待出貨清單（有加入多品項時顯示） */}
      {cart.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-amber-900">
              🧾 「{customer.trim() || '散客'}」待出貨清單（{cart.length} 筆）
            </span>
            <button
              onClick={() => setCart([])}
              className="text-slate-500 underline text-[11px]"
            >
              清空清單
            </button>
          </div>
          <div className="space-y-1.5">
            {cart.map((it) => (
              <div
                key={it.id}
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white border border-amber-200 text-xs"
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
                    onClick={() => handleRemoveFromCart(it.id)}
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
        className="w-full py-3.5 rounded-xl bg-emerald-700 text-white text-sm font-bold shadow-sm active:scale-[0.99] transition"
      >
        {cart.length > 0
          ? `✓ 整單確認出貨給「${customer.trim() || '散客'}」（共 ${cartSummary.totalQty} 件 / ${formatMoney(cartSummary.totalAmount)}）`
          : `✓ 確認出貨給「${customer.trim() || '散客'}」（${grade} × ${qty} 件）`}
      </button>
    </div>
  );
}
