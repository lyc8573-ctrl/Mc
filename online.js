// 伺服器連線層：登入、雲端存檔、活動倍率、公告、指令發放、兌換碼
(() => {
const $ = (t, css, h = '') => { const e = document.createElement(t); e.style.cssText = css || ''; e.innerHTML = h; return e; };
const unboot = () => { const b = document.getElementById('boot'); if (b) b.remove(); };
const DEV = localStorage.getItem('mc_dev') || (() => { const d = Array.from(crypto.getRandomValues(new Uint8Array(8)), x => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('mc_dev', d); return d; })();
let rev = 0, xferBusy = false;
(() => { const st = document.createElement('style'); st.id = 'mc-fab-style'; st.textContent = 'body:has(.kp-fs[style*="display: block"]) .mc-fab, body:has(.overlay[style*="display: block"]) .mc-fab, body:has(.overlay[style*="display: flex"]) .mc-fab { display: none !important; }'; document.head.appendChild(st); })();
const K = 'mc_account';
const CK = 'mc_acc' + (window.MC_WORLD ? '_' + window.MC_WORLD : '');
const readCookie = () => { try { const m = new RegExp('(?:^|;\\s*)' + CK + '=([^;]+)').exec(document.cookie); return m ? JSON.parse(decodeURIComponent(m[1])) : null; } catch { return null; } };
const loadAcc = () => { try { const a = JSON.parse(localStorage.getItem(K) || 'null'); if (a && a.name && a.key) return a; } catch {} return readCookie(); };
const storeAcc = a => { try { localStorage.setItem(K, JSON.stringify(a)); localStorage.setItem('mc_lastname', a.name); } catch {} document.cookie = CK + '=' + encodeURIComponent(JSON.stringify(a)) + ';max-age=31536000;path=/;SameSite=Lax'; try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {} };
const wipeLocal = () => { // 帳號被刪：先封住遊戲的自動存檔（否則它會馬上把舊進度寫回去），再清除並重新整理
  try { const orig = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (/^minimalCapital|^tutorialCompleted/.test(String(k))) return; return orig.apply(this, arguments); }; } catch {}
  try { const P = window.MC_WORLD ? 'w_' + window.MC_WORLD + '_' : ''; Object.keys(localStorage).filter(k => k.startsWith(P)).map(k => k.slice(P.length)).filter(k => k.startsWith('minimalCapital') || k === 'tutorialCompleted' || k === 'mc_lastname').forEach(k => localStorage.removeItem(k)); } catch {}
  document.cookie = CK + '=;max-age=0;path=/'; if (!wipeLocal.t) wipeLocal.t = setTimeout(() => location.reload(), 2500);
};
const clearAcc = () => { try { localStorage.removeItem(K); } catch {} document.cookie = CK + '=;max-age=0;path=/'; };
let acc = loadAcc(), evs = [], off = 0, es, applied = new Set(), dead = false;
const api = (p, o = {}) => fetch(p, { method: o.body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'x-token': acc ? acc.key : '', 'x-world': window.MC_WORLD || '' }, body: o.body && JSON.stringify(o.body) }).catch(() => { const er = new Error('無法連線到伺服器'); er.status = 0; er.data = {}; throw er; }).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) { const er = new Error(j.error || r.status); er.data = j; er.status = r.status; if (r.status === 410 && j.deleted && acc) { acc = null; clearAcc(); wipeLocal(); dead = true; try { if (es) es.close(); } catch {} blocked('你的帳號已被管理員刪除，本機存檔已清除，頁面即將重新整理'); } throw er; } return j; });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitMsg = t => { let b = document.getElementById('boot'); if (!b) { b = $('div', 'position:fixed;inset:0;z-index:100000;background:#fff;display:flex;align-items:center;justify-content:center;font-family:sans-serif;font-size:1.1rem;color:#555;text-align:center;padding:20px'); b.id = 'boot'; document.body.appendChild(b); } b.textContent = t; };
const full = () => $('div', 'position:fixed;inset:0;z-index:99999;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center');
const toast = (t, bg = '#28a745') => { const e = $('div', `position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99998;background:${bg};color:#fff;padding:10px 16px;border-radius:10px;max-width:90vw;box-shadow:0 4px 14px rgba(0,0,0,.25);font-size:.95rem`, t); document.body.appendChild(e); setTimeout(() => e.remove(), 4500); };
const refresh = () => { try { state.equippedBuffs = state.equippedBuffs.map(b => buffs[b.id] || b); recalcMultiplier(); renderBuffSlots(); renderCurrentCard(); renderCompanies(); renderStocks(); renderFriendList(); updateUI(); } catch (e) { console.error(e); } };

