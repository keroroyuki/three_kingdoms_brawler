/* ============================================================
 * 程序化角色绘制（全矢量，无贴图）
 * 坐标约定：以「脚底中心」为原点，向上为负 y。
 * 视觉原则：暗色装甲打底 + 单线条霓虹勾边 + 少量发光核心。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;
    var N = G.Neon;

    var S = {};

    function col(c, flash) { return flash > 0 ? '#ffffff' : c; }

    /* 圆头线条肢体 */
    function bone(ctx, x1, y1, x2, y2, w, color, edge) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = edge || '#05030d';
        ctx.lineWidth = w + 2.4;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    function poly(ctx, pts, fill, stroke, lw) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
    }

    function ellipse(ctx, x, y, rx, ry, fill, stroke, lw) {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
    }

    /* ---------------- 武器 ---------------- */
    /* 在已旋转到瞄准方向的坐标系里绘制，枪口朝 +x。
       四把兵器必须靠"剪影"就能分辨：剑有十字护手、偃月刀是大月牙、
       蛇矛是 S 形波浪刃、亮银枪是细长叶形尖 + 红缨。 */
    function drawWeapon(ctx, kind, color, color2, flash, len) {
        var c1 = col(color, flash), c2 = col(color2, flash);
        var ink = col('#0a0818', flash);
        var steel = col('#a8bcd8', flash);
        var shaft = col('#241d30', flash);
        var tassel = col('#ff2f4a', flash);

        function st(x1, y1, x2, y2, w, c) {
            ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }

        if (kind === 'twinblade') {
            /* 双股剑：直脊双刃 + 十字护手 + 剑首圆盘 */
            st(-15, 0, len, 0, 5, ink);                      // 底色描边
            poly(ctx, [
                [len * 0.35, -2.4], [len + 4, -0.9], [len + 8, 0],
                [len + 4, 0.9], [len * 0.35, 2.4]
            ], c1, null);                                     // 剑身
            st(-15, 0, len * 0.4, 0, 2.2, steel);             // 剑脊
            st(-6, -6.5, -6, 6.5, 2.6, c2);                   // 十字护手
            N.dot(ctx, -15, 0, 2.1, c2, 1);                   // 剑首
            N.dot(ctx, len * 0.55, 0, 1.2, '#ffffff', 0.5);   // 刃口高光

        } else if (kind === 'guandao') {
            /* 青龙偃月刀：长杆 + 大月牙刃 + 龙牙倒钩 + 红缨 */
            st(-20, 0, len - 6, 0, 6, ink);                   // 杆
            st(-20, 0, len - 8, 0, 2.6, shaft);
            st(-20, 0, -6, 0, 2.6, c1);

            // 月牙刃：外弧 → 刀尖 → 内弧
            /* 月牙刃：一枚完整的弯月，刃口朝外。填色不能太暗，
               否则整把刀只剩两条描边，远看像一根发光的棍子。 */
            ctx.beginPath();
            ctx.moveTo(len - 30, 0);
            ctx.quadraticCurveTo(len - 14, -22, len + 15, -8);
            ctx.quadraticCurveTo(len - 2, -6.5, len - 30, 0);
            ctx.closePath();
            ctx.fillStyle = col('#1d6349', flash);
            ctx.fill();
            ctx.strokeStyle = c2; ctx.lineWidth = 2.2; ctx.stroke();

            // 刃口高光：贴着外弧
            ctx.beginPath();
            ctx.moveTo(len - 27, -1.2);
            ctx.quadraticCurveTo(len - 13, -18, len + 12, -7.4);
            ctx.strokeStyle = U.rgba('#d8fff0', 0.55);
            ctx.lineWidth = 1.2; ctx.stroke();

            // 龙口：刀刃与杆的接口处一个小楔形，代替原来悬空的三颗牙
            poly(ctx, [
                [len - 31, -1.5], [len - 24, -1], [len - 27, -6.5]
            ], c1, null);
            N.dot(ctx, len - 28, -3.4, 1.4, c1, 0.9);

            // 红缨
            ctx.strokeStyle = tassel; ctx.lineWidth = 2.4;
            for (var s = -1; s <= 1; s++) {
                ctx.beginPath();
                ctx.moveTo(len - 30, 0);
                ctx.quadraticCurveTo(len - 36 + s * 2, 6 + s * 2, len - 40 + s * 3, 12 + s * 3);
                ctx.stroke();
            }
            N.dot(ctx, len - 30, 0, 2.2, c1, 1);

        } else if (kind === 'spear') {
            /* 丈八蛇矛：超长杆 + S 形波浪刃 + 红缨 */
            st(-22, 0, len - 4, 0, 5, ink);
            st(-22, 0, len - 6, 0, 2.2, shaft);

            /* 蛇形刃：短而宽的波浪刃。太长太细会看成飘带，
               所以长度控制在 26 左右，最宽处给到 ±7。 */
            var b0 = len - 26, b1 = len + 10;
            ctx.beginPath();
            ctx.moveTo(b0, 0);
            ctx.quadraticCurveTo(b0 + 8, -8, b0 + 16, -3);
            ctx.quadraticCurveTo(b0 + 24, 2, b1, -3);
            ctx.quadraticCurveTo(b0 + 22, 8, b0 + 13, 4);
            ctx.quadraticCurveTo(b0 + 5, 1, b0, 0);
            ctx.closePath();
            ctx.fillStyle = col('#54307e', flash);
            ctx.fill();
            ctx.strokeStyle = c2; ctx.lineWidth = 2; ctx.stroke();

            // 中脊：一条贯穿刃身的亮线，强调"蛇"的蜿蜒
            ctx.beginPath();
            ctx.moveTo(b0 + 1, 0);
            ctx.quadraticCurveTo(b0 + 10, -3.5, b0 + 17, -1);
            ctx.quadraticCurveTo(b0 + 23, 1.5, b1 - 1, -2.5);
            ctx.strokeStyle = c1; ctx.lineWidth = 1.3; ctx.stroke();

            // 红缨
            ctx.strokeStyle = tassel; ctx.lineWidth = 2.2;
            for (var k2 = -1; k2 <= 1; k2++) {
                ctx.beginPath();
                ctx.moveTo(b0, 0);
                ctx.quadraticCurveTo(b0 - 6 + k2 * 2, 5 + k2 * 2, b0 - 10 + k2 * 3, 10 + k2 * 3);
                ctx.stroke();
            }

        } else if (kind === 'railgun') {
            /* 龙胆亮银枪：细长银杆 + 叶形枪尖 + 红缨 + 磁环 */
            st(-16, 0, len + 2, 0, 3.2, ink);
            st(-16, 0, len, 0, 1.8, steel);

            // 叶形枪尖
            poly(ctx, [
                [len - 10, -2.2], [len + 8, -0.6], [len + 13, 0],
                [len + 8, 0.6], [len - 10, 2.2]
            ], c1, col(c2, flash), 0.9);

            // 红缨 + 束缨环
            st(len - 12, -3, len - 12, 3, 2, col('#6b2233', flash));
            ctx.strokeStyle = tassel; ctx.lineWidth = 1.8;
            for (var k3 = -1; k3 <= 1; k3++) {
                ctx.beginPath();
                ctx.moveTo(len - 12, 0);
                ctx.quadraticCurveTo(len - 18 + k3 * 2, 4, len - 22 + k3 * 3, 8);
                ctx.stroke();
            }

            // 磁轨环（赛博感）
            ctx.strokeStyle = c2; ctx.lineWidth = 1.1;
            for (var i = 0; i < 3; i++) {
                var rx = len * 0.34 + i * 8;
                ctx.beginPath(); ctx.moveTo(rx, -4.2); ctx.lineTo(rx, 4.2); ctx.stroke();
            }
            N.dot(ctx, len + 11, 0, 1.8, c2, 1);
        }
    }

    /* ---------------- 玩家 ---------------- */

    /* ---------------- 面部 / 胡须 / 头饰 ----------------
       四将的辨识度主要靠这一层：关羽红脸长髯、张飞黑脸环眼虎须、
       赵云白净无须、刘备温润短须。全部以头部圆心为原点。 */

    var DEFAULT_LOOK = {
        skin: '#f4d6b8', skinDark: '#cf9e7c', eye: 'calm', brow: 'soft',
        beard: 'short', beardColor: '#2e2440', ear: false, robe: '#122a4d'
    };

    /* 眼型：w/h 半轴、slant 外眼角上扬、gap 眼距、white 是否需要眼白 */
    var EYE = {
        calm:    { w: 3.2, h: 1.6, slant: 0.10, gap: 5.0, pupil: 1.05, ring: false },
        phoenix: { w: 3.9, h: 1.15, slant: 0.36, gap: 5.2, pupil: 0.95, ring: false },
        round:   { w: 3.0, h: 2.9, slant: 0.00, gap: 5.6, pupil: 0, ring: true },
        sharp:   { w: 2.7, h: 0.9, slant: 0.26, gap: 4.8, pupil: 0.8, ring: false }
    };
    /* 眉型：y 抬高量、thick 粗细、w 长度、tilt 内低外高落差（越大越凶） */
    var BROW = {
        soft:   { y: 3.2, thick: 1.4, w: 5.2, tilt: 0.3 },
        angry:  { y: 3.0, thick: 2.0, w: 5.6, tilt: 1.7 },
        fierce: { y: 3.4, thick: 2.6, w: 6.0, tilt: 2.3 },
        sharp:  { y: 3.0, thick: 1.15, w: 5.4, tilt: 1.2 }
    };

    function drawFace(o) {
        var ctx = o.ctx, hr = o.hr, hy = o.headY, dir = o.dir;
        var look = o.look, flash = o.flash, ink = o.ink;
        var skin = col(look.skin, flash);
        var dark = col(look.skinDark, flash);

        /* 脸盘：朝朝向偏移，背光侧压暗，下颌加投影 */
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, hy, hr, hr * 1.02, 0, 0, Math.PI * 2);
        ctx.clip();
        ellipse(ctx, dir * 1.6, hy + 1.2, hr * 0.88, hr * 0.96, skin);
        ctx.globalAlpha = 0.34;
        ellipse(ctx, -dir * hr * 0.76, hy + 2.6, hr * 0.36, hr * 0.86, dark);
        ctx.globalAlpha = 0.24;
        ellipse(ctx, dir, hy + hr * 0.88, hr * 0.64, hr * 0.24, dark);
        ctx.globalAlpha = 1;
        ctx.restore();

        /* 眼：统一为「眼窝 + 发光虹膜」，靠形状与倾角区分 */
        var eyeY = hy - 0.2;
        var e = EYE[look.eye] || EYE.calm;
        for (var i = 0; i < 2; i++) {
            var sgn = (i === 0 ? 1 : -1) * dir;
            var ex = sgn * e.gap * (i === 0 ? 0.5 : 0.44);
            var k = i === 0 ? 1 : 0.8;
            ctx.save();
            ctx.translate(ex, eyeY);
            ctx.rotate(-dir * e.slant * (i === 0 ? 1 : 0.8));
            ellipse(ctx, 0, 0, e.w * k, e.h * k, ink);
            if (e.ring) {
                // 环眼：大虹膜 + 小瞳孔，凶而不呆
                ellipse(ctx, 0, 0, e.h * 0.74 * k, e.h * 0.74 * k, null, o.c2, 1.7 * k);
                ellipse(ctx, 0, 0, e.h * 0.3 * k, e.h * 0.3 * k, ink);
            } else {
                N.dot(ctx, dir * e.w * 0.16 * k, 0, e.pupil * k, o.c2, 1);
            }
            ctx.globalAlpha = 0.8;
            ellipse(ctx, -e.w * 0.22 * k, -e.h * 0.28 * k, e.w * 0.075 * k, e.h * 0.1 * k,
                col('#ffffff', flash));
            ctx.globalAlpha = 1;
            ctx.restore();
        }

        /* 眉：内侧低、外侧高，落差越大越凶 */
        var b = BROW[look.brow] || BROW.soft;
        ctx.strokeStyle = col(look.browColor || look.beardColor, flash);
        ctx.lineCap = 'round';
        for (var m = 0; m < 2; m++) {
            var s2 = (m === 0 ? 1 : -1) * dir;
            var bx = s2 * e.gap * (m === 0 ? 0.5 : 0.44);
            var bw = b.w * (m === 0 ? 1 : 0.84) * 0.5;
            var inner = bx > 0 ? -1 : 1;
            ctx.lineWidth = b.thick * (m === 0 ? 1 : 0.85);
            ctx.beginPath();
            ctx.moveTo(bx + inner * bw, eyeY - b.y + b.tilt);
            ctx.lineTo(bx - inner * bw, eyeY - b.y - b.tilt * 0.6);
            ctx.stroke();
        }
    }

    function drawBeard(o) {
        var ctx = o.ctx, hr = o.hr, hy = o.headY, look = o.look, flash = o.flash;
        var bc = col(look.beardColor, flash);
        var sway = Math.sin(o.time * 3.2) * hr * 0.08;

        if (!look.beard || look.beard === 'none') return;

        if (look.beard === 'short') {
            /* 刘备：八字须 + 下巴短须 */
            ctx.strokeStyle = bc; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
            for (var s = -1; s <= 1; s += 2) {
                ctx.beginPath();
                ctx.moveTo(s * hr * 0.1, hy + hr * 0.58);
                ctx.quadraticCurveTo(s * hr * 0.52, hy + hr * 0.66, s * hr * 0.6, hy + hr * 0.4);
                ctx.stroke();
            }
            ctx.fillStyle = bc;
            ctx.beginPath();
            ctx.moveTo(-hr * 0.3, hy + hr * 0.9);
            ctx.quadraticCurveTo(0, hy + hr * 1.3, hr * 0.3, hy + hr * 0.9);
            ctx.quadraticCurveTo(0, hy + hr * 1.04, -hr * 0.3, hy + hr * 0.9);
            ctx.closePath();
            ctx.fill();

        } else if (look.beard === 'long') {
            /* 关羽：美髯。起于两颊、收成尖，末端分叉随风摆 */
            var L = hr * 1.85;
            ctx.fillStyle = bc;
            ctx.beginPath();
            ctx.moveTo(-hr * 0.7, hy + hr * 0.44);
            ctx.quadraticCurveTo(-hr * 0.84, hy + L * 0.5, -hr * 0.2 + sway, hy + L);
            ctx.quadraticCurveTo(0, hy + L * 0.84, hr * 0.2 + sway, hy + L);
            ctx.quadraticCurveTo(hr * 0.84, hy + L * 0.5, hr * 0.7, hy + hr * 0.44);
            ctx.quadraticCurveTo(0, hy + hr * 0.66, -hr * 0.7, hy + hr * 0.44);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = U.rgba(o.c1, 0.3);
            ctx.lineWidth = 1.1;
            ctx.stroke();
            /* 须丝：几道亮线，避免糊成一团黑 */
            ctx.strokeStyle = U.rgba(o.c1, 0.55);
            ctx.lineWidth = 1.0; ctx.lineCap = 'round';
            for (var kk = -1; kk <= 1; kk++) {
                ctx.beginPath();
                ctx.moveTo(kk * hr * 0.22, hy + hr * 0.78);
                ctx.quadraticCurveTo(kk * hr * 0.4 + sway, hy + L * 0.62,
                    kk * hr * 0.2 + sway * 1.6, hy + L * 0.9);
                ctx.stroke();
            }

        } else if (look.beard === 'whisker') {
            /* 张飞：虎须向两侧炸开，宽过脸廓；燕颔为宽短下须 */
            ctx.strokeStyle = bc; ctx.lineCap = 'round';
            for (var t = 0; t < 2; t++) {
                var yy = hy + hr * (0.52 + t * 0.26);
                var sp = hr * (1.26 - t * 0.1);
                ctx.lineWidth = 2.8 - t * 0.8;
                for (var d = -1; d <= 1; d += 2) {
                    ctx.beginPath();
                    ctx.moveTo(d * hr * 0.12, yy);
                    // 末端上扬，像虎须而不是横杠
                    ctx.quadraticCurveTo(d * sp * 0.66, yy + 1.5, d * sp, yy - 4.5 - t * 1.5);
                    ctx.stroke();
                }
            }
            ctx.fillStyle = bc;
            ctx.beginPath();
            ctx.moveTo(-hr * 0.62, hy + hr * 0.92);
            ctx.quadraticCurveTo(0, hy + hr * 1.46, hr * 0.62, hy + hr * 0.92);
            ctx.quadraticCurveTo(0, hy + hr * 1.06, -hr * 0.62, hy + hr * 0.92);
            ctx.closePath();
            ctx.fill();
        }
    }

    /* 头饰统一用"贴合颅顶的弧形"，不用方盒子——方盒子在游戏尺度下像戴了个纸箱 */
    function drawCrown(o, crown, plume) {
        var ctx = o.ctx, hr = o.hr, hy = o.headY, dir = o.dir;
        var c1 = o.c1, c2 = o.c2, flash = o.flash, ink = o.ink;

        function dome(rx, ry, cy, color, trim, lw) {
            ctx.beginPath();
            ctx.ellipse(0, cy, rx, ry, 0, Math.PI, Math.PI * 2);
            ctx.lineTo(rx, cy + 0.5);
            ctx.lineTo(-rx, cy + 0.5);
            ctx.closePath();
            if (color) { ctx.fillStyle = color; ctx.fill(); }
            if (trim) { ctx.strokeStyle = trim; ctx.lineWidth = lw || 1.4; ctx.stroke(); }
        }

        if (crown === 'ring') {
            /* 刘备：束发金冠（只占头顶，不盖眉） + 冠前玉 + 双耳垂肩 */
            ctx.beginPath();
            ctx.moveTo(-hr * 0.66, hy - hr * 0.42);
            ctx.quadraticCurveTo(0, hy - hr * 1.04, hr * 0.66, hy - hr * 0.42);
            ctx.lineTo(hr * 0.56, hy - hr * 0.2);
            ctx.quadraticCurveTo(0, hy - hr * 0.78, -hr * 0.56, hy - hr * 0.2);
            ctx.closePath();
            ctx.fillStyle = col('#3b2f16', flash);
            ctx.fill();
            ctx.strokeStyle = c1; ctx.lineWidth = 1.5; ctx.stroke();
            N.dot(ctx, 0, hy - hr * 0.95, 2.4, c1, 1);
            ctx.fillStyle = c2;
            ctx.fillRect(-2.1, hy - hr * 0.6, 4.2, 3);

            if (o.look.ear) {
                for (var e = -1; e <= 1; e += 2) {
                    ellipse(ctx, e * hr * 0.9, hy + hr * 0.1, hr * 0.12, hr * 0.2,
                        col('#e8b590', flash), ink, 0.7);
                    // 耳垂：只是耳廓下方拖出的小水滴，不是第二个圆
                    ellipse(ctx, e * hr * 0.95, hy + hr * 0.4, hr * 0.1, hr * 0.13,
                        col('#e8b590', flash), null);
                }
            }

        } else if (crown === 'scarf') {
            /* 关羽：绿巾包头 + 额前束带 + 脑后双飘带 */
            dome(hr * 1.0, hr * 0.9, hy - hr * 0.3, col('#17553a', flash), c1, 1.4);
            ctx.strokeStyle = c1; ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(-hr * 0.96, hy - hr * 0.3);
            ctx.lineTo(hr * 0.96, hy - hr * 0.3);
            ctx.stroke();
            N.dot(ctx, -dir * hr * 0.94, hy - hr * 0.44, 2.4, c1, 1);
            ctx.strokeStyle = c1; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
            for (var t = 0; t < 2; t++) {
                ctx.beginPath();
                ctx.moveTo(-dir * hr * 0.94, hy - hr * 0.4);
                ctx.quadraticCurveTo(
                    -dir * (hr + 7), hy - hr * 0.2 + t * 3.5 + Math.sin(o.time * 4 + t) * 2,
                    -dir * (hr + 14), hy + hr * 0.16 + t * 6);
                ctx.stroke();
            }

        } else if (crown === 'band') {
            /* 张飞：黑巾勒额 + 金属额饰 + 怒发冲冠 */
            ctx.strokeStyle = col('#2a1c44', flash);
            ctx.lineCap = 'round';
            for (var s = -3; s <= 3; s++) {
                var sx = s * hr * 0.24;
                ctx.lineWidth = 3.4 - Math.abs(s) * 0.28;
                ctx.beginPath();
                ctx.moveTo(sx, hy - hr * 0.8);
                ctx.lineTo(sx + s * 1.5, hy - hr * (1.2 + Math.abs(s) * 0.07));
                ctx.stroke();
            }
            dome(hr * 1.02, hr * 0.9, hy - hr * 0.32, col('#1b1230', flash), c2, 1.5);
            poly(ctx, [
                [-hr * 0.26, hy - hr * 0.66], [hr * 0.26, hy - hr * 0.66], [0, hy - hr * 0.36]
            ], c2, null);

        } else if (crown === 'helm') {
            /* 赵云：银盔 + 盔脊 + 护颊 + 白缨 */
            dome(hr * 1.0, hr * 0.9, hy - hr * 0.3, col('#dbe6f5', flash), c1, 1.4);
            ctx.strokeStyle = c2; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(0, hy - hr * 1.16); ctx.lineTo(0, hy - hr * 0.34); ctx.stroke();
            // 护颊
            ctx.fillStyle = col('#c3d2e6', flash);
            ctx.beginPath();
            ctx.moveTo(-hr * 1.0, hy - hr * 0.32);
            ctx.lineTo(-hr * 0.74, hy - hr * 0.2);
            ctx.lineTo(-hr * 0.82, hy + hr * 0.44);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = c1; ctx.lineWidth = 1; ctx.stroke();
            if (plume) {
                ctx.strokeStyle = col('#eef6ff', flash);
                ctx.lineWidth = 1.3; ctx.lineCap = 'round';
                for (var k = -2; k <= 2; k++) {
                    ctx.beginPath();
                    ctx.moveTo(0, hy - hr * 1.12);
                    ctx.quadraticCurveTo(
                        -dir * (2 + k * 1.4), hy - hr * 1.44,
                        -dir * (1 + k * 2.4) + Math.sin(o.time * 6 + k) * 1.2,
                        hy - hr * (1.72 + Math.abs(k) * 0.06));
                    ctx.stroke();
                }
            }
        }
    }

    var CHAR_STYLE = {
        // 体型也是辨识手段：张飞最宽最矮、关羽最高、赵云最精瘦
        liubei:   { bodyW: 1.00, bodyH: 1.00, headR: 10.5, crown: 'ring',  cape: true },
        guanyu:   { bodyW: 1.08, bodyH: 1.07, headR: 10.6, crown: 'scarf', robe: true },
        zhangfei: { bodyW: 1.32, bodyH: 0.98, headR: 11.4, crown: 'band',  cape: true },
        zhaoyun:  { bodyW: 0.90, bodyH: 1.03, headR: 10.0, crown: 'helm',  robe: true, plume: true }
    };

    S.drawPlayer = function (ctx, p) {
        var ch = p.char;
        var st = CHAR_STYLE[ch.id] || CHAR_STYLE.liubei;
        var flash = p.flash;
        var c1 = col(ch.color, flash);
        var c2 = col(ch.color2, flash);
        var armor = col(ch.armor, flash);
        var hair = col(ch.hair, flash);
        var ink = col('#04030c', flash);
        var skin = col('#f2d3b3', flash);
        var dir = p.dir;

        ctx.save();
        ctx.translate(p.x, p.y);

        // 地面影子
        ctx.globalAlpha = 0.34;
        ellipse(ctx, 0, 1, 13 * st.bodyW, 4.2, '#000000');
        ctx.globalAlpha = 1;

        // 冲刺残影态整体半透明
        if (p.invuln > 0 && Math.floor(p.invuln * 24) % 2 === 0) ctx.globalAlpha = 0.55;

        var walk = p.walkPhase;
        var moving = Math.abs(p.vx) > 12;
        var swing = (p.onGround && moving) ? Math.sin(walk) * 7 : 0;
        var bob = (p.onGround && moving) ? Math.abs(Math.sin(walk)) * 1.6 : 0;
        var air = !p.onGround;
        var lean = p.dashT > 0 ? 0.22 : (moving ? 0.05 : 0);

        // 披风 / 长袍（在身后）
        if (st.cape || st.robe) {
            var flap = Math.sin(p.time * 5) * 4 + (moving ? 6 : 0);
            ctx.beginPath();
            ctx.moveTo(-dir * 3, -34);
            ctx.quadraticCurveTo(-dir * (16 + flap), -20, -dir * (12 + flap * 0.6), -2);
            ctx.lineTo(-dir * 2, -8);
            ctx.closePath();
            ctx.fillStyle = col((ch.look && ch.look.robe) || '#10233d', flash);
            ctx.fill();
            ctx.strokeStyle = st.robe ? c1 : c2;
            ctx.lineWidth = 1.4;
            ctx.globalAlpha = 0.85;
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        ctx.translate(0, -bob);
        ctx.rotate(lean * dir);

        // —— 后腿 ——
        var hipY = -22 * st.bodyH;
        var kneeY = -11 * st.bodyH;
        var backLegX = -swing * 0.8;
        bone(ctx, -2, hipY, backLegX - 3, kneeY, 5.4 * st.bodyW, col('#141a2e', flash), ink);
        bone(ctx, backLegX - 3, kneeY, backLegX - 5, -1, 4.6 * st.bodyW, col('#0e1322', flash), ink);

        // —— 身体 ——
        var bw = 9 * st.bodyW;
        poly(ctx, [
            [-bw, hipY], [bw, hipY],
            [bw * 1.12, hipY - 9], [bw * 0.86, -36 * st.bodyH],
            [-bw * 0.86, -36 * st.bodyH], [-bw * 1.12, hipY - 9]
        ], armor, ink, 2);

        // 胸口能量核心
        var coreY = -30 * st.bodyH;
        N.dot(ctx, 0, coreY, 2.2, c2, 1);
        ctx.strokeStyle = U.rgba(ch.color2, 0.5);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, coreY, 4.6, 0, Math.PI * 2); ctx.stroke();

        // 腰带
        poly(ctx, [[-bw * 1.05, hipY - 1], [bw * 1.05, hipY - 1], [bw * 0.98, hipY + 3.4], [-bw * 0.98, hipY + 3.4]], c1, null);

        // —— 前腿 ——
        bone(ctx, 2, hipY, swing + 3, kneeY, 5.8 * st.bodyW, col('#1b2340', flash), ink);
        bone(ctx, swing + 3, kneeY, swing + 5, -1, 5 * st.bodyW, col('#131a2c', flash), ink);
        // 战靴
        ctx.fillStyle = col('#0b0f1c', flash);
        ctx.fillRect(swing + 1, -4, 8 * st.bodyW, 4);

        // —— 肩甲 ——
        var padCol = flash > 0 ? '#ffffff' : U.shade(ch.armor, -0.28);
        ellipse(ctx, -dir * bw * 1.05, -35 * st.bodyH, 5.6, 4.6, padCol, c1, 1.3);
        ellipse(ctx, dir * bw * 0.8, -35 * st.bodyH, 4.6, 4, padCol, c2, 1.1);

        // —— 头 ——
        var headY = -47 * st.bodyH;
        var hr = st.headR;
        var look = ch.look || DEFAULT_LOOK;

        // 脖子
        bone(ctx, 0, -36 * st.bodyH, 0, headY + hr * 0.7, 5, col('#2a3350', flash), ink);

        // 头部底色（头发 / 巾帻），脸盘再叠上去，四周自然留出发际
        ellipse(ctx, 0, headY, hr, hr * 1.02, hair, ink, 2);

        var fo = {
            ctx: ctx, headY: headY, hr: hr, dir: dir, look: look,
            flash: flash, ink: ink, c1: c1, c2: c2, time: p.time, bodyH: st.bodyH
        };
        drawFace(fo);
        drawBeard(fo);
        drawCrown(fo, st.crown, st.plume);

        // —— 手臂 + 武器 ——
        var aim = p.aimAngle;
        var flip = Math.cos(aim) < 0 ? -1 : 1;
        var shoulderX = dir * bw * 0.75;
        var shoulderY = -34 * st.bodyH;

        /* 挥击：刀刃真的在扫。swingP 从 0 走到 1，刀身角度从 +half 扫到 -half，
           再叠一层残影弧，玩家才看得出这一下的方向和范围。 */
        var halfArc = (p.swingArc || 0) * 0.5;
        var swingP = (p.swingT > 0 && p.swingDur > 0) ? 1 - p.swingT / p.swingDur : 0;
        var sweep = p.swingT > 0 ? (0.5 - swingP) * (p.swingArc || 0) * (p.swingDir || 1) : 0;
        var aimUse = aim + sweep;

        if (p.swingT > 0) {
            var sA0 = aim - halfArc * (p.swingDir || 1);
            var sA1 = aim + halfArc * (p.swingDir || 1);
            var loA = Math.min(sA0, sA1), hiA = Math.max(sA0, sA1);
            var kS = p.swingT / p.swingDur;
            var arcY = -30 * st.bodyH;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.32 * kS;
            ctx.strokeStyle = ch.color;
            ctx.lineWidth = 9 * kS + 3;
            ctx.beginPath();
            ctx.arc(0, arcY, p.swingReach * 0.8, loA, hiA);
            ctx.stroke();
            ctx.globalAlpha = 0.75 * kS;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(0, arcY, p.swingReach * 0.86, loA, hiA);
            ctx.stroke();
            ctx.restore();
        }

        // 后臂
        bone(ctx, -dir * bw * 0.6, shoulderY + 2, -dir * bw * 0.3, shoulderY + 12, 4.4, col('#1a2033', flash), ink);

        /* 刘备的双股剑：副手那柄斜持在身后，才真的"双持" */
        if (ch.id === 'liubei') {
            ctx.save();
            ctx.translate(-dir * bw * 0.3, shoulderY + 13);
            ctx.rotate(dir * (2.55 + Math.sin(p.time * 2) * 0.05));
            ctx.scale(1, dir);
            drawWeapon(ctx, 'twinblade', ch.color, ch.color2, flash, 22);
            ctx.restore();
        }

        // 前臂跟随刀锋（挥击时用的是扫动后的角度）
        var handX = shoulderX + Math.cos(aimUse) * 11;
        var handY = shoulderY + Math.sin(aimUse) * 11 + 2;
        bone(ctx, shoulderX, shoulderY, handX, handY, 4.8, col('#232c47', flash), ink);

        ctx.save();
        ctx.translate(handX, handY);
        ctx.rotate(aimUse);
        ctx.scale(flip, 1);
        // 兵器长度必须和命中距离对得上，否则"看着够到、判定够不到"
        var wkind = ch.weapon.heavy ? 'guandao' : (ch.weapon.shotgun ? 'spear' : (ch.weapon.fast ? 'railgun' : 'twinblade'));
        var wlen = (ch.weapon.reach || 56) - 12;
        drawWeapon(ctx, wkind, ch.color, ch.color2, flash, wlen);
        ctx.restore();

        // 刃光：只在挥击瞬间亮一下，位置贴刀尖
        if (p.muzzle > 0 && p.swingT > 0) {
            var mx = handX + Math.cos(aimUse) * (wlen * 0.92);
            var my = handY + Math.sin(aimUse) * (wlen * 0.92);
            ctx.globalAlpha = Math.min(1, p.muzzle);
            N.dot(ctx, mx, my, 3 + p.muzzle * 8, c2, 1);
            ctx.globalAlpha = 1;
        }

        // 角色主色外轮廓辉光（仅躯干，控制开销）
        if (flash <= 0) {
            ctx.globalAlpha = 0.16;
            ctx.strokeStyle = c1;
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.ellipse(0, -30 * st.bodyH, bw * 1.25, 16 * st.bodyH, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        ctx.restore();
    };

    /* ---------------- 敌人 ---------------- */
    S.drawEnemy = function (ctx, e) {
        var flash = e.flash;
        var c1 = col(e.def.color, flash);
        var c2 = col(e.def.color2, flash);
        var ink = col('#05030d', flash);
        var dark = col('#10121f', flash);

        ctx.save();
        ctx.translate(e.x, e.y);

        // 影子
        if (!e.def.flying) {
            ctx.globalAlpha = 0.3;
            ellipse(ctx, 0, 2, e.def.w * 0.42, 3.6, '#000');
            ctx.globalAlpha = 1;
        }

        var t = e.time;
        var dir = e.dir;

        switch (e.def.behavior) {
            case 'chaser': {   // 侦察蜂：菱形机体 + 旋翼
                var bob = Math.sin(t * 4) * 3;
                ctx.translate(0, -18 + bob);
                poly(ctx, [[0, -12], [13, 0], [0, 12], [-13, 0]], dark, c1, 2);
                ellipse(ctx, dir * 3, 0, 4.4, 3.4, col('#1a0620', flash), c2, 1.2);
                N.dot(ctx, dir * 3, 0, 1.7, c2, 1);
                for (var i = 0; i < 2; i++) {
                    var sgn = i ? 1 : -1;
                    N.line(ctx, sgn * 11, -3, sgn * 17, -8 + Math.sin(t * 20) * 2, c2, 1.4, 0.85);
                    N.dot(ctx, sgn * 17, -8 + Math.sin(t * 20) * 2, 1.3, c2, 0.8);
                }
                break;
            }
            case 'shooter': {  // 赛博兵
                bone(ctx, -4, -16, -6, 0, 5, dark, ink);
                bone(ctx, 4, -16, 6, 0, 5, dark, ink);
                poly(ctx, [[-9, -16], [9, -16], [7, -34], [-7, -34]], dark, c1, 1.8);
                N.dot(ctx, 0, -27, 1.8, c2, 1);
                ellipse(ctx, 0, -41, 7.5, 7.5, dark, c1, 1.6);
                ctx.fillStyle = c2;
                ctx.fillRect(dir * 1.4 - 3.4, -43, 6.8, 2.6);
                // 枪
                ctx.strokeStyle = col('#2a3350', flash); ctx.lineWidth = 3.4;
                ctx.beginPath(); ctx.moveTo(dir * 5, -28); ctx.lineTo(dir * 18, -26); ctx.stroke();
                N.dot(ctx, dir * 18, -26, 1.6, c1, 0.9);
                break;
            }
            case 'rusher': {   // 突袭者：前倾双刃
                var sw = Math.sin(t * 12) * 5;
                bone(ctx, -3, -15, -8 - sw, 0, 5, dark, ink);
                bone(ctx, 3, -15, 8 + sw, 0, 5, dark, ink);
                poly(ctx, [[-8, -14], [8, -14], [6, -30], [-6, -30]], dark, c1, 1.8);
                ellipse(ctx, dir * 2, -36, 6.6, 6.2, dark, c1, 1.5);
                N.dot(ctx, dir * 3, -36, 1.5, c2, 1);
                // 双刃
                for (var k = 0; k < 2; k++) {
                    ctx.strokeStyle = c2; ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(dir * 7, -26 + k * 8);
                    ctx.lineTo(dir * 22, -30 + k * 10 + Math.sin(t * 9 + k) * 3);
                    ctx.stroke();
                }
                break;
            }
            case 'turret': {   // 哨戒炮
                var ang = e.aim;
                ctx.fillStyle = dark;
                ctx.beginPath(); ctx.arc(0, 0, 15, Math.PI, 0); ctx.fill();
                ctx.strokeStyle = c1; ctx.lineWidth = 2; ctx.stroke();
                ctx.save();
                ctx.rotate(ang);
                ctx.strokeStyle = col('#232c47', flash); ctx.lineWidth = 7;
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22, 0); ctx.stroke();
                ctx.strokeStyle = c2; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(22, 0); ctx.stroke();
                ctx.restore();
                N.dot(ctx, 0, -4, 4, c2, 1);
                for (var j = 0; j < 3; j++) {
                    var a = Math.PI * 0.15 + j * Math.PI * 0.35;
                    bone(ctx, Math.cos(a) * 12, Math.sin(a) * 5, Math.cos(a) * 18, 2, 3.4, dark, ink);
                }
                break;
            }
            case 'bomber': {   // 自爆虫
                var pulse = 0.7 + Math.sin(t * 9) * 0.3;
                ctx.translate(0, -14 + Math.sin(t * 3) * 2);
                ellipse(ctx, 0, 0, 12, 12, dark, c1, 2);
                ctx.globalAlpha = pulse * 0.8;
                ellipse(ctx, 0, 0, 6 + pulse * 3, 6 + pulse * 3, c2);
                ctx.globalAlpha = 1;
                N.dot(ctx, 0, 0, 2.2, col('#ffffff', flash), 1);
                ctx.strokeStyle = c1; ctx.lineWidth = 1.6;
                ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(4, -18, -2, -22); ctx.stroke();
                break;
            }
            case 'sniper': {   // 狙击机
                bone(ctx, -4, -15, -6, 0, 4.6, dark, ink);
                bone(ctx, 4, -15, 6, 0, 4.6, dark, ink);
                poly(ctx, [[-7, -14], [7, -14], [6, -32], [-6, -32]], dark, c1, 1.6);
                ellipse(ctx, 0, -38, 6.4, 6.4, dark, c1, 1.4);
                N.dot(ctx, dir * 3, -38, 1.6, c2, 1);
                ctx.save();
                ctx.translate(0, -27);
                ctx.rotate(e.aim);
                ctx.strokeStyle = col('#2a3350', flash); ctx.lineWidth = 3;
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(30, 0); ctx.stroke();
                ctx.strokeStyle = c2; ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(30, 0); ctx.stroke();
                ctx.restore();
                break;
            }
            case 'shielder': { // 盾卫
                bone(ctx, -5, -18, -7, 0, 6, dark, ink);
                bone(ctx, 5, -18, 7, 0, 6, dark, ink);
                poly(ctx, [[-11, -18], [11, -18], [9, -38], [-9, -38]], dark, c1, 2);
                ellipse(ctx, 0, -46, 7.6, 7.6, dark, c1, 1.6);
                N.dot(ctx, dir * 2, -46, 1.6, c2, 1);
                // 大盾
                ctx.save();
                ctx.translate(dir * 13, -28);
                ctx.fillStyle = col('#1d2740', flash);
                ctx.strokeStyle = c2; ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.roundRect ? ctx.roundRect(-5, -18, 10, 34, 3) : ctx.rect(-5, -18, 10, 34);
                ctx.fill(); ctx.stroke();
                ctx.globalAlpha = 0.4;
                ctx.fillStyle = c1;
                ctx.fillRect(-3, -14, 6, 26);
                ctx.globalAlpha = 1;
                ctx.restore();
                break;
            }
            case 'orbiter': {  // 浮游炮
                var orbit = t * 2.4;
                ctx.translate(0, -20 + Math.sin(t * 2.6) * 3);
                N.circle(ctx, 0, 0, 9, c1, 2, 0.9);
                N.dot(ctx, 0, 0, 3.4, c2, 1);
                for (var m = 0; m < 3; m++) {
                    var oa = orbit + m * Math.PI * 2 / 3;
                    var ox = Math.cos(oa) * 14, oy = Math.sin(oa) * 8;
                    N.dot(ctx, ox, oy, 1.8, c2, 0.9);
                    N.line(ctx, Math.cos(oa) * 7, Math.sin(oa) * 4, ox, oy, c1, 1, 0.5);
                }
                break;
            }
            case 'jumper': {   // 机械蛛
                var legT = t * 10;
                ctx.translate(0, -11);
                for (var n = 0; n < 4; n++) {
                    var side = n < 2 ? -1 : 1;
                    var lx = side * (6 + n % 2 * 5);
                    var ph = Math.sin(legT + n * 1.7) * 4;
                    bone(ctx, lx, 0, lx * 1.9, 9 + ph, 3, dark, ink);
                }
                ellipse(ctx, 0, 0, 14, 8, dark, c1, 1.8);
                N.dot(ctx, dir * 7, -1, 2.2, c2, 1);
                break;
            }
            case 'duelist': {  // 刀锋兵：单刀前压，起手抬刀、挥出前压
                bone(ctx, -3, -16, -5, 0, 4.6, dark, ink);
                bone(ctx, 3, -16, 5, 0, 4.6, dark, ink);
                poly(ctx, [[-8, -16], [8, -16], [6, -34], [-6, -34]], dark, c1, 1.8);
                ellipse(ctx, -8, -33, 4.4, 3.6, col('#2a1622', flash), c1, 1.1);
                ellipse(ctx, 8, -33, 4.4, 3.6, col('#2a1622', flash), c1, 1.1);
                ellipse(ctx, dir * 1, -41, 6.4, 6.6, dark, c1, 1.5);
                ctx.fillStyle = c2;
                ctx.fillRect(dir * 1 - 3.2, -43, 6.4, 2.4);

                var dr = e.state === 'windup' ? -0.95 : (e.state === 'strike' ? 0.3 : -0.25);
                ctx.save();
                ctx.translate(0, -27);
                ctx.scale(dir, 1);
                ctx.rotate(dr);
                ctx.strokeStyle = col('#2a3350', flash); ctx.lineWidth = 3;
                ctx.beginPath(); ctx.moveTo(-5, 5); ctx.lineTo(13, -2); ctx.stroke();
                ctx.strokeStyle = c2; ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.moveTo(11, -2);
                ctx.quadraticCurveTo(21, -9, 29, -15);
                ctx.stroke();
                ctx.restore();
                break;
            }
            case 'brute': {    // 重甲刀兵：宽肩、巨刀，剪影比普通兵重一倍
                bone(ctx, -6, -20, -9, 0, 7, dark, ink);
                bone(ctx, 6, -20, 9, 0, 7, dark, ink);
                poly(ctx, [[-13, -20], [13, -20], [11, -42], [-11, -42]], dark, c1, 2.2);
                poly(ctx, [[-8, -38], [8, -38], [6, -23], [-6, -23]],
                    col('#1a0f14', flash), c2, 1.2);
                ellipse(ctx, -13, -40, 7, 6, col('#2a1a14', flash), c1, 1.6);
                ellipse(ctx, 13, -40, 7, 6, col('#2a1a14', flash), c2, 1.6);
                poly(ctx, [[-7, -44], [7, -44], [6, -56], [-6, -56]], dark, c1, 1.6);
                ctx.fillStyle = c2;
                ctx.fillRect(dir * 1 - 4, -50, 8, 2.6);

                var br = e.state === 'windup' ? -1.05 : (e.state === 'strike' ? 0.35 : -0.4);
                ctx.save();
                ctx.translate(0, -34);
                ctx.scale(dir, 1);
                ctx.rotate(br);
                ctx.strokeStyle = col('#2a3350', flash); ctx.lineWidth = 4.4;
                ctx.beginPath(); ctx.moveTo(-7, 7); ctx.lineTo(16, -4); ctx.stroke();
                poly(ctx, [[14, -8], [37, -19], [42, -4], [16, 4]],
                    col('#3a2a2a', flash), c2, 2);
                ctx.restore();
                break;
            }
            case 'support': {  // 医疗机
                ctx.translate(0, -22 + Math.sin(t * 2) * 3);
                ellipse(ctx, 0, 0, 11, 9, dark, c1, 1.8);
                ctx.strokeStyle = c2; ctx.lineWidth = 2.4;
                ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.stroke();
                ctx.globalAlpha = 0.22 + Math.sin(t * 3) * 0.1;
                ellipse(ctx, 0, 0, 18, 15, c2);
                ctx.globalAlpha = 1;
                break;
            }
        }

        // 精英光环
        if (e.affix) {
            ctx.globalAlpha = 0.35 + Math.sin(t * 5) * 0.12;
            ctx.strokeStyle = e.affix.color;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.ellipse(0, -e.def.h * 0.5, e.def.w * 0.72, e.def.h * 0.62, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        ctx.restore();

        // 血条（受伤后显示）
        if (e.showHp > 0 && e.hp < e.maxHp) {
            var bw = Math.max(26, e.def.w * 0.9);
            var bx = e.x - bw / 2;
            var by = e.y - e.def.h - 10;
            ctx.globalAlpha = 0.7;
            ctx.fillStyle = '#0a0614';
            ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
            ctx.globalAlpha = 1;
            ctx.fillStyle = e.affix ? e.affix.color : '#ff4b5c';
            ctx.fillRect(bx, by, bw * U.clamp(e.hp / e.maxHp, 0, 1), 3);
        }

        // 状态图标
        if (e.burn > 0) N.dot(ctx, e.x + e.def.w * 0.4, e.y - e.def.h - 16, 2, '#ff8a3d', 0.9);
        if (e.slow > 0) N.dot(ctx, e.x - e.def.w * 0.4, e.y - e.def.h - 16, 2, '#8ff9ff', 0.9);
    };

    /* ---------------- 首领 ---------------- */
    S.drawBoss = function (ctx, b) {
        var flash = b.flash;
        var c1 = col(b.def.color, flash);
        var c2 = col(b.def.color2, flash);
        var ink = col('#04030c', flash);
        var dark = col('#131024', flash);

        ctx.save();
        ctx.translate(b.x, b.y);

        ctx.globalAlpha = 0.4;
        ellipse(ctx, 0, 3, b.def.w * 0.52, 7, '#000');
        ctx.globalAlpha = 1;

        var t = b.time;
        var dir = b.dir;
        var bob = Math.sin(t * 1.8) * 2;
        ctx.translate(0, bob);

        var W = b.def.w, H = b.def.h;

        // 背后的光环 / 义体环
        ctx.globalAlpha = 0.35 + Math.sin(t * 2) * 0.1;
        ctx.strokeStyle = c1;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -H * 0.55, W * 0.78, H * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (var i = 0; i < 6; i++) {
            var a = t * 0.9 + i * Math.PI / 3;
            N.dot(ctx, Math.cos(a) * W * 0.78, -H * 0.55 + Math.sin(a) * H * 0.42, 2.2, c2, 0.9);
        }
        ctx.globalAlpha = 1;

        // 腿
        bone(ctx, -W * 0.20, -H * 0.42, -W * 0.26, -2, 12, dark, ink);
        bone(ctx, W * 0.20, -H * 0.42, W * 0.26, -2, 12, dark, ink);
        // 脚
        poly(ctx, [[-W * 0.34, -2], [-W * 0.14, -2], [-W * 0.14, 4], [-W * 0.38, 4]], dark, c1, 1.6);
        poly(ctx, [[W * 0.14, -2], [W * 0.36, -2], [W * 0.40, 4], [W * 0.14, 4]], dark, c1, 1.6);

        // 躯干
        poly(ctx, [
            [-W * 0.30, -H * 0.40], [W * 0.30, -H * 0.40],
            [W * 0.36, -H * 0.54], [W * 0.30, -H * 0.74],
            [-W * 0.30, -H * 0.74], [-W * 0.36, -H * 0.54]
        ], dark, ink, 2.6);

        // 装甲板
        poly(ctx, [
            [-W * 0.26, -H * 0.46], [W * 0.12, -H * 0.46],
            [W * 0.16, -H * 0.62], [-W * 0.28, -H * 0.62]
        ], col('#1c2240', flash), c1, 1.4);

        // 胸口核心
        var coreY = -H * 0.58;
        var pulse = 1 + Math.sin(t * 4) * 0.16;
        N.dot(ctx, 0, coreY, 5.5 * pulse, c2, 1);
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = c1; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, coreY, 12, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;

        // 肩甲
        ellipse(ctx, -W * 0.34, -H * 0.72, 15, 12, col('#1a1e36', flash), c1, 2);
        ellipse(ctx, W * 0.34, -H * 0.72, 15, 12, col('#1a1e36', flash), c1, 2);
        N.dot(ctx, -W * 0.34, -H * 0.72, 2.4, c2, 0.9);
        N.dot(ctx, W * 0.34, -H * 0.72, 2.4, c2, 0.9);

        // 头
        var headY = -H * 0.84;
        ellipse(ctx, 0, headY, W * 0.19, W * 0.20, dark, c1, 2.2);
        // 面罩
        poly(ctx, [
            [-W * 0.16, headY + 2], [W * 0.16, headY + 2],
            [W * 0.12, headY + W * 0.19], [-W * 0.12, headY + W * 0.19]
        ], col('#0e1020', flash), c1, 1.2);
        // 眼
        N.dot(ctx, dir * W * 0.06, headY - 2, 2.4, c2, 1);
        N.dot(ctx, -dir * W * 0.09, headY - 2, 1.6, c2, 0.7);

        // 专属标志
        if (b.def.id === 'xiahou') {
            // 独眼罩 + 巨斧
            ctx.strokeStyle = ink; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(-W * 0.18, headY - 5); ctx.lineTo(W * 0.05, headY + 4); ctx.stroke();
            ctx.save();
            ctx.translate(dir * W * 0.3, -H * 0.50);
            ctx.rotate(dir > 0 ? -0.5 : Math.PI + 0.5);
            ctx.strokeStyle = ink; ctx.lineWidth = 8;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(46, 0); ctx.stroke();
            poly(ctx, [[28, -6], [52, -30], [58, -6], [46, 10]], col('#2a1020', flash), c2, 2);
            ctx.restore();
        } else if (b.def.id === 'zhangliao') {
            // 双短刃
            for (var k = -1; k <= 1; k += 2) {
                ctx.save();
                ctx.translate(k * W * 0.34, -H * 0.50);
                ctx.rotate(k * 0.85 + Math.sin(t * 6) * 0.1);
                poly(ctx, [[-3, 0], [26, -5], [34, 0], [26, 5]], col('#16224a', flash), c2, 1.6);
                ctx.restore();
            }
        } else if (b.def.id === 'xuchu') {
            // 巨锤
            ctx.save();
            ctx.translate(dir * W * 0.36, -H * 0.48);
            ctx.rotate(dir > 0 ? -0.35 : Math.PI + 0.35);
            ctx.strokeStyle = ink; ctx.lineWidth = 9;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(52, 0); ctx.stroke();
            ctx.fillStyle = col('#2a1830', flash);
            ctx.strokeStyle = c2; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.roundRect ? ctx.roundRect(44, -20, 26, 40, 5) : ctx.rect(44, -20, 26, 40);
            ctx.fill(); ctx.stroke();
            ctx.restore();
        } else if (b.def.id === 'simayi') {
            // 浮空法袍 + 面具
            ctx.globalAlpha = 0.5;
            ctx.strokeStyle = c1; ctx.lineWidth = 2;
            for (var m = 0; m < 3; m++) {
                ctx.beginPath();
                ctx.ellipse(0, -H * 0.4 + m * 16, W * 0.4 - m * 6, 6, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
            N.diamond(ctx, 0, headY - W * 0.28, 6, c2, 2, 1);
        } else if (b.def.id === 'caocao') {
            // 王冠 + 双剑 + 披风
            poly(ctx, [
                [-W * 0.20, headY - W * 0.15], [W * 0.20, headY - W * 0.15],
                [W * 0.14, headY - W * 0.34], [-W * 0.14, headY - W * 0.34]
            ], col('#3a2408', flash), c2, 1.6);
            for (var p2 = -1; p2 <= 1; p2++) {
                poly(ctx, [
                    [p2 * W * 0.10 - 3, headY - W * 0.33],
                    [p2 * W * 0.10 + 3, headY - W * 0.33],
                    [p2 * W * 0.10, headY - W * 0.50]
                ], c2, null);
            }
            ctx.fillStyle = U.rgba('#ff2f8e', 0.18);
            ctx.beginPath();
            ctx.moveTo(-W * 0.3, -H * 0.72);
            ctx.quadraticCurveTo(-W * 0.72, -H * 0.4, -W * 0.5, -H * 0.04);
            ctx.lineTo(-W * 0.1, -H * 0.2);
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();
    };

    /* ---------------- 掉落物 / 图标 ---------------- */
    S.drawPickup = function (ctx, p) {
        var t = p.time;
        ctx.save();
        ctx.translate(p.x, p.y + Math.sin(t * 4) * 3);
        var c = p.color;
        if (p.kind === 'coin') {
            N.diamond(ctx, 0, 0, 6, c, 2, 1);
            N.dot(ctx, 0, 0, 1.6, '#ffffff', 0.9);
        } else if (p.kind === 'hp') {
            ctx.strokeStyle = c; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.stroke();
            N.circle(ctx, 0, 0, 9, c, 1.4, 0.7);
        } else if (p.kind === 'shield') {
            poly(ctx, [[0, -8], [7, -4], [7, 4], [0, 9], [-7, 4], [-7, -4]], U.rgba(c, 0.25), c, 1.8);
        } else if (p.kind === 'item') {
            N.chamferRect(ctx, -10, -10, 20, 20, 4, c, 1.8, 1, U.rgba(c, 0.12));
            N.text(ctx, p.glyph || '?', 0, 4, { size: 13, color: c, align: 'center', weight: 700 });
        }
        ctx.restore();
    };

    G.Sprites = S;
})();
