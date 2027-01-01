// Tạo trang /hyperos-4.html (Danh sách máy lên HyperOS 4) từ kho dữ liệu của 8tek-tu-dong.
//   node scripts/hyperos4.mjs            → kiểm lại từng link (HEAD, chỉ đọc thông tin file), chỉ đăng link trả 200
//   node scripts/hyperos4.mjs --khong-kiem → bỏ bước kiểm (chỉ để xem thử trên máy)
// Nguồn:
//   ../8tek-tu-dong/THONG-SO-MAY/HYPEROS-4-DANH-SACH.md (máy, mã, lịch, trạng thái từng vùng)
//   ../8tek-tu-dong/THONG-SO-MAY/data/hyperos4.json hoặc ../8tek-tu-dong/data/hyperos4.json (Săn tin, nếu có:
//       mảng dòng {Máy, Mã, Vùng, Phiên bản, Loại, Link, Ngày kiểm}) — có thì dùng thay cho link trong file .md
//   ../8tek-tu-dong/tap-30-cap-nhat-hyperos-4-thu-cong-antigravity/LINK-MAY-KHAC.md (link cdnorg.d.miui.com)
// Chỉ nhận link trên máy chủ Xiaomi (cdnorg.d.miui.com, bkt-sgp-miui-ota-update-alisgp…).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KHO = path.resolve(WEB, '..', '8tek-tu-dong');
const F_DS = path.join(KHO, 'THONG-SO-MAY', 'HYPEROS-4-DANH-SACH.md');
const F_LINK = path.join(KHO, 'tap-30-cap-nhat-hyperos-4-thu-cong-antigravity', 'LINK-MAY-KHAC.md');
const F_JSON = [path.join(KHO, 'THONG-SO-MAY', 'data', 'hyperos4.json'), path.join(KHO, 'data', 'hyperos4.json')];
const KIEM = !process.argv.includes('--khong-kiem');
const HOST_OK = /^https:\/\/(cdnorg\.d\.miui\.com|bkt-sgp-miui-ota-update-alisgp\.oss-ap-southeast-1\.aliyuncs\.com|bigota\.d\.miui\.com|hugeota\.d\.miui\.com)\//;

const VUNG = {
  CNXM: 'Trung Quốc (CNXM)', MIXM: 'Quốc tế (MIXM)', EUXM: 'Châu Âu (EUXM)', INXM: 'Ấn Độ (INXM)',
  IDXM: 'Indonesia (IDXM)', RUXM: 'Nga (RUXM)', TWXM: 'Đài Loan (TWXM)', TRXM: 'Thổ Nhĩ Kỳ (TRXM)',
  JPXM: 'Nhật (JPXM)', KRXM: 'Hàn (KRXM)',
};
const COT_VUNG = ['CN', 'MIXM', 'EU', 'IN', 'ID', 'RU', 'TW', 'TR'];

