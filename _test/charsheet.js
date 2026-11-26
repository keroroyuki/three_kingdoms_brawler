/* ============================================================
 * 角色设定表：把四个武将放大平铺，用来逐个检查辨识度
 * 运行：node _test/charsheet.js   → _shots/charsheet.png
 * 调完 sprites.js / characters.js 都跑一次，肉眼验收。
 * ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const pw = require('./pw');

const FILE = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const OUT = path.resolve(__dirname, '..', '_shots', 'charsheet.png');

const CHROME = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
].find(f => fs.existsSync(f));

(async () => {
    const browser = await pw.chromium.launch({
        executablePath: CHROME, headless: true,
        args: ['--allow-file-access-from-files', '--mute-audio']
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(FILE, { waitUntil: 'load' });
    await page.waitForTimeout(800);

    await page.evaluate(() => {
        const S = G.Sprites;
        const W = 1280, H = 900;
        const c = document.createElement('canvas');
        c.id = 'sheet';
        c.width = W * 2; c.height = H * 2;
        c.style.cssText = 'width:' + W + 'px;height:' + H + 'px;display:block';
        document.body.innerHTML = '';
        document.body.style.margin = '0';
        document.body.style.background = '#0a0618';
        document.body.appendChild(c);

        const ctx = c.getContext('2d');
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.fillStyle = '#0a0618';
        ctx.fillRect(0, 0, W, H);

        // 背景网格，方便判断比例
        ctx.strokeStyle = 'rgba(80,120,200,0.10)';
        ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

        function fake(id, dir, aim, t, walkLen, moving) {
            return {
                char: G.getChar(id), x: 0, y: 0, dir: dir, aimAngle: aim,
                flash: 0, time: t, walkPhase: walkLen, vx: moving ? 200 : 0,
                onGround: true, dashT: 0, invuln: 0, muzzle: 0
            };
        }

        const ids = ['liubei', 'guanyu', 'zhangfei', 'zhaoyun'];
        const COL = [70, 380, 690, 1000];      // 四列中心
        const ROW = [300, 560, 790];           // 三个姿态的脚底 y
        const ZOOM = [4.2, 2.2, 2.2];

        ids.forEach((id, i) => {
            const ch = G.getChar(id);

            // 标题
            ctx.save();
            ctx.setTransform(2, 0, 0, 2, 0, 0);
            ctx.font = '700 26px "Noto Sans SC","Microsoft YaHei",sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = ch.color;
            ctx.fillText(ch.name + '　' + ch.title, COL[i], 52);
            ctx.font = '400 13px "Noto Sans SC","Microsoft YaHei",sans-serif';
            ctx.fillStyle = 'rgba(200,220,255,0.55)';
            ctx.fillText(ch.weapon.name, COL[i], 76);
            ctx.restore();

            // 三姿态：站立 / 走动举枪 / 向上瞄准
            const pose = [
                { aim: 0, walk: 0, moving: false },
                { aim: 0.1, walk: 1.2, moving: true },
                { aim: -1.35, walk: 0, moving: false }
            ];
            pose.forEach((ps, r) => {
                ctx.save();
                ctx.setTransform(2, 0, 0, 2, 0, 0);
                ctx.translate(COL[i], ROW[r]);
                ctx.scale(ZOOM[r], ZOOM[r]);
                const p = fake(id, 1, ps.aim, 1.4, ps.walk, ps.moving);
                p.x = 0; p.y = 0;
                S.drawPlayer(ctx, p);
                ctx.restore();
            });
        });

        // 说明
        ctx.save();
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.font = '400 14px "Noto Sans SC","Microsoft YaHei",sans-serif';
        ctx.fillStyle = 'rgba(200,220,255,0.45)';
        ctx.fillText('行：站立　｜　行走射击　｜　向上瞄准　　列：四将', 40, 866);
        ctx.restore();
    });

    await page.waitForTimeout(200);
    await page.locator('#sheet').screenshot({ path: OUT });
    await browser.close();
    if (errors.length) console.log('页面错误: ' + errors.slice(0, 2).join(' | '));
    console.log('已生成 ' + OUT);
})().catch(e => { console.error(e); process.exit(1); });
