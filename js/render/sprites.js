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
    /* 在已旋转到瞄准方向的坐标系里绘制，枪口朝 +x */
    function drawWeapon(ctx, kind, color, color2, flash, len) {
        var c1 = col(color, flash), c2 = col(color2, flash);
        var ink = col('#0a0818', flash);

        if (kind === 'twinblade') {
            // 双股脉冲刃：短枪身 + 双叉能量刃
            ctx.strokeStyle = ink; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(len, 0); ctx.stroke();
            ctx.strokeStyle = c1; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(len * 0.72, 0); ctx.stroke();
            ctx.strokeStyle = c2; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(len * 0.6, 0); ctx.lineTo(len, -4); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(len * 0.6, 0); ctx.lineTo(len, 4); ctx.stroke();
            N.dot(ctx, len * 0.6, 0, 2.6, c2, 1);
        } else if (kind === 'guandao') {
            // 偃月刀：长杆 + 月牙刃
            ctx.strokeStyle = ink; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(len, 0); ctx.stroke();
            ctx.strokeStyle = c1; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(len - 4, 0); ctx.stroke();
            ctx.fillStyle = col('#08201a', flash);
            ctx.beginPath();
            ctx.moveTo(len - 20, 0);
            ctx.quadraticCurveTo(len - 6, -22, len + 8, -10);
            ctx.quadraticCurveTo(len - 2, -4, len - 2, 0);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = c2; ctx.lineWidth = 2;
            ctx.stroke();
            N.dot(ctx, len - 8, -6, 2, c2, 1);
        } else if (kind === 'spear') {
            // 蛇矛：长杆 + 三叉蛇形刃
            ctx.strokeStyle = ink; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(len, 0); ctx.stroke();
            ctx.strokeStyle = c1; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(len - 6, 0); ctx.stroke();
            ctx.strokeStyle = c2; ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(len - 12, 0);
            ctx.quadraticCurveTo(len - 4, -8, len + 4, 0);
            ctx.quadraticCurveTo(len - 4, 8, len - 12, 0);
            ctx.stroke();
            ctx.beginPath(); ctx.moveTo(len - 10, -6); ctx.lineTo(len + 2, -9); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(len - 10, 6); ctx.lineTo(len + 2, 9); ctx.stroke();
        } else if (kind === 'railgun') {
            // 磁轨枪：细长轨道 + 磁环
            ctx.strokeStyle = ink; ctx.lineWidth = 7;
            ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(len + 4, 0); ctx.stroke();
            ctx.strokeStyle = c1; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(len + 2, 0); ctx.stroke();
            ctx.strokeStyle = c2; ctx.lineWidth = 1.4;
            for (var i = 0; i < 3; i++) {
                var rx = len * 0.45 + i * 7;
                ctx.beginPath(); ctx.moveTo(rx, -5); ctx.lineTo(rx, 5); ctx.stroke();
            }
            N.dot(ctx, len + 3, 0, 2.4, c2, 1);
        }
    }

    /* ---------------- 玩家 ---------------- */
    var CHAR_STYLE = {
        liubei: { bodyW: 1.0, bodyH: 1.0, headR: 10.5, crown: 'ring', cape: true },
        guanyu: { bodyW: 1.10, bodyH: 1.04, headR: 10.5, crown: 'scarf', beard: true, robe: true },
        zhangfei: { bodyW: 1.24, bodyH: 1.02, headR: 11, crown: 'band', beard: 'big' },
        zhaoyun: { bodyW: 0.93, bodyH: 1.02, headR: 10, crown: 'helm', plume: true }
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
            ctx.fillStyle = col(st.robe ? '#123326' : '#10233d', flash);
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
        ellipse(ctx, -dir * bw * 1.05, -35 * st.bodyH, 5.6, 4.6, col('#1a2440', flash), c1, 1.3);
        ellipse(ctx, dir * bw * 0.8, -35 * st.bodyH, 4.6, 4, col('#1a2440', flash), c2, 1.1);

        // —— 头 ——
        var headY = -47 * st.bodyH;
        var hr = st.headR;
        // 脖子
        bone(ctx, 0, -36 * st.bodyH, 0, headY + hr * 0.7, 5, col('#2a3350', flash), ink);

        // 头巾 / 头盔底色
        ellipse(ctx, 0, headY, hr, hr * 1.02, col('#20263c', flash), ink, 2);

        // 面部（朝向前方）
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, headY, hr, hr * 1.02, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = skin;
        ctx.fillRect(dir > 0 ? -2 : -hr, headY - 4, hr * 2, hr * 2);
        ctx.restore();

        // 面罩（下半脸）
        poly(ctx, [
            [-hr * 0.9, headY + 2], [hr * 0.9, headY + 2],
            [hr * 0.75, headY + hr * 0.95], [-hr * 0.75, headY + hr * 0.95]
        ], col('#121828', flash), c1, 1);

        // 眼睛（发光）
        var eyeY = headY - 0.5;
        var ex = dir * 4.2;
        ctx.fillStyle = col('#04121a', flash);
        ctx.fillRect(ex - 3.4, eyeY - 2.2, 6.8, 4.2);
        N.dot(ctx, ex, eyeY, 1.5, c2, 1);
        if (ch.id !== 'xiahou') {
            N.dot(ctx, ex - dir * 6, eyeY, 1.1, c2, 0.6);
        }

        // —— 头饰差异 ——
        if (st.crown === 'ring') {
            // 刘备：汉室金冠
            ctx.strokeStyle = c1; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.ellipse(0, headY - hr * 0.55, hr * 0.92, hr * 0.42, 0, Math.PI, 0); ctx.stroke();
            poly(ctx, [[-3, headY - hr * 0.98], [3, headY - hr * 0.98], [0, headY - hr * 1.45]], c1, null);
            N.dot(ctx, 0, headY - hr * 1.2, 1.8, c1, 1);
        } else if (st.crown === 'scarf') {
            // 关羽：绿巾 + 长须
            poly(ctx, [
                [-hr, headY - hr * 0.35], [hr, headY - hr * 0.35],
                [hr * 0.8, headY - hr * 1.12], [-hr * 0.8, headY - hr * 1.12]
            ], col('#14432e', flash), c1, 1.4);
            // 飘带
            ctx.strokeStyle = c1; ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(-dir * hr * 0.7, headY - hr * 0.8);
            ctx.quadraticCurveTo(-dir * (hr + 8), headY - hr * 0.4 + Math.sin(p.time * 4) * 3, -dir * (hr + 14), headY + 2);
            ctx.stroke();
            // 长须
            if (st.beard) {
                ctx.fillStyle = col('#1c4a33', flash);
                ctx.beginPath();
                ctx.moveTo(-hr * 0.5, headY + hr * 0.5);
                ctx.quadraticCurveTo(dir * 2, headY + hr * 1.5, -dir * 1, headY + hr * 2.3);
                ctx.quadraticCurveTo(-dir * 6, headY + hr * 1.4, -hr * 0.5, headY + hr * 0.5);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = c1; ctx.lineWidth = 1; ctx.stroke();
            }
        } else if (st.crown === 'band') {
            // 张飞：黑巾 + 怒目 + 大胡
            poly(ctx, [
                [-hr, headY - hr * 0.3], [hr, headY - hr * 0.3],
                [hr * 0.85, headY - hr * 1.05], [-hr * 0.85, headY - hr * 1.05]
            ], col('#241a3a', flash), c2, 1.4);
            ctx.strokeStyle = c2; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(-hr * 0.8, headY - hr * 0.9); ctx.lineTo(hr * 0.8, headY - hr * 0.9); ctx.stroke();
            // 胡须
            ctx.fillStyle = col('#2a1c44', flash);
            ctx.beginPath();
            ctx.moveTo(-hr * 0.85, headY + hr * 0.25);
            ctx.quadraticCurveTo(0, headY + hr * 1.7, hr * 0.85, headY + hr * 0.25);
            ctx.quadraticCurveTo(0, headY + hr * 1.05, -hr * 0.85, headY + hr * 0.25);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = c2; ctx.lineWidth = 1; ctx.stroke();
        } else if (st.crown === 'helm') {
            // 赵云：银盔 + 白缨
            ctx.fillStyle = col('#3a4a68', flash);
            ctx.beginPath();
            ctx.moveTo(-hr, headY - hr * 0.2);
            ctx.quadraticCurveTo(0, headY - hr * 1.5, hr, headY - hr * 0.2);
            ctx.lineTo(hr * 0.9, headY - hr * 0.55);
            ctx.quadraticCurveTo(0, headY - hr * 1.15, -hr * 0.9, headY - hr * 0.55);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = c1; ctx.lineWidth = 1.4; ctx.stroke();
            // 缨
            ctx.strokeStyle = c2; ctx.lineWidth = 2.2;
            for (var k = -1; k <= 1; k++) {
                ctx.beginPath();
                ctx.moveTo(dir * 2, headY - hr * 0.9);
                ctx.quadraticCurveTo(dir * (6 + k * 2), headY - hr * 1.5, dir * (3 + k * 5), headY - hr * 1.9 + Math.sin(p.time * 6 + k) * 1.5);
                ctx.stroke();
            }
        }

        // —— 手臂 + 武器 ——
        var aim = p.aimAngle;
        var flip = Math.cos(aim) < 0 ? -1 : 1;
        var shoulderX = dir * bw * 0.75;
        var shoulderY = -34 * st.bodyH;

        // 后臂
        bone(ctx, -dir * bw * 0.6, shoulderY + 2, -dir * bw * 0.3, shoulderY + 12, 4.4, col('#1a2033', flash), ink);

        // 前臂跟随瞄准
        var handX = shoulderX + Math.cos(aim) * 11;
        var handY = shoulderY + Math.sin(aim) * 11 + 2;
        bone(ctx, shoulderX, shoulderY, handX, handY, 4.8, col('#232c47', flash), ink);

        ctx.save();
        ctx.translate(handX, handY);
        ctx.rotate(aim);
        ctx.scale(flip, 1);
        var wkind = ch.weapon.heavy ? 'guandao' : (ch.weapon.shotgun ? 'spear' : (ch.weapon.fast ? 'railgun' : 'twinblade'));
        drawWeapon(ctx, wkind, ch.color, ch.color2, flash, ch.weapon.heavy ? 40 : (ch.weapon.shotgun ? 34 : 26));
        ctx.restore();

        // 枪口火光
        if (p.muzzle > 0) {
            var mx = handX + Math.cos(aim) * 28;
            var my = handY + Math.sin(aim) * 28;
            ctx.globalAlpha = p.muzzle * 3;
            N.dot(ctx, mx, my, 3.4 + p.muzzle * 14, c2, 1);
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
