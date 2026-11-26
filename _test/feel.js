/* ============================================================
 * 手感回归：近战兵必须能走到玩家面前并造成伤害；
 * 玩家持续挥击必须能在合理时间内清掉一只近战兵。
 * 运行：node _test/feel.js
 * ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const pw = require('./pw');

const FILE = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const CHROME = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].find(f => fs.existsSync(f));

let pass = 0, fail = 0;
function ok(c, n, e) {
    if (c) { pass++; console.log('  \u2713 ' + n); }
    else { fail++; console.log('  \u2717 ' + n + (e !== undefined ? '   \u2192 ' + e : '')); }
}

(async () => {
    const browser = await pw.chromium.launch({
        executablePath: CHROME, headless: true,
        args: ['--allow-file-access-from-files', '--mute-audio']
    });
    const page = await browser.newPage({ viewport: { width: 1320, height: 800 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(FILE, { waitUntil: 'load' });
    await page.waitForTimeout(800);

    const rect = await page.evaluate(() => {
        const q = document.getElementById('game').getBoundingClientRect();
        return { x: q.x, y: q.y, w: q.width, h: q.height };
    });
    const px = lx => rect.x + lx * rect.w / 960;
    const py = ly => rect.y + ly * rect.h / 540;

    for (let ci = 0; ci < 4; ci++) {
        const setup = await page.evaluate(i => {
            G.Screens.selChar = i;
            G.Screens.startRun();
            const r = G.Screens.run;
            r.enterRoom(r.map.list.find(n => n.type === 'combat'), null);
            r.room.enemies.length = 0;
            const p = r.player;
            p.x = 480; p.y = 470; p.vx = 0; p.vy = 0;
            p.hp = p.maxHp;
            // 站在 260px 外的一只近战兵
            window.__target = r.room.spawnEnemy('duelist', 740, 470, { hpScale: 1 });
            window.__target.actionCd = 0.2;
            return { char: p.char.id, hp: p.hp, ex: Math.round(window.__target.x) };
        }, ci);

        // 3 秒不做任何操作，看它会不会走过来打人
        await page.waitForTimeout(3000);
        const after = await page.evaluate(() => {
            const r = G.Screens.run;
            const e = window.__target;
            return {
                ex: Math.round(e.x),
                dist: Math.round(Math.abs(e.x - r.player.x)),
                hp: r.player.hp,
                state: e.state
            };
        });

        console.log('\n[' + setup.char + '] 近战兵 3 秒内从 x=' + setup.ex + ' 走到 x=' + after.ex);
        ok(after.dist < 110, setup.char + '：近战兵能贴到玩家面前', '距离 ' + after.dist);
        ok(after.hp < setup.hp, setup.char + '：站桩会被近战兵打中',
            setup.hp + ' → ' + after.hp);

        // 复活靶子，自动挥击 4 秒，看能不能打死
        const killed = await page.evaluate(() => {
            const r = G.Screens.run;
            const p = r.player;
            p.hp = p.maxHp; p.x = 480; p.y = 470;
            const e = window.__target;
            e.hp = e.maxHp; e.dead = false;
            e.x = p.x + 50; e.y = 470;
            window.__hp0 = e.hp;
            window.__dead = false;
            return e.hp;
        });
        await page.mouse.move(px(700), py(430));
        await page.mouse.down();
        await page.waitForTimeout(4000);
        await page.mouse.up();
        const res = await page.evaluate(() => ({
            dead: window.__target.dead,
            hp: Math.round(window.__target.hp),
            hp0: window.__hp0
        }));
        const names = ['刘备', '关羽', '张飞', '赵云'];
        ok(res.dead || res.hp < res.hp0 * 0.4,
            names[ci] + '：4 秒近战能打掉一只刀锋兵',
            res.hp0 + ' → ' + res.hp + (res.dead ? '（已击杀）' : ''));
    }

    ok(errors.length === 0, '无运行时报错', errors.join(' | '));
    console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
    await browser.close();
    process.exit(fail ? 1 : 0);
})();
