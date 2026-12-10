(function () {
  'use strict';

  var CONFIG = {
    density: 11000,      // 每多少平方像素一个粒子，越小越密
    minCount: 60,
    maxCount: 190,
    linkDistance: 132,   // 连线距离
    speed: 3,         // 移动速度
    color: [0, 255, 150],// 主色 RGB
    lineWidth: 0.7,
    linkAlpha: 0.55,     // 连线最大透明度
    glowSize: 6.5,       // 光晕半径倍数
    mouseRadius: 170,    // 鼠标影响半径
    mousePull: 0.35      // 鼠标吸引强度
  };

  /* 系统开了「减少动态效果」时不关闭，只是放慢 */
  var reduced = false;
  try {
    reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    reduced = false;
  }

  var canvas = document.createElement('canvas');
  canvas.id = 'bg-particles';
  canvas.style.cssText =
    'position:fixed;top:0;left:0;width:100%;height:100%;z-index:0;pointer-events:none;';
  document.body.appendChild(canvas);

  var ctx = canvas.getContext('2d');

  if (!ctx) {
    console.warn('[particles] 无法获取 2d 上下文，已跳过');
    return;
  }
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W = 0;
  var H = 0;
  var dots = [];
  var mouse = { x: -9999, y: -9999 };
  var rgb = CONFIG.color.join(', ');

  /* 预渲染光晕精灵，避免每帧创建渐变 */
  var sprite = document.createElement('canvas');
  var SPRITE_SIZE = 64;
  sprite.width = SPRITE_SIZE;
  sprite.height = SPRITE_SIZE;

  (function buildSprite() {
    var sctx = sprite.getContext('2d');
    var g = sctx.createRadialGradient(
      SPRITE_SIZE / 2, SPRITE_SIZE / 2, 0,
      SPRITE_SIZE / 2, SPRITE_SIZE / 2, SPRITE_SIZE / 2
    );
    g.addColorStop(0, 'rgba(' + rgb + ', 1)');
    g.addColorStop(0.18, 'rgba(' + rgb + ', 0.85)');
    g.addColorStop(0.45, 'rgba(' + rgb + ', 0.28)');
    g.addColorStop(1, 'rgba(' + rgb + ', 0)');
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  })();

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;

    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var count = Math.round((W * H) / CONFIG.density);
    count = Math.max(CONFIG.minCount, Math.min(count, CONFIG.maxCount));

    dots = [];
    for (var i = 0; i < count; i++) {
      dots.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * CONFIG.speed * (reduced ? 0.25 : 1),
        vy: (Math.random() - 0.5) * CONFIG.speed * (reduced ? 0.25 : 1),
        r: Math.random() * 1.6 + 0.9
      });
    }
  }

  function step() {
    ctx.clearRect(0, 0, W, H);

    var i;
    var j;
    var d;
    var o;

    for (i = 0; i < dots.length; i++) {
      d = dots[i];

      d.x += d.vx;
      d.y += d.vy;

      if (d.x <= 0 || d.x >= W) d.vx = -d.vx;
      if (d.y <= 0 || d.y >= H) d.vy = -d.vy;

      var mdx = mouse.x - d.x;
      var mdy = mouse.y - d.y;
      var mdist = Math.sqrt(mdx * mdx + mdy * mdy);

      if (mdist < CONFIG.mouseRadius && mdist > 1) {
        d.x += (mdx / mdist) * CONFIG.mousePull;
        d.y += (mdy / mdist) * CONFIG.mousePull;
      }
    }

    /* 连线 */
    ctx.lineWidth = CONFIG.lineWidth;

    for (i = 0; i < dots.length; i++) {
      d = dots[i];

      for (j = i + 1; j < dots.length; j++) {
        o = dots[j];

        var dx = d.x - o.x;
        var dy = d.y - o.y;
        var dist = Math.sqrt(dx * dx + dy * dy);

        if (dist >= CONFIG.linkDistance) continue;

        var alpha = (1 - dist / CONFIG.linkDistance) * CONFIG.linkAlpha;
        ctx.strokeStyle = 'rgba(' + rgb + ', ' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(o.x, o.y);
        ctx.stroke();
      }

      /* 和鼠标的连线 */
      var mx = d.x - mouse.x;
      var my = d.y - mouse.y;
      var md = Math.sqrt(mx * mx + my * my);

      if (md < CONFIG.mouseRadius) {
        var ma = (1 - md / CONFIG.mouseRadius) * CONFIG.linkAlpha;
        ctx.strokeStyle = 'rgba(' + rgb + ', ' + ma.toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(mouse.x, mouse.y);
        ctx.stroke();
      }
    }

    /* 光晕 + 中心亮点（lighter 叠加，越叠越亮） */
    ctx.globalCompositeOperation = 'lighter';

    for (i = 0; i < dots.length; i++) {
      d = dots[i];
      var size = d.r * CONFIG.glowSize * 2;

      ctx.globalAlpha = 1;
      ctx.drawImage(sprite, d.x - size / 2, d.y - size / 2, size, size);

      /* 中心再来一个更小更亮的核 */
      var core = d.r * 2.2;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(sprite, d.x - core / 2, d.y - core / 2, core, core);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    window.requestAnimationFrame(step);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', function (e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  window.addEventListener('mouseleave', function () {
    mouse.x = -9999;
    mouse.y = -9999;
  });

  resize();
  window.requestAnimationFrame(step);

  /* 方便在控制台排查：window.__particles */
  window.__particles = {
    canvas: canvas,
    count: dots.length,
    reduced: reduced
  };
})();