const bo = (s) => String(s ?? '').replace(/\*\*/g, '').replace(/`/g, '').trim();
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const soBan = (v) => (String(v).match(/OS(\d+)\.(\d+)\.(\d+)\.(\d+)/) || []).slice(1).map(Number);
const soSanh = (a, b) => { const x = soBan(a), y = soBan(b); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (y[i] || 0) - (x[i] || 0); return 0; };
const homNay = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };

// ---------- 1. Danh sách máy ----------
const ds = fs.readFileSync(F_DS, 'utf8').split(/\r?\n/);
const may = []; // {ten, ma[], dong, lich, vung{}, banHienTai, han, kiem, nhom}
let muc = '';
for (const line of ds) {
  const h = line.match(/^## ([A-D])\./);
  if (h) { muc = h[1]; continue; }
  if (/^## /.test(line)) { muc = ''; continue; }
  if (!muc || !line.startsWith('|') || /^\|\s*(Máy|---)/.test(line)) continue;
  const c = cells(line);
  if (muc === 'D') {
    may.push({ ten: bo(c[0]), ma: bo(c[1]).split('/').map((x) => x.trim()).filter(Boolean), nhom: 'khong',
      lich: 'Không có tên trong lịch HyperOS 4', banCuoi: bo(c[2]), android: bo(c[3]), han: bo(c[4]), ghi: bo(c[5]), kiem: bo(c[6]), vung: {} });
  } else {
    const vung = {};
    COT_VUNG.forEach((k, i) => { vung[k] = bo(c[3 + i]); });
    may.push({ ten: bo(c[0]), ma: bo(c[1]).split('/').map((x) => x.trim()).filter(Boolean), nhom: muc,
      lich: bo(c[2]), vung, banHienTai: bo(c[11]), han: bo(c[12]), kiem: bo(c[13]) });
  }
}
const dongCua = (m) => {
  const t = m.ten.toLowerCase();
  if (/^poco/.test(t) || m.nhom === 'C') return 'poco';
  if (/^redmi/.test(t) || m.nhom === 'B') return 'redmi';
  return 'xiaomi';
};

// ---------- 2. Link ----------
const link = []; // {ma, vung, ban, loai, url, dl, ngay, tenNguon}
// cùng 1 gói có thể ghi cho nhiều máy (Xiaomi Pad 8 và Pad 9): giữ 1 link, nhớ hết tên máy
const themLink = (o) => {
  if (!HOST_OK.test(o.url)) return;
  const cu = link.find((x) => x.url === o.url);
  if (!cu) { o.cacTen = o.tenNguon ? [o.tenNguon] : []; link.push(o); } else if (o.tenNguon && !cu.cacTen.includes(o.tenNguon)) cu.cacTen.push(o.tenNguon);
};
const maTuFile = (f) => f.split('-ota_full')[0].replace(/_(eea|id|in|ru|tw|tr|jp|kr)?_?global$/, '').replace(/_global$/, '');
const tuUrl = (url) => {
  const f = url.split('/').pop();
  const ban = (f.match(/OS\d+\.\d+\.\d+\.\d+\.[A-Z]+/) || [''])[0];
  return { ma: maTuFile(f), ban, vung: ban.slice(-4), loai: /ota_full/.test(f) ? 'Gói đầy đủ (Recovery)' : (/fastboot/i.test(f) ? 'Fastboot' : 'Gói OTA') };
};
const fJson = F_JSON.find((p) => fs.existsSync(p));
const J = fJson ? JSON.parse(fs.readFileSync(fJson, 'utf8')) : null;
let luuY = '', jVung = null, jMay = null, capNhatJ = '';
if (J && Array.isArray(J.dong)) {
  // Định dạng Săn tin 11/12: {capNhat, luuY, cot, dong:[{may, ma, vung, tenVung, trangThai, phienBan, loai, link, dungLuongGB, ngayPhat, moiNhat, ngayKiem, hang}]}
  luuY = bo(J.luuY); capNhatJ = bo(J.capNhat);
  jVung = new Map(); jMay = new Map();
  const ngan = (v) => (v === 'MIXM' ? 'MIXM' : v.replace(/XM$/, '').replace(/^EU$/, 'EU'));
  const dmy = (s) => (s.match(/^(\d{4})-(\d\d)-(\d\d)$/) ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : s);
  for (const r of J.dong) {
    const ma = bo(r.ma); if (!ma) continue;
    const kk = ma + '|' + bo(r.may), pilot = /Mi Pilot \(/i.test(r.trangThai);
    // Nguồn chỉ cho biết có file, không cho biết Xiaomi đã phát rộng chưa (02/01): không được hiện thành "chính thức"
    const chuaRo = !!r.link && (!bo(r.trangThai) || /chưa rõ/i.test(r.trangThai));
    if (!jMay.has(kk)) jMay.set(kk, { ma, ten: bo(r.may), tt: [], khac: [] });
    jMay.get(kk).tt.push(bo(r.trangThai));
    if (r.tenKhac) jMay.get(kk).khac.push(...bo(r.tenKhac).split(/\s*[,;]\s*/).filter(Boolean));
    if (r.vung) {
      const k = ngan(bo(r.vung)), vm = jVung.get(kk) || {}; jVung.set(kk, vm);
      const cu = vm[k] || '';
      const st = r.link ? `${chuaRo ? '❔' : pilot ? '🅿' : '✅'} ${bo(r.phienBan).replace(/^OS/, '').split('.').slice(0, 3).join('.')}${r.ngayPhat ? ` (${dmy(bo(r.ngayPhat))})` : ''}`
        : /thử|beta/i.test(r.trangThai) ? 'thử' : /không được/i.test(r.trangThai) ? '–' : 'chờ';
      const hang = (s) => (s.startsWith('✅') ? 4 : s.startsWith('🅿') ? 3 : s.startsWith('❔') ? 2.5 : s === 'thử' ? 2 : s === 'chờ' ? 1 : 0);
      if (hang(st) > hang(cu) || (hang(st) === hang(cu) && hang(st) >= 2.5 && r.moiNhat && /Recovery/i.test(r.loai))) vm[k] = st;
    }
    if (r.link) {
      const url = bo(r.link);
      themLink({ ...tuUrl(url), ma, ban: bo(r.phienBan) || tuUrl(url).ban, vung: bo(r.vung) || tuUrl(url).vung,
        loai: /fastboot/i.test(r.loai) ? 'Fastboot' : 'Recovery', url, moiNhat: !!r.moiNhat, pilot, chuaRo,
        dl: r.dungLuongGB ? String(r.dungLuongGB.toFixed(1)).replace('.', ',') + ' GB' : '', ngay: dmy(bo(r.ngayPhat)), tenNguon: bo(r.may) });
    }
  }
} else if (J) {
  const rows = J;
  for (const r of (Array.isArray(rows) ? rows : rows.rows || [])) {
    const url = bo(r.Link || r.link); if (!url) continue;
    const u = tuUrl(url);
    themLink({ ...u, ma: bo(r['Mã'] || r.ma) || u.ma, ban: bo(r['Phiên bản'] || r.phienBan) || u.ban,
      loai: bo(r['Loại'] || r.loai) || u.loai, url, ngay: bo(r['Ngày kiểm'] || r.ngayKiem), tenNguon: bo(r['Máy'] || r.may) });
  }
}
if (!jVung) for (const line of fs.readFileSync(F_LINK, 'utf8').split(/\r?\n/)) {
  const urls = line.match(/https:\/\/[^\s|)<>]+\.zip/g); if (!urls) continue;
  const c = line.startsWith('|') ? cells(line) : [];
  const dl = (c.find((x) => /^\d+([,.]\d+)?\s*GB$/i.test(x)) || '').replace('.', ',');
  for (const url of urls) themLink({ ...tuUrl(url), url, dl, ngay: '', tenNguon: bo(c[0] || '').replace(/,.*$/, '') });
}

// ---------- 3. Kiểm link (HEAD, chỉ đọc thông tin file) ----------
async function kiem(o) {
  for (let lan = 0; lan < 2; lan++) {
    try {
      const r = await fetch(o.url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (r.ok) {
        const n = Number(r.headers.get('content-length') || 0);
        if (n > 0) o.dl = (n / 1024 ** 3).toFixed(1).replace('.', ',') + ' GB';
        o.ok = true; return;
      }
      o.loi = r.status;
    } catch (e) { o.loi = e.name; }
  }
}
if (KIEM) {
  const hang = [...link];
  await Promise.all(Array.from({ length: 6 }, async () => { while (hang.length) await kiem(hang.shift()); }));
  const hong = link.filter((o) => !o.ok);
  if (hong.length) console.log('Bỏ link không trả 200:', hong.map((o) => `${o.ban} (${o.loi})`).join(', '));
} else link.forEach((o) => { o.ok = true; });
const linkOk = link.filter((o) => o.ok);

// ---------- 4. Gộp ----------
// Nhiều máy dùng chung 1 mã (REDMI Turbo 3 = POCO F6 = peridot): mỗi mã giữ DANH SÁCH thẻ, link gắn vào mọi thẻ cùng mã.
{ const da = new Set(); for (let i = may.length - 1; i >= 0; i--) { const k = may[i].ten + '|' + may[i].ma.join('/'); if (da.has(k)) may.splice(i, 1); else da.add(k); } }
const theoMa = new Map();
const ganMa = (c, m) => { const a = theoMa.get(c) || []; if (!a.includes(m)) a.push(m); theoMa.set(c, a); };
for (const m of may) for (const c of m.ma) ganMa(c, m);
// Dữ liệu Săn tin ghi theo từng máy: gói CN của REDMI Turbo 3 KHÔNG gắn vào POCO F6 dù cùng mã peridot.
const gon = (t) => t.toLowerCase().replace(/\(.*?\)/g, '').replace(/\bplus\b/g, '+').replace(/\bchina\b|bản trung quốc/g, '').replace(/[^a-z0-9+]/g, '');
const dsMa = (ma) => theoMa.get(ma) || ma.split('/').map((x) => theoMa.get(x.trim())).find(Boolean);
const khopTen = (ds, ten) => {
  const g = gon(ten);
  const dung = ds.filter((m) => gon(m.ten) === g); if (dung.length) return dung;
  // tên chỉ khác dấu ngoặc ("POCO M7 4G" = "POCO M7 (4G)", 23/12): giữ chữ trong ngoặc rồi so
  const sat = (t) => t.toLowerCase().replace(/\bplus\b/g, '+').replace(/[^a-z0-9+]/g, '');
  const gan = ds.filter((m) => sat(m.ten) === sat(ten)); if (gan.length) return gan;
  return ds.filter((m) => m.ten.split(/\s*[\/,=]\s*|\(|\)/).some((p) => p.trim() && gon(p) === g));
};
const chonThe = (ma, ten) => {
  const ds = dsMa(ma);
  if (!ds) return null;
  if (!ten) return ds;
  const k = khopTen(ds, ten);
  return k.length ? k : ds;
};
if (jMay) for (const [kk, jm] of jMay) {
  const ma = jm.ma;
  // máy có tên riêng trong dữ liệu (POCO M7 Pro 5G cùng mã với REDMI Note 14 5G) thì có thẻ riêng
  let ds = dsMa(ma); if (ds && jm.ten) { const k = khopTen(ds, jm.ten); ds = k.length ? k : null; }
  const khong = jm.tt.every((t) => /không được/i.test(t));
  if (!ds) {
    const dk = jm.tt.find((t) => /dự kiến/i.test(t));
    const m = { ten: jm.ten, ma: [ma], nhom: khong ? 'khong' : '', lich: khong ? 'Không có tên trong lịch HyperOS 4' : (dk ? dk.replace('dự kiến', 'Dự kiến') : ''), vung: {}, han: '', kiem: '', banCuoi: '', android: '' };
    may.push(m); ganMa(ma, m); ds = [m];
  }
  for (const m of ds) (m.khacJ ||= []).push(...jm.khac);
  if (jVung.has(kk)) {
    const vm = jVung.get(kk), thu = ['CN', 'MIXM', 'EU', 'IN', 'ID', 'RU', 'TW', 'TR'];
    const vs = Object.fromEntries(Object.entries(vm).sort((a, b) => (thu.indexOf(a[0]) + 99) % 99 - (thu.indexOf(b[0]) + 99) % 99));
    for (const m of ds) m.vung = { ...vs };
  }
}
for (const o of linkOk) {
  let ds = o.cacTen?.length > 1 ? [...new Set(o.cacTen.flatMap((t) => chonThe(o.ma, t) || []))] : chonThe(o.ma, o.tenNguon);
  if (!ds?.length) { // máy có link mà chưa có trong danh sách
    const m = { ten: o.tenNguon || o.ma, ma: [o.ma], nhom: '', lich: '', vung: {}, han: '', kiem: '' };
    may.push(m); ganMa(o.ma, m); ds = [m];
  }
  for (const m of ds) (m.link ||= []).push(o);
}
// Máy quốc tế chung mã với máy bản Trung Quốc (POCO F6 ↔ REDMI Turbo 3): KHÔNG hiện gói CN như của nó.
// Gói CN của máy anh em chỉ để ở mục phụ, ghi rõ "chỉ dành cho máy bản Trung Quốc".
const laCN = (o) => /CNXM$/i.test(o.vung || '');
for (const m of may) {
  if (m.nhom === 'khong' || (m.link || []).some(laCN)) continue;
  const anhEm = [...new Set(m.ma.flatMap((c) => theoMa.get(c) || []))].filter((x) => x !== m && (x.link || []).some(laCN));
  m.cnPhu = anhEm.map((x) => ({ ten: x.ten, link: x.link.filter((o) => laCN(o) && o.moiNhat !== false && !(m.link || []).includes(o)) })).filter((x) => x.link.length);
  // máy anh em dùng chung đúng một bộ gói (Note 17 5G = Note 18 5G, 24/12): gộp thành một ô, không lặp link
  m.cnPhu = m.cnPhu.reduce((ds, x) => { const k = (y) => y.link.map((o) => o.url).sort().join('|'), cu = ds.find((y) => k(y) === k(x)); if (cu) cu.ten += ' / ' + x.ten; else ds.push(x); return ds; }, []);
}
// tên khác cùng mã, để tìm "Turbo 3" ra cả POCO F6 và ngược lại
for (const m of may) m.tenKhac = [...new Set([...m.ma.flatMap((c) => (theoMa.get(c) || []).filter((x) => x !== m && x.ten !== m.ten).map((x) => x.ten)), ...(m.khacJ || [])])].filter((t) => gon(t) !== gon(m.ten))
  .filter((t, i, a) => { const s = (x) => x.toLowerCase().replace(/[^a-z0-9+]/g, ''); return s(t) !== s(m.ten) && a.findIndex((x) => s(x) === s(t)) === i; });
const trangThai = (m) => {
  if (m.nhom === 'khong') return 'khong';
  if (m.link?.some((o) => !o.chuaRo) || Object.values(m.vung).some((v) => /✅|🅿/.test(v)) || /có sẵn HyperOS 4/i.test(m.lich)) return 'da-co';
  if (m.link?.length) return 'chua-ro';
  if (Object.values(m.vung).some((v) => /thử/i.test(v))) return 'beta';
  return 'du-kien';
};
const CHUA_RO = 'chưa rõ đã phát rộng chưa';
const TT = { 'da-co': ['Đã có', 'ok'], 'chua-ro': ['Có file, ' + CHUA_RO, 'ro'], beta: ['Đang thử (beta)', 'beta'], 'du-kien': ['Dự kiến', 'cho'], khong: ['Không có tên', 'khong'] };
for (const m of may) { m.tt = trangThai(m); m.dong = dongCua(m); m.link?.sort((a, b) => a.vung.localeCompare(b.vung) || (a.loai === 'Fastboot') - (b.loai === 'Fastboot') || soSanh(a.ban, b.ban)); }
const thuTu = { 'da-co': 0, 'chua-ro': 0.5, beta: 1, 'du-kien': 2, khong: 3 };
const DONG_TEN = { xiaomi: 'Xiaomi', redmi: 'REDMI', poco: 'POCO' };
may.sort((a, b) => thuTu[a.tt] - thuTu[b.tt] || (b.link?.length || 0) - (a.link?.length || 0) || a.ten.localeCompare(b.ten, 'vi', { numeric: true }));

// ---------- 5. HTML ----------
const nhanVung = (k, v) => {
  if (!v || v === '–') return '';
  const lop = v.includes('✅') ? 'ok' : v.includes('🅿') ? 'pilot' : v.includes('❔') ? 'ro' : /thử/i.test(v) ? 'beta' : 'cho';
  const chu = v.includes('✅') ? v.replace('✅', '').trim() : v.includes('🅿') ? v.replace('🅿', '').trim() + ' · Mi Pilot' : v.includes('❔') ? v.replace('❔', '').trim() + ' · ' + CHUA_RO : /thử/i.test(v) ? 'đang thử' : 'chờ';
  return `<span class="vu ${lop}"><b>${esc(k)}</b> ${esc(chu)}</span>`;
};
const theMay = (m) => {
  const [ttTen, ttLop] = TT[m.tt];
  // Bảng kho có thể còn ghi bản cũ (ô "chờ" không tự cập nhật): nếu link chính thức mới hơn thì lấy theo link, ưu tiên MIXM
  const soBan = (s) => String(s || '').replace(/^OS/i, '').split('.').map((x) => parseInt(x, 10) || 0);
  const moiHon = (a, b) => { const x = soBan(a), y = soBan(b); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  const lkQT = (m.link || []).filter((o) => o.moiNhat !== false && !/CNXM$/i.test(o.vung || '') && o.ban);
  const lkChinh = lkQT.filter((o) => /MIXM$/i.test(o.vung || '')).sort((a, b) => (moiHon(a.ban, b.ban) ? -1 : 1))[0]
    || lkQT.sort((a, b) => (moiHon(a.ban, b.ban) ? -1 : 1))[0];
  if (lkChinh && (!m.banHienTai || moiHon(lkChinh.ban, m.banHienTai))) m.banHienTai = lkChinh.ban;
  const vung = Object.entries(m.vung).map(([k, v]) => nhanVung(k, v)).join('');
  const lich = m.lich ? `<p class="lich">${esc(m.lich.replace(/^Có tên:\s*/i, 'Có tên trong lịch: '))}</p>` : '';
  const phu = m.nhom === 'khong'
    ? `<p class="lich">Bản cuối: ${esc(m.banCuoi)} · Android ${esc(m.android)}${m.han ? ` · Vá bảo mật: ${esc(m.han)}` : ''}</p>`
    : (m.banHienTai || m.han ? `<p class="phu">${m.banHienTai ? `Bản mới nhất vùng chính: ${esc(m.banHienTai)}` : ''}${m.han ? ` · Vá bảo mật tới ${esc(m.han)}` : ''}</p>` : '');
  const li = (o) => `<li><span class="rv">${esc(VUNG[o.vung] || o.vung)}${o.loai === 'Fastboot' ? ' <em>Fastboot</em>' : ''}${o.pilot ? ' <em class="pl" title="Đã có file, Xiaomi phát thử theo đợt">Mi Pilot</em>' : ''}${o.chuaRo ? ` <em class="ro" title="Đã có file trên máy chủ Xiaomi, chưa biết đã phát cho mọi máy chưa">có file, ${CHUA_RO}</em>` : ''}</span><span class="rb">${esc(o.ban)}${o.dl ? ` · ${esc(o.dl)}` : ''}${o.ngay ? ` · ${esc(o.ngay)}` : ''}</span><a class="tai" href="${esc(o.url)}" rel="nofollow noopener" target="_blank">Tải</a></li>`;
  const moi = (m.link || []).filter((o) => o.moiNhat !== false);
  const cu = (m.link || []).filter((o) => o.moiNhat === false);
  const links = (moi.length ? `<ul class="rom">${moi.map(li).join('')}</ul>` : '')
    + (cu.length ? `<details class="cu"><summary>Bản cũ hơn (${cu.length})</summary><ul class="rom">${cu.map(li).join('')}</ul></details>` : '');
  const tim = `${m.ten} ${m.ma.join(' ')} ${m.tenKhac.join(' ')}`.toLowerCase();
  // Hai tên cho cùng một phần cứng (Xiaomi Pad 8 = Pad 9, mã yupei): bộ link y hệt nhau thì ghi rõ là dùng chung gói
  const boLink = (x) => (x.link || []).map((o) => o.url).sort().join('|');
  const chungGoi = m.link?.length ? [...new Set(m.ma.flatMap((c) => theoMa.get(c) || []))].filter((x) => x !== m && x.ten !== m.ten && boLink(x) === boLink(m)).map((x) => x.ten) : [];
  const conLai = m.tenKhac.filter((t) => !chungGoi.includes(t));
  const khac = (chungGoi.length ? `<p class="phu">Dùng chung gói ROM với: ${esc(chungGoi.join(', '))} (cùng mã ${esc(m.ma.join('/'))}). Link tải ở các thẻ này giống nhau là đúng.</p>` : '')
    + (conLai.length ? `<p class="phu">Cùng mã máy với: ${esc(conLai.join(', '))}. Gói mỗi vùng khác nhau: chỉ cài gói đúng đuôi vùng của máy bạn.</p>` : '');
  const cnPhu = (m.cnPhu || []).map((x) => `<details class="cnphu"><summary>Bản Trung Quốc của ${esc(x.ten)} – chỉ dành cho máy bản Trung Quốc (${x.link.length})</summary><p class="cnphu-ghi">Máy ${esc(m.ten)} bản quốc tế <b>không cài được</b> gói này (khác đuôi vùng). Chỉ dùng nếu máy bạn là ${esc(x.ten)} bản nội địa Trung (CNXM).</p><ul class="rom">${x.link.map(li).join('').replace(/class="tai"/g, 'class="tai phu"')}</ul></details>`).join('');
  const chuaCo = !m.link?.length && m.nhom !== 'khong'
    ? `<p class="chua">${m.cnPhu?.length ? 'Chưa có file bản quốc tế.' : 'Chưa có file tải.'} 8TEK thêm link khi Xiaomi phát gói.</p>` : '';
  return `<article class="may" data-dong="${m.dong}" data-tt="${m.tt}"${m.link?.some((o) => o.chuaRo) ? ' data-ro="1"' : ''} data-tim="${esc(tim)}">
  <header><h3>${esc(m.ten)}</h3><span class="tt ${ttLop}">${ttTen}</span></header>
  <p class="ma">Mã máy: <code>${esc(m.ma.join(' / '))}</code> · ${DONG_TEN[m.dong]}</p>
  ${lich}${vung ? `<div class="vungs">${vung}</div>` : ''}${phu}${khac}${links}${chuaCo}${cnPhu}
</article>`;
};
const dem = (k) => may.filter((m) => m.tt === k).length;
const soLink = linkOk.length;
const ngay = homNay(); // ngày kiểm link (công cụ gọi thử mọi link mỗi lần dựng)
// Ngày quét bản ROM lấy từ capNhat của Săn tin: hôm nào không quét được thì trang không ghi là đã cập nhật hôm đó.
const ngayQuet = capNhatJ.match(/^\d{4}-\d{2}-\d{2}/) ? capNhatJ.slice(0, 10).split('-').reverse().join('/') : ngay;
const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Danh sách máy Xiaomi, REDMI, POCO lên HyperOS 4 + link ROM (${ngayQuet.slice(3)}) – 8TEK</title>
<meta name="description" content="Máy Xiaomi, REDMI, POCO nào được lên HyperOS 4, vùng nào đã có bản chính thức, link tải gói ROM đầy đủ trên máy chủ Xiaomi. Cập nhật ${ngayQuet}.">
<link rel="canonical" href="https://8tek.net/hyperos-4.html">
<link rel="icon" href="/assets/logo.png">
<meta property="og:title" content="Danh sách máy lên HyperOS 4 + link ROM – 8TEK">
<meta property="og:description" content="Tra máy Xiaomi, REDMI, POCO lên HyperOS 4, kèm link gói ROM chính hãng từng vùng.">
<meta property="og:image" content="https://8tek.net/assets/logo.png">
<meta property="og:url" content="https://8tek.net/hyperos-4.html">
<meta property="og:type" content="article">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;700;800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css">
<style>
.os4{max-width:980px;margin:0 auto;padding:40px 18px 24px}
.os4 h1{font-size:clamp(28px,5vw,44px);line-height:1.15;margin:10px 0 8px}
.os4 .meta{color:var(--muted);margin-bottom:18px}
.canh{background:#3a1215;border:2px solid #ff5a4d;border-radius:16px;padding:14px 18px;margin:16px 0;font-size:16px;line-height:1.5}
.canh b{color:#ffb4ad}
.hd{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0 4px}
.so4{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}
.so4 div{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px;text-align:center}
.so4 b{display:block;font-size:26px;font-weight:900}.so4 small{color:var(--muted);font-size:13px}
.loc{position:sticky;top:0;z-index:5;background:var(--bg);padding:12px 0 10px;border-bottom:1px solid var(--line)}
.loc input{width:100%;font:inherit;font-size:17px;padding:12px 16px;border-radius:999px;border:2px solid var(--line);background:var(--card);color:inherit}
.loc input:focus{outline:none;border-color:var(--lime)}
.nut{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.nut button{font:inherit;font-size:14px;font-weight:700;padding:7px 14px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:inherit;cursor:pointer}
.nut button[aria-pressed="true"]{background:var(--lime);color:var(--bg);border-color:var(--lime)}
.nut .vach{width:1px;background:var(--line);margin:0 4px}
#ds{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;margin-top:16px}
.may{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}
.may[hidden]{display:none}
.may header{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.may h3{font-size:18px;line-height:1.25;margin:0}
.tt{flex:none;font-size:12.5px;font-weight:800;padding:3px 10px;border-radius:999px;white-space:nowrap}
.tt.ok{background:var(--lime);color:var(--bg)}.tt.beta{background:#ffd34d;color:#16161a}.tt.cho{background:var(--cyan);color:var(--bg)}.tt.khong{background:#4a5160;color:#e6e9f0}
.ma{font-size:13.5px;color:var(--muted);margin:6px 0}.ma code{font-size:13px}
.lich,.phu{font-size:14px;color:var(--muted);margin:6px 0}
.vungs{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.vu{font-size:12.5px;padding:2px 8px;border-radius:8px;border:1px solid var(--line)}
.vu.ok{border-color:var(--lime)}.vu.beta{border-color:#ffd34d}.vu.cho{opacity:.65}
.rom{list-style:none;margin:10px 0 0;padding:0;border-top:1px solid var(--line)}
.rom li{display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}
.rv{font-weight:700;font-size:14.5px}.rb{grid-column:1;font-size:13px;color:var(--muted);word-break:break-all}
.tai{grid-row:1 / span 2;grid-column:2;font-weight:800;font-size:14px;text-decoration:none;background:var(--lime);color:var(--bg);padding:9px 16px;border-radius:999px}
.rv em{font-style:normal;font-size:11.5px;font-weight:700;padding:1px 6px;border-radius:6px;background:var(--line);margin-left:4px}
.vu.pilot{border-color:#5ab4ff;color:#bfe1ff}.rv em.pl{background:#1d4f86;color:#d8ecff}.vu.ro{border-color:#e0a13a;color:#ffe2ae}.rv em.ro{display:inline-block;white-space:nowrap;background:#6b4a10;color:#ffe9c4}.tt.ro{background:#e0a13a;color:#16161a}
.cnphu{margin-top:8px;border:1px dashed var(--line);border-radius:10px;padding:2px 12px}.cnphu summary{cursor:pointer;font-size:13.5px;font-weight:700;color:var(--muted);padding:8px 0}
.cnphu-ghi{font-size:13px;color:var(--muted);margin:0 0 4px}.tai.phu{background:transparent;color:var(--text);box-shadow:inset 0 0 0 2px var(--line)}
.chua{margin-top:10px;font-size:14px;font-weight:700;color:var(--muted);background:rgba(255,255,255,.05);border:1px dashed var(--line);border-radius:10px;padding:8px 12px}
.cu{margin-top:6px}.cu summary{cursor:pointer;font-size:13.5px;color:var(--muted);padding:6px 0}
.rong{display:none;text-align:center;color:var(--muted);padding:30px}
@media (max-width:640px){.so4{grid-template-columns:repeat(2,1fr)}#ds{grid-template-columns:1fr}.nut{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}.nut button{flex:none}}
</style>
</head>
<body>
<header class="top"><div class="wrap">
  <a class="brand" href="/"><img src="/assets/logo.png" alt="Logo 8TEK"><span>8<b>TEK</b></span></a>
  <nav class="nav">
    <a href="/hyperos-4.html">HyperOS 4</a>
    <a href="/#bai-viet">Bài viết</a>
    <span class="ic-top"><a class="ic" href="https://www.youtube.com/@8tek-net?sub_confirmation=1" target="_blank" rel="noopener" aria-label="YouTube 8TEK" title="YouTube @8tek-net"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#ff0000"/><path d="M10 8.6v6.8l5.8-3.4z" fill="#fff"/></svg></a><a class="ic" href="https://www.tiktok.com/@8tek.net" target="_blank" rel="noopener" aria-label="TikTok 8TEK" title="TikTok @8tek.net"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M16.6 2h-3.3v13.2a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9a6.3 6.3 0 1 0 5.3 6.2V8.6a7.6 7.6 0 0 0 4.4 1.4V6.7a4.4 4.4 0 0 1-4.4-4.7z" fill="#25f4ee" transform="translate(-.6 -.4)"/><path d="M16.6 2h-3.3v13.2a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9a6.3 6.3 0 1 0 5.3 6.2V8.6a7.6 7.6 0 0 0 4.4 1.4V6.7a4.4 4.4 0 0 1-4.4-4.7z" fill="#fe2c55" transform="translate(.6 .4)"/><path d="M16.6 2h-3.3v13.2a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9a6.3 6.3 0 1 0 5.3 6.2V8.6a7.6 7.6 0 0 0 4.4 1.4V6.7a4.4 4.4 0 0 1-4.4-4.7z" fill="#fff"/></svg></a><a class="ic" href="https://www.facebook.com/profile.php?id=61596814035403" target="_blank" rel="noopener" aria-label="Fanpage 8TEK" title="Fanpage 8TEK"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1877f2"/><path d="M13.4 19.5v-6.2h2.1l.3-2.5h-2.4V9.3c0-.7.2-1.2 1.2-1.2h1.3V5.9c-.2 0-1-.1-1.9-.1-1.9 0-3.2 1.2-3.2 3.3v1.8H8.7v2.5h2.1v6.2z" fill="#fff"/></svg></a></span>
  </nav>
</div></header>

<main class="os4">
  <span class="tag">Cập nhật phần mềm</span> <span class="tag c">HyperOS 4</span>
  <h1>Danh sách máy Xiaomi, REDMI, POCO lên HyperOS 4 (kèm link ROM)</h1>
  <p class="meta">8TEK · Cập nhật <b>${ngayQuet}</b> · ${may.length} máy · ${soLink} link gói ROM đã kiểm${ngayQuet === ngay ? '' : ` ngày ${ngay}`} (máy chủ trả về đúng file).</p>

  <div class="canh">⚠️ <b>Nếu báo lỗi flash thì chờ bản sau, kể cả máy nội địa Trung (CNXM).</b> Máy chỉ báo "Không thể xác minh bản cập nhật / không thể flash bản ROM này" mà không nêu lý do nào khác thì thường là chưa tới đợt. Máy có ghi lý do (như file hỏng) thì làm theo lý do đó. Chỉ cài gói <b>cùng đuôi</b> với máy (xem Cài đặt → Thiết bị của tôi → phiên bản HyperOS): máy CNXM cài gói CNXM, MIXM cài MIXM. Khác đuôi máy sẽ từ chối, không đổi vùng được bằng cách này.${luuY && /Mi Pilot/.test(luuY) ? ' Gói quốc tế có thể còn phát theo đợt (Mi Pilot).' : ''}</div>

  <div class="hd">
    <a class="btn lime" href="https://www.youtube.com/shorts/VcByLSeppDQ" target="_blank" rel="noopener">▶ Cách cập nhật thủ công (tập 30)</a>
    <a class="btn ghost" href="https://youtu.be/HLlv8cqG8uQ" target="_blank" rel="noopener">▶ Lên HyperOS 4 bị lag, hao pin: 5 việc nên làm (tập 34)</a>
  </div>

  <div class="so4">
    <div><b>${dem('da-co')}</b><small>Đã có bản chính thức</small></div>
    <div><b>${dem('beta')}</b><small>Đang thử (beta)</small></div>
    <div><b>${dem('du-kien')}</b><small>Dự kiến (có tên trong lịch)</small></div>
    <div><b>${dem('khong')}</b><small>Không có tên</small></div>
  </div>

  <div class="loc">
    <input id="tim" type="search" placeholder="Tìm tên máy hoặc mã máy, vd: Redmi Note 14, houji" aria-label="Tìm tên máy hoặc mã máy" autocomplete="off">
    <div class="nut" role="group" aria-label="Lọc">
      <button type="button" data-dong="tat-ca" aria-pressed="true">Tất cả</button>
      <button type="button" data-dong="xiaomi" aria-pressed="false">Xiaomi</button>
      <button type="button" data-dong="redmi" aria-pressed="false">REDMI</button>
      <button type="button" data-dong="poco" aria-pressed="false">POCO</button>
      <span class="vach"></span>
      <button type="button" data-tt="tat-ca" aria-pressed="true">Mọi trạng thái</button>
      <button type="button" data-tt="da-co" aria-pressed="false">Đã có</button>
${may.some((m) => m.link?.some((o) => o.chuaRo)) ? '      <button type="button" data-tt="chua-ro" aria-pressed="false">Chưa rõ đã phát rộng chưa</button>\n' : ''}      <button type="button" data-tt="beta" aria-pressed="false">Beta</button>
      <button type="button" data-tt="du-kien" aria-pressed="false">Dự kiến</button>
      <button type="button" data-tt="khong" aria-pressed="false">Không có tên</button>
    </div>
  </div>

  <div id="ds">
${may.map(theMay).join('\n')}
  </div>
  <p class="rong" id="rong">Không thấy máy này. Thử gõ mã máy (codename), hoặc hỏi trong bình luận video của 8TEK.</p>

  <h2>Đọc bảng thế nào?</h2>
  <ul>
    <li><b>Đã có</b>: ít nhất một vùng đã có bản HyperOS 4 chính thức trên máy chủ Xiaomi. <b>Đang thử</b>: chỉ có bản Beta, chưa có file. Nhãn xanh <b>Mi Pilot</b>: đã có file tải nhưng Xiaomi mới phát thử theo đợt, máy có thể chưa tự báo cập nhật. Nhãn cam <b>chưa rõ đã phát rộng chưa</b>: file đã có trên máy chủ Xiaomi, nhưng 8TEK chưa biết Xiaomi đã phát cho mọi máy hay chưa. <b>Dự kiến</b>: có tên trong lịch Xiaomi công bố, chưa có bản. <b>Không có tên</b>: không nằm trong lịch nào.</li>
    <li>Nhãn vùng: CN Trung Quốc, MIXM quốc tế, EU châu Âu, IN Ấn Độ, ID Indonesia, RU Nga, TW Đài Loan, TR Thổ Nhĩ Kỳ.</li>
    <li>Link đều là <b>gói đầy đủ (Recovery ROM)</b> trên máy chủ Xiaomi, cài bằng "Chọn gói cập nhật" như video tập 30. 10 ký tự cuối tên file là đầu mã MD5 để so sau khi tải.</li>
    <li>Nhiều gói quốc tế Xiaomi mới phát cho nhóm thử trước: không nằm trong nhóm thì có thể báo lỗi flash, chờ máy tự nhận qua Cài đặt → Cập nhật.</li>
  </ul>
  <p class="note">Nguồn: lịch HyperOS 4 Xiaomi công bố (Trung Quốc 17/09/2026, quốc tế 03/11/2026), bảng theo dõi của miuirom.org và xiaomifirmware.com; link kiểm trực tiếp trên máy chủ Xiaomi ngày ${ngay}. 8TEK không sửa hay lưu lại file ROM nào.</p>
  <p class="note">Dữ liệu bản mới: <a href="https://github.com/XiaomiFirmwareUpdater/miui-updates-tracker" target="_blank" rel="noopener">XiaomiFirmwareUpdater (GitHub)</a>.</p>
</main>

<footer><div class="wrap">
  <span>© 2026 8TEK · 8tek.net</span>
  <span><a href="https://www.youtube.com/@8tek-net" target="_blank" rel="noopener">YouTube</a> · <a href="https://www.tiktok.com/@8tek.net" target="_blank" rel="noopener">TikTok</a> · <a href="https://www.facebook.com/profile.php?id=61596814035403" target="_blank" rel="noopener">Facebook</a> · <a href="/">← Trang chủ</a></span>
</div></footer>
<script>
(function(){
  var o=document.getElementById('tim'),the=[].slice.call(document.querySelectorAll('.may')),rong=document.getElementById('rong');
  var dong='tat-ca',tt='tat-ca';
  function bo(s){return s.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/đ/g,'d').toLowerCase();}
  the.forEach(function(t){t._t=bo(t.dataset.tim);t._g=t._t.replace(/\\s+/g,'');});
  function loc(){var q=bo(o.value.trim()).split(/\\s+/).filter(Boolean),g=q.join(''),n=0;
    the.forEach(function(t){var ok=(dong==='tat-ca'||t.dataset.dong===dong)&&(tt==='tat-ca'||t.dataset.tt===tt||(tt==='chua-ro'&&t.dataset.ro==='1'))&&(q.every(function(w){return t._t.indexOf(w)>-1;})||t._g.indexOf(g)>-1);t.hidden=!ok;if(ok)n++;});
    rong.style.display=n?'none':'block';}
  o.addEventListener('input',loc);
  [].forEach.call(document.querySelectorAll('.nut button'),function(b){b.addEventListener('click',function(){
    var k=b.dataset.dong?'dong':'tt';[].forEach.call(document.querySelectorAll('.nut button[data-'+k+']'),function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});
    if(k==='dong')dong=b.dataset.dong;else tt=b.dataset.tt;loc();});});
  var q=new URLSearchParams(location.search).get('q');if(q){o.value=q;loc();}
})();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(WEB, 'hyperos-4.html'), html);
console.log(`hyperos-4.html: ${may.length} máy (đã có ${dem('da-co')}, beta ${dem('beta')}, dự kiến ${dem('du-kien')}, không ${dem('khong')}), ${soLink}/${link.length} link${KIEM ? ' đã kiểm' : ' (chưa kiểm)'}${fJson ? `, dữ liệu Săn tin: ${fJson}` : ''}`);
