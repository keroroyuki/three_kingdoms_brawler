/* ============================================================
 * 发布包验收：把一个"外面拿到的"游戏目录跑一遍
 * 运行：node _test/verify-pack.js "D:/tmp/packcheck_01/赛博三国肉鸽 v0.1"
 * 和 smoke.js 的区别：smoke 测开发目录，这个测解压后的成品，
 * 用来抓"打包时漏了文件"这类只在发布包里才暴露的问题。
 * ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const pw = require('./pw');

const DIR = process.argv[2];
if (!DIR) {
    console.error('用法：node _test/verify-pack.js <解压后的游戏目录>');
    process.exit(2);
}
const ENTRY = path.join(path.resolve(DIR), 'index.html');
if (!fs.existsSync(ENTRY)) {
    console.error('找不到 ' + ENTRY);
    process.exit(2);
}

const CHROME = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
].find(f => fs.existsSync(f));

let pass = 0, fail = 0;
const ok = (cond, name, extra) => {
    if (cond) { pass++; console.log('  \u2713 ' + name); }
    else { fail++; console.log('  \u2717 ' + name + (extra !== undefined ? '   \u2192 ' + extra : '')); }
};

(async () => {
    const browser = await pw.chromium.launch({
        executablePath: CHROME,
        headless: true,
        args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', '--mute-audio']
    });
    const page = await browser.newPage({ viewport: { width: 1024, height: 700 } });

    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
    const missing = [];
    page.on('requestfailed', r => missing.push(r.url()));

    console.log('入口：' + ENTRY);
    await page.goto('file:///' + ENTRY.replace(/\\/g, '/'), { waitUntil: 'load' });
    await page.waitForTimeout(1200);

    console.log('\n[加载]');
    const loaded = await page.evaluate(() => ({
        err: window.__lastErr,
        hasG: typeof window.G === 'object',
        hasScreens: !!(window.G && window.G.Screens),
        state: window.G && window.G.Screens && window.G.Screens.state
    }));
    ok(loaded.hasG, 'G 命名空间已建立');
    ok(loaded.hasScreens, '界面状态机已加载');
    ok(loaded.state === 'title', '停在标题页', loaded.state);
    ok(loaded.err === '', 'window.__lastErr 为空', loaded.err);
    ok(missing.length === 0, '无资源加载失败', missing.slice(0, 3).join(' | '));

    /* 所有 script 标签都必须真的被解析到，漏一个就会在这里现形 */
    console.log('\n[文件完整性]');
    const scripts = await page.evaluate(() =>
        Array.prototype.map.call(document.scripts, s => s.getAttribute('src')).filter(Boolean)
    );
    ok(scripts.length === 23, '23 个脚本标签全部就位', scripts.length);
    ok(missing.length === 0, '所有 js / css 均成功取到', missing.slice(0, 3).join(' | '));

    /* 真进一局，确认不是只画了个标题 */
    console.log('\n[实际游玩]');
    const rect = await page.evaluate(() => {
        const r = document.getElementById('game').getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
    });
    const click = async (lx, ly, wait) => {
        await page.mouse.click(rect.x + lx * rect.w / 960, rect.y + ly * rect.h / 540);
        await page.waitForTimeout(wait || 200);
    };

    await click(480, 323, 400);                  // 标题「踏入深渊」
    ok(await page.evaluate(() => G.Screens.state) === 'select', '进入选将页');

    await click(144, 300, 200);                  // 选刘备
    await click(480, 496, 800);                  // 确认开局
    const run = await page.evaluate(() => {
        const r = G.Screens.run;
        return {
            state: G.Screens.state,
            hasPlayer: !!r.player,
            hp: r.player && r.player.hp,
            roomType: r.room && r.room.type,
            enemies: r.room ? r.room.enemies.length : -1,
            nodes: r.map ? r.map.list.length : 0,
            char: r.char && r.char.id
        };
    });
    ok(run.state === 'play', '进入游戏', run.state);
    ok(run.hasPlayer, '玩家已创建');
    ok(run.char === 'liubei', '选中武将生效', run.char);
    ok(run.hp > 0, '玩家血量正常', run.hp);
    /* 起始房是安全屋，本来就已清空、没有敌人；结构完整即可 */
    ok(run.roomType === 'start' && run.enemies === 0, '起始房按设计空置',
        run.roomType + '/' + run.enemies);
    ok(run.nodes >= 7, '地图已生成', run.nodes + ' 个房间');

    /* 挥一刀，确认近战系统在发布包里也是好的 */
    await page.mouse.move(rect.x + 720 * rect.w / 960, rect.y + 300 * rect.h / 540);
    const shot0 = await page.evaluate(() => G.Screens.run.player.shotIndex);
    await page.mouse.down();
    await page.waitForTimeout(400);
    const shot1 = await page.evaluate(() => G.Screens.run.player.shotIndex);
    await page.mouse.up();
    ok(shot1 > shot0, '左键能挥砍（近战）', shot0 + ' → ' + shot1);

    /* 帧率 */
    await page.waitForTimeout(600);
    const fps = await page.evaluate(() => new Promise(res => {
        let n = 0; const t0 = performance.now();
        (function tick() {
            n++;
            if (performance.now() - t0 < 1000) requestAnimationFrame(tick);
            else res(Math.round(n * 1000 / (performance.now() - t0)));
        })();
    }));
    ok(fps >= 40, '帧率 >= 40', fps + ' fps');

    const finalErr = await page.evaluate(() => window.__lastErr);
    ok(finalErr === '', '全程无未捕获异常', finalErr);
    ok(errors.length === 0, '无 console.error', errors.slice(0, 2).join(' | '));

    await page.screenshot({ path: path.resolve(__dirname, '..', '_shots', 'pack-verify.png') });

    await browser.close();
    console.log('\n' + '='.repeat(52));
    console.log('发布包验收：' + pass + ' 通过 / ' + fail + ' 失败');
    console.log('='.repeat(52));
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
