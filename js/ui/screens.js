/* ============================================================
 * 界面状态机：标题 / 选将 / 帮助 / 游戏 / 暂停 / 祝福 / 结算
 * 所有页面都是一次性 Canvas 绘制，按钮即时命中检测。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;
    var N = G.Neon;
    var PAL = N.PAL;

    var W = 960, H = 540;

    var Screens = {
        state: 'title',
        t: 0,
        run: null,
        selChar: 0,
        selBlessing: -1,
        blessingChoices: [],
        result: null,
        clickGuard: 0
    };

    /* ---------- 基础绘制 ---------- */
    function dim(ctx, a) {
        ctx.fillStyle = 'rgba(3,1,9,' + a + ')';
        ctx.fillRect(0, 0, W, H);
    }

    /* 按字数折行。中文逐字可断，但数字/符号/单位（如 +40%、150%）必须整体
       搬移，否则会出现“+4”换行后接“0%”、或孤零零一个百分号。
       空格并入前一个 token，避免行首多出缩进。 */
    var LATIN = /[0-9A-Za-z%+.\-]/;
    var UNIT = '秒点倍层个次';
    var NUM = /^[0-9]+(\.[0-9]+)?$/;

    function chunk(str, n) {
        var toks = [], i = 0, m;
        while (i < str.length) {
            var c = str.charAt(i);
            if (c === ' ') {
                if (toks.length) toks[toks.length - 1] += ' ';
                i++;
            } else if (LATIN.test(c)) {
                m = i;
                while (m < str.length && LATIN.test(str.charAt(m))) m++;
                toks.push(str.substring(i, m));
                i = m;
            } else {
                toks.push(c);
                i++;
            }
        }

        /* 数字 + 量词合成一个 token，免得“1.5”和“秒”被拆到两行 */
        for (var q = toks.length - 1; q > 0; q--) {
            if (UNIT.indexOf(toks[q]) >= 0 && NUM.test(toks[q - 1].replace(/\s+$/, ''))) {
                toks[q - 1] = toks[q - 1] + toks[q];
                toks.splice(q, 1);
            }
        }

        var lines = [], cur = [], used = 0;
        for (var k = 0; k < toks.length; k++) {
            var t = toks[k], tl = t.replace(/\s+$/, '').length;
            if (used > 0 && used + tl > n) {
                lines.push(cur); cur = []; used = 0;
            }
            if (used === 0 && t === ' ') continue;
            cur.push(t);
            used += tl;
        }
        if (cur.length) lines.push(cur);

        /* 末行只剩一个字（"害"这种孤字）时，从上一行借一个 token 下来 */
        if (lines.length >= 2) {
            var last = lines[lines.length - 1], prev = lines[lines.length - 2];
            if (last.join('').replace(/\s+$/, '').length === 1 && prev.length >= 3) {
                last.unshift(prev.pop());
            }
        }

        return lines.map(function (ln) {
            return ln.join('').replace(/\s+$/, '');
        });
    }

    function fmtTime(sec) {
        var m = Math.floor(sec / 60);
        var s = Math.floor(sec % 60);
        return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }

    /* 界面动画用的绝对秒数（选将页的角色待机微动） */
    function nowSec() { return performance.now() / 1000; }

    function hot(x, y, w, h) {
        var m = G.Input.mouse;
        return m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
    }

    /* 通用按钮：返回是否被点击 */
    function btn(ctx, label, x, y, w, h, o) {
        o = o || {};
        var isHot = hot(x, y, w, h);
        var col = o.color || PAL.cyan;
        var a = isHot ? 1 : (o.dim ? 0.42 : 0.66);

        N.chamferRect(ctx, x, y, w, h, 7, '#06030f', 0, 1, 0.9);
        N.chamferRect(ctx, x, y, w, h, 7, col, isHot ? 1.8 : 1, a, isHot ? 0.16 : 0.05);

        if (isHot) {
            ctx.save();
            ctx.globalAlpha = 0.55;
            ctx.fillStyle = col;
            ctx.fillRect(x + 8, y + h - 2, w - 16, 1.4);
            ctx.restore();
        }

        N.text(ctx, label, x + w / 2, y + h / 2 + 5, {
            size: o.size || 15,
            color: isHot ? '#ffffff' : col,
            align: 'center',
            weight: 800
        });

        if (isHot && G.Input.mouse.pressed && Screens.clickGuard <= 0) {
            G.Audio.play('click');
            return true;
        }
        return false;
    }

    /* 面板标题 */
    function pageTitle(ctx, main, sub, color, yMain) {
        var y0 = yMain === undefined ? 82 : yMain;
        var col = color || PAL.cyan;
        N.text(ctx, main, W / 2, y0, {
            size: 30, color: col, align: 'center', weight: 900,
            glow: 14, glowColor: col
        });
        if (sub) {
            N.text(ctx, sub, W / 2, y0 + 24, {
                size: 10, color: U.rgba('#8ff9ff', 0.55), align: 'center',
                weight: 600, letterSpacing: 4
            });
        }
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = col;
        ctx.fillRect(W / 2 - 120, y0 + 34, 240, 1);
        ctx.restore();
    }

    /* ---------- 标题页 ---------- */
    function drawTitle(ctx) {
        G.Background.draw(ctx, 9, Screens.t, 0.016);
        dim(ctx, 0.58);

        // 中央竖向光柱
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var g = ctx.createLinearGradient(W / 2 - 150, 0, W / 2 + 150, 0);
        g.addColorStop(0, 'rgba(255,47,142,0)');
        g.addColorStop(0.5, 'rgba(255,47,142,0.10)');
        g.addColorStop(1, 'rgba(255,47,142,0)');
        ctx.fillStyle = g;
        ctx.fillRect(W / 2 - 150, 40, 300, 380);
        ctx.restore();

        // 印章式角标
        N.chamferRect(ctx, W / 2 - 210, 96, 420, 168, 12, PAL.magenta, 1.2, 0.5, 0.045);

        var glitch = Math.sin(Screens.t * 2.3) > 0.985 ? 2.4 : 0;

        N.text(ctx, '霓 虹 三 国', W / 2 + glitch, 174, {
            size: 58, color: '#ffffff', align: 'center', weight: 900,
            glow: 28, glowColor: PAL.magenta
        });
        N.text(ctx, '义 体 深 渊', W / 2, 226, {
            size: 23, color: PAL.cyan, align: 'center', weight: 700,
            letterSpacing: 10, glow: 16
        });
        N.text(ctx, 'NEON THREE KINGDOMS  ·  CYBER ROGUELIKE', W / 2, 250, {
            size: 9, color: U.rgba('#8ff9ff', 0.5), align: 'center',
            weight: 600, letterSpacing: 2
        });

        var bx = W / 2 - 118;

        if (btn(ctx, '踏 入 深 渊', bx, 300, 236, 46, { color: PAL.magenta, size: 17 })) {
            Screens.set('select');
        }
        if (btn(ctx, '操 作 说 明', bx, 358, 236, 36)) {
            Screens.set('help');
        }
        if (btn(ctx, '音效：' + (G.Audio.muted ? '关闭' : '开启'), bx, 404, 236, 36, { color: PAL.steel, size: 13 })) {
            G.Audio.toggleMute();
        }

        // 记录
        var m = G.Meta.load();
        var info = '最深 F' + (m.bestFloor || 0) + '   通关 ' + m.wins + ' 次   累计击杀 ' + U.num(m.totalKills || 0);
        N.text(ctx, info, W / 2, 476, {
            size: 12, color: U.rgba('#8ff9ff', 0.66), align: 'center', weight: 600
        });

        N.text(ctx, '蜀汉四将 · 十层深渊 · 每次下潜都不一样', W / 2, 504, {
            size: 11, color: U.rgba('#ffc94a', 0.55), align: 'center', weight: 600
        });
    }

    /* ---------- 选将页 ---------- */
    var CARD_W = 208, CARD_H = 340, CARD_GAP = 16, CARD_Y = 110;

    function drawCharCard(ctx, ch, x, y, w, h, sel) {
        var col = ch.color;
        var isHot = hot(x, y, w, h);

        N.chamferRect(ctx, x, y, w, h, 10, '#06030f', 0, 1, 0.9);
        N.chamferRect(ctx, x, y, w, h, 10, col,
            sel ? 2.4 : (isHot ? 1.8 : 1), sel ? 1 : (isHot ? 0.85 : 0.5),
            sel ? 0.14 : (isHot ? 0.08 : 0.035));

        // 左侧色条
        ctx.save();
        ctx.globalAlpha = sel ? 0.95 : 0.45;
        ctx.fillStyle = col;
        ctx.fillRect(x + 1.5, y + 12, 2.6, h - 24);
        ctx.restore();

        var cx = x + w / 2;

        /* 角色本体：选将页直接展示模型。
           以前这里只放一个汉字，玩家选人时根本看不到自己选的是谁。
           0.92 倍 + 脚底落在 y+68：赵云的盔缨最高，再大就会被上边框切掉；
           持械角取 0.3，让兵器朝斜下方，不会横向顶到卡片边缘。 */
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 6, y + 2, w - 12, 66);
        ctx.clip();
        ctx.translate(cx, y + 68);
        ctx.scale(0.92, 0.92);
        G.Sprites.drawPlayer(ctx, {
            char: ch, x: 0, y: 0, dir: 1, aimAngle: 0.3,
            flash: 0, time: nowSec(), walkPhase: 0, vx: 0,
            onGround: true, dashT: 0, invuln: 0, muzzle: 0
        });
        ctx.restore();

        // 姓氏小印，保留字章味道又不占地方
        N.text(ctx, ch.glyph, x + w - 16, y + 26, {
            size: 15, color: U.rgba(col, 0.55), align: 'center', weight: 800
        });

        // 名字
        N.text(ctx, ch.name, cx, y + 74, {
            size: 17, color: PAL.white, align: 'center', weight: 800
        });
        N.text(ctx, ch.title, cx, y + 90, {
            size: 9, color: U.rgba(col, 0.85), align: 'center', weight: 600
        });

        // 分隔
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = col;
        ctx.fillRect(x + 14, y + 100, w - 28, 1);
        ctx.restore();

        // 武器
        N.text(ctx, '武器', x + 14, y + 116, {
            size: 9, color: U.rgba('#8ff9ff', 0.5), weight: 700
        });
        N.text(ctx, ch.weapon.name, x + 14, y + 130, {
            size: 10.5, color: U.rgba('#cfe9ff', 0.92), weight: 700
        });

        // 数值三行
        var s = G.buildStats(ch, []);
        var rows = [
            ['DPS', s.dps.toFixed(1), PAL.gold],
            ['生命', String(s.maxHp), PAL.green],
            ['移速', String(Math.round(s.moveSpeed)), PAL.ice]
        ];
        for (var r = 0; r < rows.length; r++) {
            var ry = y + 148 + r * 15;
            N.text(ctx, rows[r][0], x + 14, ry, {
                size: 9, color: U.rgba('#8ff9ff', 0.45), weight: 600
            });
            N.text(ctx, rows[r][1], x + w - 14, ry, {
                size: 10.5, color: rows[r][2], align: 'right', mono: true, weight: 800
            });
        }

        // 技能
        ctx.save();
        ctx.globalAlpha = 0.18;
        ctx.fillStyle = col;
        ctx.fillRect(x + 14, y + 192, w - 28, 1);
        ctx.restore();

        N.text(ctx, '[Q] ' + ch.skill.name, x + 14, y + 208, {
            size: 10.5, color: col, weight: 800
        });
        var descLines = chunk(ch.skill.desc, 15);
        for (var i = 0; i < descLines.length && i < 3; i++) {
            N.text(ctx, descLines[i], x + 14, y + 222 + i * 13, {
                size: 9, color: U.rgba('#cfe9ff', 0.6), weight: 500
            });
        }

        // 被动
        var py = y + 264;
        N.text(ctx, '被动', x + 14, py, {
            size: 9, color: U.rgba('#ffc94a', 0.62), weight: 700
        });
        var pasLines = chunk(ch.passive, 15);
        for (var j = 0; j < pasLines.length && j < 3; j++) {
            N.text(ctx, pasLines[j], x + 14, py + 14 + j * 13, {
                size: 9, color: U.rgba('#cfe9ff', 0.55), weight: 500
            });
        }

        // 选中四角
        if (sel) {
            var c = 10;
            ctx.save();
            ctx.globalAlpha = 0.9;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.6;
            [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(function (p) {
                ctx.beginPath();
                ctx.moveTo(p[0] + p[2] * c, p[1]);
                ctx.lineTo(p[0], p[1]);
                ctx.lineTo(p[0], p[1] + p[3] * c);
                ctx.stroke();
            });
            ctx.restore();
        }

        if (isHot && G.Input.mouse.pressed && Screens.clickGuard <= 0) {
            G.Audio.play('click');
            Screens.selChar = G.CHARACTERS.indexOf(ch);
        }
    }

    function drawSelect(ctx) {
        G.Background.draw(ctx, 1, Screens.t, 0.016);
        dim(ctx, 0.76);

        pageTitle(ctx, '选 将', 'SELECT YOUR GENERAL  ·  蜀 汉 四 将', PAL.cyan, 64);

        var chars = G.CHARACTERS;
        var totalW = chars.length * CARD_W + (chars.length - 1) * CARD_GAP;
        var x0 = (W - totalW) / 2;

        for (var i = 0; i < chars.length; i++) {
            drawCharCard(ctx, chars[i], x0 + i * (CARD_W + CARD_GAP), CARD_Y,
                CARD_W, CARD_H, Screens.selChar === i);
        }

        var bxx = W / 2 - 150;
        if (btn(ctx, '踏 入 深 渊', bxx, 470, 300, 44, { color: PAL.magenta, size: 17 })) {
            Screens.startRun();
        }
        if (btn(ctx, '返 回', 20, 478, 90, 30, { color: PAL.steel, size: 12, dim: true })) {
            Screens.set('title');
        }
    }

    /* ---------- 帮助页 ---------- */
    function drawHelp(ctx) {
        dim(ctx, 0.88);

        pageTitle(ctx, '操 作 说 明', 'CONTROLS', PAL.gold);

        var rows = [
            ['WASD / 方向键', '左右移动（A / D 为主，上下用于攀爬判定）'],
            ['空格 / W', '跳跃，长按跳得更高'],
            ['鼠标移动', '自由瞄准，准星即出刀方向'],
            ['鼠标左键 / J', '挥砍，按住连段（每套收招放刀气）'],
            ['Shift / L', '冲刺，短暂无敌，落地恢复次数'],
            ['Q / I', '释放武将主动技（右下角环显示冷却）'],
            ['E / 回车', '交互：开宝箱、买纪念品、进入传送门'],
            ['Esc', '暂停 / 返回'],
            ['M', '静音切换']
        ];

        var y = 158;
        for (var i = 0; i < rows.length; i++) {
            var ry = y + i * 32;

            ctx.save();
            ctx.globalAlpha = i % 2 === 0 ? 0.06 : 0.02;
            ctx.fillStyle = PAL.cyan;
            ctx.fillRect(120, ry - 18, 720, 28);
            ctx.restore();

            N.text(ctx, rows[i][0], 470, ry, {
                size: 12, color: PAL.gold, align: 'right', weight: 800
            });
            N.text(ctx, rows[i][1], 500, ry, {
                size: 12, color: U.rgba('#cfe9ff', 0.85), weight: 500
            });
        }

        N.text(ctx, '肉鸽规则：清空房间才能开门 · 每层一个首领 · 击败首领选择祝福 · 第 10 层为曹操',
            W / 2, 452, {
                size: 11, color: U.rgba('#8ff9ff', 0.55), align: 'center', weight: 600
            });

        if (btn(ctx, '返 回', W / 2 - 80, 472, 160, 34, { color: PAL.cyan })) {
            Screens.set('title');
        }
    }

    /* ---------- 暂停页 ---------- */
    function drawPause(ctx) {
        dim(ctx, 0.72);

        pageTitle(ctx, '暂 停', 'PAUSED', PAL.cyan);

        var run = Screens.run;
        if (run) {
            var info = '第 ' + (run.floorIdx + 1) + ' 层 · ' + G.FLOORS[run.floorIdx].name +
                '      用时 ' + fmtTime(run.time) +
                '      击杀 ' + run.kills;
            N.text(ctx, info, W / 2, 148, {
                size: 11, color: U.rgba('#cfe9ff', 0.7), align: 'center', mono: true, weight: 600
            });
        }

        var bx = W / 2 - 110;
        if (btn(ctx, '继 续', bx, 190, 220, 42, { color: PAL.cyan })) {
            Screens.set('play');
        }
        if (btn(ctx, '重 开 本 局', bx, 242, 220, 36, { color: PAL.gold, size: 13 })) {
            Screens.restartRun();
        }
        if (btn(ctx, '返 回 标 题', bx, 288, 220, 36, { color: PAL.steel, size: 13 })) {
            Screens.toTitle();
        }

        N.text(ctx, 'Esc 继续游戏', W / 2, 372, {
            size: 11, color: U.rgba('#8ff9ff', 0.4), align: 'center', weight: 600
        });
    }

    /* ---------- 祝福页 ---------- */
    Screens.openBlessing = function (run) {
        Screens.run = run;
        Screens.blessingChoices = run.blessingChoices || [];
        Screens.selBlessing = -1;
        Screens.set('blessing');
    };

    /* 祝福按效果类型着色，避免三张卡全是同一颜色 */
    function blessColor(b) {
        var m = b.mods || {};
        /* 先判“元素/状态”类，否则燃烧、连锁会和纯伤害加成挤成同一个颜色 */
        if (m.burn) return PAL.amber;          // 火 —— 橙
        if (m.chain) return PAL.violet;        // 电 —— 紫
        if (m.dmgMul || m.critAdd || m.critMul || m.rateMul || m.bulletCountAdd ||
            m.pierceAdd || m.echoShot || m.homing || m.bossMul) {
            return PAL.magenta;                // 输出 —— 品红
        }
        if (m.maxHpAdd || m.shieldAdd || m.regenAdd || m.lifestealAdd || m.armorAdd) {
            return PAL.green;                  // 生存 —— 绿
        }
        if (m.moveMul || m.magnetAdd || m.coinMul || m.luckAdd || m.jumpMul) {
            return PAL.gold;                   // 经济/机动 —— 金
        }
        return PAL.cyan;
    }

    function drawBlessing(ctx) {
        var run = Screens.run;
        if (!run) return;

        run.drawWorld(ctx);
        dim(ctx, 0.78);

        pageTitle(ctx, '第 ' + (run.floorIdx + 2) + ' 层 · 强 化',
            'CHOOSE ONE BLESSING', PAL.gold, 64);

        var list = Screens.blessingChoices;
        var n = list.length;
        var cw = 200, chh = 240, gap = 18;
        var totalW = n * cw + (n - 1) * gap;
        var x0 = (W - totalW) / 2;
        var y = 148;

        for (var i = 0; i < n; i++) {
            var b = list[i];
            var x = x0 + i * (cw + gap);
            var isHot = hot(x, y, cw, chh);
            var col = blessColor(b);

            N.chamferRect(ctx, x, y, cw, chh, 10, '#06030f', 0, 1, 0.92);
            N.chamferRect(ctx, x, y, cw, chh, 10, col,
                isHot ? 2.2 : 1.1, isHot ? 1 : 0.6, isHot ? 0.14 : 0.05);

            N.text(ctx, b.glyph || '?', x + cw / 2, y + 78, {
                size: 42, color: col, align: 'center', weight: 800,
                glow: isHot ? 14 : 8, glowColor: col
            });

            N.text(ctx, b.name, x + cw / 2, y + 126, {
                size: 18, color: PAL.white, align: 'center', weight: 800
            });

            ctx.save();
            ctx.globalAlpha = 0.18;
            ctx.fillStyle = col;
            ctx.fillRect(x + 22, y + 144, cw - 44, 1);
            ctx.restore();

            var lines = chunk(b.desc, 13);
            for (var j = 0; j < lines.length && j < 3; j++) {
                N.text(ctx, lines[j], x + cw / 2, y + 168 + j * 16, {
                    size: 11, color: U.rgba('#cfe9ff', 0.82), align: 'center', weight: 500
                });
            }

            N.text(ctx, '点 击 选 择', x + cw / 2, y + chh - 16, {
                size: 9, color: U.rgba(col, isHot ? 0.9 : 0.45), align: 'center', weight: 700
            });

            if (isHot && G.Input.mouse.pressed && Screens.clickGuard <= 0) {
                G.Audio.play('confirm');
                run.addItem(b, run.player);
                Screens.blessingChoices = [];
                Screens.set('play');
                run.beginNextFloor();
            }
        }

        N.text(ctx, '祝福永久生效，可与纪念品叠加', W / 2, 424, {
            size: 11, color: U.rgba('#8ff9ff', 0.5), align: 'center', weight: 600
        });
    }

    /* ---------- 结算页 ---------- */
    Screens.gameOver = function (run, win) {
        Screens.run = run;
        Screens.result = {
            win: !!win,
            floor: run.floorIdx + 1,
            kills: run.kills,
            time: run.time,
            coins: run.coins,
            items: run.items.length,
            seed: run.seed
        };
        Screens.set(win ? 'win' : 'death');
    };

    function drawResult(ctx, win) {
        var run = Screens.run;
        if (run) run.drawWorld(ctx);
        dim(ctx, win ? 0.72 : 0.82);

        var col = win ? PAL.gold : PAL.magenta;
        var title = win ? '义 体 永 生' : '深 渊 吞 噬';
        var sub = win ? 'THE WILL OF SHU ENDURES' : 'YOU DIED IN THE NEON RAIN';

        N.text(ctx, title, W / 2, 118, {
            size: 44, color: col, align: 'center', weight: 900,
            glow: 24, glowColor: col
        });
        N.text(ctx, sub, W / 2, 146, {
            size: 10, color: U.rgba('#8ff9ff', 0.55), align: 'center',
            weight: 600, letterSpacing: 3
        });

        var r = Screens.result;
        if (!r) return;

        var stats = [
            ['抵达层数', 'F' + r.floor + ' / 10'],
            ['击杀数', String(r.kills)],
            ['用时', fmtTime(r.time)],
            ['赛博币', String(r.coins)],
            ['纪念品', r.items + ' 件']
        ];

        var bx = W / 2 - 190, by = 178;
        var panelH = 40 + stats.length * 30;

        N.chamferRect(ctx, bx, by, 380, panelH, 8, '#06030f', 0, 1, 0.86);
        N.chamferRect(ctx, bx, by, 380, panelH, 8, col, 1, 0.55);

        for (var i = 0; i < stats.length; i++) {
            var ry = by + 30 + i * 30;
            N.text(ctx, stats[i][0], bx + 26, ry, {
                size: 12, color: U.rgba('#8ff9ff', 0.62), weight: 600
            });
            N.text(ctx, stats[i][1], bx + 354, ry, {
                size: 13, color: PAL.white, align: 'right', mono: true, weight: 800
            });
        }

        var meta = G.Meta.load();
        N.text(ctx, '最高纪录 F' + meta.bestFloor + '   ·   累计通关 ' + meta.wins + ' 次',
            W / 2, by + panelH + 22, {
                size: 10, color: U.rgba('#ffc94a', 0.62), align: 'center', weight: 600
            });

        var bxx = W / 2 - 160;
        if (btn(ctx, '再 下 一 次', bxx, 408, 320, 44, { color: win ? PAL.gold : PAL.magenta, size: 17 })) {
            Screens.restartRun();
        }
        if (btn(ctx, '返 回 标 题', W / 2 - 70, 462, 140, 32, { color: PAL.steel, size: 12 })) {
            Screens.toTitle();
        }

        N.text(ctx, 'SEED ' + r.seed, W / 2, 516, {
            size: 9, color: U.rgba('#8ff9ff', 0.3), align: 'center', mono: true
        });
    }

    /* ---------- 状态切换 ---------- */
    Screens.set = function (state) {
        Screens.state = state;
        Screens.t = 0;
        Screens.clickGuard = 0.14;
        // 从暂停页返回时唤醒被挂起的音频上下文
        if (state === 'play' && G.Audio.ready && G.Audio.ctx.state === 'suspended') {
            G.Audio.ctx.resume();
        }
    };

    Screens.startRun = function () {
        var ch = G.CHARACTERS[Screens.selChar] || G.CHARACTERS[0];
        G.Audio.unlock();
        G.HUD.clearToasts();
        Screens.run = new G.Run(ch.id);
        Screens.set('play');
        G.Audio.Music.start(0, 1);
    };

    Screens.restartRun = function () {
        var id = Screens.run ? Screens.run.char.id : G.CHARACTERS[Screens.selChar].id;
        G.Audio.unlock();
        G.HUD.clearToasts();
        Screens.run = new G.Run(id);
        Screens.set('play');
        G.Audio.Music.start(0, 1);
    };

    Screens.toTitle = function () {
        G.Audio.Music.stop(0.45);
        Screens.run = null;
        Screens.result = null;
        G.HUD.clearToasts();
        Screens.set('title');
    };

    /* ---------- 每帧 ---------- */
    Screens.update = function (dt) {
        Screens.t += dt;
        if (Screens.clickGuard > 0) Screens.clickGuard -= dt;

        var In = G.Input;
        var st = Screens.state;

        if (In.pressed.KeyM) G.Audio.toggleMute();

        if (st === 'play') {
            if (Screens.run) Screens.run.update(dt);
            if (In.pressed.Escape) {
                Screens.set('pause');
                if (G.Audio.ready) G.Audio.ctx.suspend && G.Audio.ctx.suspend();
            }
            return;
        }

        if (st === 'pause') {
            if (In.pressed.Escape) {
                if (G.Audio.ready && G.Audio.ctx.state === 'suspended') G.Audio.ctx.resume();
                Screens.set('play');
            }
            G.HUD.update(dt);
            return;
        }

        if (st === 'select' || st === 'help') {
            if (In.pressed.Escape) Screens.set('title');
            // 左右键选择武将
            if (st === 'select') {
                if (In.pressed.KeyA || In.pressed.ArrowLeft) Screens.selChar = (Screens.selChar + 3) % 4;
                if (In.pressed.KeyD || In.pressed.ArrowRight) Screens.selChar = (Screens.selChar + 1) % 4;
                if (In.pressed.Enter) {
                    G.Audio.play('confirm');
                    Screens.startRun();
                }
            }
            return;
        }

        if (st === 'death' || st === 'win') {
            if (In.pressed.Escape) Screens.toTitle();
            if (In.pressed.Enter) Screens.restartRun();
            G.HUD.update(dt);
            G.FX.update(dt);
            return;
        }

        if (st === 'blessing') {
            G.HUD.update(dt);
            return;
        }
    };

    Screens.draw = function (ctx) {
        var st = Screens.state;

        if (st === 'title') { drawTitle(ctx); return; }
        if (st === 'select') { drawSelect(ctx); return; }
        if (st === 'help') { drawHelp(ctx); return; }

        if (!Screens.run) { drawTitle(ctx); return; }

        if (st === 'play') {
            Screens.run.draw(ctx);
            return;
        }
        if (st === 'pause') {
            Screens.run.drawWorld(ctx);
            drawPause(ctx);
            return;
        }
        if (st === 'blessing') { drawBlessing(ctx); return; }
        if (st === 'death') { drawResult(ctx, false); return; }
        if (st === 'win') { drawResult(ctx, true); return; }
    };

    G.Screens = Screens;
})();
