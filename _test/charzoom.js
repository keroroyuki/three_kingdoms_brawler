/* 角色头部 / 武器特写：把一个人放大到能看清睫毛的程度
   运行：node _test/charzoom.js guanyu   → _shots/zoom-guanyu.png */
'use strict';

const fs = require('fs');
const path = require('path');
const pw = require('./pw');

const ID = process.argv[2] || 'liubei';
const FILE = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const OUT = path.resolve(__dirname, '..', '_shots', 'zoom-' + ID + '.png');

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
    const page = await browser.newPage({ viewport: { width: 1300, height: 760 } });
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(FILE, { waitUntil: 'load' });
    await page.waitForTimeout(700);

    await page.evaluate((id) => {
        const W = 1300, H = 760;
        const c = document.createElement('canvas');
        c.id = 'sheet';
        c.width = W * 2; c.height = H * 2;
        c.style.cssText = 'width:' + W + 'px;height:' + H + 'px;display:block';
        document.body.innerHTML = '';
        document.body.style.margin = '0';
        document.body.appendChild(c);
        const ctx = c.getContext('2d');
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.fillStyle = '#0a0618';
        ctx.fillRect(0, 0, W, H);

        const ch = G.getChar(id);
        function draw(px, py, zoom, aim) {
            ctx.save();
            ctx.setTransform(2, 0, 0, 2, 0, 0);
            ctx.translate(px, py);
            ctx.scale(zoom, zoom);
            G.Sprites.drawPlayer(ctx, {
                char: ch, x: 0, y: 0, dir: 1, aimAngle: aim,
                flash: 0, time: 1.4, walkPhase: 0, vx: 0,
                onGround: true, dashT: 0, invuln: 0, muzzle: 0
            });
            ctx.restore();
        }

        // 左：全身 7x；右：头部特写（靠裁切放大）
        draw(230, 640, 7.0, 0);

        // 头部特写：把头部圆心(局部 y=-50)平移到 (760,300) 再放大 17 倍
        ctx.save();
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.translate(760, 300);
        ctx.scale(17, 17);
        ctx.beginPath();
        ctx.rect(-16, -17, 32, 34);
        ctx.clip();
        G.Sprites.drawPlayer(ctx, {
            char: ch, x: 0, y: 50, dir: 1, aimAngle: 0,
            flash: 0, time: 1.4, walkPhase: 0, vx: 0,
            onGround: true, dashT: 0, invuln: 0, muzzle: 0
        });
        ctx.restore();

        // 武器特写：把手部(局部约 y=-22)平移到 (200,120)
        ctx.save();
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.translate(180, 210);
        ctx.scale(9, 9);
        ctx.beginPath();
        ctx.rect(-6, -8, 62, 16);
        ctx.clip();
        G.Sprites.drawPlayer(ctx, {
            char: ch, x: 0, y: 22, dir: 1, aimAngle: 0,
            flash: 0, time: 1.4, walkPhase: 0, vx: 0,
            onGround: true, dashT: 0, invuln: 0, muzzle: 0
        });
        ctx.restore();

        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.font = '600 20px "Noto Sans SC","Microsoft YaHei",sans-serif';
        ctx.fillStyle = '#9fb4d4';
        ctx.fillText(ch.name + '　' + ch.weapon.name, 40, 40);
        ctx.fillText('头部 17x', 620, 60);
    }, ID);

    await page.waitForTimeout(200);
    await page.locator('#sheet').screenshot({ path: OUT });
    await browser.close();
    if (errs.length) console.log('错误: ' + errs.slice(0, 2).join(' | '));
    console.log('已生成 ' + OUT);
})().catch(e => { console.error(e); process.exit(1); });
