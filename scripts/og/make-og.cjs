// Renders public/og-englobal.jpg, the site's link preview (1200x630), in the
// EnGlobal design (light grey page, logo blue, ink text; owner, 2027-01-02):
//   node scripts/og/make-og.cjs   (writes og-englobal.png here)
//   then convert to JPEG quality 88 → public/og-englobal.jpg.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const pub = path.join(__dirname, '../../public');
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;font-family:Inter,'Geist',sans-serif;overflow:hidden;background:#F3F5F7;position:relative;color:#3E454A}
.glow{position:absolute;border-radius:50%;filter:blur(100px)}
.wrap{position:absolute;left:72px;top:66px;width:560px}
.logo{height:46px}
.badge{margin-top:40px;display:inline-flex;align-items:center;gap:10px;padding:8px 18px;border-radius:999px;background:#fff;border:1px solid #dfe5ea;font-size:20px;font-weight:500;color:#3E454A;box-shadow:0 2px 8px rgba(62,69,74,.06)}
.dot{width:11px;height:11px;border-radius:50%;background:#00A8D0;box-shadow:0 0 0 5px rgba(0,168,208,.18)}
h1{margin-top:24px;font-weight:700;font-size:66px;line-height:1.04;letter-spacing:-1px;color:#2c3236}
h1 b{color:#0089AD;font-weight:700}
p{margin-top:22px;font-size:24px;line-height:1.42;color:#5b646b}
.shot{position:absolute;left:672px;top:104px;width:620px;border-radius:18px;box-shadow:0 30px 70px rgba(30,45,60,.28);border:6px solid #fff;transform:rotate(-3deg)}
.bar{position:absolute;left:0;right:0;bottom:0;height:10px;background:linear-gradient(90deg,#00A8D0,#0089AD)}
.url{position:absolute;left:72px;bottom:50px;font-size:20px;font-weight:600;color:#0089AD}
</style></head><body>
<div class="glow" style="width:560px;height:560px;right:-120px;top:-180px;background:rgba(0,168,208,.22)"></div>
<div class="glow" style="width:420px;height:420px;left:-180px;bottom:-220px;background:rgba(0,168,208,.12)"></div>
<img class="shot" src="file://${pub}/landing/map.webp">
<div class="wrap"><img class="logo" src="file://${pub}/englobal-wordmark.png">
<div class="badge"><span class="dot"></span>Живі уроки англійської з викладачем</div>
<h1>Англійська<br><b>за картою знань</b></h1>
<p>Бачите, що вже вмієте і що тримає вас на місці. Тест → карта → безкоштовний пробний урок.</p></div>
<div class="url">englobal.com.ua</div>
<div class="bar"></div>
</body></html>`;
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  fs.writeFileSync('og-englobal.html', html);
  await pg.goto('file://' + process.cwd() + '/og-englobal.html');
  await pg.waitForTimeout(500);
  await pg.screenshot({ path: 'og-englobal.png' });
  await b.close();
})();
