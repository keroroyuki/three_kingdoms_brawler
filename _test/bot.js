/* ============================================================
 * 简易机器人：自动朝最近的敌人移动 + 挥砍，用来做数值体检
 * 运行：node _test/bot.js [角色序号 0-3] [秒数]
 * 只输出结果，不做断言。
 * ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const pw = require('./pw');

const FILE = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const CHROME = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
].find(f => fs.existsSync(f));

const ci = Number(process.argv[2] || 0);
const seconds = Number(process.argv[3] || 15);

(async () => {
    const browser = await pw.chromium.launch({
        executablePath: CHROME, headless: true,
        args: ['--allow-file-access-from-files', '--mute-audio']
    });
    const page = await browser.newPage({ viewport: { width: 1320, height: 800 } });
    page.on('pageerror', e => console.log('ERR', e.message));
    await page.goto(FILE, { waitUntil: 'load' });
    await page.waitForTimeout(800);

    const rect = await page.evaluate(() => {
        const q = document.getElementById('game').getBoundingClientRect();
        return { x: q.x, y: q.y, w: q.width, h: q.height };
    });
    const sx = rect.w / 960, sy = rect.h / 540;

    await page.evaluate(([i, fl]) => {
        G.Screens.selChar = i;
        G.Screens.startRun();
        const r = G.Screens.run;
        if (fl > 0) r.startFloor(fl);
        // 真实跑到第 N 层时身上大概有这么多纪念品，机器人也得给上
        const nItems = Math.max(0, fl) * 2;
        for (let k = 0; k < nItems; k++) {
            r.addItem(G.ITEMS[(k * 7 + 3) % G.ITEMS.length], r.player);
        }
        if (r.player) { r.player.hp = r.player.maxHp; r.player.shield = r.player.maxShield; }
        r.enterRoom(r.map.list.find(n => n.type === 'combat'), null);
        const p = r.player;
        p.x = 200; p.y = 470;
        // 左移/右移由机器人每帧直接写输入
        window.__keys = { left: false, right: false };
    }, [ci, Number(process.argv[4] || 0)]);

    await page.mouse.move(rect.x + 700 * sx, rect.y + 440 * sy);
    await page.mouse.down();

    const t0 = Date.now();
    let lastLog = 0;
    while (Date.now() - t0 < seconds * 1000) {
        const s = await page.evaluate(() => {
            const r = G.Screens.run;
            const p = r.player;
            const list = r.room.enemies.filter(e => !e.dead);
            let best = null, bd = 1e9;
            for (const e of list) {
                const d = Math.abs(e.x - p.x);
                if (d < bd) { bd = d; best = e; }
            }
            // 朝敌人移动：贴到 40px 就停
            const dir = best ? Math.sign(best.x - p.x) : 0;
            p.vx += (dir !== 0 && bd > 44 ? dir * 60 : 0);
            G.Input.keyState = G.Input.keyState || {};
            G.Input.keys = G.Input.keys || {};
            G.Input.keys.KeyA = dir < 0 && bd > 44;
            G.Input.keys.KeyD = dir > 0 && bd > 44;
            return {
                hp: Math.round(p.hp), max: p.maxHp,
                alive: list.length, kills: r.kills,
                bx: best ? Math.round(best.x) : null,
                px: Math.round(p.x), py: Math.round(p.y)
            };
        });

        // 每 120ms 把鼠标移到敌人身上，改变瞄准方向
        if (s.bx !== null) {
            const clampX = Math.max(20, Math.min(940, s.bx));
            await page.mouse.move(rect.x + clampX * sx, rect.y + 430 * sy);
        }

        if (Date.now() - lastLog > 1500) {
            lastLog = Date.now();
            console.log(((Date.now() - t0) / 1000).toFixed(1) + 's  HP ' + s.hp + '/' + s.max +
                '  剩余 ' + s.alive + '  击杀 ' + s.kills);
        }
        await page.waitForTimeout(60);
    }

    await page.mouse.up();
    const fin = await page.evaluate(() => {
        const r = G.Screens.run;
        return {
            hp: Math.round(r.player.hp), max: r.player.maxHp,
            kills: r.kills, cleared: r.room.cleared,
            left: r.room.enemies.filter(e => !e.dead).length
        };
    });
    console.log('\n最终：HP ' + fin.hp + '/' + fin.max + '，击杀 ' + fin.kills +
        '，房间已清 ' + fin.cleared + '，剩余 ' + fin.left);

    await browser.close();
})();
