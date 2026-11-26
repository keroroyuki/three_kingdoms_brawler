/* ============================================================
 * 入口：画布适配 / 固定步长主循环 / 状态分派
 * 后备缓冲只取整数倍（1x / 2x），避免非整数缩放带来的填充开销。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});

    var W = 960, H = 540;
    var STEP = 1 / 60;

    var canvas = document.getElementById('game');
    var ctx = canvas.getContext('2d', { alpha: false });

    var backingRatio = 1;
    var accumulator = 0;
    var lastT = 0;

    /* ---------- 尺寸 ---------- */
    function fit() {
        var dpr = window.devicePixelRatio || 1;
        backingRatio = dpr >= 1.75 ? 2 : 1;

        var availW = window.innerWidth - 28;
        var availH = window.innerHeight - 58;
        var scale = Math.min(availW / W, availH / H, 1.4);
        if (scale < 0.42) scale = 0.42;

        canvas.width = Math.round(W * backingRatio);
        canvas.height = Math.round(H * backingRatio);
        canvas.style.width = Math.round(W * scale) + 'px';
        canvas.style.height = Math.round(H * scale) + 'px';

        // width/height 赋值会重置上下文状态，必须重新设置
        ctx.setTransform(backingRatio, 0, 0, backingRatio, 0, 0);
        ctx.textBaseline = 'alphabetic';
        ctx.lineJoin = 'round';
    }

    /* ---------- 主循环 ---------- */
    function frame(now) {
        if (!lastT) lastT = now;
        var raw = (now - lastT) / 1000;
        lastT = now;

        // 切标签页回来时会有一个巨大的 dt，钳制掉
        var dt = raw > 0.1 ? 0.1 : (raw < 0 ? 0 : raw);

        accumulator += dt;
        var steps = 0;
        while (accumulator >= STEP && steps < 5) {
            G.Screens.update(STEP);
            accumulator -= STEP;
            steps++;
        }
        if (steps >= 5) accumulator = 0;

        /* 键盘的"本帧刚按下"必须在 update 消费完之后立刻清空（见 input.js 注释）。
           本帧一步没走时不清，让按键留到下一帧。 */
        if (steps > 0) G.Input.clearKeys();

        // 绘制阶段同时做按钮命中（此时 mouse.pressed 仍为 true）
        G.Screens.draw(ctx);

        G.Input.endFrame(dt);
        requestAnimationFrame(frame);
    }

    /* ---------- 启动 ---------- */
    function boot() {
        fit();
        window.addEventListener('resize', fit);

        G.Input.init(canvas, W, H);

        // 预热首层与标题页背景，避免首帧长时间卡顿
        G.Background.get(0);
        G.Background.get(9);

        // 失焦自动暂停，回来时恢复音频上下文
        window.addEventListener('blur', function () {
            if (G.Screens.state === 'play') G.Screens.set('pause');
        });
        window.addEventListener('focus', function () {
            if (G.Audio.ready && G.Audio.ctx.state === 'suspended') G.Audio.ctx.resume();
        });

        G.Screens.set('title');
        requestAnimationFrame(frame);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
