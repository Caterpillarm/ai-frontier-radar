export function fmt(n) {
  if (n == null || isNaN(n)) return '—';
  n = +n;
  if (n >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, '') + '亿';
  if (n >= 1e4) return (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(Math.round(n));
}
export function fmtFull(n) {
  return n == null ? '—' : Number(n).toLocaleString('zh-CN');
}
export function daysAgo(d) {
  const t = new Date(d).getTime();
  return isNaN(t) ? 999 : Math.max(0, (Date.now() - t) / 864e5);
}
export function ago(d) {
  const t = new Date(d).getTime();
  if (isNaN(t)) return '时间未知';
  const m = (Date.now() - t) / 6e4;
  if (m < 60) return Math.max(1, Math.round(m)) + ' 分钟前';
  if (m < 1440) return Math.round(m / 60) + ' 小时前';
  if (m < 43200) return Math.round(m / 1440) + ' 天前';
  return Math.round(m / 43200) + ' 个月前';
}
export function dateStr(d) {
  const x = new Date(d);
  if (isNaN(x.getTime())) return '—';
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}
export function dateTimeStr(d) {
  const x = new Date(d);
  if (isNaN(x.getTime())) return '—';
  return x.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}
