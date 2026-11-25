/* ============================================================
 * HUD：生命 / 护盾 / 技能冷却 / 纪念品墙 / 小地图 / 首领血条
 * 所有反复出现的小图标首次绘制时烘焙成精灵（3x 超采样），
 * 运行时只做 drawImage —— 软件光栅化下路径数比像素数更吃帧率。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;
    var N = G.Neon;
    var PAL = N.PAL;

    var W = 960, H = 540;

    var TYPE_COLOR = {
        start: '#35f2e6',
        combat: '#7c93b8',
        elite: '#ff2f8e',
        shop: '#ffc94a',
        treasure: '#c6ff4a',
        boss: '#ff4b5c'
    };

    var HUD = {
        toasts: [],
        _glyph: {}
    };

    /* 深底 + 彩色描边：避免背景的霓虹招牌透过 HUD 干扰阅读 */
    function panel(ctx, x, y, w, h, cut, border, alpha, bgA) {
        N.chamferRect(ctx, x, y, w, h, cut, '#06030f', 0, 1,
            bgA === undefined ? 0.92 : bgA);
        if (border) {
            N.chamferRect(ctx, x, y, w, h, cut, border, 1.2,
                alpha === undefined ? 1 : alpha);
        }
    }

    /* ---------- 图标烘焙 ---------- */
    function glyphSprite(ch, color, size, fontPx) {
        size = size || 26;
        fontPx = fontPx || 14;
        var key = ch + '|' + color + '|' + size + '|' + fontPx;
        if (HUD._glyph[key]) return HUD._glyph[key];

        var S = 3;                              // 超采样倍数
        var c = document.createElement('canvas');
        c.width = size * S;
        c.height = size * S;
        var g = c.getContext('2d');
        g.setTransform(S, 0, 0, S, 0, 0);
        g.font = '700 ' + fontPx + 'px "Noto Sans SC","Microsoft YaHei",sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.shadowColor = color;
        g.shadowBlur = 5;
        g.fillStyle = color;
        g.fillText(ch, size / 2, size / 2 + 1);

        HUD._glyph[key] = c;
        return c;
    }

    function clip(str, max) {
        if (!str) return '';
        return str.length > max ? str.substr(0, max - 1) + '\u2026' : str;
    }

    /* ---------- 提示条 ---------- */
    HUD.toast = function (title, color, desc, glyph) {
        HUD.toasts.push({
            title: title,
            color: color || PAL.white,
            desc: desc || '',
            glyph: glyph || '',
            life: 2.8,
            maxLife: 2.8,
            t: 0
        });
        if (HUD.toasts.length > 3) HUD.toasts.shift();
    };

    HUD.clearToasts = function () { HUD.toasts.length = 0; };

    HUD.update = function (dt) {
        for (var i = HUD.toasts.length - 1; i >= 0; i--) {
            var t = HUD.toasts[i];
            t.life -= dt;
            t.t += dt;
            if (t.life <= 0) HUD.toasts.splice(i, 1);
        }
    };

    /* ---------- 角色面板 ---------- */
    function drawPanel(ctx, run, player) {
        var ch = player.char;
        var x = 16, y = 14, w = 230, h = 58;

        panel(ctx, x, y, w, h, 8, ch.color, 0.5, 0.97);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = ch.color;
        ctx.fillRect(x + 1.5, y + 9, 2.2, h - 18);
        ctx.globalAlpha = 1;

        // 头像
        var ax = x + 10, ay = y + 7, as = 44;
        panel(ctx, ax, ay, as, as, 6, ch.color, 0.55, 0.72);
        var head = glyphSprite(ch.glyph, ch.color, 34, 20);
        ctx.drawImage(head, ax + 5, ay + 5, 34, 34);

        var tx = ax + as + 9;

        // 名字与称号
        N.text(ctx, ch.name, tx, y + 20, { size: 14, color: PAL.white, weight: 800 });
        N.text(ctx, ch.title, tx + 34, y + 20, {
            size: 9, color: U.rgba('#8ff9ff', 0.5), weight: 600
        });

        // 生命条
        var barW = x + w - 12 - tx;
        var ratio = U.clamp(player.hp / player.maxHp, 0, 1);
        var hpCol = ratio > 0.55 ? PAL.green : (ratio > 0.28 ? PAL.gold : PAL.red);
        N.bar(ctx, tx, y + 26, barW, 9, ratio, hpCol);

        // 护盾条
        if (player.maxShield > 0) {
            var sr = U.clamp(player.shield / player.maxShield, 0, 1);
            N.bar(ctx, tx, y + 38, barW, 4, sr, PAL.ice, '#0a1220');
        }

        // 数值
        N.text(ctx, Math.ceil(Math.max(0, player.hp)) + ' / ' + player.maxHp,
            tx + barW, y + 52, {
                size: 10, color: U.rgba('#cfe9ff', 0.82), align: 'right', mono: true, weight: 700
            });
        if (player.shield > 0) {
            N.text(ctx, '护盾 ' + Math.ceil(player.shield), tx, y + 52, {
                size: 9, color: PAL.ice, mono: true, weight: 700
            });
        }
    }

    /* ---------- 纪念品墙 ---------- */
    function drawItems(ctx, run) {
        var items = run.items || [];
        if (!items.length) return;

        var x0 = 16, y0 = 80, cell = 26, gap = 3, cols = 8;
        var maxShow = 24;
        var n = Math.min(items.length, maxShow);

        for (var i = 0; i < n; i++) {
            var it = items[i];
            var c = G.itemColor ? G.itemColor(it) : PAL.white;
            var cx = x0 + (i % cols) * (cell + gap);
            var cy = y0 + Math.floor(i / cols) * (cell + gap);
            panel(ctx, cx, cy, cell, cell, 4, c, 0.72, 0.9);
            var sp = glyphSprite(it.glyph || '?', c, cell, 13);
            ctx.drawImage(sp, cx, cy, cell, cell);
        }

        if (items.length > maxShow) {
            var cx2 = x0 + (maxShow % cols) * (cell + gap);
            var cy2 = y0 + Math.floor(maxShow / cols) * (cell + gap);
            panel(ctx, cx2, cy2, cell, cell, 4, PAL.ice, 0.55, 0.88);
            N.text(ctx, '+' + (items.length - maxShow), cx2 + cell / 2, cy2 + cell / 2 + 4, {
                size: 10, color: PAL.ice, align: 'center', mono: true, weight: 700
            });
        }
    }

    /* ---------- 小地图 ---------- */
    function isKnown(node) {
        if (node.visited) return true;
        var dirs = ['left', 'right', 'up', 'down'];
        for (var d = 0; d < 4; d++) {
            var nb = node.neighbors && node.neighbors[dirs[d]];
            if (nb && nb.visited) return true;
        }
        return false;
    }

    function drawMinimap(ctx, run, map) {
        if (!map) return;

        var mw = 152, mh = 96;
        var x = W - 16 - mw, y = 14;

        var floor = G.FLOORS[run.floorIdx];
        panel(ctx, x, y, mw, mh, 7, floor.bg.neon, 0.35, 0.9);
        N.text(ctx, 'F' + (run.floorIdx + 1), x + 9, y + 17, {
            size: 11, color: floor.bg.neon, weight: 800, mono: true
        });
        N.text(ctx, floor.name, x + 32, y + 17, {
            size: 10, color: U.rgba('#cfe9ff', 0.72), weight: 700
        });

        var gw = 26, gh = 19, ggap = 2;
        var totalW = 5 * gw + 4 * ggap;
        var gx0 = x + (mw - totalW) / 2;
        var gy0 = y + 27;

        var reveal = run.stats && run.stats.mapReveal;
        var i, n, cx, cy;

        // 连接线
        ctx.save();
        ctx.strokeStyle = 'rgba(120,150,200,0.22)';
        ctx.lineWidth = 1;
        for (i = 0; i < map.list.length; i++) {
            n = map.list[i];
            if (!n.visited) continue;
            cx = gx0 + n.gx * (gw + ggap);
            cy = gy0 + n.gy * (gh + ggap);
            if (n.neighbors.right && n.neighbors.right.visited) {
                ctx.beginPath();
                ctx.moveTo(cx + gw, cy + gh / 2);
                ctx.lineTo(cx + gw + ggap, cy + gh / 2);
                ctx.stroke();
            }
            if (n.neighbors.up && n.neighbors.up.visited) {
                ctx.beginPath();
                ctx.moveTo(cx + gw / 2, cy);
                ctx.lineTo(cx + gw / 2, cy - ggap);
                ctx.stroke();
            }
        }
        ctx.restore();

        // 房间格
        for (i = 0; i < map.list.length; i++) {
            n = map.list[i];
            if (!reveal && !isKnown(n)) continue;

            cx = gx0 + n.gx * (gw + ggap);
            cy = gy0 + n.gy * (gh + ggap);

            var col = TYPE_COLOR[n.type] || PAL.steel;
            var known = n.visited;
            var isCur = run.room && run.room.node === n;

            N.chamferRect(ctx, cx, cy, gw, gh, 3, col,
                0.9, known ? 0.95 : 0.3, known ? 0.26 : 0.06);

            // 类型标记
            ctx.save();
            ctx.globalAlpha = known ? 0.95 : 0.4;
            ctx.fillStyle = col;
            if (n.type === 'boss') {
                N.diamond(ctx, cx + gw / 2, cy + gh / 2, 4.5, col, 1.2, known ? 0.95 : 0.4);
            } else if (n.type === 'shop' || n.type === 'treasure') {
                ctx.fillRect(cx + gw / 2 - 3, cy + gh / 2 - 2, 6, 4);
            } else if (n.type === 'elite') {
                ctx.beginPath();
                ctx.arc(cx + gw / 2, cy + gh / 2, 3.2, 0, Math.PI * 2);
                ctx.fill();
            } else if (n.type === 'combat') {
                ctx.fillRect(cx + gw / 2 - 1.5, cy + gh / 2 - 1.5, 3, 3);
            }
            ctx.restore();

            // 当前房间
            if (isCur) {
                var pulse = 0.55 + Math.sin(run.time * 5) * 0.3;
                ctx.save();
                ctx.globalAlpha = pulse;
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.4;
                ctx.strokeRect(cx - 1.5, cy - 1.5, gw + 3, gh + 3);
                ctx.restore();
            }

            // 已清房间右上角小点
            if (known && n.cleared && n.type !== 'start') {
                ctx.save();
                ctx.globalAlpha = 0.6;
                ctx.fillStyle = PAL.green;
                ctx.fillRect(cx + gw - 4, cy + 2, 2, 2);
                ctx.restore();
            }
        }
    }

    /* ---------- 赛博币 ---------- */
    function drawCoins(ctx, run) {
        var x = W - 168, y = 120;
        panel(ctx, x, y, 152, 24, 5, PAL.gold, 0.35, 0.9);
        N.diamond(ctx, x + 14, y + 12, 5, PAL.gold, 1.5, 1);
        N.text(ctx, U.num(run.coins), x + 140, y + 16, {
            size: 13, color: PAL.gold, align: 'right', mono: true, weight: 800
        });
        N.text(ctx, '赛博币', x + 26, y + 16, {
            size: 9, color: U.rgba('#ffc94a', 0.6), weight: 600
        });
    }

    /* ---------- 技能冷却环 ---------- */
    function drawSkill(ctx, player) {
        var ch = player.char;
        var sk = ch.skill;
        var cx = W - 56, cy = H - 54, r = 24;

        var ratio = sk.cd > 0 ? U.clamp(1 - player.skillCd / sk.cd, 0, 1) : 1;
        var ready = ratio >= 1;

        ctx.globalAlpha = 0.94;
        ctx.fillStyle = '#06030f';
        ctx.beginPath();
        ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // 底环
        ctx.strokeStyle = 'rgba(70,90,130,0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        // 进度
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = ready ? ch.color2 : U.rgba(ch.color2, 0.6);
        ctx.lineWidth = ready ? 4 : 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();
        ctx.restore();

        // 就绪脉冲
        if (ready) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.2 + Math.sin(player.time * 6) * 0.12;
            ctx.strokeStyle = ch.color2;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // 中央技能字
        var logo = glyphSprite(sk.name.charAt(0), ready ? ch.color : PAL.steel, 26, 16);
        ctx.drawImage(logo, cx - 13, cy - 13, 26, 26);

        // 冷却倒计时
        if (!ready) {
            N.text(ctx, player.skillCd.toFixed(1), cx, cy + 5, {
                size: 13, color: PAL.white, align: 'center', mono: true, weight: 800
            });
        }

        // 键位
        N.chamferRect(ctx, cx - 9, cy + r + 5, 18, 15, 3, ch.color2, 0.8, 0.7, 0.14);
        N.text(ctx, 'Q', cx, cy + r + 16, {
            size: 10, color: ch.color2, align: 'center', weight: 800
        });

        // 技能名
        N.text(ctx, sk.name, cx - r - 10, cy + 4, {
            size: 11, color: U.rgba('#cfe9ff', 0.7), align: 'right', weight: 700
        });
    }

    /* ---------- 首领血条 ---------- */
    function drawBossBar(ctx, boss) {
        var def = boss.def;
        var w = 440, x = 262, y = 44, h = 11;

        N.text(ctx, def.name, x + 6, y - 7, { size: 15, color: PAL.white, weight: 800 });
        N.text(ctx, def.title, x + 60, y - 7, {
            size: 10, color: U.rgba(def.color2, 0.8), weight: 600
        });
        N.text(ctx, 'PHASE ' + boss.phase, x + w, y - 7, {
            size: 10, color: def.color, align: 'right', mono: true, weight: 800
        });

        // 底槽
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = '#0a0614';
        ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
        ctx.globalAlpha = 1;

        // 血量
        var ratio = U.clamp(boss.hp / boss.maxHp, 0, 1);
        var g = ctx.createLinearGradient(x, 0, x + w, 0);
        g.addColorStop(0, def.color);
        g.addColorStop(1, def.color2);
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w * ratio, h);
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, w * ratio, 2.4);
        ctx.globalAlpha = 1;

        // 阶段刻度
        ctx.fillStyle = 'rgba(4,2,10,0.92)';
        ctx.fillRect(x + w * 0.33, y, 1.6, h);
        ctx.fillRect(x + w * 0.66, y, 1.6, h);

        // 外框
        N.chamferRect(ctx, x - 3, y - 3, w + 6, h + 6, 4, def.color, 1, 0.5);
    }

    /* ---------- 拾取提示 ---------- */
    function drawToasts(ctx) {
        if (!HUD.toasts.length) return;

        var bx = W - 16, yy = 156;

        for (var i = HUD.toasts.length - 1; i >= 0; i--) {
            var t = HUD.toasts[i];
            var h = t.desc ? 46 : 32;
            var w = 234;
            var inT = U.clamp(t.t * 6, 0, 1);
            var slide = (1 - U.easeOutCubic(inT)) * 26;
            var a = t.life < 0.45 ? t.life / 0.45 : 1;

            ctx.save();
            ctx.globalAlpha = a;
            panel(ctx, bx - w + slide, yy, w, h, 6, t.color, 0.72, 0.93);

            ctx.fillStyle = t.color;
            ctx.fillRect(bx - w + slide + 1.5, yy + 6, 2, h - 12);

            if (t.glyph) {
                var sp = glyphSprite(t.glyph, t.color, 26, 14);
                ctx.drawImage(sp, bx - w + slide + 8, yy + (h - 26) / 2, 26, 26);
            }

            var tx = bx - w + slide + (t.glyph ? 38 : 10);
            N.text(ctx, t.title, tx, yy + (t.desc ? 19 : 21), {
                size: 12, color: t.color, weight: 800
            });
            if (t.desc) {
                N.text(ctx, clip(t.desc, 20), tx, yy + 35, {
                    size: 9, color: U.rgba('#cfe9ff', 0.72), weight: 500
                });
            }
            ctx.restore();

            yy += h + 6;
        }
    }

    /* ---------- 准星 ---------- */
    function drawCrosshair(ctx, player) {
        var m = G.Input.mouse;
        if (!m.inside) return;

        var c = player.char.color2;
        var r = 9 + Math.sin(player.time * 8) * 1.2;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.3;
        ctx.lineCap = 'round';

        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(m.x - r - 5, m.y); ctx.lineTo(m.x - r + 1.5, m.y);
        ctx.moveTo(m.x + r - 1.5, m.y); ctx.lineTo(m.x + r + 5, m.y);
        ctx.moveTo(m.x, m.y - r - 5); ctx.lineTo(m.x, m.y - r + 1.5);
        ctx.moveTo(m.x, m.y + r - 1.5); ctx.lineTo(m.x, m.y + r + 5);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.fillStyle = c;
        ctx.fillRect(m.x - 1, m.y - 1, 2, 2);
        ctx.restore();
    }

    /* ---------- 濒死警示 ---------- */
    function drawDanger(ctx, player) {
        var r = player.hp / player.maxHp;
        if (r > 0.3 || player.dead) return;

        var a = (0.3 - r) / 0.3 * (0.2 + Math.sin(player.time * 7) * 0.07);
        var g = ctx.createRadialGradient(W / 2, H / 2, 190, W / 2, H / 2, 520);
        g.addColorStop(0, 'rgba(255,20,60,0)');
        g.addColorStop(1, 'rgba(255,20,60,1)');
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
    }

    /* ---------- 主入口 ---------- */
    HUD.draw = function (ctx, run) {
        var player = run.player;
        var room = run.room;
        if (!player || !room) return;

        drawItems(ctx, run);
        drawPanel(ctx, run, player);
        drawMinimap(ctx, run, run.map);
        drawCoins(ctx, run);
        drawSkill(ctx, player);

        if (room.boss && !room.boss.dead) drawBossBar(ctx, room.boss);

        drawToasts(ctx);
        drawDanger(ctx, player);
        drawCrosshair(ctx, player);
    };

    G.HUD = HUD;
})();