// ================= 稱號（一般：金色流光；高級：彩虹流光）=================
(function () { const st = document.createElement('style'); st.textContent = `
@keyframes ttlShine{0%{background-position:150% 0}100%{background-position:-50% 0}}
@keyframes ttlRain{0%{background-position:0 0}100%{background-position:300% 0}}
.ttl{font-weight:800;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;display:inline-block;letter-spacing:.5px}
.ttl-1{background-image:linear-gradient(100deg,#f5b400 0%,#ffd84a 35%,#fff7c9 50%,#ffd84a 65%,#f5b400 100%);background-size:250% 100%;animation:ttlShine 2.4s linear infinite}
.ttl-2{background-image:linear-gradient(90deg,#ffb3ec,#c9a7ff,#9fe6ff,#b8ffd1,#fff3a8,#ffb3ec);background-size:300% 100%;animation:ttlRain 3.2s linear infinite}`; document.head.appendChild(st); })();
const ttl = t => t && t.t ? `<span style="background:#15151d;border-radius:6px;padding:1px 7px;margin-left:4px;display:inline-block;font-size:.78em;vertical-align:middle"><span class="ttl ttl-${t.s === 2 ? 2 : 1}">${esc(t.t)}</span></span>` : '';
let TT = { owned: [], equipped: null }, ttBox = null;
const myTitle = () => (TT.owned.find(x => x.t === TT.equipped) || null);
function openTitles() {
  if (ttBox) return; const o = full(); o.style.background = 'rgba(255,255,255,.98)'; o.style.justifyContent = 'flex-start'; o.style.overflowY = 'auto'; ttBox = o; document.body.appendChild(o);
  o.innerHTML = '<h3>🏷 稱號</h3><div>載入中…</div>'; api('/api/titles').then(d => { TT = d; drawTitles(); }).catch(e => { toast(e.message, '#dc3545'); closeTitles(); });
}
function closeTitles() { if (ttBox) { ttBox.remove(); ttBox = null; } }
function drawTitles() {
  const o = ttBox; if (!o) return;
  const rows = TT.owned.map(x => `<div style="display:flex;align-items:center;gap:8px;width:100%;max-width:340px;border:2px solid ${x.t === TT.equipped ? '#f39c12' : '#ddd'};border-radius:12px;padding:8px 10px"><span style="flex:1;text-align:left">${ttl(x)}<div style="font-size:.72rem;color:#999;margin-top:2px">${x.s === 2 ? '高級稱號' : '一般稱號'}</div></span><button class="btn ${x.t === TT.equipped ? 'secondary' : 'gold'}" data-t="${esc(x.t)}">${x.t === TT.equipped ? '卸下' : '佩戴'}</button></div>`).join('');
  o.innerHTML = `<h3>🏷 稱號</h3><div style="font-size:.85rem;color:#666">目前：${myTitle() ? ttl(myTitle()) : '沒有佩戴'}</div>${rows || '<div style="color:#999;padding:20px">還沒有稱號。完成通行證可以拿到！</div>'}<button class="btn secondary" id="ttc">關閉</button>`;
  o.querySelector('#ttc').onclick = closeTitles;
  o.querySelectorAll('button[data-t]').forEach(b => b.onclick = () => api('/api/titles', { body: { action: 'equip', text: b.dataset.t === TT.equipped ? null : b.dataset.t } }).then(d => { TT = d; drawTitles(); }).catch(e => toast(e.message, '#dc3545')));
}
// ================= 通行證 =================
let PASS = null, passBox = null;
const RAR = ['普通', '稀有', '史詩', '傳說', '神話', '創世'];
const rewTxt = r => !r || !r.t ? '—' : r.t === 'title' ? '稱號<br>' + ttl({ t: r.v, s: r.n }) : r.t === 'cores' ? `${cn(r.v)} 資本核心` : r.t === 'money' ? `$${cn(r.v)}` : `${RAR[r.v] || '?'} Buff ×${r.n || 1}`;
function openPass() {
  if (passBox) return; const o = full(); o.style.background = 'rgba(255,255,255,.98)'; o.style.justifyContent = 'flex-start'; o.style.overflowY = 'auto'; passBox = o; document.body.appendChild(o);
  o.innerHTML = '<h3>🎫 通行證</h3><div>載入中…</div>';
  api('/api/pass').then(d => setPass(d)).catch(e => { toast(e.message, '#dc3545'); closePass(); });
}
function closePass() { if (passBox) { passBox.remove(); passBox = null; } }
function drawPass() {
  const o = passBox, d = PASS; if (!o || !d) return; const me = d.me, n = d.levels.length, left = Math.max(0, d.endsAt - (Date.now() + (d.now - d.fetched || 0)));
  const days = Math.floor(left / 86400e3), hrs = Math.floor(left % 86400e3 / 3600e3);
  const cell = (tr, i) => {
    const r = d.levels[i][tr], lv = i + 1, got = (tr === 'prem' ? me.cp : me.cf).includes(lv), reached = me.level >= lv, locked = tr === 'prem' && !me.prem;
    const base = 'flex:1;min-width:0;border:2px solid #ddd;border-radius:10px;padding:6px;font-size:.78rem;text-align:center;';
    if (!r || !r.t) return `<div style="${base}color:#bbb">—</div>`;
    if (got) return `<div style="${base}color:#999;background:#f3f3f3">✓ 已領取<br>${rewTxt(r)}</div>`;
    if (reached && !locked) return `<button data-tr="${tr}" data-lv="${lv}" style="${base}border-color:#f39c12;background:#fff7e0;color:#333;font-weight:bold;cursor:pointer">${rewTxt(r)}<br><span style="color:#d97706">點此領取</span></button>`;
    return `<div style="${base}color:#999">${locked && reached ? '🔒 高級路線' : '🔒'}<br>${rewTxt(r)}</div>`;
  };
  const rows = d.levels.map((l, i) => `<div style="display:flex;gap:6px;align-items:stretch;width:100%;max-width:360px"><div style="width:44px;display:flex;align-items:center;justify-content:center;font-weight:bold;color:${me.level >= i + 1 ? '#f39c12' : '#aaa'}">${i + 1}</div>${cell('free', i)}${cell('prem', i)}</div>`).join('');
  o.innerHTML = `<h3>🎫 通行證　第 ${d.sid} 季</h3>
  <div style="font-size:.8rem;color:#666">賽季剩 ${days} 天 ${hrs} 小時（結束後沒領的獎勵會消失）</div>
  <div style="width:100%;max-width:340px"><div style="display:flex;justify-content:space-between;font-size:.85rem"><b>Lv.${me.level} / ${n}</b><span>${me.need ? `${me.cur} / ${me.need} 經驗` : '已滿級'}</span></div><div style="height:10px;background:#e9ecef;border-radius:5px;overflow:hidden"><div style="height:100%;width:${me.need ? Math.min(100, me.cur / me.need * 100) : 100}%;background:#f39c12"></div></div></div>
  ${me.prem ? '<div style="color:#198754;font-weight:bold;font-size:.9rem">✅ 已解鎖高級路線</div>' : `<button class="btn gold" id="psb">🔓 解鎖高級路線（${cn(d.price)} 資本核心）</button><div style="font-size:.75rem;color:#888">你目前有 ${cn(d.cores)} 資本核心</div>`}
  <div style="display:flex;gap:6px;width:100%;max-width:360px;font-size:.8rem;font-weight:bold"><div style="width:44px">等級</div><div style="flex:1;text-align:center">免費</div><div style="flex:1;text-align:center;color:#d97706">高級</div></div>
  ${rows}
  <div style="font-size:.72rem;color:#888;max-width:340px">經驗來源：升級公司、買進股票、重生、升級卡片與按鈕、點擊。</div>
  <button class="btn secondary" id="psc">關閉</button>`;
  o.querySelector('#psc').onclick = closePass;
  const pb = o.querySelector('#psb'); if (pb) pb.onclick = buyPass;
  o.querySelectorAll('button[data-lv]').forEach(b => b.onclick = () => claimPass(b.dataset.tr, parseInt(b.dataset.lv)));
}
const setPass = d => { d.fetched = Date.now(); PASS = d; drawPass(); };
async function claimPass(track, level) { try { setPass(await api('/api/pass', { body: { action: 'claim', track, level } })); } catch (e) { toast(e.message, '#dc3545'); } }
// ===== 解鎖高級通行證動畫：掛鎖搖晃 → 開鎖閃光 → 彩虹卡片彈出 + 彩帶 + 獎勵總覽 =====
function playUnlockAnim() {
  if (document.getElementById('mc-unlock')) return;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; if (reduce) { toast('🎫 已解鎖高級路線'); return; }
  if (!document.getElementById('mc-unlock-style')) {
    const st = document.createElement('style'); st.id = 'mc-unlock-style'; st.textContent = `
@keyframes ulFade{from{opacity:0}to{opacity:1}}
@keyframes ulShake{0%,100%{transform:rotate(0)}12%{transform:rotate(-9deg)}28%{transform:rotate(9deg)}44%{transform:rotate(-7deg)}60%{transform:rotate(7deg)}76%{transform:rotate(-4deg)}90%{transform:rotate(3deg)}}
@keyframes ulOpen{to{transform:translateY(-15px) rotate(32deg)}}
@keyframes ulLockOut{to{transform:scale(1.6);opacity:0}}
@keyframes ulFlash{0%{opacity:0;transform:scale(.2)}25%{opacity:1}100%{opacity:0;transform:scale(3.2)}}
@keyframes ulCardIn{0%{opacity:0;transform:scale(.25) rotate(-8deg)}100%{opacity:1;transform:scale(1) rotate(0)}}
@keyframes ulRays{from{opacity:0}to{opacity:1}}
@keyframes ulSpin{to{transform:rotate(360deg)}}
@keyframes ulRainBg{from{background-position:0 0}to{background-position:300% 0}}
@keyframes ulUp{0%{opacity:0;transform:translateY(14px)}100%{opacity:1;transform:translateY(0)}}
@keyframes ulBurst{0%{opacity:0;transform:translate(0,0) rotate(0)}8%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--rot))}}
@keyframes ulBlink{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes ulGlow{0%,100%{box-shadow:0 0 22px rgba(201,167,255,.55)}50%{box-shadow:0 0 46px rgba(159,230,255,.85)}}`;
    document.head.appendChild(st);
  }
  const d = PASS, sum = { cores: 0, buffs: 0, money: 0, titles: [] };
  if (d) d.levels.forEach(l => { const r = l.prem; if (!r || !r.t) return; if (r.t === 'cores') sum.cores += r.v; else if (r.t === 'buff') sum.buffs += (r.n || 1); else if (r.t === 'money') sum.money += r.v; else if (r.t === 'title') sum.titles.push({ t: r.v, s: r.n }); });
  const lines = [];
  if (sum.cores) lines.push(`資本核心 <b>${cn(sum.cores)}</b>`);
  if (sum.buffs) lines.push(`Buff <b>×${sum.buffs}</b>`);
  if (sum.money) lines.push(`金錢 <b>$${cn(sum.money)}</b>`);
  sum.titles.forEach(t => lines.push(`專屬稱號 ${ttl(t)}`));
  const el = $('div', 'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(circle at 50% 42%,rgba(70,24,130,.985),rgba(6,6,22,.995));animation:ulFade .35s ease-out both;-webkit-tap-highlight-color:transparent');
  el.id = 'mc-unlock';
  el.innerHTML = `
  <div style="position:absolute;left:50%;top:42%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;background:repeating-conic-gradient(from 0deg,rgba(255,255,255,.11) 0 7deg,transparent 7deg 18deg);-webkit-mask-image:radial-gradient(circle,#000 0,transparent 62%);mask-image:radial-gradient(circle,#000 0,transparent 62%);opacity:0;animation:ulRays .6s ease-out .85s forwards,ulSpin 16s linear .85s infinite"></div>
  <svg viewBox="0 0 100 120" style="position:absolute;left:50%;top:42%;width:120px;height:144px;margin:-72px 0 0 -60px;animation:ulShake .7s ease-in-out .1s both,ulLockOut .35s ease-in .85s forwards;filter:drop-shadow(0 6px 14px rgba(0,0,0,.6))">
    <defs><linearGradient id="ulg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#f0a30a"/></linearGradient></defs>
    <path d="M30 54 V38 a20 20 0 0 1 40 0 V54" fill="none" stroke="#e5e7eb" stroke-width="10" stroke-linecap="round" style="transform-origin:70px 54px;animation:ulOpen .3s ease-out .6s forwards"/>
    <rect x="16" y="50" width="68" height="56" rx="12" fill="url(#ulg)" stroke="#b97a00" stroke-width="3"/>
    <circle cx="50" cy="74" r="7" fill="#7a4a00"/><rect x="47" y="76" width="6" height="16" rx="3" fill="#7a4a00"/></svg>
  <div style="position:absolute;left:50%;top:42%;width:160px;height:160px;margin:-80px 0 0 -80px;border-radius:50%;background:radial-gradient(circle,#fff 0,rgba(255,255,255,.6) 35%,transparent 70%);opacity:0;animation:ulFlash .7s ease-out .85s both"></div>
  <div style="position:relative;opacity:0;animation:ulCardIn .75s cubic-bezier(.2,1.5,.4,1) .95s both;margin-top:-6vh">
    <div style="padding:3px;border-radius:20px;background:linear-gradient(90deg,#ffb3ec,#c9a7ff,#9fe6ff,#b8ffd1,#fff3a8,#ffb3ec);background-size:300% 100%;animation:ulRainBg 3s linear infinite,ulGlow 2.2s ease-in-out infinite">
      <div style="background:#14102a;border-radius:17px;padding:22px 26px;min-width:250px;max-width:84vw;text-align:center;color:#fff">
        <div style="font-size:.78rem;letter-spacing:4px;color:#cdb8ff">第 ${d ? d.sid : ''} 季</div>
        <div class="ttl ttl-2" style="font-size:2.1rem;line-height:1.25;margin:4px 0">高級通行證</div>
        <div style="font-size:1.05rem;font-weight:800;color:#fff;margin-bottom:12px">已解鎖！</div>
        <div style="font-size:.78rem;color:#9aa0c8;margin-bottom:6px;animation:ulUp .5s ease-out 1.65s both">高級路線全部獎勵</div>
        ${lines.map((t, i) => `<div style="font-size:.95rem;margin:5px 0;animation:ulUp .5s ease-out ${1.85 + i * .2}s both">${t}</div>`).join('')}
      </div>
    </div>
  </div>
  <div id="ul-hint" style="position:absolute;bottom:7vh;left:0;right:0;text-align:center;color:#cdb8ff;font-size:.85rem;opacity:0;animation:ulBlink 1.6s ease-in-out ${2.4 + lines.length * .2}s infinite">點一下繼續</div>`;
  const cols = ['#ffb3ec', '#c9a7ff', '#9fe6ff', '#b8ffd1', '#fff3a8', '#ffd84a', '#ff8fa3'];
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 190, c = $('div', `position:absolute;left:50%;top:42%;width:${5 + Math.random() * 6}px;height:${8 + Math.random() * 8}px;background:${cols[i % cols.length]};border-radius:${Math.random() < .3 ? '50%' : '2px'};opacity:0;--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r + 60 + Math.random() * 140}px;--rot:${(Math.random() - .5) * 900}deg;animation:ulBurst ${1.3 + Math.random() * .9}s cubic-bezier(.15,.7,.3,1) ${.9 + Math.random() * .15}s both`);
    el.appendChild(c);
  }
  document.body.appendChild(el);
  const born = Date.now(), close = () => { if (Date.now() - born < 1400) return; el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); };
  el.onclick = close; setTimeout(close, 9000); setTimeout(() => { el.onclick = close; }, 1400);
  try { initAudio(); [150, 130, 150].forEach((f, i) => setTimeout(() => playTone(f, 'sawtooth', 0.06, 0.06), 150 + i * 190)); setTimeout(() => playTone(900, 'square', 0.06, 0.06), 650);
    [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => playTone(f, 'sine', 0.35, 0.07), 950 + i * 95)); } catch (e) {}
  try { navigator.vibrate && navigator.vibrate([40, 60, 40, 60, 120]); } catch (e) {}
}
async function buyPass() {
  if (!PASS || PASS.cores < PASS.price) return toast('資本核心不足', '#dc3545');
  if (!confirm(`花 ${cn(PASS.price)} 資本核心解鎖本賽季的高級路線？`)) return;
  try { await save(); setPass(await api('/api/pass', { body: { action: 'buy' } })); playUnlockAnim(); } catch (e) { toast(e.message, '#dc3545'); }
}
// ================= 私服（獨立世界）=================
async function pickWorld() {
  const cur = window.MC_WORLD || '';
  const code = prompt(cur ? `目前在私服 ${cur}。輸入新的私服代碼，或留空回到公服：` : '輸入管理員給你的私服代碼：', '');
  if (code === null) return; const c = code.trim().toUpperCase();
  if (c) { try { const r = await fetch('/api/world/check?code=' + encodeURIComponent(c)).then(x => x.json()); if (!r.ok) return alert(r.error || '找不到這個私服代碼'); } catch (e) { return alert('無法連線到伺服器'); } }
  try { if (acc) await save(); } catch (e) {}
  if (c) localStorage.setItem('mc_world', c); else localStorage.removeItem('mc_world');
  location.reload();
}
function loginScreen(msg = '', mode) {
  const o = full(), last = localStorage.getItem('mc_lastname') || ''; mode = mode || 'login';
  const inp = 'padding:10px;font-size:1rem;width:260px;border:1px solid #ccc;border-radius:8px';
  o.innerHTML = `<h1>極簡資本</h1><div style="color:#dc3545;max-width:300px">${msg}</div>
  <input id="ln" placeholder="玩家名稱（1~16 字）" maxlength="16" value="${last.replace(/"/g, '')}" style="${inp}">
  <input id="lp" type="password" placeholder="密碼（4 個字元以上）" maxlength="64" style="${inp}" autocomplete="current-password">
  ${mode === 'register' ? `<input id="lp2" type="password" placeholder="再輸入一次密碼" maxlength="64" style="${inp}">` : ''}
  <button class="btn" id="go" style="padding:10px 30px;font-size:1rem">${mode === 'register' ? '註冊並進入遊戲' : '登入'}</button>
  <a href="#" id="sw" style="font-size:.9rem">${mode === 'register' ? '已有帳號？登入' : '第一次玩？註冊新帳號'}</a>
  <a href="#" id="wd" style="font-size:.85rem">🌐 ${window.MC_WORLD ? '目前：私服 ' + window.MC_WORLD + '（點此切換）' : '輸入私服代碼'}</a>
  <div style="font-size:.75rem;color:#999;max-width:280px">請記住你的密碼。忘記密碼可請管理員重設。</div>`;
  const val = id => (o.querySelector(id) || {}).value || '';
  o.querySelector('#sw').onclick = ev => { ev.preventDefault(); const n = val('#ln'); o.remove(); loginScreen('', mode === 'register' ? 'login' : 'register'); document.getElementById('ln').value = n; };
  const go = async () => {
    const name = val('#ln').trim(), pw = val('#lp');
    const again = (m) => { o.remove(); loginScreen(m, mode); document.getElementById('ln').value = name; };
    if (!name) return again('請輸入名稱'); if (mode === 'register' && pw !== val('#lp2')) return again('兩次輸入的密碼不一致');
    waitMsg('登入中…');
    try { const r = await api('/api/login', { body: { name, pw, register: mode === 'register', dev: DEV } }); acc = { name: r.name, key: r.key }; storeAcc(acc); o.remove(); needPw = !!r.needPw; start(); }
    catch (e) { unboot(); again(e.status === 0 || e.status >= 500 ? '伺服器暫時連不上，請稍後再試' : e.message); }
  };
  o.querySelector('#wd').onclick = ev => { ev.preventDefault(); pickWorld(); };
  o.querySelector('#go').onclick = go; o.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  document.body.appendChild(o); unboot();
}
let needPw = false;
function pwModal() {
  const o = full(); o.style.background = 'rgba(255,255,255,.98)';
  o.innerHTML = `<h3>${needPw ? '請設定登入密碼' : '修改密碼'}</h3><div style="font-size:.85rem;color:#666;max-width:300px">${needPw ? '設定後，即使被登出或換裝置，也能用「名稱 + 密碼」登入。' : ''}</div>
  ${needPw ? '' : '<input id="po" type="password" placeholder="舊密碼" style="padding:10px;width:240px;border:1px solid #ccc;border-radius:8px">'}
  <input id="pn" type="password" placeholder="新密碼（4 個字元以上）" style="padding:10px;width:240px;border:1px solid #ccc;border-radius:8px"><input id="pn2" type="password" placeholder="再輸入一次" style="padding:10px;width:240px;border:1px solid #ccc;border-radius:8px">
  <button class="btn" id="ok">儲存</button><button class="btn secondary" id="no">${needPw ? '稍後再說' : '取消'}</button>`;
  o.querySelector('#no').onclick = () => o.remove();
  o.querySelector('#ok').onclick = () => { const n = o.querySelector('#pn').value; if (n !== o.querySelector('#pn2').value) return toast('兩次密碼不一致', '#dc3545'); api('/api/setpw', { body: { pw: n, old: (o.querySelector('#po') || {}).value } }).then(() => { needPw = false; toast('密碼已儲存'); o.remove(); }).catch(e => toast(e.message, '#dc3545')); };
  document.body.appendChild(o);
}
function blocked(msg) { dead = true; if (es) es.close(); const o = full(); o.innerHTML = `<h2>${msg}</h2><button class="btn secondary">重新整理</button>`; o.querySelector('button').onclick = () => location.reload(); document.body.appendChild(o); unboot(); }

