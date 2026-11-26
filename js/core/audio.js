/* ============================================================
 * 音频：全部由 WebAudio 实时合成，零外部资源
 *  - 音效：射击 / 命中 / 受伤 / 爆炸 / 拾取 / 冲刺 / 升级 ...
 *  - BGM：synthwave 循环（bass + arp + pad + 鼓），每层换调式
 * ============================================================ */
(function () {
    'use strict';
    var G = window.G || (window.G = {});

    var A = {
        ctx: null,
        master: null,
        sfxBus: null,
        musicBus: null,
        delay: null,
        noiseBuf: null,
        ready: false,
        muted: false,
        musicOn: true
    };

    /* ---------- 初始化 ---------- */
    A.unlock = function () {
        if (A.ready) {
            if (A.ctx.state === 'suspended') A.ctx.resume();
            return;
        }
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        try {
            A.ctx = new Ctx();
        } catch (e) { return; }

        var ctx = A.ctx;

        A.master = ctx.createGain();
        A.master.gain.value = A.muted ? 0 : 0.62;
        A.master.connect(ctx.destination);

        // 轻微压缩，避免多音叠加爆音
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 24;
        comp.ratio.value = 5;
        comp.attack.value = 0.004;
        comp.release.value = 0.18;
        comp.connect(A.master);

        A.sfxBus = ctx.createGain();
        A.sfxBus.gain.value = 0.85;
        A.sfxBus.connect(comp);

        A.musicBus = ctx.createGain();
        A.musicBus.gain.value = 0.0;
        A.musicBus.connect(comp);

        // 音乐空间感：短延迟反馈
        A.delay = ctx.createDelay(0.6);
        A.delay.delayTime.value = 0.26;
        var fb = ctx.createGain(); fb.gain.value = 0.24;
        var wet = ctx.createGain(); wet.gain.value = 0.3;
        A.delay.connect(fb); fb.connect(A.delay);
        A.delay.connect(wet); wet.connect(A.musicBus);

        A.noiseBuf = A._makeNoise(1.0);
        A.ready = true;
        A.musicBus.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.5);
    };

    A._makeNoise = function (sec) {
        var ctx = A.ctx;
        var len = Math.floor(ctx.sampleRate * sec);
        var buf = ctx.createBuffer(1, len, ctx.sampleRate);
        var d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        return buf;
    };

    A.setMuted = function (m) {
        A.muted = m;
        if (A.ready) {
            A.master.gain.cancelScheduledValues(A.ctx.currentTime);
            A.master.gain.linearRampToValueAtTime(m ? 0 : 0.62, A.ctx.currentTime + 0.15);
        }
        try { localStorage.setItem('neonshu_muted', m ? '1' : '0'); } catch (e) {}
    };

    A.toggleMute = function () {
        A.setMuted(!A.muted);
        return A.muted;
    };

    /* ---------- 基础音源 ---------- */
    function tone(o) {
        if (!A.ready || A.muted) return;
        var ctx = A.ctx, t = o.t !== undefined ? o.t : ctx.currentTime;
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = o.type || 'square';
        var f0 = o.f0, f1 = (o.f1 === undefined) ? o.f0 : o.f1;
        osc.frequency.setValueAtTime(f0, t);
        if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + o.dur);

        var peak = (o.gain === undefined ? 0.2 : o.gain);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + (o.attack || 0.006));
        g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);

        var node = osc;
        if (o.filter) {
            var bq = ctx.createBiquadFilter();
            bq.type = o.filter;
            bq.frequency.value = o.cutoff || 1200;
            bq.Q.value = o.q || 1;
            node.connect(bq); node = bq;
        }
        node.connect(g);
        g.connect(o.bus || A.sfxBus);
        osc.start(t);
        osc.stop(t + o.dur + 0.02);
        return { osc: osc, gain: g };
    }

    function noise(o) {
        if (!A.ready || A.muted) return;
        var ctx = A.ctx, t = o.t !== undefined ? o.t : ctx.currentTime;
        var src = ctx.createBufferSource();
        src.buffer = A.noiseBuf;
        src.loop = true;
        var bq = ctx.createBiquadFilter();
        bq.type = o.filter || 'bandpass';
        bq.frequency.setValueAtTime(o.f0 || 1800, t);
        if (o.f1) bq.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
        bq.Q.value = o.q || 1.0;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(o.gain === undefined ? 0.2 : o.gain, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
        src.connect(bq); bq.connect(g); g.connect(o.bus || A.sfxBus);
        src.start(t);
        src.stop(t + o.dur + 0.02);
    }

    /* ---------- 音效 ---------- */
    var SFX = {
        shoot: function (variant) {
            var base = 780 + (variant || 0) * 60;
            tone({ type: 'square', f0: base, f1: base * 0.32, dur: 0.075, gain: 0.055, filter: 'lowpass', cutoff: 2600 });
            noise({ f0: 3600, f1: 900, dur: 0.05, gain: 0.035, filter: 'highpass' });
        },
        shootHeavy: function () {
            tone({ type: 'sawtooth', f0: 300, f1: 70, dur: 0.14, gain: 0.085, filter: 'lowpass', cutoff: 900 });
            noise({ f0: 1400, f1: 200, dur: 0.1, gain: 0.06 });
        },
        /* 刀刃破风：没有枪声的爆点，只有一段快速下滑的气流声 */
        swing: function () {
            noise({ f0: 2400, f1: 620, dur: 0.1, gain: 0.045, filter: 'bandpass', q: 1.1 });
            tone({ type: 'triangle', f0: 780, f1: 300, dur: 0.06, gain: 0.022 });
        },
        hit: function () {
            noise({ f0: 2400, f1: 700, dur: 0.06, gain: 0.06, filter: 'bandpass', q: 1.6 });
            tone({ type: 'triangle', f0: 420, f1: 180, dur: 0.05, gain: 0.04 });
        },
        crit: function () {
            tone({ type: 'square', f0: 1400, f1: 500, dur: 0.09, gain: 0.07 });
            noise({ f0: 5000, f1: 1200, dur: 0.08, gain: 0.05, filter: 'highpass' });
        },
        hurt: function () {
            tone({ type: 'sawtooth', f0: 260, f1: 62, dur: 0.28, gain: 0.16, filter: 'lowpass', cutoff: 1400 });
            noise({ f0: 900, f1: 180, dur: 0.22, gain: 0.1 });
        },
        explode: function (big) {
            var d = big ? 0.55 : 0.32;
            noise({ f0: big ? 900 : 1500, f1: 70, dur: d, gain: big ? 0.26 : 0.16, filter: 'lowpass', q: 0.8 });
            tone({ type: 'sine', f0: big ? 120 : 170, f1: 28, dur: d * 0.9, gain: big ? 0.22 : 0.12 });
        },
        pickup: function () {
            var t = A.ctx ? A.ctx.currentTime : 0;
            tone({ type: 'triangle', f0: 620, f1: 660, dur: 0.08, gain: 0.09, t: t });
            tone({ type: 'triangle', f0: 930, f1: 990, dur: 0.12, gain: 0.08, t: t + 0.07 });
        },
        coin: function () {
            var t = A.ctx ? A.ctx.currentTime : 0;
            tone({ type: 'square', f0: 1180, dur: 0.05, gain: 0.045, t: t });
            tone({ type: 'square', f0: 1620, dur: 0.09, gain: 0.04, t: t + 0.045 });
        },
        heal: function () {
            var t = A.ctx ? A.ctx.currentTime : 0;
            [0, 0.09, 0.18].forEach(function (d, i) {
                tone({ type: 'sine', f0: 520 + i * 180, f1: 560 + i * 200, dur: 0.2, gain: 0.07, t: t + d });
            });
        },
        dash: function () {
            noise({ f0: 400, f1: 3200, dur: 0.16, gain: 0.09, filter: 'bandpass', q: 2.2 });
        },
        jump: function () {
            tone({ type: 'triangle', f0: 320, f1: 620, dur: 0.1, gain: 0.06 });
        },
        land: function () {
            noise({ f0: 500, f1: 120, dur: 0.08, gain: 0.05, filter: 'lowpass' });
        },
        click: function () {
            tone({ type: 'square', f0: 760, f1: 520, dur: 0.04, gain: 0.05 });
        },
        confirm: function () {
            var t = A.ctx ? A.ctx.currentTime : 0;
            tone({ type: 'square', f0: 520, dur: 0.06, gain: 0.06, t: t });
            tone({ type: 'square', f0: 780, dur: 0.1, gain: 0.06, t: t + 0.06 });
        },
        deny: function () {
            tone({ type: 'sawtooth', f0: 200, f1: 140, dur: 0.16, gain: 0.07 });
        },
        door: function () {
            noise({ f0: 220, f1: 1600, dur: 0.3, gain: 0.07, filter: 'bandpass', q: 1.2 });
        },
        levelup: function () {
            var t = A.ctx ? A.ctx.currentTime : 0;
            [523, 659, 784, 1046].forEach(function (f, i) {
                tone({ type: 'triangle', f0: f, dur: 0.24, gain: 0.08, t: t + i * 0.075 });
            });
        },
        boss: function () {
            var t = A.ctx ? A.ctx.currentTime : 0;
            tone({ type: 'sawtooth', f0: 90, f1: 46, dur: 1.1, gain: 0.2, filter: 'lowpass', cutoff: 500, t: t });
            noise({ f0: 300, f1: 60, dur: 1.0, gain: 0.13, t: t });
        },
        death: function () {
            var t = A.ctx ? A.ctx.currentTime : 0;
            tone({ type: 'sawtooth', f0: 400, f1: 40, dur: 1.2, gain: 0.2, filter: 'lowpass', cutoff: 900, t: t });
            noise({ f0: 1200, f1: 80, dur: 1.0, gain: 0.12, t: t });
        }
    };

    A.play = function (name, arg) {
        if (!A.ready) return;
        var fn = SFX[name];
        if (fn) { try { fn(arg); } catch (e) {} }
    };

    /* ---------- BGM ---------- */
    // 五声音阶（宫商角徵羽），赛博味来自方波 + 延迟
    var SCALES = [
        [0, 2, 4, 7, 9],      // 大调五声
        [0, 3, 5, 7, 10],     // 小调五声
        [0, 2, 3, 7, 8],      // 都节风
        [0, 2, 5, 7, 9]
    ];

    var Music = {
        playing: false,
        bpm: 100,
        step: 0,
        nextTime: 0,
        timer: null,
        root: 38,       // MIDI 音高（低音区）
        scale: SCALES[1],
        intensity: 1,   // 0..2，Boss 战提高
        floor: 0
    };

    function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

    Music.start = function (floorIdx, intensity) {
        if (!A.ready) return;
        Music.floor = floorIdx || 0;
        Music.root = 36 + [0, 2, 3, 5, 7, 8, 10, 12, 13, 15][floorIdx % 10];
        Music.scale = SCALES[floorIdx % SCALES.length];
        Music.bpm = 96 + Math.min(floorIdx, 9) * 2;
        Music.intensity = intensity || 1;
        Music.playing = true;
        Music.step = 0;
        Music.nextTime = A.ctx.currentTime + 0.12;
        if (Music.timer) clearInterval(Music.timer);
        Music.timer = setInterval(Music._tick, 25);
        if (A.musicBus) {
            A.musicBus.gain.cancelScheduledValues(A.ctx.currentTime);
            A.musicBus.gain.setValueAtTime(0.0001, A.ctx.currentTime);
            A.musicBus.gain.linearRampToValueAtTime(0.42, A.ctx.currentTime + 1.2);
        }
    };

    Music.stop = function (fade) {
        Music.playing = false;
        if (Music.timer) { clearInterval(Music.timer); Music.timer = null; }
        if (A.ready && A.musicBus) {
            A.musicBus.gain.cancelScheduledValues(A.ctx.currentTime);
            A.musicBus.gain.linearRampToValueAtTime(0.0001, A.ctx.currentTime + (fade || 0.6));
        }
    };

    Music.setIntensity = function (v) { Music.intensity = v; };

    Music._tick = function () {
        if (!A.ready || !Music.playing) return;
        var ctx = A.ctx;
        var stepDur = 60 / Music.bpm / 4;   // 十六分音符
        while (Music.nextTime < ctx.currentTime + 0.14) {
            Music._playStep(Music.step, Music.nextTime, stepDur);
            Music.step = (Music.step + 1) % 32;
            Music.nextTime += stepDur;
        }
    };

    Music._playStep = function (step, t, sd) {
        if (A.muted) return;
        var bus = A.musicBus;
        var sc = Music.scale, root = Music.root;
        var noteAt = function (deg) {
            var oct = Math.floor(deg / sc.length);
            var idx = ((deg % sc.length) + sc.length) % sc.length;
            return midi(root + oct * 12 + sc[idx]);
        };

        // 底鼓：每拍
        if (step % 4 === 0) {
            tone({ type: 'sine', f0: 130, f1: 42, dur: 0.22, gain: 0.4, bus: bus, t: t });
            noise({ f0: 120, f1: 60, dur: 0.06, gain: 0.12, filter: 'lowpass', bus: bus, t: t });
        }
        // 军鼓：2、4 拍
        if (step === 8 || step === 24) {
            noise({ f0: 1900, f1: 900, dur: 0.16, gain: 0.16, filter: 'bandpass', q: 0.9, bus: bus, t: t });
        }
        // 踩镲：八分
        if (step % 2 === 0 && Music.intensity > 0.5) {
            noise({ f0: 8000, f1: 6000, dur: 0.035, gain: 0.045, filter: 'highpass', bus: bus, t: t });
        }

        // 贝斯：每两拍一个音，切分
        var bassPattern = [0, 0, 3, 0, 0, 2, 0, 4];
        if (step % 4 === 0) {
            var bi = (step / 4) % bassPattern.length;
            var bf = noteAt(bassPattern[bi] - 0) / 2;
            tone({
                type: 'sawtooth', f0: bf, f1: bf * 0.98, dur: 0.3,
                gain: 0.16, filter: 'lowpass', cutoff: 420, q: 3, bus: bus, t: t
            });
        }

        // 琶音：奇数步走音阶，带延迟
        if (step % 2 === 1 || (Music.intensity > 1.2)) {
            var deg = (step * 3 + Math.floor(step / 8)) % 10;
            var f = noteAt(deg + 5);
            var g = tone({
                type: 'square', f0: f, dur: 0.11,
                gain: 0.042, filter: 'lowpass', cutoff: 3000, bus: bus, t: t
            });
            if (g) {
                var send = A.ctx.createGain();
                send.gain.value = 0.5;
                g.gain.connect(send);
                send.connect(A.delay);
            }
        }

        // Pad：每 8 步铺一层和声
        if (step === 0 || step === 16) {
            var chord = [0, 3, 5];
            for (var i = 0; i < chord.length; i++) {
                tone({
                    type: 'triangle', f0: noteAt(chord[i]) , dur: 1.6,
                    gain: 0.032, filter: 'lowpass', cutoff: 1600, bus: bus,
                    t: t, attack: 0.4
                });
            }
        }
    };

    A.Music = Music;
    G.Audio = A;

    try {
        if (localStorage.getItem('neonshu_muted') === '1') A.muted = true;
    } catch (e) {}
})();
