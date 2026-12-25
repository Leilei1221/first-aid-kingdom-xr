/**
 * 急救王國眼鏡版：考試成績收件（貼進成績試算表的「擴充功能 → Apps Script」）
 * 只能新增成績，不提供讀取；考試代碼放在「設定」分頁的 B1，改了立刻生效。
 * 第一次使用：先執行一次 setup，再部署成網頁應用程式。
 */
var ITEMS = [['safe', '環境安全', 10], ['tap', '確認反應', 10], ['breath', '評估呼吸5～10秒', 10], ['call', '向路人求救', 10], ['bring', '拿AED到傷者旁', 5], ['power', '打開AED電源', 5],
  ['shirt', '露出胸口', 5], ['right', '右側貼片', 10], ['left', '左側貼片', 10], ['clear1', '分析時遠離', 10], ['clear2', '電擊前遠離', 10], ['press', '按下電擊鈕', 5]];
var HEAD = ['收到時間', '考試時間', '班級', '座號', '姓名', '總分', '完成'].concat(ITEMS.map(function (i) { return i[1] + '（' + i[2] + '）'; }), ['錯誤次數', '提示次數', '用時（秒）', '扣分原因', '裝置', '紀錄編號']);

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), set = ss.getSheetByName('設定');
  if (!set) {
    set = ss.insertSheet('設定');
    set.getRange('B1').setNumberFormat('@');
    set.getRange('A1:B1').setValues([['考試代碼', '']]);
    set.getRange('A2').setValue('在 B1 填入考試代碼（英文或數字，4 個字以上）。空白時不收成績。');
  }
  var s = ss.getSheetByName('成績');
  if (!s) {
    s = ss.insertSheet('成績');
    s.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
    s.setFrozenRows(1);
  }
}

function doGet() { return out({ ok: true, name: '急救王國眼鏡版成績收件' }); }

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents), ss = SpreadsheetApp.getActiveSpreadsheet();
    var code = String(ss.getSheetByName('設定').getRange('B1').getDisplayValue()).trim();
    if (!code || String(d.code || '').trim().toLowerCase() !== code.toLowerCase()) return out({ ok: false, error: 'code' });
    if (d.action === 'check') return out({ ok: true });
    if (d.action !== 'add' || !/^[0-9a-f-]{36}$/.test(d.id || '')) return out({ ok: false, error: 'data' });
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var s = ss.getSheetByName('成績'), n = s.getLastRow(), col = HEAD.length;
      if (n > 1 && s.getRange(2, col, n - 1, 1).getValues().some(function (r) { return r[0] === d.id; })) return out({ ok: true, again: true });
      var total = 0, got = ITEMS.map(function (i) { var v = num((d.scores || {})[i[0]], i[2]); total += v; return v; });
      var now = new Date(), at = new Date(d.at), row = [now, isNaN(at) ? now : at, text(d.cls, 10), num(d.seat, 99), text(d.name, 20), total, d.finished === true ? '是' : '否']
        .concat(got, [num(d.errors, 999), num(d.hints, 99), num(d.sec, 86400), text(d.why, 500), text(d.device, 20), d.id]);
      s.getRange(n + 1, 1, 1, col).setValues([row]);
      SpreadsheetApp.flush();
    } finally { lock.releaseLock(); }
    return out({ ok: true });
  } catch (err) { return out({ ok: false, error: 'server' }); }
}
function num(v, max) { v = Number(v); return isFinite(v) ? Math.max(0, Math.min(max, v)) : 0; }
/* 開頭是 = + - @ 的文字會被當成公式，前面加上單引號 */
function text(v, max) { v = String(v == null ? '' : v).slice(0, max); return /^[=+\-@']/.test(v) ? "'" + v : v; }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
