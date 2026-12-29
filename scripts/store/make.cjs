/**
 * Makes the Google Play pictures in store/play/ from screenshots of the app. Run:
 *   node scripts/store/make.cjs <folder with 1-filters.png, 2-border.png, 3-shape.png, 4-size.png, 5-collage.png>
 * The screenshots are 1080 x 1920. Needs Playwright with Chromium.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '../..');
const from = path.resolve(process.argv[2] ?? '.');
const data = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
const logo = data(path.join(root, 'assets/images/logo-mark.png'));
const base = `*{margin:0;box-sizing:border-box}body{font-family:Inter,"Helvetica Neue",Arial,sans-serif;color:#fff;background:#080C12;overflow:hidden}`;
const glow = 'background:radial-gradient(90% 60% at 50% 0%,#1c4a78 0%,rgba(8,12,18,0) 70%),radial-gradient(60% 40% at 100% 100%,rgba(88,201,122,.28),rgba(8,12,18,0) 70%),#080C12';

const SHOTS = [
  ['1-filters', 'Filters you can', 'tell apart'],
  ['2-border', 'Frames for', 'every photo'],
  ['3-shape', 'Hearts, stars', 'and more'],
  ['4-size', 'The right size', 'for every app'],
  ['5-collage', 'Collages in', 'seconds'],
];
const shot = (file, a, b) => `<style>${base}body{width:1080px;height:1920px;${glow}}h1{font-size:92px;line-height:1.08;font-weight:800;text-align:center;padding-top:84px;letter-spacing:-2px}b{color:#A3DBFF}img{position:absolute;left:135px;top:372px;width:810px;border-radius:52px;border:5px solid #35506b;box-shadow:0 30px 120px rgba(60,150,255,.35)}</style><h1>${a}<br><b>${b}</b></h1><img src="${data(path.join(from, `${file}.png`))}">`;
const banner = `<style>${base}body{width:1024px;height:500px;${glow}}.t{position:absolute;left:64px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;gap:14px}.n{display:flex;align-items:center;gap:20px;font-size:62px;font-weight:800;letter-spacing:-2px}.n img{height:70px}.n i{font-style:normal;color:#A9BDD1}p{font-size:33px;line-height:1.3;font-weight:600;color:#A3DBFF}.s{position:absolute;top:44px;width:236px;border-radius:22px;border:3px solid #35506b;box-shadow:0 20px 60px rgba(0,0,0,.6)}</style>
<div class="t"><div class="n"><img src="${logo}"><span><i>EZ</i>Morph</span></div><p>Easy Editing.<br>Extraordinary Results.</p></div>
<img class="s" style="right:262px;transform:rotate(-5deg)" src="${data(path.join(from, '2-border.png'))}"><img class="s" style="right:44px;top:70px;transform:rotate(5deg)" src="${data(path.join(from, '3-shape.png'))}">`;
const icon = `<style>${base}body{width:512px;height:512px}img{width:512px;height:512px;display:block}</style><img src="${data(path.join(root, 'assets/images/icon.png'))}">`;

(async () => {
  const out = path.join(root, 'store/play');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const draw = async (name, w, h, html) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.screenshot({ path: path.join(out, name), type: name.endsWith('.jpg') ? 'jpeg' : 'png', ...(name.endsWith('.jpg') ? { quality: 92 } : {}) });
    await page.close();
  };
  await Promise.all([
    ...SHOTS.map(([file, a, b]) => draw(`phone-${file}.jpg`, 1080, 1920, shot(file, a, b))),
    draw('feature-graphic.jpg', 1024, 500, banner),
    draw('icon-512.png', 512, 512, icon),
  ]);
  await browser.close();
})();
