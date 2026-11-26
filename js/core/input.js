/* ============================================================
 * 输入：键盘 + 鼠标（逻辑坐标）+ 基础触摸兜底
 * 逻辑分辨率固定 960x540，鼠标坐标统一换算到逻辑空间。
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});
    var U = G.U;

    var Input = {
        keys: Object.create(null),        // 当前按住
        pressed: Object.create(null),     // 本帧刚按下
        released: Object.create(null),    // 本帧刚松开
        mouse: {
            x: 480, y: 270,
            down: false,
            pressed: false,
            released: false,
            inside: false,
            moved: 0                       // 距上次移动的秒数
        },
        W: 960,
        H: 540,
        _canvas: null,
        _scale: 1
    };

    function prevent(e) {
        var c = e.code;
        if (c === 'Space' || c === 'Tab' || c === 'ArrowUp' || c === 'ArrowDown' ||
            c === 'ArrowLeft' || c === 'ArrowRight' || c === 'F5') {
            e.preventDefault();
        }
    }

    Input.init = function (canvas, W, H) {
        Input._canvas = canvas;
        Input.W = W; Input.H = H;

        window.addEventListener('keydown', function (e) {
            prevent(e);
            if (!Input.keys[e.code]) Input.pressed[e.code] = true;
            Input.keys[e.code] = true;
            G.Audio && G.Audio.unlock();
        });

        window.addEventListener('keyup', function (e) {
            if (Input.keys[e.code]) Input.released[e.code] = true;
            Input.keys[e.code] = false;
        });

        // 失焦时全部松开，防止卡键
        window.addEventListener('blur', function () {
            for (var k in Input.keys) {
                if (Input.keys[k]) Input.released[k] = true;
                Input.keys[k] = false;
            }
            Input.mouse.down = false;
        });

        function updateMouse(e) {
            var r = canvas.getBoundingClientRect();
            Input._scale = r.width / Input.W || 1;
            Input.mouse.x = (e.clientX - r.left) / Input._scale;
            Input.mouse.y = (e.clientY - r.top) / Input._scale;
            Input.mouse.inside =
                Input.mouse.x >= 0 && Input.mouse.x <= Input.W &&
                Input.mouse.y >= 0 && Input.mouse.y <= Input.H;
            Input.mouse.moved = 0;
        }

        canvas.addEventListener('mousemove', updateMouse);

        canvas.addEventListener('mousedown', function (e) {
            updateMouse(e);
            if (e.button === 0) {
                if (!Input.mouse.down) Input.mouse.pressed = true;
                Input.mouse.down = true;
            }
            e.preventDefault();
            G.Audio && G.Audio.unlock();
        });

        window.addEventListener('mouseup', function (e) {
            if (e.button === 0) {
                if (Input.mouse.down) Input.mouse.released = true;
                Input.mouse.down = false;
            }
        });

        canvas.addEventListener('mouseleave', function () { Input.mouse.inside = false; });
        canvas.addEventListener('mouseenter', function () { Input.mouse.inside = true; });
        canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

        /* 触摸：菜单点击 + 游戏内当作瞄准点/射击 */
        canvas.addEventListener('touchstart', function (e) {
            var t = e.changedTouches[0];
            updateMouse(t);
            if (!Input.mouse.down) Input.mouse.pressed = true;
            Input.mouse.down = true;
            Input.mouse.inside = true;
            e.preventDefault();
            G.Audio && G.Audio.unlock();
        }, { passive: false });

        canvas.addEventListener('touchmove', function (e) {
            var t = e.changedTouches[0];
            updateMouse(t);
            e.preventDefault();
        }, { passive: false });

        canvas.addEventListener('touchend', function (e) {
            if (Input.mouse.down) Input.mouse.released = true;
            Input.mouse.down = false;
            e.preventDefault();
        }, { passive: false });
    };

    Input.isDown = function (code) { return !!Input.keys[code]; };

    Input.pressedAny = function (list) {
        for (var i = 0; i < list.length; i++) if (Input.pressed[list[i]]) return true;
        return false;
    };

    /* 归一化移动向量，支持 WASD / 方向键 */
    Input.moveVec = function () {
        var x = 0, y = 0;
        if (Input.keys.KeyA || Input.keys.ArrowLeft) x -= 1;
        if (Input.keys.KeyD || Input.keys.ArrowRight) x += 1;
        if (Input.keys.KeyW || Input.keys.ArrowUp) y -= 1;
        if (Input.keys.KeyS || Input.keys.ArrowDown) y += 1;
        if (x && y) { x *= 0.7071; y *= 0.7071; }
        return { x: x, y: y };
    };

    Input.aimVec = function (fromX, fromY, fallbackFacing) {
        var m = Input.mouse;
        var useMouse = m.moved < 2.2 && (m.inside || m.down);
        if (!useMouse) {
            return { x: fallbackFacing, y: 0, usingMouse: false };
        }
        var dx = m.x - fromX, dy = m.y - fromY;
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        return { x: dx / len, y: dy / len, usingMouse: true };
    };

    /* 只清键盘边沿。必须在 update 跑完之后立刻调用：
       若拖到帧末（endFrame）才清，那么在这两个时刻之间到达的按键
       会先被记录、再被清掉，玩家会感觉“偶尔按了没反应”。 */
    Input.clearKeys = function () {
        Input.pressed = Object.create(null);
        Input.released = Object.create(null);
    };

    /* 帧末只收鼠标边沿：mouse.pressed 要留给绘制阶段的按钮命中判定。
       键盘边沿已由 clearKeys 清过，这里不再重复清，避免吃掉晚到的按键。 */
    Input.endFrame = function (dt) {
        Input.mouse.pressed = false;
        Input.mouse.released = false;
        Input.mouse.moved += dt;
    };

    G.Input = Input;
    U = null;
})();
