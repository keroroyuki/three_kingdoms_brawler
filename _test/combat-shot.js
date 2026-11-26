/* ============================================================
 * 战斗手感截图：挥击弧光 / 刀气 / 敌人起手预警
 * 运行：node _test/combat-shot.js [角色 id]
 * ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const pw = require('./pw');

const FILE = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const OUT = path.resolve(__dirname, '..', '_shots');
const CHROME = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
].find(f => fs.existsSync(f));

const who = process.argv[2] || 'guanyu';

(async () => {
    const browser = await pw.chromium.launch({
        executablePath: CHROME, headless: true,
        args: ['--allow-file-access-from-files', '--mute-audio']
    });
    const page = await browser.newPage({ viewport: { width: 1320, height: 800 }, deviceScaleFactor: 1 });
    await page.goto(FILE, { waitUntil: 'load' });
    await page.waitForTimeout(800);

    const rect = await page.evaluate(() => {
        const r = document.getElementById('game').getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
    });
    const px = lx => rect.x + lx * rect.w / 960;
    const py = ly => rect.y + ly * rect.h / 540;

    await page.evaluate(id => {
        const idx = G.CHARACTERS.findIndex(c => c.id === id);
        G.Screens.selChar = idx >= 0 ? idx : 0;
        G.Screens.startRun();
        const r = G.Screens.run;
        const node = r.map.list.find(n => n.type === 'combat') || r.map.list[1];
        r.enterRoom(node, null);
        r.room.cleared = false;

        const p = r.player;
        p.x = 380; p.y = 470; p.vx = 0; p.vy = 0; p.onGround = true;

        // 清场后自己摆：一个靶子在刀口，一个重刀兵在起手
        r.room.enemies.length = 0;
        r.room.spawnEnemy('duelist', 500, 470, {});
        const brute = r.room.spawnEnemy('brute', 660, 470, {});
        brute.actionCd = 0;
        brute.state = 'windup';
        brute.stateT = 0.5;
        brute.aim = Math.PI;
    }, who);

    await page.mouse.move(px(760), py(430));
    await page.waitForTimeout(320);

    await page.mouse.down();
    for (let i = 0; i < 6; i++) {
        await page.waitForTimeout(85);
        await page.screenshot({ path: path.join(OUT, 'swing-' + who + '-' + i + '.png') });
    }
    await page.mouse.up();

    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, 'swing-' + who + '-end.png') });

    await browser.close();
    console.log('截图完成：swing-' + who + '-0..5 / -end');
})();