function apply(c) {
  if (applied.has(c.id)) return; applied.add(c.id);
  if (c.type === 'msg') { toast('💬 管理員：' + c.msg, '#17a2b8'); api('/api/ack', { body: { ids: [c.id] } }).catch(() => {}); return; }
  if (c.type === 'money') { state.balance += c.value; if (c.value > 0 && /轉給你/.test(c.msg || '')) { try { kunReceived(c.msg, c.value); } catch (e) {} } }
  else if (c.type === 'setmoney') state.balance = c.value;
  else if (c.type === 'card') { state.currentCardLevel = c.value; state.maxCardOwnedLevel = c.value; }
  else if (c.type === 'cores') state.capitalCores = Math.max(0, (state.capitalCores || 0) + c.value);
  else if (c.type === 'rebirth') state.rebirths = Math.max(0, (state.rebirths || 0) + c.value);
  else if (c.type === 'buff') c.ids.forEach(i => state.inventory[i] = (state.inventory[i] || 0) + 1);
  else if (c.type === 'reset') { Object.assign(state, { balance: 0, rebirths: 0, capitalCores: 0, bankDeposit: 0, inventory: {}, equippedBuffs: [], multiplier: 1, btnOwned: 0, btnSel: 0, currentCardLevel: 0, maxCardOwnedLevel: 0, cardStars: [], cardAwake: [], codex: [], stats: { clicks: 0 } }); companies.forEach((x, i) => { x.level = 0; x.cost = Math.floor(300 * Math.pow(1.5, i)); }); stocks.forEach(s => s.owned = 0); }
  state.balance = Math.floor(Math.max(0, state.balance)); recalcMultiplier(); refresh();
  toast(c.msg || ({ card: '💳 你的卡片已被管理員調整', money: '💰 收到管理員發放的金錢', buff: '✨ 收到 Buff 獎勵', cores: '收到資本核心', rebirth: '重生次數已調整', setmoney: '餘額已被管理員調整', reset: '進度已被管理員重置' })[c.type]);
  save().then(() => api('/api/ack', { body: { ids: [c.id] } })).catch(() => {});
}
const save = () => api('/api/save', { body: { save: getSavePackage(), rev } }).then(r => { if (r && r.rev !== undefined) rev = Math.max(rev, r.rev); return r; });
// KUN Pay 錢包使用的伺服器功能
window.mcOnline = true;
window.mcFriendsList = () => api('/api/friends').then(r => r.friends || []);
window.mcSendMoney = (id, amt) => save().catch(() => {}).then(() => api('/api/friends/send', { body: { id, amount: amt } }));
window.mcChatSend = (id, text) => api('/api/chat', { body: { to: id, text } });
window.mcPayMe = () => api('/api/pay/lookup?me=1');
window.mcPayLookup = (id) => api('/api/pay/lookup?id=' + encodeURIComponent(id));
window.mcPayTo = (id, amt) => save().catch(() => {}).then(() => api('/api/pay/send', { body: { to: id, amount: amt } }));
const resync = () => api('/api/save').then(r => { if (r.save) { applySavePackage(r.save); refresh(); } rev = r.rev || 0; toast('帳號進度已同步為伺服器最新版本', '#fd7e14'); }).catch(() => {});

