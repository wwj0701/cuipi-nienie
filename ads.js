// 看广告领奖励（激励视频）
// 没配广告位之前，游戏里不出现任何广告按钮。
// · 真广告：Google 的 H5 游戏广告（AdSense 里的 Ad Placement API）。把申请到的 ca-pub-… 填到下面 adsense 里就开了。
//   注意：Google 广告在中国大陆不投放，国内玩家看不到，只有海外流量能赚钱。
// · 演示：本机预览，或者网址后面加 ?adtest=1，放一段 5 秒的「测试广告」（不是真广告、不赚钱），用来看流程。
(function(){
const CFG = {
  adsense: '',   // ← AdSense 审核通过后，把 ca-pub-xxxxxxxxxxxxxxxx 填在这里
  coins: 30,     // 看完一次给多少捏币
  daily: 10,     // 每天最多看几次（领捏币和解锁隐藏款一起算）
};
const q = new URLSearchParams(location.search);
const demo = q.has('adtest') || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
let mode = null;
if (/^ca-pub-\d{10,20}$/.test(CFG.adsense)){
  const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
  s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CFG.adsense;
  s.setAttribute('data-ad-client', CFG.adsense); s.setAttribute('data-ad-frequency-hint', '30s');
  if (demo) s.setAttribute('data-adbreak-test', 'on');
  document.head.appendChild(s);
  window.adsbygoogle = window.adsbygoogle || []; window.adBreak = window.adConfig = o => window.adsbygoogle.push(o);
  window.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
  mode = 'google';
} else if (demo) mode = 'demo';

// 一个小面板：广告准备好了 → 问一下要不要看（每次都要玩家自己点，平台规定）
function sheet(html, btns){ const w = document.createElement('div');
  w.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:24px;font:15px/1.5 -apple-system,"PingFang SC","Noto Sans SC",sans-serif';
  w.innerHTML = `<div style="background:#fff;border-radius:20px;padding:22px 20px 16px;max-width:320px;width:100%;text-align:center;color:#1d1d1f;box-shadow:0 20px 50px rgba(0,0,0,.25)">${html}<div class="adb" style="display:flex;gap:10px;margin-top:16px"></div></div>`;
  const row = w.querySelector('.adb');
  for (const [t, fn, main] of btns){ const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
    b.style.cssText = `flex:1;border:0;border-radius:999px;padding:11px 0;font:inherit;font-weight:700;cursor:pointer;${main ? 'background:#ff3b5c;color:#fff' : 'background:#f1f1f4;color:#1d1d1f'}`;
    b.addEventListener('click', () => { w.remove(); fn && fn(); }); row.appendChild(b); }
  document.body.appendChild(w); return w; }

// 演示广告：5 秒倒计时，看完才给奖励；中途关掉就没有
function demoAd(done){ const w = document.createElement('div'); let t = 5, iv = 0;
  w.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#111;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font:15px/1.5 -apple-system,"PingFang SC","Noto Sans SC",sans-serif;text-align:center;padding:24px';
  w.innerHTML = '<div style="position:absolute;top:14px;left:14px;font-size:12px;background:#ffcc00;color:#111;border-radius:6px;padding:2px 8px;font-weight:700">测试广告 · 不是真广告</div>'
    + '<button type="button" class="ax" style="position:absolute;top:12px;right:12px;border:0;border-radius:999px;background:rgba(255,255,255,.15);color:#fff;padding:6px 12px;font:inherit;cursor:pointer">跳过</button>'
    + '<div style="font-size:44px">📺</div><div style="font-size:18px;font-weight:700">这里会播一段真广告</div><div style="opacity:.7">接好广告平台以后，这里就是 15–30 秒的视频广告</div>'
    + '<div class="ac" style="font-size:28px;font-weight:800;font-variant-numeric:tabular-nums">5</div>';
  const cnt = w.querySelector('.ac'), x = w.querySelector('.ax');
  const end = ok => { clearInterval(iv); w.remove(); done(ok); };
  x.addEventListener('click', () => end(t <= 0));
  iv = setInterval(() => { t--; cnt.textContent = t > 0 ? t : '看完了 ✓'; if (t <= 0){ x.textContent = '领奖励'; x.style.background = '#ff3b5c'; } }, 1000);
  document.body.appendChild(w); }

// show(奖励说明, 回调(ok, 提示))
function show(what, cb){ let fin = false; const done = (ok, msg) => { if (fin) return; fin = true; cb(ok, msg); };
  const ask = go => sheet(`<div style="font-size:34px">🎬</div><b style="font-size:17px">看一段广告，${what}</b><p style="margin:6px 0 0;color:#6e6e73;font-size:13px">要看完才有奖励，中途关掉就没有</p>`,
    [['不看了', () => done(false, '')], ['看广告', go, 1]]);
  if (mode === 'demo'){ ask(() => demoAd(ok => done(ok, ok ? '' : '没看完，这次没有奖励'))); return; }
  if (mode !== 'google'){ done(false, '广告还没开通'); return; }
  let offered = false;
  window.adBreak({ type: 'reward', name: 'reward-' + Date.now(),
    beforeAd(){ const S = window.CP && window.CP.Snd; if (S){ S.wasOn = S.on; S.on = false; } },
    afterAd(){ const S = window.CP && window.CP.Snd; if (S && S.wasOn !== undefined){ S.on = S.wasOn; delete S.wasOn; } },
    beforeReward(showAdFn){ offered = true; ask(() => showAdFn()); },
    adDismissed(){ done(false, '没看完，这次没有奖励'); },
    adViewed(){ done(true, ''); },
    adBreakDone(){ if (!offered) done(false, '现在没有可看的广告，过一会儿再试'); } }); }

window.CPAds = { on: !!mode, demo: mode === 'demo', coins: CFG.coins, daily: CFG.daily, show };
})();
