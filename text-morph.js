/* =====================================================
   Text Morph — Character-Level Smart Matching Transition
   بین دو متن (فارسی/انگلیسی/اعداد/ترکیبی)، حروف مشترک به‌سمت
   موقعیت واقعی خودشان در متن جدید حرکت می‌کنند (نه رندوم).
   حروف حذف‌شده Fade Out و حروف جدید Fade In می‌شوند.
   برای فارسی از Arabic Presentation Forms استفاده می‌شود تا حتی
   با اینکه هر حرف در یک span جدا قرار می‌گیرد، شکل درست
   (ابتدا/وسط/انتها/تنها) و اتصال بصری حروف تا حد امکان حفظ شود.
   ===================================================== */
(function (global) {

  /* ---------- جدول اتصال حروف فارسی/عربی ---------- */
  // D = هم به قبل هم به بعد متصل می‌شود (چهار شکل: تنها/ابتدا/وسط/انتها)
  // R = فقط از حرف قبلی اتصال می‌گیرد، به حرف بعدی متصل نمی‌شود (دو شکل: تنها/انتها)
  var JOIN_TYPE = {
    'ب':'D','پ':'D','ت':'D','ث':'D','ج':'D','چ':'D','ح':'D','خ':'D',
    'س':'D','ش':'D','ص':'D','ض':'D','ط':'D','ظ':'D','ع':'D','غ':'D',
    'ف':'D','ق':'D','ک':'D','ك':'D','گ':'D','ل':'D','م':'D','ن':'D',
    'ه':'D','ی':'D','ي':'D',
    'ا':'R','آ':'R','أ':'R','إ':'R','د':'R','ذ':'R','ر':'R','ز':'R','ژ':'R','و':'R'
  };
  // نگاشت هر حرف پایه به گلیف صحیح Unicode Presentation Forms: [isolated, final, initial, medial]
  // (برای حروف R، فقط isolated/final معتبر است)
  var SHAPES = {
    'ب': ['\uFE8F','\uFE90','\uFE91','\uFE92'],
    'پ': ['\uFB56','\uFB57','\uFB58','\uFB59'],
    'ت': ['\uFE95','\uFE96','\uFE97','\uFE98'],
    'ث': ['\uFE99','\uFE9A','\uFE9B','\uFE9C'],
    'ج': ['\uFE9D','\uFE9E','\uFE9F','\uFEA0'],
    'چ': ['\uFB7A','\uFB7B','\uFB7C','\uFB7D'],
    'ح': ['\uFEA1','\uFEA2','\uFEA3','\uFEA4'],
    'خ': ['\uFEA5','\uFEA6','\uFEA7','\uFEA8'],
    'س': ['\uFEB1','\uFEB2','\uFEB3','\uFEB4'],
    'ش': ['\uFEB5','\uFEB6','\uFEB7','\uFEB8'],
    'ص': ['\uFEB9','\uFEBA','\uFEBB','\uFEBC'],
    'ض': ['\uFEBD','\uFEBE','\uFEBF','\uFEC0'],
    'ط': ['\uFEC1','\uFEC2','\uFEC3','\uFEC4'],
    'ظ': ['\uFEC5','\uFEC6','\uFEC7','\uFEC8'],
    'ع': ['\uFEC9','\uFECA','\uFECB','\uFECC'],
    'غ': ['\uFECD','\uFECE','\uFECF','\uFED0'],
    'ف': ['\uFED1','\uFED2','\uFED3','\uFED4'],
    'ق': ['\uFED5','\uFED6','\uFED7','\uFED8'],
    'ک': ['\uFB8E','\uFB8F','\uFB90','\uFB91'],
    'ك': ['\uFED9','\uFEDA','\uFEDB','\uFEDC'],
    'گ': ['\uFB92','\uFB93','\uFB94','\uFB95'],
    'ل': ['\uFEDD','\uFEDE','\uFEDF','\uFEE0'],
    'م': ['\uFEE1','\uFEE2','\uFEE3','\uFEE4'],
    'ن': ['\uFEE5','\uFEE6','\uFEE7','\uFEE8'],
    'ه': ['\uFEE9','\uFEEA','\uFEEB','\uFEEC'],
    'ی': ['\uFBFC','\uFBFD','\uFBFE','\uFBFF'],
    'ي': ['\uFEF1','\uFEF2','\uFEF3','\uFEF4'],
    'ا': ['\uFE8D','\uFE8E'],
    'آ': ['\uFE81','\uFE82'],
    'أ': ['\uFE83','\uFE84'],
    'إ': ['\uFE87','\uFE88'],
    'د': ['\uFEA9','\uFEAA'],
    'ذ': ['\uFEAB','\uFEAC'],
    'ر': ['\uFEAD','\uFEAE'],
    'ز': ['\uFEAF','\uFEB0'],
    'ژ': ['\uFB8A','\uFB8B'],
    'و': ['\uFEED','\uFEEE']
  };

  function shapeChar(str, i) {
    var c = str[i];
    var type = JOIN_TYPE[c];
    if (!type) return c; // انگلیسی/عدد/فاصله/علامت: بدون تغییر
    var prevType = JOIN_TYPE[str[i - 1]];
    var nextType = JOIN_TYPE[str[i + 1]];
    var fromPrev = prevType === 'D';
    var toNext = (type === 'D') && (nextType === 'D' || nextType === 'R');
    var shapes = SHAPES[c];
    if (!shapes) return c;
    if (type === 'R') {
      return fromPrev ? (shapes[1] || c) : shapes[0];
    }
    if (fromPrev && toNext) return shapes[3] || shapes[0];
    if (fromPrev && !toNext) return shapes[1] || shapes[0];
    if (!fromPrev && toNext) return shapes[2] || shapes[0];
    return shapes[0];
  }

  /* رشته منطقی (Base) هر کاراکتر — برای Matching از این استفاده می‌شود نه از گلیف شکل‌گرفته،
     چون همان حرف منطقی ممکن است بسته به همسایه‌ها گلیف متفاوتی بگیرد */
  function baseChars(str) {
    return str.split('');
  }

  /* برای Matching، بزرگی/کوچکی حرف اهمیتی ندارد (مثلاً m و M یک حرف مشترک محسوب می‌شوند) */
  function keyOf(ch) { return ch ? ch.toLowerCase() : ch; }

  /* موقعیت‌های هر حرف (بدون توجه به بزرگی/کوچکی) در یک رشته را گروه‌بندی می‌کند
     تا حروف تکراری هرکدام جداگانه با نمونه‌ی مشابهشان در متن دیگر تطبیق داده شوند */
  function groupPositions(arr) {
    var map = {};
    arr.forEach(function (ch, i) {
      var k = keyOf(ch);
      if (!map[k]) map[k] = [];
      map[k].push(i);
    });
    return map;
  }

  /* برای یک حرف مشترک بین دو متن: اگر تعداد تکرارش در دو طرف متفاوت باشد، حداکثر تعداد
     ممکن (کمینه‌ی دو طرف) باید جابه‌جا شوند و بقیه Fade Out/In می‌شوند. از بین همه‌ی حالت‌های
     ممکن برای انتخاب جفت‌ها، همان حالتی انتخاب می‌شود که مجموع فاصله‌ی جابه‌جایی‌ها کمینه باشد
     (یعنی هر نمونه به نزدیک‌ترین نمونه‌ی متناظرش در متن دیگر وصل می‌شود) */
  function forcedAlign(oldPositions, newPositions) {
    var smallIsOld = oldPositions.length <= newPositions.length;
    var small = smallIsOld ? oldPositions : newPositions;
    var large = smallIsOld ? newPositions : oldPositions;
    var n = small.length, m = large.length;
    if (n === 0) return [];
    var dp = [];
    for (var i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(Infinity)); }
    for (var j = 0; j <= m; j++) dp[0][j] = 0;
    for (i = 1; i <= n; i++) {
      for (j = i; j <= m; j++) {
        var skip = (j > i) ? dp[i][j - 1] : Infinity;
        var match = dp[i - 1][j - 1] + Math.abs(small[i - 1] - large[j - 1]);
        dp[i][j] = Math.min(skip, match);
      }
    }
    var pairs = [];
    i = n; j = m;
    while (i > 0) {
      if (j > i && dp[i][j] === dp[i][j - 1]) { j--; }
      else { pairs.push([small[i - 1], large[j - 1]]); i--; j--; }
    }
    pairs.reverse();
    return pairs.map(function (p) { return smallIsOld ? [p[0], p[1]] : [p[1], p[0]]; });
  }

  /* جایگزین LCS قدیمی: حروف را (بدون توجه به بزرگی/کوچکی) گروه‌بندی می‌کند و برای هر حرفِ
     مشترک بین دو متن، نزدیک‌ترین نمونه‌ها را به هم جفت می‌کند */
  function matchLetters(oldBases, newBases) {
    var oldGroups = groupPositions(oldBases);
    var newGroups = groupPositions(newBases);
    var pairs = [];
    Object.keys(oldGroups).forEach(function (k) {
      if (newGroups.hasOwnProperty(k)) {
        pairs = pairs.concat(forcedAlign(oldGroups[k], newGroups[k]));
      }
    });
    return pairs; // [[oldIndex, newIndex], ...]
  }

  function makeCharSpan(glyph, base) {
    var span = document.createElement('span');
    span.className = 'tm-char';
    span.setAttribute('data-base', base);
    span.textContent = glyph;
    return span;
  }

  /* رندر اولیه (بدون انیمیشن جابجایی، چون متن قبلی وجود ندارد) — با یک Fade/Scale-in ظریف */
  function render(root, text) {
    root.innerHTML = '';
    root.classList.add('tm-root');
    var chars = baseChars(text || '');
    chars.forEach(function (base, i) {
      var glyph = shapeChar(text, i);
      var span = makeCharSpan(glyph, base);
      span.classList.add('tm-first-enter');
      root.appendChild(span);
    });
    // فورس ریفلو سپس حذف کلاس ورودی تا انیمیشن fade/scale اجرا شود
    void root.offsetWidth;
    requestAnimationFrame(function () {
      root.querySelectorAll('.tm-first-enter').forEach(function (s, i) {
        s.style.transitionDelay = Math.min(200, i * 22) + 'ms';
        s.classList.remove('tm-first-enter');
      });
    });
  }

  /* ترنزیشن سه‌مرحله‌ای و ترتیبی بین متن فعلی روی root و newText:
     مرحله ۱) حروف اضافی متن قبلی (که در متن جدید نیستند) کامل Fade Out و حذف می‌شوند.
     مرحله ۲) فقط بعد از پایان مرحله ۱، حروف مشترک به موقعیت واقعی خودشان در متن جدید جابه‌جا می‌شوند.
     مرحله ۳) فقط بعد از پایان جابه‌جایی، حروف جدیدی که در متن قبلی نبودند Fade In می‌شوند. */
  function morph(root, newText, opts) {
    opts = opts || {};
    var exitDuration = opts.exitDuration || 240;   // مرحله ۱: حذف حروف اضافی
    var moveDuration = opts.moveDuration || 420;   // مرحله ۲: جابه‌جایی حروف مشترک
    var enterDuration = opts.enterDuration || 300; // مرحله ۳: ظاهر شدن حروف جدید
    root.classList.add('tm-root');
    var oldSpans = Array.prototype.slice.call(root.querySelectorAll(':scope > .tm-char'));
    if (!oldSpans.length) { render(root, newText); return; }

    var oldBases = oldSpans.map(function (s) { return s.getAttribute('data-base'); });
    var newBases = baseChars(newText || '');
    if (oldBases.join('') === newBases.join('')) return; // تغییری نکرده

    var pairs = matchLetters(oldBases, newBases); // [[oldIdx,newIdx]...] — نزدیک‌ترین نمونه‌های هر حرف
    var oldToNew = {}; var newFromOld = {};
    pairs.forEach(function (p) { oldToNew[p[0]] = p[1]; newFromOld[p[1]] = p[0]; });

    /* ---------- مرحله ۱: حذف حروف اضافی ---------- */
    var toRemove = [];
    oldSpans.forEach(function (s, oi) {
      if (!oldToNew.hasOwnProperty(oi)) toRemove.push(s);
    });

    if (!toRemove.length) {
      runMovePhase();
    } else {
      void root.offsetWidth;
      requestAnimationFrame(function () {
        toRemove.forEach(function (s, i) {
          s.style.transitionDelay = Math.min(90, i * 16) + 'ms';
          s.classList.add('tm-exit-ghost', 'tm-exiting');
        });
      });
      setTimeout(function () {
        toRemove.forEach(function (s) { if (s.parentNode) s.parentNode.removeChild(s); });
        runMovePhase();
      }, exitDuration + Math.min(90, toRemove.length * 16) + 30);
    }

    /* ---------- مرحله ۲: جابه‌جایی حروف مشترک به موقعیت جدیدشان ---------- */
    function runMovePhase() {
      var rootRect = root.getBoundingClientRect();
      // First: موقعیت فعلی هر حرف مشترک (که هنوز در DOM باقی مانده) نسبت به root
      var firstRects = {};
      oldSpans.forEach(function (s, oi) {
        if (oldToNew.hasOwnProperty(oi)) {
          var r = s.getBoundingClientRect();
          firstRects[oi] = { left: r.left - rootRect.left, top: r.top - rootRect.top };
        }
      });

      // ساخت آرایه نهایی spanها به ترتیب متن جدید. حروف تازه از قبل با opacity صفر ساخته می‌شوند
      // تا فضای درست را در چیدمان اشغال کنند، اما تا مرحله ۳ نمایان نشوند.
      var finalSpans = new Array(newBases.length);
      newBases.forEach(function (base, ni) {
        var glyph = shapeChar(newText, ni);
        if (newFromOld.hasOwnProperty(ni)) {
          var oi = newFromOld[ni];
          var span = oldSpans[oi];
          if (span.textContent !== glyph) span.textContent = glyph;
          finalSpans[ni] = span;
        } else {
          var ns = makeCharSpan(glyph, base);
          ns.style.opacity = '0';
          ns.style.filter = 'blur(3px)';
          ns.style.transform = 'scale(.82)';
          finalSpans[ni] = ns;
        }
      });

      root.innerHTML = '';
      finalSpans.forEach(function (s) { root.appendChild(s); });

      void root.offsetWidth; // فورس ریفلو تا Last قابل اندازه‌گیری باشد

      var totalMoving = pairs.length;
      var perDelay = Math.min(20, 220 / Math.max(1, totalMoving));

      // Invert: فاصله موقعیت قدیم تا جدید را فوراً (بدون ترنزیشن) به‌صورت transform اعمال کن
      finalSpans.forEach(function (s, ni) {
        var oi = newFromOld[ni];
        if (oi === undefined) return; // حروف جدید در این مرحله دست‌نخورده می‌مانند (opacity 0)
        var lastRect = s.getBoundingClientRect();
        var lastLeft = lastRect.left - rootRect.left;
        var lastTop = lastRect.top - rootRect.top;
        var dx = firstRects[oi].left - lastLeft;
        var dy = firstRects[oi].top - lastTop;
        s.style.transition = 'none';
        var stretchX = Math.max(0, Math.min(0.08, Math.abs(dx) / 500));
        var stretchY = Math.max(0, Math.min(0.05, Math.abs(dy) / 500));
        var tilt = (ni % 2 === 0 ? -1 : 1) * 2;
        s.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + (1 + stretchX) + ',' + (1 + stretchY) + ') rotate(' + tilt + 'deg)';
        s.style.filter = 'blur(1.5px)';
        s.style.opacity = '0.9';
        s.dataset.tmDelay = (ni * perDelay) + 'ms';
      });

      void root.offsetWidth;

      // Play: روی فریم بعد، ترنزیشن را فعال و به حالت نهایی برو — این‌جا حرکت واقعی رخ می‌دهد
      requestAnimationFrame(function () {
        finalSpans.forEach(function (s, ni) {
          var oi = newFromOld[ni];
          if (oi === undefined) return;
          s.style.transition = 'transform ' + moveDuration + 'ms cubic-bezier(.22,.61,.36,1) ' + s.dataset.tmDelay + ', ' +
            'filter ' + (moveDuration * 0.75) + 'ms ease ' + s.dataset.tmDelay + ', ' +
            'opacity ' + (moveDuration * 0.7) + 'ms ease ' + s.dataset.tmDelay;
          s.style.transform = 'translate(0,0) scale(1,1) rotate(0deg)';
          s.style.filter = 'blur(0)';
          s.style.opacity = '1';
        });
      });

      var moveTotal = moveDuration + Math.min(220, totalMoving * perDelay) + 40;
      setTimeout(function () {
        finalSpans.forEach(function (s, ni) {
          if (newFromOld[ni] !== undefined) {
            s.style.transition = ''; s.style.transform = ''; s.style.filter = '';
            s.style.opacity = ''; delete s.dataset.tmDelay;
          }
        });
        runEnterPhase(finalSpans);
      }, moveTotal);
    }

    /* ---------- مرحله ۳: ظاهر شدن حروف جدید ---------- */
    function runEnterPhase(finalSpans) {
      var entering = finalSpans.filter(function (s, ni) { return newFromOld[ni] === undefined; });
      if (!entering.length) return;
      void root.offsetWidth;
      var perDelay = Math.min(24, 220 / Math.max(1, entering.length));
      requestAnimationFrame(function () {
        entering.forEach(function (s, i) {
          s.style.transitionDelay = (i * perDelay) + 'ms';
          s.style.transition = 'opacity ' + enterDuration + 'ms ease, filter ' + enterDuration + 'ms ease, transform ' + enterDuration + 'ms cubic-bezier(.22,.61,.36,1)';
          s.style.opacity = '1';
          s.style.filter = 'blur(0)';
          s.style.transform = 'scale(1)';
        });
      });
      var enterTotal = enterDuration + Math.min(220, entering.length * perDelay) + 40;
      setTimeout(function () {
        entering.forEach(function (s) {
          s.style.transition = ''; s.style.transitionDelay = '';
          s.style.opacity = ''; s.style.filter = ''; s.style.transform = '';
        });
      }, enterTotal);
    }
  }

  global.TextMorph = { render: render, morph: morph };
})(window);
