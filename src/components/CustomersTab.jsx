import React, { useState, useMemo } from 'react';
import { formatMoney } from '../utils/format';

export default function CustomersTab({ fruit, transactions }) {
  const [search, setSearch] = useState('');

  const customers = useMemo(() => {
    const map = {};
    transactions.forEach((tx) => {
      if (tx.fruitId !== fruit.id || tx.type !== 'out') return;
      const cname = tx.customer || '散客';
      if (!map[cname]) {
        map[cname] = { name: cname, totalQty: 0, totalAmount: 0, items: {} };
      }
      const qty = Number(tx.qty || 0);
      const price = Number(tx.price || 0);
      map[cname].totalQty += qty;
      map[cname].totalAmount += qty * price;

      const key = `${tx.grade}|${tx.condition}|${price}`;
      if (!map[cname].items[key]) {
        map[cname].items[key] = {
          grade: tx.grade,
          condition: tx.condition,
          price,
          qty: 0,
        };
      }
      map[cname].items[key].qty += qty;
    });

    const list = Object.values(map).sort((a, b) => b.totalAmount - a.totalAmount);
    const kw = search.trim().toLowerCase();
    return kw ? list.filter((c) => c.name.toLowerCase().includes(kw)) : list;
  }, [fruit.id, transactions, search]);

  return (
    <div className="space-y-3">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="🔍 搜尋客人名稱快速對帳..."
        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
      />

      {customers.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">
          {search ? '找不到符合的客人' : '今日尚無客人叫貨紀錄'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {customers.map((c) => (
            <div
              key={c.name}
              className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-slate-900">👤 {c.name}</div>
                  <div className="text-xs text-slate-500">共叫貨 {c.totalQty} 件</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">應收總金額</div>
                  <div className="text-lg font-bold text-emerald-700 tabular-nums">
                    {formatMoney(c.totalAmount)}
                  </div>
                </div>
              </div>
              <div>
                {Object.values(c.items).map((it, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between py-1.5 border-t border-slate-100 text-xs"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-900">{it.grade}</span>
                      {it.condition === 'surplus' ? (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-medium">
                          賰貨
                        </span>
                      ) : (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          新貨
                        </span>
                      )}
                      <span>× {it.qty} 件</span>
                      <span className="text-slate-400">({formatMoney(it.price)})</span>
                    </div>
                    <span className="font-semibold tabular-nums text-slate-800">
                      {formatMoney(it.qty * it.price)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
