import React, { useMemo } from 'react';
import { formatMoney } from '../utils/format';

export default function DashboardTab({
  fruit,
  inventoryData,
  transactions,
  yesterdayRemaining,
  alreadyTransferred,
  onTransferYesterday,
}) {
  const { byGrade, totals } = inventoryData;
  const yEntries = Object.entries(yesterdayRemaining || {});
  const showBanner = !alreadyTransferred && yEntries.length > 0;

  // 彙總每個規格下有哪些客人訂購與總件數
  const buyersByGrade = useMemo(() => {
    const map = {};
    (transactions || []).forEach((tx) => {
      if (tx.fruitId !== fruit.id || tx.type !== 'out') return;
      const g = tx.grade;
      const cname = tx.customer || '散客';
      if (!map[g]) map[g] = {};
      if (!map[g][cname]) map[g][cname] = 0;
      map[g][cname] += Number(tx.qty || 0);
    });
    return map;
  }, [fruit.id, transactions]);

  return (
    <div className="space-y-3.5">
      {showBanner && (
        <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-xs font-bold text-amber-800">🔔 昨日有未售完剩貨</p>
            <p className="text-xs text-amber-900 mt-0.5 truncate">
              {yEntries.map(([g, q]) => `${g}(${q}件)`).join('、')}
            </p>
          </div>
          <button
            onClick={onTransferYesterday}
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold shrink-0 active:scale-95 transition"
          >
            一鍵轉成賰貨
          </button>
        </div>
      )}

      {/* 4 格總覽統計卡 */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs">
          <div className="text-xs text-slate-500">今日總銷售</div>
          <div className="text-2xl font-bold mt-0.5 tabular-nums text-slate-900">
            {totals.totalOut} <span className="text-xs font-normal text-slate-500">件</span>
          </div>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs">
          <div className="text-xs text-slate-500">還剩可賣</div>
          <div className="text-2xl font-bold mt-0.5 tabular-nums text-emerald-700">
            {totals.totalRem} <span className="text-xs font-normal text-slate-500">件</span>
          </div>
          {totals.totalSurplusRem > 0 && (
            <div className="text-xs text-amber-600 font-medium mt-0.5">
              含賰貨 {totals.totalSurplusRem} 件
            </div>
          )}
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs">
          <div className="text-xs text-slate-500">今日進貨（含轉入）</div>
          <div className="text-lg font-bold mt-0.5 tabular-nums text-slate-800">
            {totals.totalIn} <span className="text-xs font-normal text-slate-500">件</span>
          </div>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs">
          <div className="text-xs text-slate-500">累計銷售額</div>
          <div className="text-lg font-bold mt-0.5 tabular-nums text-slate-800">
            {formatMoney(totals.totalRevenue)}
          </div>
        </div>
      </div>

      {/* 各規格庫存明細表（含下方訂購客人與件數） */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="grid grid-cols-12 px-3 py-2 bg-slate-100 text-xs font-semibold text-slate-600">
          <div className="col-span-3">規格</div>
          <div className="col-span-3 text-right">今日單價</div>
          <div className="col-span-2 text-right">已售</div>
          <div className="col-span-4 text-right">剩餘（新/賰）</div>
        </div>
        <div>
          {fruit.grades.map((g) => {
            const row = byGrade[g];
            if (!row) return null;
            const buyers = buyersByGrade[g] ? Object.entries(buyersByGrade[g]) : [];

            return (
              <div
                key={g}
                className="py-2.5 px-3 border-b border-slate-100 last:border-b-0 space-y-1.5"
              >
                <div className="grid grid-cols-12 items-center text-xs">
                  <div className="col-span-3 font-bold text-sm text-slate-900">{g}</div>
                  <div className="col-span-3 text-right tabular-nums">
                    <div className="font-medium text-slate-800">{formatMoney(row.freshPrice)}</div>
                    {row.surplusRem > 0 && (
                      <div className="text-[11px] text-amber-600">賰 {formatMoney(row.surplusPrice)}</div>
                    )}
                  </div>
                  <div className="col-span-2 text-right text-slate-500 tabular-nums">
                    {row.soldTotal} 件
                  </div>
                  <div className="col-span-4 text-right tabular-nums">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md font-bold ${
                        row.freshRem === 0
                          ? 'bg-slate-100 text-slate-400'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      新 {row.freshRem}
                    </span>
                    {row.surplusRem > 0 && (
                      <span className="inline-block ml-1 px-1.5 py-0.5 rounded-md font-bold bg-amber-100 text-amber-700 border border-amber-200">
                        賰 {row.surplusRem}
                      </span>
                    )}
                  </div>
                </div>

                {/* 該規格訂購客人與件數 */}
                {buyers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {buyers.map(([cname, q]) => (
                      <span
                        key={cname}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium"
                      >
                        <span>👤 {cname}</span>
                        <span className="font-bold text-emerald-700">×{q}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
