/* ============================================================
 * 平台可达性测试
 * 运行：node _test/reach.js
 *
 * 这件事必须用数字守住：平台高度是手写的，跳跃力也是手写的，
 * 两者一旦脱节，玩家就会遇到"看得见、跳不上去"的高台。
 * 这里用真实物理参数算出跳跃包络，再对每个模板做 BFS。
 * ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const pw = require('./pw');

const FILE = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');

const CHROME = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
].find(f => fs.existsSync(f));

let pass = 0, fail = 0;

function ok(cond, name, extra) {
    if (cond) {
        pass++;
        console.log('  \u2713 ' + name);
    } else {
        fail++;
        console.log('  \u2717 ' + name + (extra !== undefined ? '   \u2192 ' + extra : ''));
    }
}

(async () => {
    const browser = await pw.chromium.launch({
        executablePath: CHROME,
        headless: true,
        args: ['--allow-file-access-from-files', '--mute-audio']
    });
    const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto(FILE, { waitUntil: 'load' });
    await page.waitForTimeout(700);

    const data = await page.evaluate(() => {
        const rng = new G.RNG(12345);
        return {
            gravity: G.PHYS.gravity,
            floorY: G.FLOOR_Y,
            chars: G.CHARACTERS.map(c => ({
                id: c.id, name: c.name, jump: c.jump, speed: c.speed
            })),
            templates: G.ROOM_TEMPLATES.map(fn => fn(rng))
        };
    });

    console.log('\n物理参数：重力 ' + data.gravity + '，地面 y=' + data.floorY);
    console.log('跳跃峰值 = jump² / (2g)\n');

    const G = data.gravity;
    const FLOOR = data.floorY;

    /* 从 y0 起跳、落到 y1（y1 < y0）时，脚底高于 y1 的时间窗口 */
    function windowSeconds(v, h) {
        const disc = v * v - 2 * G * h;
        if (disc <= 0) return -1;
        return 2 * Math.sqrt(disc) / G;
    }

    function gapBetween(a, b) {
        const a0 = a.x, a1 = a.x + a.w;
        const b0 = b.x, b1 = b.x + b.w;
        if (a1 < b0) return b0 - a1;
        if (b1 < a0) return a0 - b1;
        return 0;
    }

    let allOk = true;

    for (const ch of data.chars) {
        const peak = ch.jump * ch.jump / (2 * G);
        console.log('[' + ch.name + '] 跳跃峰值 ' + peak.toFixed(1) + 'px，移速 ' + ch.speed);

        for (let t = 0; t < data.templates.length; t++) {
            const plats = data.templates[t].slice();
            // 地面视作一块无限宽的平台
            const nodes = [{ x: -20, y: FLOOR, w: 1000, ground: true }].concat(plats);
            const reached = new Array(nodes.length).fill(false);
            reached[0] = true;

            let changed = true;
            while (changed) {
                changed = false;
                for (let i = 0; i < nodes.length; i++) {
                    if (!reached[i]) continue;
                    for (let j = 0; j < nodes.length; j++) {
                        if (reached[j]) continue;
                        const from = nodes[i], to = nodes[j];
                        const rise = from.y - to.y;
                        if (rise <= 0) continue;                 // 只向上
                        if (rise > peak - 4) continue;           // 高度不够
                        const tw = windowSeconds(ch.jump, rise);
                        if (tw < 0) continue;
                        const hor = ch.speed * tw + 6;           // 跳跃包络内的水平位移
                        if (gapBetween(from, to) <= hor) {
                            reached[j] = true;
                            changed = true;
                        }
                    }
                }
            }

            const bad = [];
            for (let i = 1; i < nodes.length; i++) {
                if (!reached[i]) bad.push(nodes[i].x + '@y' + nodes[i].y + '（离地 ' + (FLOOR - nodes[i].y) + '）');
            }
            if (bad.length) {
                allOk = false;
                console.log('  模板 ' + t + ' \u2717 上不去：' + bad.join('，'));
            } else {
                console.log('  模板 ' + t + ' \u2713 全部 ' + plats.length + ' 块可达');
            }
        }
    }

    console.log('');
    ok(allOk, '四将都能到达所有模板的全部平台');
    ok(errors.length === 0, '无运行时报错', errors.join(' | '));

    console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
    await browser.close();
    process.exit(fail ? 1 : 0);
})();
