/**
 * 計算指定品項當日各規格的庫存與銷售統計
 */
export function computeInventory(fruit, transactions, dailyPrices) {
  const result = {};
  const fallbackPrices = fruit.defaultPrices || {};

  fruit.grades.forEach((grade) => {
    const p = dailyPrices?.[grade] || fallbackPrices[grade] || { freshPrice: 500, surplusPrice: 350 };
    result[grade] = {
      grade,
      freshIn: 0,
      freshOut: 0,
      surplusIn: 0,
      surplusOut: 0,
      freshPrice: Number(p.freshPrice ?? 500),
      surplusPrice: Number(p.surplusPrice ?? 350),
    };
  });

  let totalIn = 0;
  let totalOut = 0;
  let totalRevenue = 0;

  transactions.forEach((tx) => {
    if (tx.fruitId !== fruit.id) return;
    if (!result[tx.grade]) {
      result[tx.grade] = {
        grade: tx.grade,
        freshIn: 0,
        freshOut: 0,
        surplusIn: 0,
        surplusOut: 0,
        freshPrice: Number(tx.price || 0),
        surplusPrice: Number(tx.price || 0),
      };
    }
    const row = result[tx.grade];
    const qty = Number(tx.qty || 0);
    const price = Number(tx.price || 0);

    if (tx.type === 'in') {
      totalIn += qty;
      if (tx.condition === 'surplus') row.surplusIn += qty;
      else row.freshIn += qty;
    } else if (tx.type === 'out') {
      totalOut += qty;
      totalRevenue += qty * price;
      if (tx.condition === 'surplus') row.surplusOut += qty;
      else row.freshOut += qty;
    }
  });

  let totalFreshRem = 0;
  let totalSurplusRem = 0;

  Object.values(result).forEach((row) => {
    row.freshRem = Math.max(0, row.freshIn - row.freshOut);
    row.surplusRem = Math.max(0, row.surplusIn - row.surplusOut);
    row.soldTotal = row.freshOut + row.surplusOut;
    row.totalRem = row.freshRem + row.surplusRem;
    totalFreshRem += row.freshRem;
    totalSurplusRem += row.surplusRem;
  });

  return {
    byGrade: result,
    totals: {
      totalIn,
      totalOut,
      totalFreshRem,
      totalSurplusRem,
      totalRem: totalFreshRem + totalSurplusRem,
      totalRevenue,
    },
  };
}

/**
 * 計算昨日剩餘未售完件數（供今日一鍵轉入賰貨）
 */
export function computeYesterdayRemaining(fruit, yesterdayTransactions) {
  const counts = {};
  fruit.grades.forEach((g) => {
    counts[g] = 0;
  });

  yesterdayTransactions.forEach((tx) => {
    if (tx.fruitId !== fruit.id) return;
    if (counts[tx.grade] === undefined) counts[tx.grade] = 0;
    const qty = Number(tx.qty || 0);
    if (tx.type === 'in') counts[tx.grade] += qty;
    else if (tx.type === 'out') counts[tx.grade] -= qty;
  });

  const remaining = {};
  Object.entries(counts).forEach(([g, q]) => {
    if (q > 0) remaining[g] = q;
  });
  return remaining;
}

/**
 * 匯出當日明細為 CSV（含 UTF-8 BOM 方便 Excel 直接開啟）
 */
export function exportTransactionsToCsv(dateStr, fruitName, transactions) {
  const headers = ['日期', '時間', '類型', '貨況', '規格', '件數', '單價', '小計', '果農/客人', '登記人', '備註'];
  const rows = transactions.map((tx) => {
    const typeLabel = tx.type === 'in' ? '進貨' : '出貨';
    const condLabel = tx.condition === 'surplus' ? '賰貨' : '新貨';
    const target = tx.type === 'in' ? (tx.farmer || '') : (tx.customer || '散客');
    const subtotal = Number(tx.qty || 0) * Number(tx.price || 0);
    const timeStr = new Date(tx.createdAt).toLocaleTimeString('zh-TW', { hour12: false, hour: '2-digit', minute: '2-digit' });
    return [
      tx.date,
      timeStr,
      typeLabel,
      condLabel,
      tx.grade,
      tx.qty,
      tx.price,
      subtotal,
      target,
      tx.userName || tx.userId,
      tx.note || '',
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${dateStr}_${fruitName}_進出明細.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