function calcEvents() {
  const t = Date.now() + off; let c = 1, i = 1; const act = evs.filter(e => e.start <= t && e.end > t);
  act.forEach(e => { if (e.type === 'click' || e.type === 'all') c *= e.factor; if (e.type === 'income' || e.type === 'all') i *= e.factor; });
  window.EVENT_CLICK_MULT = c; window.EVENT_INCOME_MULT = i; return act;
}
const bar = $('div', 'position:fixed;top:0;left:0;right:0;z-index:9000;background:#6f42c1;color:#fff;font-size:.8rem;text-align:center;padding:3px;display:none');
let lastM = '';
setInterval(() => { const t = Date.now() + off, act = calcEvents(); const mk = window.EVENT_CLICK_MULT + '/' + window.EVENT_INCOME_MULT; const chg = mk !== lastM; lastM = mk; bar.style.display = act.length ? 'block' : 'none';
  bar.innerHTML = act.map(e => { const s = Math.max(0, Math.floor((e.end - t) / 1000)); return `🎉 ${e.name}${['click', 'income', 'all'].includes(e.type) ? ' x' + e.factor : ''} (${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')})`; }).join('　'); if (chg) { try { updateUI(); } catch {} } }, 1000);

// ================= 會員方案（專屬 Buff）=================
const CNU = ['', '萬', '億', '兆', '京', '垓', '秭', '穰', '溝', '澗', '正', '載', '極', '恆河沙', '阿僧祇', '那由他', '不可思議', '無量大數'];
const cn = n => { n = Number(n) || 0; let u = 0; while (n >= 1e4 && u < CNU.length - 1) { n /= 1e4; u++; } return (Math.round(n * 100) / 100) + CNU[u]; };
let SUB = { tier: 0, name: '', mult: 1, exp: 0, auto: false, plans: [] }, subOff = 0, subBox = null;
const subLeft = () => (SUB.tier && SUB.exp + 45000 - (Date.now() + subOff) > 0) ? Math.max(0, SUB.exp - (Date.now() + subOff)) : 0; // 45 秒寬限，讓伺服器有時間自動續訂
const leftTxt = () => { const s = Math.floor(subLeft() / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d} 天 ${h} 小時` : h ? `${h} 小時 ${m} 分` : `${m} 分`; };
const SUBC = ['#adb5bd', '#17a2b8', '#6f42c1', 'linear-gradient(135deg,#f39c12,#e6005c)'];
function drawBadge() {
  const host = document.getElementById('buff-slots-container'); if (!host) return;
  let b = document.getElementById('mc-badge');
  if (!b) { b = $('div', 'margin:-6px 0 12px;padding:7px 10px;border-radius:8px;font-size:.8rem;font-weight:bold;color:#fff;text-align:center;cursor:pointer'); b.id = 'mc-badge'; b.onclick = openMember; host.after(b); }
  const on = subLeft() > 0;
  b.style.background = on ? SUBC[Math.min(SUB.tier, 3)] : SUBC[0];
  b.textContent = on ? `💎 ${SUB.name} 專屬 Buff ×${cn(SUB.mult)}｜剩 ${leftTxt()}` : '💎 加入會員，獲得專屬 Buff';
}
function applySub() { window.MC_MEMBER_MULT = subLeft() > 0 ? Math.max(1, SUB.mult) : 1; try { recalcMultiplier(); updateUI(); } catch (e) {} drawBadge(); if (subBox) drawSub(); }
function setSub(d) { SUB = d; subOff = d.now - Date.now(); applySub(); }
function openMember() { if (subBox) return; const o = full(); o.style.background = 'rgba(255,255,255,.98)'; o.style.justifyContent = 'flex-start'; o.style.overflowY = 'auto'; subBox = o; document.body.appendChild(o); drawSub(); api('/api/sub').then(setSub).catch(() => {}); }
function closeMember() { if (subBox) { subBox.remove(); subBox = null; } }
function drawSub() {
  const o = subBox; if (!o) return; const on = subLeft() > 0;
  const cards = SUB.plans.map(p => {
    const cur = on && SUB.tier === p.tier, low = on && p.tier < SUB.tier, afford = state.balance >= p.price;
    const label = cur ? '目前方案' : low ? '已有更高方案' : on ? '升級' : '訂閱';
    return `<div style="width:100%;max-width:340px;border:2px solid ${cur ? '#f39c12' : '#ddd'};border-radius:12px;padding:12px;text-align:left"><div style="font-weight:bold;font-size:1.05rem">${p.name}</div><div style="font-size:.9rem;margin:4px 0">專屬 Buff：<b>×${cn(p.mult)}</b></div><div style="font-size:.9rem;color:#555">每 7 天 <b>${cn(p.price)}</b></div><button class="btn ${cur || low ? 'secondary' : 'gold'}" data-t="${p.tier}" ${cur || low ? 'disabled' : ''} style="margin-top:8px;width:100%">${label}${!cur && !low && !afford ? '（餘額不足）' : ''}</button></div>`;
  }).join('');
  o.innerHTML = `<h3>💎 會員方案</h3><div style="font-size:.85rem;color:#666">${on ? `目前：<b>${SUB.name}</b>，剩 ${leftTxt()}（${SUB.auto ? '到期自動續訂' : '到期後不續訂'}）` : '尚未加入會員'}</div>${cards}${on ? `<button class="btn secondary" id="mau">${SUB.auto ? '取消自動續訂' : '恢復自動續訂'}</button>` : ''}<div style="font-size:.75rem;color:#888;max-width:340px">每 7 天用遊戲內金錢扣款；餘額不足時到期即失效。升級會重新計算 7 天、不退差價。</div><button class="btn secondary" id="mcl">關閉</button>`;
  o.querySelector('#mcl').onclick = closeMember;
  const au = o.querySelector('#mau'); if (au) au.onclick = () => api('/api/sub', { body: { action: SUB.auto ? 'cancel' : 'resume' } }).then(setSub).catch(e => toast(e.message, '#dc3545'));
  o.querySelectorAll('button[data-t]').forEach(b => b.onclick = () => buySub(parseInt(b.dataset.t)));
}
async function buySub(tier) {
  const p = SUB.plans[tier - 1]; if (!p) return;
  if (state.balance < p.price) return toast('餘額不足', '#dc3545');
  if (!confirm(`確定花 ${cn(p.price)} 訂閱「${p.name}」？之後每 7 天自動續訂，可隨時取消。`)) return;
  try { await save(); setSub(await api('/api/sub', { body: { action: 'buy', tier } })); toast('💎 訂閱成功：' + SUB.name); } catch (e) { toast(e.message, '#dc3545'); }
}
setInterval(() => { if (SUB.tier && window.MC_MEMBER_MULT > 1 && !subLeft()) applySub(); else drawBadge(); }, 30000);

function connect() {
  es = new EventSource('/api/stream?key=' + encodeURIComponent(acc.key) + (window.MC_WORLD ? '&world=' + encodeURIComponent(window.MC_WORLD) : ''));
  es.addEventListener('hello', e => { const d = JSON.parse(e.data); off = d.now - Date.now(); evs = d.events; if (d.pts) window.MC_PTS = d.pts; if (d.debt !== undefined) window.MC_DEBT = d.debt; if (d.btn) { window.MC_BTN = d.btn; try { mcApplyBtn(); } catch (err) {} } if (d.world) { window.MC_WORLD_NAME = d.world; document.title = '極簡資本｜' + d.world; } });
  es.addEventListener('btn', e => { try { window.MC_BTN = JSON.parse(e.data); mcApplyBtn(); } catch (err) {} });
  es.addEventListener('debt', e => { window.MC_DEBT = JSON.parse(e.data).ratio; });
  es.addEventListener('pts', e => { window.MC_PTS = JSON.parse(e.data); });
  es.addEventListener('events', e => { const d = JSON.parse(e.data); off = d.now - Date.now(); evs = d.events; });
  es.addEventListener('sub', e => setSub(JSON.parse(e.data)));
  es.addEventListener('titles', e => { try { TT = JSON.parse(e.data); if (ttBox) drawTitles(); } catch (err) {} });
  es.addEventListener('pass', e => { try { setPass(JSON.parse(e.data)); } catch (err) {} });
  es.addEventListener('market', e => { const d = JSON.parse(e.data); try {
    if (d.p.length !== stocks.length) { if (!window.__catBusy) { window.__catBusy = 1; api('/api/catalog').then(c => { mcApplyCatalog(c); }).catch(() => {}).then(() => setTimeout(() => { window.__catBusy = 0; }, 3000)); } }
    stocks.forEach((s, i) => { if (d.p[i] === undefined) return; s.price = d.p[i]; if (d.h && d.h[i]) s.history = d.h[i].slice(); else { s.history.push(s.price); s.history.shift(); } });
    drawChart(); renderStocks(); } catch (err) {} });
  es.addEventListener('cmd', e => apply(JSON.parse(e.data)));
  es.addEventListener('announce', e => { const d = JSON.parse(e.data); toast('📢 ' + d.text, d.style === 'event' ? '#6f42c1' : '#17a2b8'); try { speakText(d.text); } catch {} });
  es.addEventListener('catalog', e => { try { mcApplyCatalog(JSON.parse(e.data)); } catch (err) {} });
  es.addEventListener('reload', ev => { let msg = ''; try { msg = JSON.parse(ev.data).msg || ''; } catch (err) {} api('/api/save').then(r => { rev = r.rev || 0; if (r.save) { applySavePackage(r.save); refresh(); toast(msg || '管理員已回溯你的存檔進度', '#fd7e14'); } }).catch(() => {}); });
  es.addEventListener('packet', e => { const d = JSON.parse(e.data); const t = $('div', 'position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:99997;background:#dc3545;color:#fff;padding:12px 16px;border-radius:12px;text-align:center;box-shadow:0 4px 16px rgba(0,0,0,.35)', `🧧 ${d.name}<br><small>限量 ${d.left} 份，手快有！</small><br>`);
    const b = $('button', 'margin-top:6px;padding:8px 22px;border:0;border-radius:8px;background:#ffc107;font-weight:bold;font-size:1rem', '搶紅包'); b.onclick = () => { b.disabled = true; api('/api/claim', { body: { id: d.id } }).then(() => { t.remove(); }).catch(er => { toast(er.message, '#6c757d'); t.remove(); }); }; t.appendChild(b); document.body.appendChild(t); setTimeout(() => t.remove(), 60000); });
  es.addEventListener('friends', () => loadFriends());
  es.addEventListener('dm', e => { const d = JSON.parse(e.data); if (chatWith && chatWith.id === d.from) loadChat(); else { toast(`💬 ${d.name}：${d.text.slice(0, 40)}`, '#0d6efd'); loadFriends(); } });
  es.addEventListener('kick', e => { const d = JSON.parse(e.data); if (d.wipe) { clearAcc(); wipeLocal(); } blocked(d.reason); });
  es.onerror = () => { if (dead) return; es.close(); setTimeout(() => !dead && connect(), 3000); };
}

// ================= 好友中心（伺服器版）=================
let FD = { friends: [], incoming: [], outgoing: [] }, fq = '', chatWith = null, chatBox = null;
const fm = n => { try { return formatMoney(n); } catch { return Number(n).toLocaleString(); } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const btn = (t, f, bg = '#0d6efd') => { const b = $('button', `padding:5px 9px;border:0;border-radius:7px;background:${bg};color:#fff;font-size:.8rem;cursor:pointer`, t); b.onclick = f; return b; };
async function loadFriends() { try { FD = await api('/api/friends'); drawFriends(); } catch {} }
const act = (p, body, ok) => api(p, { body }).then(() => { if (ok) toast(ok); return loadFriends(); }).catch(e => toast(e.message, '#dc3545'));
function drawFriends() {
  const root = document.getElementById('fx-list'); if (!root) return; root.innerHTML = '';
  const sec = (t) => root.appendChild($('div', 'font-weight:bold;margin:6px 0 2px;font-size:.9rem', t));
  if (FD.incoming.length) { sec(`📨 好友邀請（${FD.incoming.length}）`);
    FD.incoming.forEach(r => { const d = $('div', 'display:flex;gap:6px;align-items:center;background:#fff8e1;padding:8px;border-radius:10px;margin-bottom:4px', `<b style="flex:1">${esc(r.name)}</b>`); d.append(btn('接受', () => act('/api/friends/respond', { id: r.id, accept: true }, '已成為好友'), '#28a745'), btn('拒絕', () => act('/api/friends/respond', { id: r.id, accept: false }), '#6c757d')); root.appendChild(d); }); }
  const list = FD.friends.filter(f => (f.nick + f.name).toLowerCase().includes(fq)).sort((a, b) => b.fav - a.fav || b.online - a.online || (a.nick || a.name).localeCompare(b.nick || b.name, 'zh-Hant'));
  sec(`👥 好友（${FD.friends.filter(f => f.online).length} 在線 / ${FD.friends.length}）`);
  if (!FD.friends.length) root.appendChild($('div', 'color:#999;text-align:center;padding:16px;border:1px dashed #ddd;border-radius:10px;font-size:.88rem', '還沒有好友。輸入對方的玩家名稱送出邀請吧！'));
  list.forEach(f => {
    const c = $('div', 'background:#fff;border:1px solid #e8e8e8;border-radius:12px;padding:10px;margin-bottom:6px;display:flex;flex-direction:column;gap:6px');
    c.innerHTML = `<div style="display:flex;align-items:center;gap:6px"><span style="color:${f.online ? '#28a745' : '#bbb'};font-size:1.1rem">●</span><b style="flex:1;overflow-wrap:anywhere">${f.fav ? '⭐ ' : ''}${esc(f.nick || f.name)}${ttl(f.title)}${f.nick ? ` <small style="color:#999">(${esc(f.name)})</small>` : ''}</b><small style="color:#888">${f.online ? '在線' : '離線'}</small></div>
    <div style="font-size:.75rem;color:#777">重生 ${f.rebirths}｜最高卡片 Lv.${f.card}｜資產 $${fm(f.wealth)}｜${f.online ? '' : '最後上線 ' + new Date(f.lastSeen).toLocaleString('zh-TW') + '｜'}好友自 ${new Date(f.since).toLocaleDateString('zh-TW')}</div>`;
    const row = $('div', 'display:flex;gap:5px;flex-wrap:wrap');
    const chat = btn(`💬 聊天${f.unread ? ` (${f.unread})` : ''}`, () => openChat(f), f.unread ? '#dc3545' : '#0d6efd');
    row.append(chat, btn('💸 轉帳', () => { const v = prompt(`轉帳給 ${f.nick || f.name}（金額）：`); if (!v) return; const n = Math.floor(Number(v)); if (!(n >= 1)) return toast('金額錯誤', '#dc3545'); if (n > state.balance) return toast('你的現金不足', '#dc3545'); if (!confirm(`確定轉 $${fm(n)} 給 ${f.nick || f.name}？`)) return; xferBusy = true; save().catch(() => {}).then(() => api('/api/friends/send', { body: { id: f.id, amount: n } })).then(r => { state.balance = Math.max(0, state.balance - n); rev = r.rev; refresh(); toast(`轉帳成功：$${fm(n)} → ${f.nick || f.name}`); return save().catch(() => {}); }).catch(e => toast(e.message, '#dc3545')).finally(() => { xferBusy = false; }); }, '#28a745'),
      btn(f.fav ? '★ 取消收藏' : '☆ 收藏', () => act('/api/friends/meta', { id: f.id, fav: !f.fav }), '#fd7e14'),
      btn('✏ 暱稱', () => { const n = prompt('好友暱稱（留空=恢復原名）：', f.nick || ''); if (n !== null) act('/api/friends/meta', { id: f.id, nick: n }); }, '#6c757d'),
      btn('🗑 刪除', () => { if (confirm(`刪除好友「${f.nick || f.name}」？聊天紀錄也會一併刪除。`)) act('/api/friends/remove', { id: f.id }); }, '#dc3545'));
    c.appendChild(row); root.appendChild(c);
  });
  if (FD.outgoing.length) { sec(`⏳ 已送出的邀請（${FD.outgoing.length}）`); FD.outgoing.forEach(r => { const d = $('div', 'display:flex;gap:6px;align-items:center;padding:6px 8px;color:#666;font-size:.85rem', `<span style="flex:1">${esc(r.name)}（等待回應）</span>`); d.appendChild(btn('撤回', () => act('/api/friends/cancel', { id: r.id }), '#6c757d')); root.appendChild(d); }); }
  const cnt = document.getElementById('fx-badge'); if (cnt) cnt.textContent = FD.incoming.length ? `（${FD.incoming.length} 則新邀請）` : '';
}
function openChat(f) {
  chatWith = f; if (chatBox) chatBox.remove();
  chatBox = full(); chatBox.style.cssText += ';background:rgba(0,0,0,.45);padding:0'; const card = $('div', 'background:#fff;width:min(440px,100vw);height:min(560px,100vh);border-radius:14px;display:flex;flex-direction:column;overflow:hidden');
  card.innerHTML = `<div style="padding:10px 14px;background:#0d6efd;color:#fff;display:flex;justify-content:space-between;align-items:center"><b>💬 ${esc(f.nick || f.name)} <small>${f.online ? '● 在線' : '離線'}</small></b></div><div id="cx-msgs" style="flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:6px;background:#f4f6f9"></div>
  <div style="display:flex;gap:6px;padding:8px;border-top:1px solid #eee"><input id="cx-in" maxlength="200" placeholder="輸入訊息…" style="flex:1;padding:9px;border:1px solid #ccc;border-radius:8px"></div>`;
  const close = btn('關閉', () => { chatBox.remove(); chatBox = null; chatWith = null; loadFriends(); }, '#6c757d'); const send = btn('傳送', () => sendChat(), '#0d6efd'); card.lastElementChild.append(send, close);
  chatBox.appendChild(card); document.body.appendChild(chatBox); card.querySelector('#cx-in').onkeydown = e => { if (e.key === 'Enter') sendChat(); }; loadChat();
}
async function loadChat() { if (!chatWith) return; try { const r = await api('/api/chat?with=' + chatWith.id); const box = document.getElementById('cx-msgs'); if (!box) return;
  box.innerHTML = r.msgs.map(m => { const mine = m.f !== chatWith.id; return `<div style="align-self:${mine ? 'flex-end' : 'flex-start'};max-width:80%;background:${mine ? '#0d6efd' : '#fff'};color:${mine ? '#fff' : '#222'};padding:7px 10px;border-radius:12px;overflow-wrap:anywhere;box-shadow:0 1px 2px rgba(0,0,0,.08)">${esc(m.m)}<div style="font-size:.65rem;opacity:.6;margin-top:2px">${new Date(m.t).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}</div></div>`; }).join('') || '<div style="color:#999;text-align:center;margin-top:30px">還沒有訊息，打個招呼吧 👋</div>'; box.scrollTop = box.scrollHeight; } catch {} }
async function sendChat() { const i = document.getElementById('cx-in'); if (!i || !i.value.trim() || !chatWith) return; const t = i.value; i.value = ''; try { await api('/api/chat', { body: { to: chatWith.id, text: t } }); loadChat(); } catch (e) { toast(e.message, '#dc3545'); i.value = t; } }
function friendsInit() {
  const old = document.getElementById('friend-list-container'); if (!old) return; const box = old.closest('.list-item'); if (!box) return;
  const p2p = [...document.querySelectorAll('.list-item')].find(e => e.textContent.includes('P2P 跨裝置轉帳')); if (p2p) p2p.style.display = 'none'; // 改用伺服器轉帳，避免未驗證的 P2P 轉帳
  box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><strong>我的玩家名稱：${esc(acc.name)}</strong>${ttl(myTitle())} <span id="fx-badge" style="color:#dc3545;font-size:.8rem"></span><div style="font-size:.78rem;color:#888;margin-top:2px">把名稱告訴朋友，或輸入對方名稱送出好友邀請</div></div></div>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><input id="fx-name" class="bank-input" style="flex:2;min-width:150px;text-align:left" placeholder="輸入對方玩家名稱" maxlength="16" autocomplete="off"><button class="btn gold" id="fx-add" style="white-space:nowrap">＋ 送出好友邀請</button></div>
  <input id="fx-q" type="search" class="bank-input" style="text-align:left" placeholder="搜尋好友…"><div id="fx-list"></div>`;
  box.querySelector('#fx-add').onclick = () => { const n = box.querySelector('#fx-name'); if (!n.value.trim()) return; act('/api/friends/request', { name: n.value.trim() }, '邀請已送出').then(() => n.value = ''); };
  box.querySelector('#fx-q').oninput = e => { fq = e.target.value.trim().toLowerCase(); drawFriends(); };
  loadFriends(); setInterval(() => !dead && loadFriends(), 15000);
}

['generateQRTransfer', 'startQRScan', 'processScannedQRCode', 'quickPayFriend'].forEach(n => { window[n] = () => toast('已改為伺服器轉帳，請到好友中心使用「轉帳」', '#6c757d'); });

// ================= 賽季與排行榜 =================
let lbBoard = 'season', lbTimer = null, lbTick = null;
// 🎫 通行證專屬按鈕：放在 🏆 賽季按鈕的上面（🎁 禮物 → 🏆 賽季 → 🎫 通行證 由下往上）
function passFab() {
  const b = $('button', 'position:fixed;right:12px;bottom:144px;z-index:9001;width:44px;height:44px;border-radius:50%;border:none;background:linear-gradient(135deg,#f39c12,#e6005c);color:#fff;font-size:1.3rem;box-shadow:0 3px 10px rgba(0,0,0,.3)', '🎫');
  b.className = 'mc-fab'; b.title = '通行證'; b.onclick = openPass; document.body.appendChild(b);
}
function lbInit() {
  const b = $('button', 'position:fixed;right:12px;bottom:92px;z-index:9001;width:44px;height:44px;border-radius:50%;border:none;background:#6f42c1;color:#fff;font-size:1.3rem;box-shadow:0 3px 10px rgba(0,0,0,.3)', '🏆');
  b.className = 'mc-fab'; b.onclick = openLb; document.body.appendChild(b);
}
function openLb() {
  const o = full(); o.style.cssText += ';justify-content:flex-start;padding:0;gap:0;background:#f4f6f9;text-align:left;align-items:stretch;overflow-y:auto';
  o.innerHTML = `<div style="background:#6f42c1;color:#fff;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;z-index:2"><b style="font-size:1.1rem">🏆 排行榜</b><button id="lbx" style="background:#fff3;border:0;color:#fff;padding:6px 14px;border-radius:8px;font-size:1rem">關閉</button></div>
  <div id="lbt" style="display:flex;gap:6px;padding:10px 10px 4px;overflow-x:auto;flex-shrink:0"></div><div id="lbi" style="padding:6px 12px"></div><div id="lbl" style="padding:0 10px 90px"></div>
  <div id="lbm" style="position:sticky;bottom:0;background:#fff;border-top:1px solid #ddd;padding:10px 16px;font-weight:bold;display:none"></div>`;
  const close = () => { clearInterval(lbTimer); clearInterval(lbTick); o.remove(); }; o.querySelector('#lbx').onclick = close;
  const tabs = [['season', '🏆 賽季榜'], ['wealth', '💰 財富榜'], ['rebirths', '🔄 重生榜'], ['cores', '💎 核心榜'], ['card', '💳 卡片榜']];
  const drawTabs = () => { const t = o.querySelector('#lbt'); t.innerHTML = ''; tabs.forEach(([k, n]) => { const b = $('button', `border:0;border-radius:18px;padding:7px 14px;white-space:nowrap;font-size:.9rem;background:${k === lbBoard ? '#6f42c1' : '#fff'};color:${k === lbBoard ? '#fff' : '#555'};box-shadow:0 1px 3px rgba(0,0,0,.12)`, n); b.onclick = () => { lbBoard = k; drawTabs(); load(); }; t.appendChild(b); }); };
  let data = null; const sc = d => (n) => ['rebirths', 'card'].includes(d.metric) ? String(n) : fm(n);
  const left = e => { const s = Math.max(0, Math.floor((e - Date.now()) / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return `${d ? d + ' 天 ' : ''}${h} 小時 ${m} 分`; };
  const draw = () => {
    if (!data) return; const d = data, f = sc(d), info = o.querySelector('#lbi'), list = o.querySelector('#lbl'), me = o.querySelector('#lbm');
    let h = '';
    if (d.board === 'season') {
      if (d.season) h += `<div style="background:#fff;border-radius:12px;padding:12px;box-shadow:0 1px 4px rgba(0,0,0,.08)"><b>${esc(d.season.name)}</b><div style="font-size:.85rem;color:#555;margin-top:4px">排名依據：${esc(d.season.metricName)}<br>剩餘時間：<b id="lbc">${left(d.season.end)}</b><br>前 ${d.season.n} 名可獲得獎勵：第 1 名 ${esc(d.season.prize)}（第 2 名一半、第 3 名四分之一、其餘十分之一）</div></div>`;
      else h += `<div style="background:#fff;border-radius:12px;padding:14px;text-align:center;color:#888">目前沒有進行中的賽季，敬請期待！</div>`;
    }
    if (d.last && d.board === 'season') h += `<div style="font-size:.8rem;color:#777;margin-top:8px">上一賽季「${esc(d.last.name)}」：${d.last.top.map((x, i) => ['👑', '🥈', '🥉'][i] + esc(x.name)).join('　')}</div>`;
    if (d.hidden) h += `<div style="font-size:.8rem;color:#dc3545;margin-top:6px">你目前被管理員從排行榜隱藏</div>`;
    info.innerHTML = h;
    list.innerHTML = d.top.map(x => `<div style="display:flex;align-items:center;gap:8px;padding:10px;margin-top:6px;border-radius:10px;background:${x.me ? '#e8defb' : '#fff'};box-shadow:0 1px 3px rgba(0,0,0,.07)"><b style="width:34px;text-align:center;font-size:${x.rank <= 3 ? '1.3rem' : '1rem'}">${['🥇', '🥈', '🥉'][x.rank - 1] || x.rank}</b><span style="flex:1;overflow-wrap:anywhere">${x.crown ? x.crown + ' ' : ''}${esc(x.name)}${ttl(x.title)}${x.online ? ' <span style="color:#28a745;font-size:.7rem">●</span>' : ''}</span><b>${f(x.score)}</b></div>`).join('') || '<div style="text-align:center;color:#999;padding:30px">還沒有人上榜</div>';
    me.style.display = 'block'; me.innerHTML = d.me ? `你的排名：第 <span style="color:#6f42c1;font-size:1.2rem">${d.me.rank}</span> 名 / ${d.total} 人　${f(d.me.score)}` : '你目前未上榜' + (d.board === 'season' && d.season ? '（遊玩後會自動加入賽季排名）' : '');
  };
  const load = async () => { try { data = await api('/api/leaderboard?board=' + lbBoard); draw(); } catch (e) { toast(e.message, '#dc3545'); } };
  drawTabs(); load(); lbTimer = setInterval(load, 15000);
  lbTick = setInterval(() => { const c = o.querySelector('#lbc'); if (c && data && data.season) c.textContent = left(data.season.end); }, 30000);
  document.body.appendChild(o);
}

function menu() {
  const b = $('button', 'position:fixed;right:12px;bottom:40px;z-index:9001;width:44px;height:44px;border-radius:50%;border:none;background:#f39c12;color:#fff;font-size:1.3rem;box-shadow:0 3px 10px rgba(0,0,0,.3)', '🎁');
  b.className = 'mc-fab'; b.onclick = () => { const o = full(); o.style.background = 'rgba(255,255,255,.97)';
    o.innerHTML = `<h3>👤 ${acc.name}</h3><div style="font-size:.8rem;color:#666">登入金鑰（換裝置用，請勿外流）<br><b style="user-select:all">${acc.key}</b></div>
    <input id="cd" placeholder="輸入兌換碼" style="padding:10px;width:240px;border:1px solid #ccc;border-radius:8px"><button class="btn gold" id="rd">兌換</button>
    <button class="btn gold" id="mb">💎 會員方案</button>
    <button class="btn gold" id="tt">🏷 稱號</button>
    <button class="btn secondary" id="wsw">🌐 ${window.MC_WORLD ? '私服：' + (window.MC_WORLD_NAME || window.MC_WORLD) : '公服'}（切換）</button>
    <button class="btn secondary" id="cp">${needPw ? '設定密碼' : '修改密碼'}</button><button class="btn danger" id="lo">登出</button><button class="btn secondary" id="cl">關閉</button>`;
    o.querySelector('#cl').onclick = () => o.remove();
    o.querySelector('#mb').onclick = () => { o.remove(); openMember(); };
    o.querySelector('#tt').onclick = () => { o.remove(); openTitles(); };
    o.querySelector('#wsw').onclick = () => { o.remove(); pickWorld(); };
    o.querySelector('#cp').onclick = () => { o.remove(); pwModal(); };
    o.querySelector('#rd').onclick = () => api('/api/redeem', { body: { code: o.querySelector('#cd').value } }).then(() => { toast('兌換成功'); o.remove(); }).catch(e => toast(e.message, '#dc3545'));
    o.querySelector('#lo').onclick = () => { save().finally(() => { clearAcc(); localStorage.removeItem('minimalCapitalSave'); location.reload(); }); };
    document.body.appendChild(o); };
  document.body.append(b, bar);
}
async function start() {
  try {
    try { mcApplyCatalog(await api('/api/catalog')); } catch (e) {}
    try { TT = await api('/api/titles'); } catch (e) {}
    const r = await api('/api/save'); rev = r.rev || 0; if (r.save) { applySavePackage(r.save); refresh(); } else await save();
    unboot(); connect(); menu(); drawBadge(); friendsInit(); lbInit(); passFab(); setInterval(() => !dead && save().catch(e => { if (e.data && e.data.stale) { if (!xferBusy && e.data.rev > rev) resync(); return; } if (/封鎖|未登入/.test(e.message)) blocked(e.message); else if (/異常/.test(e.message)) api('/api/save').then(r => { rev = r.rev || 0; if (r.save) { applySavePackage(r.save); refresh(); } toast('偵測到異常數據，已還原為伺服器進度', '#dc3545'); }).catch(() => {}); }), 5000);
    window.addEventListener('pagehide', () => navigator.sendBeacon && 0);
  } catch (e) { if (/封鎖/.test(e.message)) blocked(e.message); else if (e.status === 0 || e.status >= 500 || e.status === 429) { waitMsg((e.message || '伺服器連線中') + '，自動重試中…'); await sleep(3000); boot(); } else { acc = null; clearAcc(); loginScreen(e.message || '登入已失效，請重新登入'); } }
}
async function boot() {
  if (!acc) return loginScreen();
  try { const r = await api('/api/login', { body: { name: acc.name, key: acc.key, dev: DEV } }); needPw = !!r.needPw; storeAcc(acc); await start(); if (needPw) setTimeout(() => !dead && pwModal(), 1500); }
  catch (e) {
    if (/封鎖/.test(e.message)) return blocked(e.message);
    if (e.status === 0 || e.status >= 500 || e.status === 429) { waitMsg((e.status === 503 ? e.message : '伺服器啟動中或網路不穩，自動重試中…') ); await sleep(e.status === 503 ? 10000 : 3000); return boot(); }
    if (e.status === 410 && e.data && e.data.deleted) { acc = null; clearAcc(); wipeLocal(); return loginScreen('這個帳號已被管理員刪除，本機的舊進度也已清除。'); }
    acc = null; clearAcc(); loginScreen(e.status === 404 ? e.message : '登入已失效，請輸入名稱與密碼重新登入');
  }
}
boot();
})();
