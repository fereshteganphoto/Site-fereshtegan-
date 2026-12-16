/* =====================================================
   تیترهای متحرک بالای سایت (Header Titles)
   با همان افکت/ترنزیشن برچسب‌های پایین سایت (TextMorph):
   فید-این → افکت برچسب (مورف بین دو جمله) → نگه‌داری ۳ ثانیه
   → فید-اوت → جابه‌جایی به موقعیت رندوم بعدی.
   موقعیت‌ها فقط در فضاهای خالیِ کادر هدر انتخاب می‌شوند —
   هرگز روی لوگو، عنوان، اسلوگان، بنر یا خط متحرک قرار نمی‌گیرند.
   ===================================================== */
(function () {
  var COLORS = ['#0ea5e9', '#f472b6', '#a855f7', '#22c55e', '#f59e0b', '#ef4444', '#14b8a6'];

  var FADE_MS = 500;              // مدت فید-این/فید-اوت
  var HOLD_FIRST_MS = 1100;       // مدت نمایش جمله‌ی اول پیش از اجرای افکت مورف
  var HOLD_AFTER_MORPH_MS = 3000; // مدت نگه‌داری جمله‌ی دوم پس از افکت، قبل از فید-اوت
  var GAP_MIN_MS = 300;           // حداقل فاصله‌ی زمانی قبل از ظاهر شدن دوباره در جای جدید
  var GAP_MAX_MS = 1400;          // حداکثر همان فاصله

  var PROTECT_PAD = 10;           // حاشیه‌ی امن اطراف لوگو/بنر/متن‌ها (پیکسل)
  var EDGE_PAD = 4;               // حداقل فاصله از لبه‌های کادر هدر
  var MAX_TRIES = 30;             // تعداد تلاش برای پیدا کردن جای خالی بدون همپوشانی
  var PARTICLE_ZONE_BOTTOM_PX = 155; // ذرات نور در این محدوده از بالای هدر حرکت می‌کنند و محو می‌شوند؛
                                      // تیترها فقط از پایین همین نقطه تا انتهای کادر هدر مجازند

  var PROTECTED_SELECTORS = [
    '.welcome-logo-wrap',
    '#welcome-title-text',
    '#welcome-subtitle-text',
    '#welcome-slogan-text',
    '#header-banner-wrap',
    '#header-marquee-wrap',
    '#header-marquee2-wrap'
  ];

  var _pool = [];       // فقط تیترهای فعال، به ترتیب sort_order
  var _ptr = 0;         // اشاره‌گر چرخشی برای پیمایش به‌ترتیب همه‌ی تیترها
  var _layer = null;
  var _slots = [];       // عناصر DOM هر جایگاه هم‌زمان
  var _timers = [];      // برای پاک‌سازی کامل هنگام بارگذاری مجدد
  var _running = false;
  var _genId = 0;        // شناسه‌ی نسل فعلی، برای لغو چرخه‌های قدیمی بعد از reload

  function computeSlotCount(n) {
    if (n <= 0) return 0;
    if (n <= 2) return n;
    var v = Math.max(1, Math.round(n * (2 / 3)));
    return Math.min(v, 5); // برای شلوغ نشدن بصری، حداکثر ۵ جایگاه هم‌زمان
  }

  function randBetween(a, b) { return a + Math.random() * (b - a); }
  function pickColor() { return COLORS[Math.floor(Math.random() * COLORS.length)]; }

  function nextPair() {
    if (!_pool.length) return null;
    var a = _pool[_ptr % _pool.length].text;
    var b = _pool[(_ptr + 1) % _pool.length].text;
    _ptr += 2;
    return [a, b];
  }

  /* مستطیل‌های اشغال‌شده توسط لوگو/عنوان/اسلوگان/بنر/مارکی، نسبت به لایه‌ی تیترها */
  function getProtectedRects() {
    var headerEl = _layer.parentElement;
    var layerRect = _layer.getBoundingClientRect();
    var rects = [];
    PROTECTED_SELECTORS.forEach(function (sel) {
      var el = headerEl.querySelector(sel);
      if (!el) return;
      var cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      var r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      rects.push({
        left: r.left - layerRect.left - PROTECT_PAD,
        right: r.right - layerRect.left + PROTECT_PAD,
        top: r.top - layerRect.top - PROTECT_PAD,
        bottom: r.bottom - layerRect.top + PROTECT_PAD
      });
    });
    return rects;
  }

  function overlapArea(boxLeft, boxTop, boxRight, boxBottom, r) {
    var ox = Math.max(0, Math.min(boxRight, r.right) - Math.max(boxLeft, r.left));
    var oy = Math.max(0, Math.min(boxBottom, r.bottom) - Math.max(boxTop, r.top));
    return ox * oy;
  }

  /* بهترین موقعیت رندوم برای یک باکس به عرض/ارتفاع مشخص، طوری که با هیچ مستطیل محافظت‌شده‌ای همپوشانی نداشته باشد */
  function findFreePosition(width, height) {
    var containerW = _layer.clientWidth || 320;
    var containerH = _layer.clientHeight || 260;
    var protectedRects = getProtectedRects();

    var halfW = width / 2;
    var minLeftAnchor = halfW + EDGE_PAD;
    var maxLeftAnchor = containerW - halfW - EDGE_PAD;
    if (maxLeftAnchor < minLeftAnchor) { minLeftAnchor = maxLeftAnchor = containerW / 2; }
    var minTop = Math.max(EDGE_PAD, PARTICLE_ZONE_BOTTOM_PX);
    var maxTop = Math.max(minTop, containerH - height - EDGE_PAD);
    if (minTop > maxTop) minTop = Math.max(EDGE_PAD, maxTop - height); // اگر کادر هدر خیلی کوتاه بود

    var best = null, bestOverlap = Infinity;
    for (var i = 0; i < MAX_TRIES; i++) {
      var leftAnchor = randBetween(minLeftAnchor, maxLeftAnchor);
      var top = randBetween(minTop, maxTop);
      var boxLeft = leftAnchor - halfW, boxRight = leftAnchor + halfW;
      var boxTop = top, boxBottom = top + height;
      var overlap = 0;
      for (var j = 0; j < protectedRects.length; j++) {
        overlap += overlapArea(boxLeft, boxTop, boxRight, boxBottom, protectedRects[j]);
        if (overlap > 0 && overlap >= bestOverlap) break;
      }
      if (overlap === 0) return { left: leftAnchor, top: top };
      if (overlap < bestOverlap) { bestOverlap = overlap; best = { left: leftAnchor, top: top }; }
    }
    return best; // اگر جای کاملاً خالی پیدا نشد، کم‌همپوشانی‌ترین حالت برگردانده می‌شود
  }

  function runSlot(slotEl, myGen) {
    if (!_running || myGen !== _genId) return;
    var pair = nextPair();
    if (!pair) return;

    var inner = slotEl.firstChild;
    if (window.TextMorph) window.TextMorph.render(inner, pair[0]);
    slotEl.style.color = pickColor();

    // اندازه‌گیری واقعی متن رندرشده برای جلوگیری از همپوشانی با لوگو/بنر/متن‌ها
    var w = slotEl.offsetWidth || 60;
    var h = slotEl.offsetHeight || 20;
    var pos = findFreePosition(w, h);
    if (pos) {
      slotEl.style.left = pos.left + 'px';
      slotEl.style.top = pos.top + 'px';
    }

    // فید-این
    void slotEl.offsetWidth;
    requestAnimationFrame(function () {
      if (myGen !== _genId) return;
      slotEl.classList.add('htd-visible');
    });

    var t1 = setTimeout(function () {
      if (!_running || myGen !== _genId) return;
      // افکت برچسب: مورف به جمله‌ی دوم
      if (window.TextMorph) window.TextMorph.morph(inner, pair[1]);

      var t2 = setTimeout(function () {
        if (!_running || myGen !== _genId) return;
        // فید-اوت
        slotEl.classList.remove('htd-visible');

        var t3 = setTimeout(function () {
          if (!_running || myGen !== _genId) return;
          runSlot(slotEl, myGen); // جابه‌جایی به موقعیت خالی بعدی با دو جمله‌ی بعدی
        }, FADE_MS + randBetween(GAP_MIN_MS, GAP_MAX_MS));
        _timers.push(t3);
      }, HOLD_AFTER_MORPH_MS);
      _timers.push(t2);
    }, HOLD_FIRST_MS);
    _timers.push(t1);
  }

  function clearAll() {
    _timers.forEach(function (t) { clearTimeout(t); });
    _timers = [];
    _slots.forEach(function (s) { if (s.parentNode) s.parentNode.removeChild(s); });
    _slots = [];
  }

  function startLoop() {
    _genId++;
    var myGen = _genId;
    _running = true;
    var slotCount = computeSlotCount(_pool.length);
    for (var i = 0; i < slotCount; i++) {
      (function () {
        var wrap = document.createElement('span');
        wrap.className = 'header-title-drop';
        var inner = document.createElement('span');
        inner.className = 'header-title-drop-inner';
        wrap.appendChild(inner);
        _layer.appendChild(wrap);
        _slots.push(wrap);
        var initialDelay = Math.floor(randBetween(0, 900));
        var t0 = setTimeout(function () { runSlot(wrap, myGen); }, initialDelay);
        _timers.push(t0);
      })();
    }
  }

  function stopLoop() {
    _running = false;
    _genId++; // چرخه‌های در حال اجرا را باطل می‌کند
    clearAll();
  }

  function applySettingsState() {
    var s = window.siteSettings || {};
    var enabled = s.headerTitlesEnabled !== false;
    var opacity = (s.headerTitlesOpacity !== undefined && s.headerTitlesOpacity !== null) ? s.headerTitlesOpacity : 1;
    if (_layer) {
      _layer.style.display = enabled ? '' : 'none';
      _layer.style.opacity = opacity;
    }
    return enabled;
  }

  window.reloadHeaderTitles = function () {
    if (typeof SUPA_URL === 'undefined') return;
    _layer = document.getElementById('header-titles-layer');
    if (!_layer) return;
    fetch(SUPA_URL + '/rest/v1/site_header_titles?order=sort_order.asc,created_at.asc', {
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
    }).then(function (r) { return r.json(); })
      .then(function (rows) {
        rows = Array.isArray(rows) ? rows.filter(function (r) { return r && r.text && r.enabled !== false; }) : [];
        _pool = rows;
        _ptr = 0;
        stopLoop();
        var enabled = applySettingsState();
        if (enabled && _pool.length) startLoop();
      }).catch(function () { /* در صورت خطا، بی‌صدا نادیده گرفته می‌شود */ });
  };

  function init() {
    _layer = document.getElementById('header-titles-layer');
    if (!_layer) return;
    applySettingsState();
    window.reloadHeaderTitles();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 600); });
  } else {
    setTimeout(init, 600);
  }
})();
