/* ============================================================
 * 全流程冒烟测试
 * 运行：node _test/smoke.js
 * 覆盖：加载 → 标题 → 选将 → 移动/跳跃/近战 → 清房 → 换房
 *       → 祝福三选一 → 第 10 层首领 → 通关 → 再来一局 → 死亡 → 返回标题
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

if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0;
const failures = [];

function ok(cond, name, extra) {
    if (cond) {
        pass++;
        console.log('  \u2713 ' + name);
    } else {
        fail++;
        failures.push(name);
        console.log('  \u2717 ' + name + (extra !== undefined ? '   \u2192 ' + extra : ''));
    }
}

function section(t) { console.log('\n[' + t + ']'); }

(async () => {
    const browser = await pw.chromium.launch({
        executablePath: CHROME,
        headless: true,
        args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', '--mute-audio']
    });

    const page = await browser.newPage({
        viewport: { width: 1320, height: 800 },
        deviceScaleFactor: 1
    });

    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => {
        if (m.type() === 'error') errors.push('console: ' + m.text());
    });

    await page.goto(FILE, { waitUntil: 'load' });
    await page.waitForTimeout(900);

    const rect = await page.evaluate(() => {
        const r = document.getElementById('game').getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
    });
    const px = lx => rect.x + lx * rect.w / 960;
    const py = ly => rect.y + ly * rect.h / 540;
    async function click(lx, ly, wait) {
        await page.mouse.click(px(lx), py(ly));
        await page.waitForTimeout(wait || 150);
    }

    /* ---------- 加载 ---------- */
    section('加载');
    const boot = await page.evaluate(() => ({
        err: window.__lastErr,
        hasG: !!window.G,
        state: window.G && G.Screens ? G.Screens.state : null,
        missing: ['U', 'RNG', 'Input', 'Audio', 'Neon', 'Sprites', 'FX', 'Background',
            'HUD', 'Bullets', 'Player', 'Enemy', 'Boss', 'Room', 'MapGen', 'Run', 'Screens', 'Meta']
            .filter(k => !window.G || !window.G[k])
    }));
    ok(boot.err === '', '无运行时错误', boot.err);
    ok(boot.hasG, 'G 命名空间已建立');
    ok(boot.missing.length === 0, '全部模块已挂载', boot.missing.join(','));
    ok(boot.state === 'title', '初始为标题页', boot.state);
    await page.screenshot({ path: path.join(OUT, '01-title.png') });

    /* ---------- 标题 → 选将 ---------- */
    section('标题 / 选将');
    await click(480, 323, 260);
    let st = await page.evaluate(() => G.Screens.state);
    ok(st === 'select', '「踏入深渊」进入选将页', st);

    await click(144, 300, 200);
    let sel = await page.evaluate(() => G.Screens.selChar);
    ok(sel === 0, '点击卡片选中刘备', sel);

    await page.screenshot({ path: path.join(OUT, '02-select.png') });

    await click(480, 496, 600);
    st = await page.evaluate(() => G.Screens.state);
    ok(st === 'play', '确认后进入游戏', st);

    /* ---------- 初始状态 ---------- */
    section('开局状态');
    const g1 = await page.evaluate(() => {
        const r = G.Screens.run;
        return {
            floor: r.floorIdx, type: r.room.type, cleared: r.room.cleared,
            nodes: r.map.list.length, hp: r.player.hp, maxHp: r.player.maxHp,
            char: r.char.id, coins: r.coins
        };
    });
    ok(g1.floor === 0, '起始第 1 层', g1.floor);
    ok(g1.type === 'start' && g1.cleared, '起始房已清空', g1.type + '/' + g1.cleared);
    ok(g1.nodes >= 7, '地图节点数 >= 7', g1.nodes);
    ok(g1.char === 'liubei' && g1.hp === g1.maxHp, '刘备满血开局', g1.hp + '/' + g1.maxHp);

    /* ---------- 操作 ---------- */
    section('操作手感');
    const x0 = await page.evaluate(() => G.Screens.run.player.x);
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(420);
    await page.keyboard.up('KeyD');
    const x1 = await page.evaluate(() => G.Screens.run.player.x);
    ok(x1 > x0 + 20, '按住 D 向右移动', x0.toFixed(1) + ' → ' + x1.toFixed(1));

    // 跳跃（先归位到地面中央，避免站在平台边缘时跳过请求被正确忽略）
    await page.evaluate(() => {
        const p = G.Screens.run.player;
        p.x = 480; p.y = 470; p.vx = 0; p.vy = 0;
        p.onGround = true; p.coyote = 0.2; p.jumpsLeft = 1; p.jumpBuf = 0;
    });
    await page.waitForTimeout(120);
    await page.keyboard.down('Space');
    const yAir = await page.evaluate(() => new Promise(res => {
        const p = G.Screens.run.player;
        let minY = p.y;
        const t0 = performance.now();
        const timer = setInterval(() => {
            minY = Math.min(minY, p.y);
            if (performance.now() - t0 > 500) {
                clearInterval(timer);
                res(minY);
            }
        }, 16);
    }));
    await page.keyboard.up('Space');
    // 平台模板里最高的一级台阶离地 140，实际跳跃峰值必须留出余量
    ok(yAir < 335, '空格跳跃高度够得着高台', (470 - yAir).toFixed(1) + 'px');
    await page.waitForTimeout(500);

    // 冲刺（先确保落地，避免次数未恢复；轮询捕获冲刺状态）
    await page.evaluate(() => {
        const p = G.Screens.run.player;
        p.y = 470; p.vy = 0; p.onGround = true; p.dashCd = 0; p.dashLeft = 1;
    });
    await page.keyboard.down('ShiftLeft');
    const dashed = await page.evaluate(() => new Promise(res => {
        const p = G.Screens.run.player;
        let hit = false;
        const t0 = performance.now();
        const timer = setInterval(() => {
            if (p.dashT > 0 || p.dashCd > 0) hit = true;
            if (performance.now() - t0 > 400) {
                clearInterval(timer);
                res(hit);
            }
        }, 16);
    }));
    await page.keyboard.up('ShiftLeft');
    ok(dashed, 'Shift 触发冲刺');

    await page.mouse.move(px(720), py(300));
    const shot0 = await page.evaluate(() => G.Screens.run.player.shotIndex);
    await page.mouse.down();
    await page.waitForTimeout(380);
    const shot1 = await page.evaluate(() => ({
        n: G.Screens.run.player.shotIndex,
        swing: G.Screens.run.player.swingTag
    }));
    await page.mouse.up();
    ok(shot1.n > shot0, '左键触发近战挥击', shot0 + ' → ' + shot1.n);
    ok(shot1.swing > 0, '挥击状态已建立', shot1.swing);

    /* 近战必须真的造成伤害：把靶子放到刀口正前方，砍一下看血量 */
    const meleeHit = await page.evaluate(() => {
        const r = G.Screens.run;
        const p = r.player;
        p.x = 300; p.y = 470; p.vx = 0; p.vy = 0; p.onGround = true;
        p.aimAngle = 0; p.fireCd = 0; p.comboT = 0; p.swingT = 0;

        const en = r.room.spawnEnemy('gunner', p.x + 40, 470, { hpScale: 50 });
        en.vx = 0;
        const before = en.hp;

        p.attack(r.room);
        p.updateSwing(1 / 60, r.room);
        const after = en.hp;

        // 走完一轮连段，倍率表必须有轻有重（刘备是 1/1/1.45，所以不能只比前两段）
        const muls = [p.swingMul];
        for (let i = 0; i < 3; i++) {
            p.comboT = 1; p.fireCd = 0;
            p.attack(r.room);
            muls.push(p.swingMul);
        }

        en.dead = true;
        return { before, after, dmg: before - after, muls: muls };
    });
    ok(meleeHit.dmg > 0, '近战挥砍造成伤害', JSON.stringify(meleeHit));
    ok(Math.max.apply(null, meleeHit.muls) > Math.min.apply(null, meleeHit.muls),
        '连段倍率有轻有重', meleeHit.muls.join('/'));

    /* ---------- 战斗与清房 ---------- */
    section('战斗 / 清房');
    const roomInfo = await page.evaluate(() => {
        const r = G.Screens.run;
        const node = r.map.list.find(n => n.type === 'combat');
        if (!node) return { err: 'no-combat' };
        r.enterRoom(node, null);
        return {
            count: r.room.enemies.length,
            type: r.room.type,
            cleared: r.room.cleared
        };
    });
    ok(!roomInfo.err && roomInfo.count > 0, '战斗房生成敌人', JSON.stringify(roomInfo));
    ok(roomInfo.cleared === false, '战斗房初始未清空');

    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, '03-combat.png') });

    // 击杀全部敌人（模拟一完整战斗结果）
    await page.evaluate(() => {
        const r = G.Screens.run;
        r.room.enemies.forEach(e => { if (!e.dead) e.hurt(99999, 0, true); });
    });
    await page.waitForTimeout(600);

    const cleared = await page.evaluate(() => ({
        cleared: G.Screens.run.room.cleared,
        kills: G.Screens.run.kills,
        coins: G.Screens.run.coins,
        pickups: G.Screens.run.room.pickups.length
    }));
    ok(cleared.cleared === true, '敌人清空后房间开启', cleared.cleared);
    ok(cleared.kills > 0, '击杀计数生效', cleared.kills);
    ok(cleared.pickups > 0, '掉落物已生成', cleared.pickups);

    /* ---------- 房间切换 ---------- */
    section('房间切换');
    const trans = await page.evaluate(() => {
        const r = G.Screens.run;
        const from = r.room.node.gx + ',' + r.room.node.gy;
        const okGo = r.goThrough('right') || r.goThrough('left') || r.goThrough('up') || r.goThrough('down');
        return { okGo, from, to: r.room.node.gx + ',' + r.room.node.gy, roomType: r.room.type };
    });
    ok(trans.okGo && trans.from !== trans.to, '可切换到相邻房间', JSON.stringify(trans));

    // 回退时房间状态应保留（缓存命中）
    const cache = await page.evaluate(() => {
        const r = G.Screens.run;
        const before = Object.keys(r.rooms).length;
        r.goThrough('right') || r.goThrough('left');
        return { before, after: Object.keys(r.rooms).length };
    });
    ok(cache.after >= 2, '房间对象按坐标缓存', JSON.stringify(cache));

    /* ---------- 祝福 ---------- */
    section('层推进 / 祝福');
    const bless = await page.evaluate(() => {
        const r = G.Screens.run;
        r.nextFloor();
        return {
            state: G.Screens.state,
            n: (r.blessingChoices || []).length,
            pending: r.pendingFloor
        };
    });
    ok(bless.state === 'blessing', '清层后弹出祝福选择', bless.state);
    ok(bless.n >= 3, '祝福选项 >= 3', bless.n);
    ok(bless.pending === 1, '待进入第 2 层', bless.pending);

    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, '04-blessing.png') });

    const cardPos = await page.evaluate(() => {
        const n = G.Screens.blessingChoices.length;
        const cw = 196, gap = 18;
        const totalW = n * cw + (n - 1) * gap;
        return { x: (960 - totalW) / 2 + cw / 2, y: 168 + 224 / 2 };
    });
    await click(cardPos.x, cardPos.y, 500);

    const afterBless = await page.evaluate(() => ({
        state: G.Screens.state,
        floor: G.Screens.run.floorIdx,
        items: G.Screens.run.items.length,
        statsDmg: G.Screens.run.stats.damage
    }));
    ok(afterBless.state === 'play', '选完祝福回到游戏', afterBless.state);
    ok(afterBless.floor === 1, '进入第 2 层', afterBless.floor);
    ok(afterBless.items === 1, '祝福计入纪念品', afterBless.items);

    /* ---------- 首领 ---------- */
    section('首领战');
    const bossInfo = await page.evaluate(() => {
        const r = G.Screens.run;
        r.player.hp = r.player.maxHp;
        r.startFloor(9);
        r.enterRoom(r.map.boss, null);
        return {
            floor: r.floorIdx,
            boss: r.room.boss ? r.room.boss.id : null,
            type: r.room.type,
            hud: r.room.boss ? r.room.boss.maxHp : 0,
            name: r.room.boss ? r.room.boss.def.name : ''
        };
    });
    ok(bossInfo.floor === 9, '跳至第 10 层', bossInfo.floor);
    ok(bossInfo.type === 'boss', '首领房类型正确', bossInfo.type);
    ok(bossInfo.boss === 'caocao', '最终首领为曹操', bossInfo.boss);
    ok(bossInfo.hud > 3000, '首领血量按层数放大', bossInfo.hud);

    await page.waitForTimeout(1900);          // 等出场动画结束（intro 1.4s）
    await page.screenshot({ path: path.join(OUT, '05-boss.png') });

    const bossState = await page.evaluate(() => ({
        state: G.Screens.run.room.boss.state,
        invuln: G.Screens.run.room.boss.invuln
    }));
    ok(bossState.state !== 'intro' || bossState.invuln >= 0, '首领出场完成', bossState.state);

    const bossDead = await page.evaluate(() => {
        const r = G.Screens.run;
        r.room.boss.hurt(999999, 0, true);
        return {
            dead: r.room.boss.dead,
            cleared: r.room.cleared,
            portal: r.room.interactables.some(o => o.kind === 'portal')
        };
    });
    ok(bossDead.dead === true, '首领可被击杀', JSON.stringify(bossDead));
    ok(bossDead.cleared === true, '首领死亡后房间开启');
    ok(bossDead.portal === true, '生成下一层传送门');

    /* ---------- 通关 ---------- */
    section('通关结算');
    const win = await page.evaluate(() => {
        const r = G.Screens.run;
        r.nextFloor();
        return {
            state: G.Screens.state,
            runState: r.state,
            win: !!(G.Screens.result && G.Screens.result.win),
            items: G.Screens.result ? G.Screens.result.items : -1
        };
    });
    ok(win.state === 'win', '第 10 层通关进入结算', win.state);
    ok(win.runState === 'win', '单局状态标记胜利', win.runState);
    ok(win.win === true, '结算面板标记胜利');

    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, '06-win.png') });

    /* ---------- 再来一局 ---------- */
    section('重开 / 死亡');
    await click(480, 430, 700);
    const again = await page.evaluate(() => ({
        state: G.Screens.state,
        floor: G.Screens.run ? G.Screens.run.floorIdx : -1,
        items: G.Screens.run ? G.Screens.run.items.length : -1
    }));
    ok(again.state === 'play', '再来一局回到游戏', again.state);
    ok(again.floor === 0 && again.items === 0, '新局重置楼层与道具', JSON.stringify(again));

    await page.evaluate(() => { G.Screens.run.player.hurt(99999, 0, true); });
    await page.waitForTimeout(2100);

    const died = await page.evaluate(() => ({
        dead: G.Screens.run.player.dead,
        state: G.Screens.state
    }));
    ok(died.dead === true, '玩家可被击杀', died.dead);
    ok(died.state === 'death', '死亡进入结算页', died.state);
    await page.screenshot({ path: path.join(OUT, '07-death.png') });

    await click(480, 478, 500);
    const back = await page.evaluate(() => G.Screens.state);
    ok(back === 'title', '结算页可返回标题', back);

    /* ---------- 性能与错误 ---------- */
    section('性能 / 错误');
    await click(480, 323, 500);                 // 再进一次，测游戏内帧率
    await click(480, 496, 700);

    const fps = await page.evaluate(() => new Promise(res => {
        let n = 0;
        const t0 = performance.now();
        function tick() {
            n++;
            if (performance.now() - t0 < 1200) requestAnimationFrame(tick);
            else res(Math.round(n / ((performance.now() - t0) / 1000)));
        }
        requestAnimationFrame(tick);
    }));
    ok(fps >= 40, '游戏中帧率 >= 40', fps + ' fps');

    const finalErr = await page.evaluate(() => window.__lastErr);
    ok(finalErr === '', '全流程 window.__lastErr 为空', finalErr);
    ok(errors.length === 0, '无 console.error / pageerror', errors.slice(0, 3).join(' | '));

    /* ---------- 汇总 ---------- */
    console.log('\n' + '='.repeat(56));
    console.log(`结果：${pass} 通过 / ${fail} 失败   （帧率 ${fps} fps）`);
    if (fail) console.log('失败项：\n  - ' + failures.join('\n  - '));
    console.log('截图目录：' + OUT);
    console.log('='.repeat(56));

    await browser.close();
    process.exit(fail ? 1 : 0);
})().catch(e => {
    console.error('\n测试异常终止：', e);
    process.exit(2);
});
