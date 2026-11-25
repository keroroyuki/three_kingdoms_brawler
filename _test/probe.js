/* 局部放大诊断：导出 canvas 指定区域并放大，用于检查 HUD 细节 */
'use strict';
const fs = require('fs');
const path = require('path');
const pw = require('./pw');

const FILE = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const OUT = path.resolve(__dirname, '..', '_shots');

const CHROME = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].find(f => fs.existsSync(f));

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true, args: ['--mute-audio'] });
    const page = await browser.newPage({ viewport: { width: 1320, height: 800 }, deviceScaleFactor: 1 });
    await page.goto(FILE);
    await page.waitForTimeout(700);

    await page.evaluate(() => { G.Screens.startRun(); });
    await page.waitForTimeout(500);

    // 给玩家几个道具，让纪念品墙有内容
    await page.evaluate(() => {
        const r = G.Screens.run;
        ['qinglong', 'xuantie', 'cili', 'longqi', 'bless'].forEach(id => {
            const it = G.getItem(id);
            if (it) r.addItem(it, r.player);
        });
        r.addItem(G.BLESSINGS[0], r.player);
    });
    await page.waitForTimeout(600);

    const regions = [
        { name: 'hud-panel', x: 0, y: 0, w: 300, h: 130 },
        { name: 'hud-minimap', x: 780, y: 0, w: 180, h: 150 },
        { name: 'hud-toast', x: 700, y: 140, w: 260, h: 220 },
        { name: 'hud-skill', x: 830, y: 430, w: 130, h: 110 }
    ];

    for (const rg of regions) {
        const dataUrl = await page.evaluate((r) => {
            const src = document.getElementById('game');
            const scale = 3;
            const c = document.createElement('canvas');
            c.width = r.w * scale;
            c.height = r.h * scale;
            const g = c.getContext('2d');
            g.imageSmoothingEnabled = false;
            g.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
            return c.toDataURL('image/png');
        }, rg);

        const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
        fs.writeFileSync(path.join(OUT, rg.name + '.png'), buf);
        console.log('saved ' + rg.name);
    }

    await page.screenshot({ path: path.join(OUT, 'hud-full.png') });
    await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
