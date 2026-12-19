// Renders public/og-englobal / og-image link previews (1200x630) with Playwright:
// node scripts/og/make-og.cjs, then convert the PNGs to JPEG (quality 88).
const { chromium } = require('playwright');
const fs = require('fs');
const mark = fs.readFileSync(require('path').join(__dirname,'../../public/edugine-network.svg'),'utf8').replace('width="48" height="48"','width="50" height="50"');
const page = (o) => `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box} body{width:1200px;height:630px;font-family:Inter;overflow:hidden;
background:${o.bg};position:relative;color:#fff}
.blob{position:absolute;border-radius:50%;filter:blur(90px)}
.wrap{position:absolute;left:72px;top:64px;width:560px}
.logo{display:flex;align-items:center;gap:12px;font-weight:800;font-size:30px;letter-spacing:-.5px}
.badge{margin-top:44px;display:inline-flex;align-items:center;gap:10px;padding:8px 18px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.25);font-size:20px;font-weight:500;color:rgba(255,255,255,.9)}
.dot{width:12px;height:12px;border-radius:50%;background:#f43f5e;box-shadow:0 0 0 5px rgba(244,63,94,.3)}
h1{margin-top:22px;font-family:'Inter Display',Inter;font-weight:800;font-size:${o.size}px;line-height:1.02;letter-spacing:-2px}
p{margin-top:22px;font-size:25px;line-height:1.4;color:${o.sub}}
.shot{position:absolute;left:670px;top:${o.top}px;width:620px;border-radius:18px;box-shadow:0 30px 80px rgba(20,10,60,.55);border:2px solid rgba(255,255,255,.25);transform:rotate(-3deg)}
.url{position:absolute;left:72px;bottom:52px;font-size:20px;font-weight:600;color:rgba(255,255,255,.7)}
</style></head><body>
<div class="blob" style="width:520px;height:520px;left:-160px;top:-200px;background:${o.b1}"></div>
<div class="blob" style="width:600px;height:600px;right:-200px;bottom:-280px;background:${o.b2}"></div>
<img class="shot" src="file://${require('path').join(__dirname,'../../public')}/landing/${o.img}">
<div class="wrap"><div class="logo">${mark}${o.brand}</div>
<div class="badge"><span class="dot"></span>${o.badge}</div>
<h1>${o.h1}</h1><p>${o.p}</p></div>
<div class="url">${o.url}</div>
</body></html>`;
const variants = {
  'og-student': { bg:'linear-gradient(135deg,#7c3aed 0%,#9333ea 45%,#4338ca 100%)', b1:'rgba(232,121,249,.45)', b2:'rgba(129,140,248,.5)', sub:'#ede9fe', size:68, top:110, img:'map.webp',
    brand:'EnGlobal', badge:'Живі уроки англійської з викладачем', h1:'Англійська<br>за картою знань', p:'Бачите, що вже вмієте і що тримає вас на місці. Тест → карта → безкоштовний пробний урок.', url:'edugine.app' },
  'og-image': { bg:'linear-gradient(135deg,#0f172a 0%,#1e1b4b 50%,#4c1d95 100%)', b1:'rgba(139,92,246,.45)', b2:'rgba(99,102,241,.45)', sub:'#cbd5e1', size:60, top:120, img:'live-lesson.webp',
    brand:'Edugine', badge:'Live interactive English lessons', h1:'See what every student is doing — live', p:'25+ activities on students’ screens, a guide for every step, a map of each student’s English.', url:'edugine.app/teachers' },
};
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport:{width:1200,height:630}, deviceScaleFactor:1 });
  for (const [name,o] of Object.entries(variants)) {
    fs.writeFileSync(name+'.html', page(o));
    await pg.goto('file://'+process.cwd()+'/'+name+'.html'); await pg.waitForTimeout(400);
    await pg.screenshot({ path: name+'.png' });
  }
  await b.close();
})();
