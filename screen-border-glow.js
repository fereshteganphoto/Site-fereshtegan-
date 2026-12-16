/* =====================================================
   Screen Border Glow — نور دور لبه‌های چپ و راست صفحه (موبایل/دسکتاپ)
   با لمس هر نقطه از صفحه، نور در همان ارتفاع روی لبه‌های چپ/راست روشن می‌شود
   افکت ورود = یک رگه‌ی رنگی از لبه‌ی راست از بالا به پایین می‌آید،
   بعد از لبه‌ی چپ از پایین به بالا می‌رود (فقط چپ/راست؛ هیچ حرکتی
   روی بالا/پایین صفحه انجام نمی‌شود). با لمس، افکت تا وقتی لمس ادامه
   دارد روشن می‌ماند و دقیقا با پایان لمس محو می‌شود.
   تنظیمات (فعال/غیرفعال، رنگ، شفافیت، سرعت، قطر، اندازه موج، تاخیر در
   اجرای اولیه، فاصله‌ی تکرار افکت) از پنل ادمین قابل تغییرن (جدول
   settings در Supabase؛ کلیدهای screenGlowEnabled و screenGlowConfig) */
(function () {
  function boot(cfg) {
    cfg = cfg || {};
    var el = document.getElementById('screen-border-glow');
    if (!el) {
      el = document.createElement('div');
      el.id = 'screen-border-glow';
      document.body.appendChild(el);
    }

    var root = document.documentElement;

    /* ===== اعمال تنظیمات ظاهری (قطر، اندازه موج، شفافیت کلی) ===== */
    var masterOp = (cfg.opacity !== undefined) ? Math.max(0, Math.min(100, cfg.opacity)) / 100 : 1;
    el.style.setProperty('--sbg-master-op', String(masterOp));
    el.style.setProperty('--sbg-width', String(cfg.width || 75));
    el.style.setProperty('--sbg-wave', String(cfg.wave || 95));

    var SWEEP_DURATION = cfg.speed || 4200;
    var colorMode = cfg.colorMode || 'random';
    var fixedHue = (cfg.fixedHue !== undefined) ? cfg.fixedHue : 200;
    /* تاخیر در اجرای اولین افکت بعد از لود صفحه (میلی‌ثانیه) و فاصله‌ی
       تکرار خودکار افکت (میلی‌ثانیه) — هر دو از پنل ادمین قابل تنظیمند */
    var START_DELAY = (cfg.startDelay !== undefined) ? cfg.startDelay : 10000;
    var REPEAT_INTERVAL = cfg.repeatInterval || 60000;

    var raf = null;
    var pending = null; // {x,y}
    var mouseIdleTimer = null;
    var MOUSE_IDLE_MS = 250; /* برای موس (که رویداد مشخصی برای "رها شدن" نداره)،
                                 بعد از این مدت توقف حرکت، مثل پایان لمس در نظر گرفته میشه */

    /* ===== رنگ برای هر تعامل لمسی/موس: تصادفی یا ثابت طبق تنظیمات ادمین ===== */
    var touchHue = null;
    function getTouchHue() {
      if (colorMode === 'fixed') return fixedHue;
      if (touchHue === null) touchHue = Math.random() * 360;
      return touchHue;
    }

    var lastHueApplied = null;
    function apply() {
      raf = null;
      if (!pending) return;
      var yPct = (pending.y / window.innerHeight) * 100;
      if (lastHueApplied !== pending.hue) {
        el.style.setProperty('--sbg-hue', pending.hue);
        lastHueApplied = pending.hue;
      }
      el.style.setProperty('--sbg-y', yPct.toFixed(2) + '%');
      el.style.setProperty('--sbg-spread', '0'); /* رنگ یکدست، بدون پخش‌شدن به رنگ‌های مجاور */
      el.style.setProperty('--sbg-op-l', pending.opL);
      el.style.setProperty('--sbg-op-r', pending.opR);
      el.style.removeProperty('--sbg-y-l');
      el.style.removeProperty('--sbg-y-r');
      el.style.setProperty('--sbg-op', '1');
    }

    /* لمس/حرکت موس واقعی: یک رنگ تصادفی ثابت و یکسان برای هر دو طرف
       (رنگ یکدست، نه دو رنگ مکمل). شدت/روشنایی هر طرف بر اساس فاصله‌ی
       نقطه‌ی لمس از همون لبه تعیین می‌شه: هر طرف نزدیک‌تر بود، پررنگ‌تر.
       تا وقتی لمس/تعامل ادامه داره روشن می‌مونه و فید نمی‌شه؛ فقط دقیقا
       با پایان تعامل (touchend/mouseup/idle) محو میشه */
    var MIN_SIDE_OP = 0.25, MAX_SIDE_OP = 1;
    function updatePosition(clientX, clientY, hue) {
      var xPct = Math.max(0, Math.min(1, clientX / window.innerWidth));
      var leftFactor = 1 - xPct;   /* هر چقدر نقطه به لبه‌ی چپ نزدیک‌تر، به ۱ نزدیک‌تر */
      var rightFactor = xPct;      /* هر چقدر نقطه به لبه‌ی راست نزدیک‌تر، به ۱ نزدیک‌تر */
      var opL = MIN_SIDE_OP + (MAX_SIDE_OP - MIN_SIDE_OP) * leftFactor;
      var opR = MIN_SIDE_OP + (MAX_SIDE_OP - MIN_SIDE_OP) * rightFactor;
      /* همهٔ تغییرات استایل یک‌جا و فقط یک بار در هر فریم اعمال می‌شود (کاهش لگ) */
      pending = { x: clientX, y: clientY, hue: hue.toFixed(0), opL: opL.toFixed(3), opR: opR.toFixed(3) };
      if (!raf) raf = requestAnimationFrame(apply);
    }

    function endInteraction() {
      pending = null;
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      el.style.setProperty('--sbg-op-l', '0');
      el.style.setProperty('--sbg-op-r', '0');
      el.style.setProperty('--sbg-op', '0');
      touchHue = null; /* دفعه‌ی بعد رنگ تازه‌ی تصادفی انتخاب بشه */
      setTimeout(function () {
        el.style.removeProperty('--sbg-op-l');
        el.style.removeProperty('--sbg-op-r');
        el.style.removeProperty('--sbg-spread');
      }, 520);
    }

    function flashOnly() {
      el.style.removeProperty('--sbg-op-l');
      el.style.removeProperty('--sbg-op-r');
      el.style.removeProperty('--sbg-y-l');
      el.style.removeProperty('--sbg-y-r');
      el.style.removeProperty('--sbg-spread');
      el.style.setProperty('--sbg-op', '1');
      clearTimeout(mouseIdleTimer);
      mouseIdleTimer = setTimeout(endInteraction, MOUSE_IDLE_MS);
    }

    function isInHeader(target) {
      return !!(target && target.closest && target.closest('header, .welcome-header, .page-sticky-header'));
    }

    /* ===== موس (دسکتاپ): چون رویداد "رها شدن" مشخصی نداره،
       بعد از توقف حرکت با تاخیر کوتاه محو میشه ===== */
    function onMouseMove(e) {
      if (isInHeader(e.target)) return;
      updatePosition(e.clientX, e.clientY, getTouchHue());
      clearTimeout(mouseIdleTimer);
      mouseIdleTimer = setTimeout(endInteraction, MOUSE_IDLE_MS);
    }
    function onMouseLeave() {
      clearTimeout(mouseIdleTimer);
      endInteraction();
    }

    /* ===== لمس (موبایل): دقیقا تا وقتی انگشت روی صفحه‌ست روشن می‌مونه،
       با touchend/touchcancel بلافاصله محو میشه ===== */
    function onTouchMove(e) {
      if (!e.touches || !e.touches[0]) return;
      if (isInHeader(e.target)) return;
      clearTimeout(mouseIdleTimer);
      updatePosition(e.touches[0].clientX, e.touches[0].clientY, getTouchHue());
    }
    function onTouchStart(e) {
      if (!e.touches || !e.touches[0]) return;
      if (isInHeader(e.target)) return;
      clearTimeout(mouseIdleTimer);
      updatePosition(e.touches[0].clientX, e.touches[0].clientY, getTouchHue());
    }
    function onTouchEnd() {
      clearTimeout(mouseIdleTimer);
      endInteraction();
    }

    function onScroll() { flashOnly(); }

    document.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave, { passive: true });
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    /* ===== افکت ورود / اجرای خودکار دوره‌ای =====
       یک رگه‌ی نور روی لبه‌ی راست از بالا به پایین حرکت می‌کنه (ورود)،
       بعد محو میشه و روی لبه‌ی چپ از پایین به بالا تکرار میشه (خروج).
       هیچ حرکتی روی لبه‌ی بالا/پایین صفحه انجام نمیشه.
       fixedHue: اگه داده بشه، رنگ کل مسیر ثابت و همون رنگ می‌مونه (اجرای دوره‌ای هر دقیقه).
       وگرنه (فقط برای اولین افکت ورود) رنگ به آرومی در طول مسیر می‌چرخه. */
    function runEdgeSweep(durationMs, fixedHue, onDone) {
      var half = durationMs / 2;
      var fadeFrac = 0.18; /* نسبت فید این/اوت نسبت به هر نیمه مسیر */
      var start = null;

      el.style.setProperty('--sbg-op-l', '0');
      el.style.setProperty('--sbg-op-r', '0');
      el.style.setProperty('--sbg-y-l', '100%');
      el.style.setProperty('--sbg-y-r', '0%');
      el.style.removeProperty('--sbg-spread'); /* برای ورود/دوره‌ای همیشه طیف کامل رنگی */

      function frame(ts) {
        if (!start) start = ts;
        var elapsed = ts - start;
        var t = Math.min(1, elapsed / durationMs);
        var hue = (fixedHue === undefined || fixedHue === null) ? (t * 360) : fixedHue;
        el.style.setProperty('--sbg-hue', hue.toFixed(0));

        if (elapsed <= half) {
          /* فاز اول: لبه‌ی راست، از بالا به پایین */
          var rt = elapsed / half;
          var opR = rt < fadeFrac ? (rt / fadeFrac) : (rt > 1 - fadeFrac ? Math.max(0, (1 - rt) / fadeFrac) : 1);
          el.style.setProperty('--sbg-op-r', opR.toFixed(3));
          el.style.setProperty('--sbg-y-r', (rt * 100).toFixed(2) + '%');
        } else {
          /* فاز دوم: لبه‌ی چپ، از پایین به بالا */
          var lt = (elapsed - half) / half;
          var opL = lt < fadeFrac ? (lt / fadeFrac) : (lt > 1 - fadeFrac ? Math.max(0, (1 - lt) / fadeFrac) : 1);
          el.style.setProperty('--sbg-op-r', '0');
          el.style.setProperty('--sbg-op-l', opL.toFixed(3));
          el.style.setProperty('--sbg-y-l', (100 - lt * 100).toFixed(2) + '%');
        }

        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          el.style.setProperty('--sbg-op-l', '0');
          el.style.setProperty('--sbg-op-r', '0');
          setTimeout(function () {
            el.style.removeProperty('--sbg-op-l');
            el.style.removeProperty('--sbg-op-r');
            el.style.removeProperty('--sbg-y-l');
            el.style.removeProperty('--sbg-y-r');
          }, 520);
          if (onDone) onDone();
        }
      }
      requestAnimationFrame(frame);
    }

    /* اجرای دوره‌ای هر ۱ دقیقه: طبق تنظیم ادمین، یا هر بار یک رنگ کاملا
       تصادفی، یا همیشه همون رنگ ثابت انتخاب‌شده */
    function nextSweepHue() {
      return colorMode === 'fixed' ? fixedHue : Math.random() * 360;
    }

    function startAutoSweeps() {
      /* افکت ورود با تاخیر START_DELAY بعد از لود کامل صفحه اجرا میشه
         تا با پردازش‌های اولیه‌ی لود تداخل/لگ نداشته باشه.
         افکت ورود همیشه با چرخش کامل طیف رنگی اجرا می‌شه (fixedHue=undefined)
         مگر اینکه رنگ ثابت انتخاب شده باشه */
      setTimeout(function () {
        runEdgeSweep(SWEEP_DURATION, colorMode === 'fixed' ? fixedHue : undefined);
        setInterval(function () {
          runEdgeSweep(SWEEP_DURATION, nextSweepHue());
        }, REPEAT_INTERVAL);
      }, START_DELAY);
    }

    if (document.readyState === 'complete') {
      startAutoSweeps();
    } else {
      window.addEventListener('load', startAutoSweeps);
    }
  }

  /* ---- بررسی تنظیم فعال/غیرفعال و رنگ/شفافیت/سرعت/قطر/موج از پنل ادمین قبل از اجرا ---- */
  function checkEnabledAndBoot() {
    if (typeof window._fbGetScreenGlowEnabled !== 'function') { boot(); return; }
    window._fbGetScreenGlowEnabled().then(function (v) {
      if (v === '0' || v === 'false') return; // از پنل ادمین غیرفعال شده
      if (typeof window._fbGetScreenGlowConfig === 'function') {
        window._fbGetScreenGlowConfig().then(function (cfg) {
          boot(cfg || {});
        }).catch(function () { boot(); });
      } else {
        boot();
      }
    }).catch(function () { boot(); });
  }

  var _sgBooted = false;
  function checkEnabledAndBootOnce() {
    if (_sgBooted) return;
    _sgBooted = true;
    checkEnabledAndBoot();
  }
  if (window._fbReady) {
    checkEnabledAndBootOnce();
  } else {
    window.addEventListener('firebase-ready', checkEnabledAndBootOnce);
    /* اگر اتصال به بک‌اند تا ۳ ثانیه برقرار نشد، افکت با تنظیمات پیش‌فرض روشن بشه
       تا در صورت قطعی شبکه/بک‌اند، این افکت اصلی سایت کاملا خاموش نمونه */
    setTimeout(checkEnabledAndBootOnce, 3000);
  }
})();
