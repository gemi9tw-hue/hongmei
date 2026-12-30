import React, { useState, useMemo } from 'react';
import { formatTime, formatMoney } from '../utils/format';
import { exportTransactionsToCsv } from '../utils/inventory';

export default function LogsTab({
  dateStr,
  fruit,
  transactions,
  onAskDelete,
}) {
  const [filterType, setFilterType] = useState('all'); // 'all' | 'in' | 'out'

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (tx.fruitId !== fruit.id) return false;
      if (filterType !== 'all' && tx.type !== filterType) return false;
      return true;
    });
  }, [fruit.id, transactions, filterType]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'all', label: '全部' },
            { id: 'out', label: '只看出貨' },
            { id: 'in', label: '只看進貨' },
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={() => setFilterType(btn.id)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                filterType === btn.id
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => exportTransactionsToCsv(dateStr, fruit.name, filtered)}
          disabled={filtered.length === 0}
          className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50"
        >
          ⬇ 匯出 Excel
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">
          目前尚無符合條件的進出紀錄
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((tx) => {
            const isOut = tx.type === 'out';
            const targetLabel = isOut
              ? `客人：${tx.customer || '散客'}`
              : `果農：${tx.farmer || '未指定'}`;

            return (
              <div
                key={tx.id}
                className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs shadow-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`font-bold ${
                        isOut ? 'text-emerald-700' : 'text-sky-700'
                      }`}
                    >
                      {isOut ? '出貨' : '進貨'}
                    </span>
                    <span className="font-bold text-sm text-slate-900">{tx.grade}</span>
                    {tx.condition === 'surplus' ? (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-medium">
                        賰貨
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                        新貨
                      </span>
                    )}
                    <span className="font-bold text-slate-900">× {tx.qty} 件</span>
                    {tx.note && (
                      <span className="text-[11px] text-slate-500">({tx.note})</span>
                    )}
                  </div>
                  <div className="text-slate-800 font-medium">
                    {targetLabel} · 單價 {formatMoney(tx.price)}
                  </div>
                  <div className="text-slate-400">
                    {formatTime(tx.createdAt)} · 登記人：{tx.userName || tx.userId}
                  </div>
                </div>
                <button
                  onClick={() => onAskDelete(tx)}
                  className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 bg-rose-50/50 hover:bg-rose-100 font-semibold shrink-0"
                >
                  撤銷
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
