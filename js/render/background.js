/* ============================================================
 * 场景背景：每层预渲染一张 960x540 的静态图（楼宇/招牌/地面）
 * 再叠加动态雨幕与扫描光，兼顾观感与性能。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;
    var N = G.Neon;
    var PAL = N.PAL;

    var W = 960, H = 540;
    var FLOOR_Y = 470;

    var SIGNS = [
        '義體', '當鋪', '晶片', '龍門', '九章', '天機', '兵器', '藥',
        '數據', '改造', '酒', '術', '漢', '刺青', '義肢', '霓虹',
        '長安', '銅雀', '無線', '維修', '記憶', '雲端'
    ];

    var cache = {};

    function rnd(seed) {
        var s = seed;
        return function () {
            s = (s * 1664525 + 1013904223) % 4294967296;
            return s / 4294967296;
        };
    }

    /* 画一栋楼 */
    function building(ctx, x, y, w, h, color, r, lit, litColor) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y - h, w, h);

        // 楼顶天线
        if (r() > 0.55) {
            ctx.strokeStyle = U.rgba(litColor, 0.5);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x + w * 0.5, y - h);
            ctx.lineTo(x + w * 0.5, y - h - 10 - r() * 22);
            ctx.stroke();
        }

        // 窗户
        var cols = Math.max(2, Math.floor(w / 11));
        var rows = Math.max(2, Math.floor(h / 13));
        for (var i = 0; i < cols; i++) {
            for (var j = 0; j < rows; j++) {
                if (r() > lit) continue;
                var wx = x + 4 + i * (w - 8) / cols;
                var wy = y - h + 5 + j * (h - 8) / rows;
                ctx.globalAlpha = 0.18 + r() * 0.4;
                ctx.fillStyle = r() > 0.7 ? litColor : '#7fd8ff';
                ctx.fillRect(wx, wy, 3, 4);
                ctx.globalAlpha = 1;
            }
        }
    }

    /* 竖排霓虹招牌 */
    function sign(ctx, x, y, text, color, size, r) {
        var charW = size * 1.16;
        var h = text.length * charW + 12;
        var w = charW + 14;

        // 招牌底板
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = '#08040f';
        ctx.fillRect(x - w / 2, y, w, h);
        ctx.globalAlpha = 1;

        // 边框
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x - w / 2 + 1.5, y + 1.5, w - 3, h - 3);
        ctx.globalAlpha = 1;

        // 文字
        ctx.save();
        ctx.font = '700 ' + size + 'px "Noto Sans SC","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.shadowColor = color;
        ctx.shadowBlur = 9;
        ctx.fillStyle = color;
        for (var i = 0; i < text.length; i++) {
            ctx.fillText(text[i], x, y + 7 + i * charW);
        }
        ctx.restore();

        // 灯管高光
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = color;
        ctx.fillRect(x - w / 2 + 2, y + 2, 1.4, h - 4);
        ctx.globalAlpha = 1;

        return h;
    }

    function paint(floorIdx) {
        var floor = G.FLOORS[floorIdx];
        var bg = floor.bg;
        var c = document.createElement('canvas');
        c.width = W; c.height = H;
        var ctx = c.getContext('2d');
        var r = rnd(9781 + floorIdx * 7717);

        // —— 天空 ——
        var sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
        sky.addColorStop(0, bg.top);
        sky.addColorStop(0.62, bg.bottom);
        sky.addColorStop(1, U.rgba(bg.neon, 0.10));
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, FLOOR_Y);

        // —— 巨大月轮 / 数据球 ——
        var mx = W * (0.2 + r() * 0.6);
        var my = 110 + r() * 70;
        var mr = 52 + r() * 40;
        var halo = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 2.6);
        halo.addColorStop(0, U.rgba(bg.accent, 0.30));
        halo.addColorStop(0.45, U.rgba(bg.neon, 0.10));
        halo.addColorStop(1, U.rgba(bg.neon, 0));
        ctx.fillStyle = halo;
        ctx.fillRect(mx - mr * 2.6, my - mr * 2.6, mr * 5.2, mr * 5.2);
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = bg.accent;
        ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = bg.accent;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.stroke();
        // 月面环线
        ctx.globalAlpha = 0.25;
        for (var l = 1; l < 4; l++) {
            ctx.beginPath();
            ctx.ellipse(mx, my, mr * (0.4 + l * 0.2), mr * 0.22, 0.3, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // —— 远景楼群 ——
        var x = -20;
        while (x < W + 40) {
            var bw = 46 + r() * 76;
            var bh = 90 + r() * 150;
            building(ctx, x, FLOOR_Y - 46, bw, bh, bg.far, r, 0.10, bg.neon);
            x += bw + 6 + r() * 12;
        }

        // —— 中景楼群 ——
        x = -40;
        while (x < W + 60) {
            var bw2 = 66 + r() * 96;
            var bh2 = 130 + r() * 190;
            building(ctx, x, FLOOR_Y - 8, bw2, bh2, bg.mid, r, 0.16, bg.accent);
            x += bw2 + 14 + r() * 26;
        }

        // —— 霓虹招牌 ——
        var count = 4 + Math.floor(r() * 3);
        for (var i = 0; i < count; i++) {
            var sx = 60 + r() * (W - 120);
            var sy = 120 + r() * 170;
            var txt = SIGNS[Math.floor(r() * SIGNS.length)];
            var col = r() > 0.5 ? bg.neon : bg.accent;
            if (r() > 0.78) col = '#ffc94a';
            sign(ctx, sx, sy, txt, col, 13 + Math.floor(r() * 6), r);
        }

        // —— 横招牌 ——
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.font = '700 15px "Noto Sans SC","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'left';
        ctx.shadowColor = bg.neon;
        ctx.shadowBlur = 12;
        ctx.fillStyle = bg.neon;
        ctx.fillText(floor.sub, 44, 66);
        ctx.restore();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = bg.neon;
        ctx.fillRect(44, 74, 150, 1);
        ctx.globalAlpha = 1;

        // —— 天花板结构 ——
        ctx.fillStyle = U.rgba('#04020a', 0.85);
        ctx.fillRect(0, 0, W, 34);
        ctx.strokeStyle = U.rgba(bg.neon, 0.28);
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, 34); ctx.lineTo(W, 34); ctx.stroke();
        // 吊灯
        for (var d = 0; d < 7; d++) {
            var dx = 60 + d * 140 + r() * 30;
            ctx.strokeStyle = U.rgba(bg.neon, 0.22);
            ctx.beginPath(); ctx.moveTo(dx, 34); ctx.lineTo(dx, 44 + r() * 10); ctx.stroke();
            ctx.globalAlpha = 0.4;
            ctx.fillStyle = bg.accent;
            ctx.fillRect(dx - 7, 44 + r() * 10, 14, 2);
            ctx.globalAlpha = 1;
        }

        // —— 地面 ——
        var gy = FLOOR_Y;
        var grd = ctx.createLinearGradient(0, gy, 0, H);
        grd.addColorStop(0, U.rgba(bg.neon, 0.16));
        grd.addColorStop(0.16, '#0a0718');
        grd.addColorStop(1, '#04020a');
        ctx.fillStyle = grd;
        ctx.fillRect(0, gy, W, H - gy);

        // 地板上表面高光
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = bg.neon;
        ctx.fillRect(0, gy - 2, W, 2);
        ctx.globalAlpha = 0.2;
        ctx.fillRect(0, gy, W, 8);
        ctx.globalAlpha = 1;

        // 地板网格（透视）
        ctx.strokeStyle = U.rgba(bg.neon, 0.22);
        ctx.lineWidth = 1;
        for (var gx = -260; gx < W + 260; gx += 56) {
            ctx.beginPath();
            ctx.moveTo(gx, gy);
            ctx.lineTo(gx + (gx - W / 2) * 0.55, H);
            ctx.stroke();
        }
        for (var ry = 0; ry < 7; ry++) {
            var ty = gy + Math.pow(ry / 7, 1.7) * (H - gy);
            ctx.globalAlpha = 0.22 - ry * 0.02;
            ctx.beginPath();
            ctx.moveTo(0, ty); ctx.lineTo(W, ty); ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // 地面倒影光带
        var refl = ctx.createLinearGradient(0, gy + 4, 0, gy + 60);
        refl.addColorStop(0, U.rgba(bg.accent, 0.16));
        refl.addColorStop(1, U.rgba(bg.accent, 0));
        ctx.fillStyle = refl;
        ctx.fillRect(0, gy + 4, W, 56);

        // —— 前景电线 ——
        ctx.strokeStyle = U.rgba('#000000', 0.5);
        ctx.lineWidth = 1.6;
        for (var w2 = 0; w2 < 3; w2++) {
            var y0 = 58 + w2 * 22;
            ctx.beginPath();
            ctx.moveTo(0, y0);
            for (var px = 0; px <= W; px += 60) {
                ctx.quadraticCurveTo(px + 30, y0 + 12 + Math.sin(px * 0.02 + w2) * 6, px + 60, y0);
            }
            ctx.stroke();
        }

        return c;
    }

    /* ---------- 动态层 ---------- */
    var rain = [];
    var sparks = [];
    var inited = false;

    function initDyn() {
        rain.length = 0;
        for (var i = 0; i < 90; i++) {
            rain.push({
                x: Math.random() * (W + 200) - 100,
                y: Math.random() * H,
                len: 10 + Math.random() * 22,
                sp: 520 + Math.random() * 620,
                a: 0.06 + Math.random() * 0.16
            });
        }
        sparks.length = 0;
        for (var j = 0; j < 16; j++) {
            sparks.push({
                x: Math.random() * W,
                y: 60 + Math.random() * 380,
                vy: -6 - Math.random() * 16,
                vx: (Math.random() - 0.5) * 10,
                r: 0.7 + Math.random() * 1.4,
                a: Math.random()
            });
        }
        inited = true;
    }

    var Background = {
        W: W, H: H, FLOOR_Y: FLOOR_Y,

        get: function (floorIdx) {
            if (!cache[floorIdx]) cache[floorIdx] = paint(floorIdx);
            return cache[floorIdx];
        },

        clearCache: function () { cache = {}; },

        draw: function (ctx, floorIdx, time, dt) {
            if (!inited) initDyn();
            var floor = G.FLOORS[floorIdx];
            var img = Background.get(floorIdx);

            ctx.drawImage(img, 0, 0);

            // 缓慢横扫的光带
            var sweep = (time * 26) % (W + 500) - 250;
            var g = ctx.createLinearGradient(sweep - 120, 0, sweep + 120, 0);
            g.addColorStop(0, U.rgba(floor.bg.neon, 0));
            g.addColorStop(0.5, U.rgba(floor.bg.neon, 0.05));
            g.addColorStop(1, U.rgba(floor.bg.neon, 0));
            ctx.fillStyle = g;
            ctx.fillRect(sweep - 120, 34, 240, FLOOR_Y - 34);

            // 雨
            ctx.save();
            ctx.lineCap = 'round';
            for (var i = 0; i < rain.length; i++) {
                var d = rain[i];
                d.y += d.sp * dt;
                d.x -= d.sp * 0.16 * dt;
                if (d.y > H) { d.y = -20; d.x = Math.random() * (W + 200) - 100; }
                if (d.x < -100) d.x = W + 80;
                ctx.globalAlpha = d.a;
                ctx.strokeStyle = '#bfe8ff';
                ctx.lineWidth = 0.9;
                ctx.beginPath();
                ctx.moveTo(d.x, d.y);
                ctx.lineTo(d.x - d.len * 0.16, d.y - d.len);
                ctx.stroke();
            }
            ctx.restore();

            // 漂浮光尘
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (var j = 0; j < sparks.length; j++) {
                var s = sparks[j];
                s.y += s.vy * dt;
                s.x += s.vx * dt;
                s.a += dt * 0.5;
                if (s.y < 40) s.y = 440;
                if (s.a > 1) s.a = 0;
                ctx.globalAlpha = Math.sin(s.a * Math.PI) * 0.4;
                ctx.fillStyle = floor.bg.neon;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
            ctx.globalAlpha = 1;
        }
    };

    G.Background = Background;
})();
