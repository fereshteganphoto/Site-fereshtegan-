(function(){
function updateSmsPreview() {
var ta = document.getElementById('admin-sms-template');
var prev = document.getElementById('sms-template-preview');
if (!ta || !prev) return;
var t = ta.value || 'سلام {نام}، نوبت عکاسی شما در آتلیه فرشتگان برای تاریخ {تاریخ} ساعت {ساعت} ثبت شد.\nلطفاً ۱۵ دقیقه قبل حضور داشته باشید.';
prev.textContent = t.replace(/{ساعت}/g,'۱۷:۰۰').replace(/{نام مشتری}/g,'زهرا خانم').replace(/{نام}/g,'زهرا خانم').replace(/{تاریخ}/g,'۱۴۰۳/۱۰/۱۵');
}
document.addEventListener('DOMContentLoaded', function() {
var ta = document.getElementById('admin-sms-template');
if (ta) ta.addEventListener('input', updateSmsPreview);
setTimeout(updateSmsPreview, 800);
});
})();
;
var SUPA_URL = 'https://qwaecxuisaccuaoncwjj.supabase.co';
var SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF3YWVjeHVpc2FjY3Vhb25jd2pqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA2NDU0OTcsImV4cCI6MjA5NjIyMTQ5N30.nz6Tka_L05Eelrvu6HYgkO46A3cARQqtwj1gqZVrUPw';

/* ===== Supabase Auth (جایگزین امن سیستم قدیمی رمز متن‌ساده در جدول settings) =====
رمز ادمین دیگر هرگز در دیتابیس به‌صورت خوانا ذخیره یا از مرورگر خوانده نمی‌شود.
ورود واقعی از طریق سرویس Auth خود Supabase (signInWithPassword معادل REST) انجام می‌شود
و صحت رمز فقط سمت سرور Supabase بررسی می‌شود. */
var ADMIN_EMAIL = 'admin@fereshteganphoto.ir'; // باید دقیقاً برابر ایمیل کاربری باشد که در Supabase → Authentication → Users ساخته می‌شود
var STAFF_EMAIL = 'staff@fereshteganphoto.ir'; // حساب دوم و مستقل Supabase Auth، مخصوص دکمه‌های گرد (ثبت طراحی/آماده/تحویل، ارسال پیامک تولد، رزرو دستی)
var SB_SESSION_KEY  = 'atelier_sb_session';
var SB_REFRESH_KEY  = 'atelier_sb_biometric_refresh'; // برای ورود بی‌صدا با اثر انگشت/الگو، رمز واقعی هرگز اینجا ذخیره نمی‌شود

function _sbGetSession() {
try { return JSON.parse(localStorage.getItem(SB_SESSION_KEY) || 'null'); } catch(e) { return null; }
}
function _sbSetSession(data) {
if (!data || !data.access_token) { localStorage.removeItem(SB_SESSION_KEY); return; }
var rec = {
access_token: data.access_token,
refresh_token: data.refresh_token,
expires_at: Date.now() + ((data.expires_in || 3600) * 1000) - 30000
};
localStorage.setItem(SB_SESSION_KEY, JSON.stringify(rec));
}
function _sbClearSession() { localStorage.removeItem(SB_SESSION_KEY); }
function _sbHasValidSession() {
var s = _sbGetSession();
return !!(s && s.access_token && s.expires_at > Date.now());
}
function _sbAuthCall(qs, body) {
return fetch(SUPA_URL + '/auth/v1/token?' + qs, {
method: 'POST',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY },
body: JSON.stringify(body || {})
}).then(function(r) {
return r.json().catch(function(){ return {}; }).then(function(data) {
if (!r.ok) throw new Error((data && (data.error_description || data.msg || data.error)) || 'خطای احراز هویت');
return data;
});
});
}
window._sbSignIn = function(email, password) {
return _sbAuthCall('grant_type=password', { email: email, password: password }).then(function(data) {
_sbSetSession(data);
return data;
});
};
window._sbSignOut = function() {
var s = _sbGetSession();
var p = (s && s.access_token)
? fetch(SUPA_URL + '/auth/v1/logout', { method: 'POST', headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + s.access_token } }).catch(function(){})
: Promise.resolve();
return p.then(function(){ _sbClearSession(); });
};
// فقط برای بازیابی نشست هنگام ورود موفق با اثر انگشت/الگو؛ چیزی که ذخیره می‌شود refresh_token است نه رمز عبور
window._sbSilentRestore = function() {
var refreshTok = localStorage.getItem(SB_REFRESH_KEY);
if (!refreshTok) return Promise.reject(new Error('no-stored-refresh'));
return _sbAuthCall('grant_type=refresh_token', { refresh_token: refreshTok }).then(function(data) {
_sbSetSession(data);
if (data.refresh_token) localStorage.setItem(SB_REFRESH_KEY, data.refresh_token); // Supabase رفرش‌توکن‌ها را rotate می‌کند
return data;
});
};
window._sbStoreBiometricRefresh = function() {
var s = _sbGetSession();
if (s && s.refresh_token) localStorage.setItem(SB_REFRESH_KEY, s.refresh_token);
};
// هر دقیقه چک می‌کند و در صورت نزدیک بودن به انقضا (کمتر از ۵ دقیقه)، توکن را در پس‌زمینه تمدید می‌کند
// تا نشست ادمین وسط کار (بدون هشدار) به سطح anon سقوط نکند.
function _sbAutoRefreshTick() {
var s = _sbGetSession();
if (!s || !s.refresh_token) return;
if (s.expires_at - Date.now() < 5 * 60 * 1000) {
_sbAuthCall('grant_type=refresh_token', { refresh_token: s.refresh_token }).then(function(data) {
_sbSetSession(data);
if (data.refresh_token) localStorage.setItem(SB_REFRESH_KEY, data.refresh_token);
}).catch(function(){});
}
}
setInterval(_sbAutoRefreshTick, 60 * 1000);
// بررسی رمز دکمه‌های گرد (QE/تولد/رزرو دستی) از طریق حساب جدای STAFF_EMAIL در Supabase Auth
// نکته: چون همین نشست مشترک (SB_SESSION_KEY) برای هر دو حساب استفاده می‌شود، بعد از ورود موفق با این تابع
// اگر بلافاصله بعدش پنل مدیریت با حساب ADMIN_EMAIL هم لاگین شود، نشست جدید جایگزین قبلی می‌شود (رفتار طبیعی روی یک دستگاه مشترک).
function _staffPassCheck(pass, msgEl, errHtml) {
return window._sbSignIn(STAFF_EMAIL, pass).then(function(){ return true; }).catch(function(){
if (msgEl) msgEl.innerHTML = errHtml || '<span style="color:#dc2626">❌ رمز اشتباه است</span>';
return false;
});
}
function getSupabaseHeaders() {
var s = _sbGetSession();
var tok = (s && s.access_token && s.expires_at > Date.now()) ? s.access_token : SUPA_KEY;
return {
'Content-Type': 'application/json',
'apikey': SUPA_KEY,
'Authorization': 'Bearer ' + tok,
'Prefer': 'return=representation'
};
}
(function() {
function supa(path, opts) {
/* هدرهای سفارشی (مثل Prefer: resolution=merge-duplicates که برای upsert لازم است) باید با هدرهای پیش‌فرض
ترکیب شوند، نه جایگزین شوند؛ قبلاً اینجا هر Prefer سفارشی نادیده گرفته می‌شد و همین باعث می‌شد
آپدیت لایک تولد بعد از اولین بار ذخیره نشود */
var headers = Object.assign({}, getSupabaseHeaders(), (opts && opts.headers) || {});
console.log('[Supabase] KEY=' + SUPA_KEY.slice(0,8) + '...' + SUPA_KEY.slice(-6) + ' | URL=' + SUPA_URL + '/rest/v1/' + path);
var reqOpts = Object.assign({}, opts || {});
reqOpts.headers = headers;
return fetch(SUPA_URL + '/rest/v1/' + path, reqOpts)
.then(function(r) {
if (!r.ok) return r.text().then(function(t){ throw new Error(t || r.status); });
var ct = r.headers.get('content-type') || '';
if (ct.indexOf('json') > -1) return r.json();
return r.text().then(function(t){ return t || null; });
});
}
function GET(table, qs) {
return supa(table + (qs ? '?' + qs : ''));
}
function POST(table, body) {
return supa(table, { method: 'POST', body: JSON.stringify(body) });
}
function PATCH(table, qs, body) {
return supa(table + '?' + qs, { method: 'PATCH', body: JSON.stringify(body) });
}
function DELETE_(table, qs) {
return supa(table + '?' + qs, { method: 'DELETE' });
}
function trackVisit() {
var sessionKey = 'visited_' + location.pathname;
if (sessionStorage.getItem(sessionKey)) {
GET('visits', 'select=*&limit=1').then(function(rows) {
var row = rows && rows[0];
if (!row) return;
var now = new Date();
var pad2 = function(n) { return String(n).padStart(2,'0'); };
var dateKey  = now.getFullYear()+'-'+pad2(now.getMonth()+1)+'-'+pad2(now.getDate());
var monthKey = now.getFullYear()+'-'+pad2(now.getMonth()+1);
var daily   = {}; var monthly = {};
try { daily   = JSON.parse(row.daily   || '{}'); } catch(e){}
try { monthly = JSON.parse(row.monthly || '{}'); } catch(e){}
window._visitorStats = {
total: row.total || 0,
today: daily[dateKey]   || 0,
month: monthly[monthKey] || 0
};
if (typeof window._updateVisitorUI === 'function') window._updateVisitorUI();
}).catch(function(){});
return;
}
sessionStorage.setItem(sessionKey, '1');
var now = new Date();
var pad2 = function(n) { return String(n).padStart(2,'0'); };
var dateKey  = now.getFullYear()+'-'+pad2(now.getMonth()+1)+'-'+pad2(now.getDate());
var monthKey = now.getFullYear()+'-'+pad2(now.getMonth()+1);
GET('visits', 'select=*&limit=1').then(function(rows) {
var row = rows && rows[0];
var id = row ? row.id : null;
var total = (row ? row.total : 0) + 1;
var daily = {};
var monthly = {};
try { daily   = JSON.parse(row && row.daily   || '{}'); } catch(e){}
try { monthly = JSON.parse(row && row.monthly || '{}'); } catch(e){}
daily[dateKey]    = (daily[dateKey]    || 0) + 1;
monthly[monthKey] = (monthly[monthKey] || 0) + 1;
var body = { total: total, daily: JSON.stringify(daily), monthly: JSON.stringify(monthly) };
var p = id
? PATCH('visits', 'id=eq.'+id, body)
: POST('visits', body);
return p.then(function() {
window._visitorStats = {
total: total,
today: daily[dateKey],
month: monthly[monthKey]
};
if (typeof window._updateVisitorUI === 'function') window._updateVisitorUI();
});
}).catch(function(e){ console.log('visit error:', e.message); });
}
trackVisit();
window._sbReady = true;
window._fbGetVisits = function() {
return GET('visits', 'select=*&limit=1').then(function(rows){ return rows && rows[0] ? rows[0] : null; });
};
window._fbSetVisits = function(id, body) {
if (id) return PATCH('visits', 'id=eq.'+id, body);
return POST('visits', body);
};
/* شمارنده پیامک ارسالی از طریق TextBee — همان الگوی جدول visits (یک ردیف، daily/monthly به‌صورت JSON) */
window._fbGetSmsUsage = function() {
return GET('sms_usage', 'select=*&limit=1').then(function(rows){ return rows && rows[0] ? rows[0] : null; });
};
window._fbSetSmsUsage = function(id, body) {
if (id) return PATCH('sms_usage', 'id=eq.'+id, body);
return POST('sms_usage', body);
};
/* توجه: window._fbLoadPass و window._fbSetPass به‌طور کامل حذف شدند — رمز ادمین دیگر هرگز
از طریق REST عمومی Supabase خوانده یا نوشته نمی‌شود؛ به‌جای آن از window._sbSignIn (ورود واقعی)
و تابع changeAdminPass (که رمز را از طریق سشن معتبر در auth/v1/user تغییر می‌دهد) استفاده کنید. */
window._fbLoadRes = function() {
return GET('reservations', 'select=*&order=created_at.desc')
.then(function(rows){
var obj = {};
(rows||[]).forEach(function(r){ obj[r.id] = _rowToRes(r); });
return obj;
}).catch(function(){ return {}; });
};
window._fbSaveRes = function(data) {
var row = _resToRow(data);
return POST('reservations', row)
.then(function(rows){ return rows && rows[0] && rows[0].id; });
};
window._fbDeleteRes = function(id) {
return DELETE_('reservations', 'id=eq.'+id).then(function(){ return true; });
};
window._fbConfirmRes = function(id) {
return PATCH('reservations', 'id=eq.'+id, { status: 'confirmed' });
};
var _listenCb = null, _listenIv = null;
window._fbListenRes = function(cb) {
_listenCb = cb;
window._fbLoadRes().then(function(d){ cb(d||{}); }).catch(function(){ cb({}); });
if (_listenIv) clearInterval(_listenIv);
_listenIv = setInterval(function() {
window._fbLoadRes().then(function(d){ if(_listenCb) _listenCb(d||{}); }).catch(function(){});
}, 5000);
};
function _resToRow(d) {
return {
child_name:       d.childName   || '',
child_name_fa:    d.childNameFa || '',
child_name_en:    d.childNameEn || '',
child_first_name_fa: d.childFirstNameFa || '',
child_last_name_fa:  d.childLastNameFa  || '',
child_first_name_en: d.childFirstNameEn || '',
child_last_name_en:  d.childLastNameEn  || '',
birth_year:       d.birthYear   || '',
birth_month:      d.birthMonth  || '',
birth_day:        d.birthDay    || '',
gender:           d.gender      || '',
children_extra:   d.childrenExtra || '',
phone1:           d.phone1      || '',
phone2:           d.phone2      || '',
snap:             d.snap        || '',
notes:            d.notes       || '',
social_media:     d.socialMedia || '',
date:             d.date        || '',
time:             d.time        || '',
photo_count:      d.photoCount  || 1,
vip:              d.vip         || false,
discount_code:    d.discountCode    || '',
discount_applied: d.discountApplied || false,
has_paid:         d.hasPaid     || false,
receipt_text:     d.receiptText || '',
status:           d.status      || 'pending',
customer_code:    d.customerCode || null,
created_at:       d.createdAt   || new Date().toISOString()
};
}
function _rowToRes(r) {
return {
childName:       r.child_name,
childNameFa:     r.child_name_fa || '',
childNameEn:     r.child_name_en || '',
childFirstNameFa: r.child_first_name_fa || '',
childLastNameFa:  r.child_last_name_fa  || '',
childFirstNameEn: r.child_first_name_en || '',
childLastNameEn:  r.child_last_name_en  || '',
birthYear:       r.birth_year,
birthMonth:      r.birth_month,
birthDay:        r.birth_day,
gender:          r.gender,
childrenExtra:   r.children_extra || '',
phone1:          r.phone1,
phone2:          r.phone2,
snap:            r.snap,
notes:           r.notes,
socialMedia:     r.social_media,
date:            r.date,
time:            r.time,
photoCount:      r.photo_count,
vip:             r.vip,
discountCode:    r.discount_code,
discountApplied: r.discount_applied,
hasPaid:         r.has_paid,
receiptText:     r.receipt_text,
status:          r.status,
customerCode:    r.customer_code,
createdAt:       r.created_at
};
}
window._fbSetReservationCode = function(id, code) {
return PATCH('reservations', 'id=eq.'+id, { customer_code: code });
};
window._fbUpdateReservationFields = function(id, fields) {
return PATCH('reservations', 'id=eq.'+id, fields);
};
window._fbGetPricelist = function() {
return GET('pricelist', 'select=*')
.then(function(rows){
var obj = {};
(rows||[]).forEach(function(r){
obj[r.size] = {
photo: r.photo||'', shasi: r.shasi||'', frame: r.frame||''
};
});
return obj;
}).catch(function(){ return {}; });
};
window._fbSetPricelist = function(data) {
var sizes = Object.keys(data);
var promises = sizes.map(function(size) {
var row = {
size: size,
photo: data[size].photo||'', shasi: data[size].shasi||'', frame: data[size].frame||''
};
return PATCH('pricelist', 'size=eq.'+encodeURIComponent(size), row)
.then(function(rows){
if (!rows || !rows.length) return POST('pricelist', row);
});
});
return Promise.all(promises);
};
window._fbSaveFeedback = function(data) {
return POST('feedbacks', {
name:       data.name || 'ناشناس',
text:       data.text,
created_at: data.createdAt || new Date().toISOString(),
status:     data.status || 'pending',
likes:      data.likes || 0,
dislikes:   data.dislikes || 0
}).then(function(rows){ return rows && rows[0] && rows[0].id; });
};
window._fbGetFeedbacks = function() {
return GET('feedbacks', 'select=*&order=created_at.desc')
.then(function(rows){
var obj = {};
(rows||[]).forEach(function(r){
obj[r.id] = { name: r.name, text: r.text, createdAt: r.created_at,
status: r.status, likes: r.likes, dislikes: r.dislikes, adminReply: r.admin_reply || '' };
});
return obj;
}).catch(function(){ return {}; });
};
window._fbApproveFeedback = function(id) {
return PATCH('feedbacks', 'id=eq.'+id, { status: 'approved' });
};
window._fbDeleteFeedback = function(id) {
return DELETE_('feedbacks', 'id=eq.'+id).then(function(){ return true; });
};
window._fbVoteFeedback = function(id, field, val) {
var body = {};
body[field === 'likes' ? 'likes' : 'dislikes'] = val;
return PATCH('feedbacks', 'id=eq.'+id, body);
};
window._fbUpdateFeedbackText = function(id, text) {
return PATCH('feedbacks', 'id=eq.'+id, { text: text });
};
window._fbReplyFeedback = function(id, reply) {
return PATCH('feedbacks', 'id=eq.'+id, { admin_reply: reply });
};
var SHOP_BUCKET = 'products';
function _uploadToBucket(bucket, file) {
var ext = (file.name && file.name.split('.').pop()) || 'jpg';
var safeExt = /^[a-zA-Z0-9]+$/.test(ext) ? ext.toLowerCase() : 'jpg';
var path = Date.now() + '_' + Math.random().toString(36).slice(2,8) + '.' + safeExt;
var url = SUPA_URL + '/storage/v1/object/' + bucket + '/' + path;
return fetch(url, {
method: 'POST',
headers: {
'apikey': SUPA_KEY,
'Authorization': 'Bearer ' + SUPA_KEY,
'Content-Type': file.type || 'image/jpeg',
'x-upsert': 'true'
},
body: file
}).then(function(r) {
if (!r.ok) return r.text().then(function(t){ throw new Error(t || r.status); });
return SUPA_URL + '/storage/v1/object/public/' + bucket + '/' + path;
});
}
window._sbUploadPersonnelPhoto = function(file) {
return _uploadToBucket('personnel-photos', file);
};
window._sbUploadInternPhoto = function(file) {
return _uploadToBucket('intern-photos', file);
};
window._sbUploadProductImage = function(file) {
return _uploadToBucket(SHOP_BUCKET, file);
};
var ATELIER_LOGO_BUCKET = 'atelier-logo';
window._sbUploadAtelierLogo = function(file) {
return _uploadToBucket(ATELIER_LOGO_BUCKET, file);
};
var INTERNSHIP_SELFIE_BUCKET = 'internship-selfies';
window._sbUploadInternshipSelfie = function(file) {
return _uploadToBucket(INTERNSHIP_SELFIE_BUCKET, file);
};
var PERSONNEL_NID_BUCKET    = 'personnel-national-id';
var PERSONNEL_SELFIE_BUCKET = 'personnel-selfies';
window._sbUploadPersonnelNationalId = function(file) {
return _uploadToBucket(PERSONNEL_NID_BUCKET, file);
};
window._sbUploadPersonnelNationalIdBack = function(file) {
return _uploadToBucket(PERSONNEL_NID_BUCKET, file);
};
window._sbUploadPersonnelSelfie = function(file) {
return _uploadToBucket(PERSONNEL_SELFIE_BUCKET, file);
};
var JOURNAL_BUCKET = 'journal-photos';
window._sbUploadJournalPhoto = function(file) {
return _uploadToBucket(JOURNAL_BUCKET, file);
};
window._jrnSavePhoto = function(data) {
return POST('journal_photos', {
photo_url:       data.photoUrl,
photographer:    data.photographer || '',
description:     data.description || '',
customer_name:   data.customerName || '',
customer_phone:  data.customerPhone || '',
category:        data.category || 'other',
for_sale:        !!data.forSale,
price:           data.forSale ? (data.price || null) : null,
status:          'pending',
created_at:      new Date().toISOString()
}).then(function(rows){ return rows && rows[0] && rows[0].id; });
};
window._jrnGetApproved = function() {
return GET('journal_photos', 'status=eq.approved&select=*&order=created_at.desc')
.catch(function(){ return []; });
};
window._jrnGetAll = function() {
return GET('journal_photos', 'select=*&order=created_at.desc')
.catch(function(){ return []; });
};
window._jrnApprove = function(id) {
return PATCH('journal_photos', 'id=eq.'+id, { status: 'approved' });
};
window._jrnReject = function(id) {
return PATCH('journal_photos', 'id=eq.'+id, { status: 'rejected' });
};
window._jrnDelete = function(id) {
return DELETE_('journal_photos', 'id=eq.'+id).then(function(){ return true; });
};
window._jrnSubmitPurchaseRequest = function(data) {
return POST('journal_purchase_requests', {
photo_id:      data.photoId,
photo_url:     data.photoUrl || '',
price:         data.price || null,
buyer_name:    data.buyerName || '',
buyer_phone:   data.buyerPhone || '',
status:        'pending',
created_at:    new Date().toISOString()
}).then(function(rows){ return rows && rows[0] && rows[0].id; });
};
window._jrnGetPurchaseRequests = function() {
return GET('journal_purchase_requests', 'select=*&order=created_at.desc')
.catch(function(){ return []; });
};
window._jrnMarkPurchaseStatus = function(id, status) {
return PATCH('journal_purchase_requests', 'id=eq.'+id, { status: status });
};
window._jrnDeletePurchaseRequest = function(id) {
return DELETE_('journal_purchase_requests', 'id=eq.'+id).then(function(){ return true; });
};
window._jrnGetCategories = function() {
return GET('journal_categories', 'select=*&order=created_at.asc')
.catch(function(){ return []; });
};
window._jrnAddCategory = function(label) {
return POST('journal_categories', { label: label, created_at: new Date().toISOString() })
.then(function(rows){ return rows && rows[0] && rows[0].id; });
};
window._jrnDeleteCategory = function(id) {
return DELETE_('journal_categories', 'id=eq.'+id).then(function(){ return true; });
};
window._fbGetProducts = function() {
return GET('products', 'select=*&order=created_at.desc')
.then(function(rows){
return (rows||[]).map(function(r){
return {
id: r.id, name: r.name, price: r.price, description: r.description || '',
category: r.category || '', imageUrl: r.image_url || '',
stock: (r.stock === null || r.stock === undefined) ? null : r.stock,
active: r.active !== false, createdAt: r.created_at
};
});
}).catch(function(){ return []; });
};
window._fbSaveProduct = function(data) {
var row = {
name: data.name || '', price: data.price || 0, description: data.description || '',
category: data.category || '', image_url: data.imageUrl || '',
stock: (data.stock === null || data.stock === undefined || data.stock === '') ? null : data.stock,
active: data.active !== false, created_at: data.createdAt || new Date().toISOString()
};
if (data.id) return PATCH('products', 'id=eq.'+data.id, row);
return POST('products', row).then(function(rows){ return rows && rows[0] && rows[0].id; });
};
window._fbDeleteProduct = function(id) {
return DELETE_('products', 'id=eq.'+id).then(function(){ return true; });
};
window._fbSaveOrder = function(data) {
return POST('orders', {
customer_name:  data.customerName || '',
customer_phone: data.customerPhone || '',
items:          JSON.stringify(data.items || []),
total_price:    data.totalPrice || 0,
notes:          data.notes || '',
status:         data.status || 'pending',
created_at:     data.createdAt || new Date().toISOString()
}).then(function(rows){ return rows && rows[0] && rows[0].id; });
};
window._fbGetOrders = function() {
return GET('orders', 'select=*&order=created_at.desc')
.then(function(rows){
return (rows||[]).map(function(r){
var items = [];
try { items = JSON.parse(r.items || '[]'); } catch(e){}
return {
id: r.id, customerName: r.customer_name, customerPhone: r.customer_phone,
items: items, totalPrice: r.total_price, notes: r.notes,
status: r.status, createdAt: r.created_at
};
});
}).catch(function(){ return []; });
};
window._fbUpdateOrderStatus = function(id, status) {
return PATCH('orders', 'id=eq.'+id, { status: status });
};
window._fbDeleteOrder = function(id) {
return DELETE_('orders', 'id=eq.'+id).then(function(){ return true; });
};
window._fbGetFaqs = function() {
return GET('faqs', 'select=*&order=sort_order.asc')
.then(function(rows){
var obj = {};
(rows||[]).forEach(function(r){ obj[r.id] = { q: r.q, a: r.a, order: r.sort_order }; });
return obj;
}).catch(function(){ return {}; });
};
window._fbSaveFaq = function(data) {
return POST('faqs', { q: data.q, a: data.a, sort_order: data.order || Date.now() })
.then(function(rows){ return rows && rows[0] && rows[0].id; });
};
window._fbDeleteFaq = function(id) {
return DELETE_('faqs', 'id=eq.'+id).then(function(){ return true; });
};
/* ===== موسسات همکار: مدارس و مهدکودک‌ها (جدول partners) ===== */
window._fbGetPartners = function() {
return GET('partners', 'select=*&order=sort_order.asc')
.then(function(rows){
return (rows||[]).map(function(r){
return {
id: r.id, name: r.name || '', logoUrl: r.logo_url || '',
foundedYear: r.founded_year || '', managerName: r.manager_name || '',
bio: r.bio || '', phone: r.phone || '', website: r.website || '',
order: (r.sort_order === null || r.sort_order === undefined) ? 0 : r.sort_order,
displaySeconds: (r.display_seconds === null || r.display_seconds === undefined || !r.display_seconds) ? 8 : r.display_seconds,
status: r.status || 'approved', createdAt: r.created_at,
clickCount: r.click_count || 0,
viewCount: r.view_count || 0
};
});
}).catch(function(){ return []; });
};
window._fbSavePartner = function(data) {
var row = {
name: data.name || '', logo_url: data.logoUrl || '',
founded_year: data.foundedYear || null, manager_name: data.managerName || '',
bio: data.bio || '', phone: data.phone || '', website: data.website || '',
display_seconds: data.displaySeconds ? parseInt(data.displaySeconds, 10) : 8,
status: data.status || 'approved'
};
if (data.order !== undefined && data.order !== null) row.sort_order = data.order;
if (data.id) return PATCH('partners', 'id=eq.'+data.id, row);
row.sort_order = (data.order === undefined || data.order === null) ? Date.now() : data.order;
row.created_at = new Date().toISOString();
return POST('partners', row).then(function(rows){ return rows && rows[0] && rows[0].id; });
};
window._fbDeletePartner = function(id) {
return DELETE_('partners', 'id=eq.'+id).then(function(){ return true; });
};
window._fbIncrementPartnerClick = function(id, newCount) {
return PATCH('partners', 'id=eq.'+id, { click_count: newCount });
};
window._fbIncrementPartnerView = function(id, newCount) {
return PATCH('partners', 'id=eq.'+id, { view_count: newCount });
};
window._fbReorderPartners = function(idsInOrder) {
return Promise.all((idsInOrder||[]).map(function(id, idx){
return PATCH('partners', 'id=eq.'+id, { sort_order: idx });
}));
};
window._sbUploadPartnerLogo = function(file) {
return _uploadToBucket('partner-logos', file);
};
function getSetting(key) {
return GET('settings', 'key=eq.'+key+'&select=value&limit=1')
.then(function(rows){ return (rows && rows[0] && rows[0].value) || ''; })
.catch(function(){ return ''; });
}
function setSetting(key, val) {
return fetch(SUPA_URL + '/rest/v1/settings', {
method: 'POST',
headers: Object.assign({}, getSupabaseHeaders(), { 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
body: JSON.stringify({ key: key, value: String(val||'') })
}).then(function(r){
if (!r.ok) return r.text().then(function(t){ throw new Error(t || r.status); });
});
}
window._fbGetDiscount   = function(){ return getSetting('discount'); };
window._fbSetDiscount   = function(t){ return setSetting('discount', t); };
window._fbGetVip        = function(){ return getSetting('vip'); };
window._fbSetVip        = function(t){ return setSetting('vip', t); };
window._fbGetReadyCodes = function(){ return getSetting('readyCodes'); };
window._fbSetReadyCodes = function(v){ return setSetting('readyCodes', v); };
window._fbGetPartnersEnabled = function(){ return getSetting('partnersSectionEnabled'); };
window._fbSetPartnersEnabled = function(v){ return setSetting('partnersSectionEnabled', v ? '1' : '0'); };
window._fbGetScreenGlowEnabled = function(){ return getSetting('screenGlowEnabled'); };
window._fbSetScreenGlowEnabled = function(v){ return setSetting('screenGlowEnabled', v ? '1' : '0'); };
window._fbGetScreenGlowConfig = function() {
return getSetting('screenGlowConfig').then(function(v) {
if (!v) return null;
try { return JSON.parse(v); } catch(e) { return null; }
});
};
window._fbSetScreenGlowConfig = function(cfg) {
return setSetting('screenGlowConfig', JSON.stringify(cfg));
};
window._fbGetVcfMenuConfig = function() {
return getSetting('vcfMenuConfig').then(function(v) {
if (!v) return null;
try { return JSON.parse(v); } catch(e) { return null; }
});
};
window._fbSetVcfMenuConfig = function(cfg) {
return setSetting('vcfMenuConfig', JSON.stringify(cfg));
};
window._fbHeartbeatPresence = function(sessionId) {
return getSetting('onlinePresence').then(function(raw) {
var map = {};
try { map = JSON.parse(raw || '{}'); } catch (e) { map = {}; }
var now = Date.now();
Object.keys(map).forEach(function(k) {
if (!map[k] || (now - map[k]) > 45000) delete map[k];
});
map[sessionId] = now;
return setSetting('onlinePresence', JSON.stringify(map)).then(function() {
return Object.keys(map).length;
});
});
};
window._fbGetGalleryPhotos = function(){
return getSetting('galleryPhotos').then(function(v){
try { var a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch(e){ return []; }
});
};
window._fbSetGalleryPhotos = function(arr){
return setSetting('galleryPhotos', JSON.stringify(arr || []));
};
window._sbUploadGalleryPhoto = function(file) {
return _uploadToBucket('gallery-photos', file);
};
/* ===== readyCodeHistory: stored as individual rows in ready_code_history table (was a single JSON blob in settings) ===== */
function _rchNormalizeCode(v){ var n = parseInt(v,10); return isNaN(n) ? null : n; }
function _rchChunk(arr, size){
var out = [];
for (var i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
return out;
}
function _rchUpsertBatch(items){
if (!items.length) return Promise.resolve();
var body = items.map(function(item){
return { code: item.code, data: item };
});
return fetch(SUPA_URL + '/rest/v1/ready_code_history?on_conflict=code', {
method: 'POST',
headers: Object.assign({}, getSupabaseHeaders(), { 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
body: JSON.stringify(body)
}).then(function(r){
if (!r.ok) return r.text().then(function(t){ throw new Error(t || r.status); });
});
}
function _rchDeleteBatch(codes){
if (!codes.length) return Promise.resolve();
return DELETE_('ready_code_history', 'code=in.(' + codes.join(',') + ')');
}
window._fbGetReadyHistory = function(){
return GET('ready_code_history', 'select=code,data&order=code.asc')
.then(function(rows){
if (!Array.isArray(rows)) return [];
return rows.map(function(row){
var item = (row && row.data && typeof row.data === 'object') ? row.data : {};
item.code = row.code;
return item;
});
})
.catch(function(){ return []; });
};
window._fbSetReadyHistory = function(arr){
arr = Array.isArray(arr) ? arr : [];
var byCode = {};
var order = [];
arr.forEach(function(item){
var code = _rchNormalizeCode(item && item.code);
if (code === null) return;
if (!(code in byCode)) order.push(code);
byCode[code] = Object.assign({}, item, { code: code });
});
var desired = order.map(function(c){ return byCode[c]; });
var desiredSet = {};
order.forEach(function(c){ desiredSet[c] = true; });
return GET('ready_code_history', 'select=code')
.then(function(existingRows){
var existingCodes = (existingRows || []).map(function(r){ return r.code; });
var toDelete = existingCodes.filter(function(c){ return !desiredSet[c]; });
var chain = Promise.resolve();
_rchChunk(toDelete, 200).forEach(function(chunk){
chain = chain.then(function(){ return _rchDeleteBatch(chunk); });
});
_rchChunk(desired, 300).forEach(function(chunk){
chain = chain.then(function(){ return _rchUpsertBatch(chunk); });
});
return chain;
});
};
/* ابزارهای دقیق برای انتقال سابقهٔ یک کد (بدون پاک‌کردن بقیهٔ کدها) */
window._fbGetReadyRecords = function(codes){
codes = (codes || []).map(_rchNormalizeCode).filter(function(c){ return c !== null; });
if (!codes.length) return Promise.resolve({});
return GET('ready_code_history', 'select=code,data&code=in.(' + codes.join(',') + ')').then(function(rows){
var map = {};
(rows || []).forEach(function(row){
var item = (row && row.data && typeof row.data === 'object') ? row.data : {};
item.code = row.code;
map[row.code] = item;
});
return map;
});
};
window._fbWriteReadyRecord = function(rec){
var code = _rchNormalizeCode(rec && rec.code);
if (code === null) return Promise.reject(new Error('کد نامعتبر'));
return _rchUpsertBatch([Object.assign({}, rec, { code: code })]);
};
window._fbDeleteReadyRecord = function(code){
var c = _rchNormalizeCode(code);
if (c === null) return Promise.resolve();
return _rchDeleteBatch([c]);
};
window._fbGetSecurityLock = function() {
return getSetting('security_lock').then(function(v){
try {
var obj = JSON.parse(v || '{}');
return Object.assign({ failCount: 0, lockedUntil: 0, lockLevel: 0, alertActive: false }, obj);
} catch(e) {
return { failCount: 0, lockedUntil: 0, lockLevel: 0, alertActive: false };
}
});
};
window._fbSetSecurityLock = function(obj) {
return setSetting('security_lock', JSON.stringify(obj));
};
window._fbGetSiteSettings = function() {
return getSetting('site_settings').then(function(v){
try { return JSON.parse(v || '{}'); } catch(e){ return {}; }
});
};
window._fbSetSiteSettings = function(obj) {
/* ذخیرهٔ ایمن: همیشه روی آخرین نسخهٔ دیتابیس ادغام می‌شود تا هیچ کلیدی پاک نشود.
   اگر خواندن نسخهٔ فعلی خطا بدهد، ذخیره انجام نمی‌شود (قبلاً با خطای شبکه، تنظیمات خالی ذخیره و همه‌چیز پاک می‌شد). */
return GET('settings', 'key=eq.site_settings&select=value&limit=1').then(function(rows){
var cur = {};
var raw = rows && rows[0] && rows[0].value;
if (raw) {
try { cur = JSON.parse(raw); } catch (e) { throw new Error('تنظیمات سایت در دیتابیس خوانا نیست؛ برای جلوگیری از آسیب، ذخیره انجام نشد'); }
}
if (!cur || typeof cur !== 'object' || Array.isArray(cur)) cur = {};
var merged = Object.assign({}, cur, obj || {});
return setSetting('site_settings', JSON.stringify(merged));
});
};
window._fbGetSeenReservations = function() {
return getSetting('seen_reservations').then(function(v){
try { var a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch(e){ return []; }
});
};
window._fbSetSeenReservations = function(arr) {
return setSetting('seen_reservations', JSON.stringify(arr || []));
};
window._fbGetSeenFeedbacks = function() {
return getSetting('seen_feedbacks').then(function(v){
try { var a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch(e){ return []; }
});
};
window._fbSetSeenFeedbacks = function(arr) {
return setSetting('seen_feedbacks', JSON.stringify(arr || []));
};
window._fbGetCustomerOrderCount = function(phone1, phone2) {
var filters = [];
if (phone1) filters.push('phone.eq.' + encodeURIComponent(phone1));
if (phone2) filters.push('phone.eq.' + encodeURIComponent(phone2));
if (!filters.length) return Promise.resolve(0);
var qs = 'select=order_count&or=(' + filters.join(',') + ')&order=order_count.desc&limit=1';
return GET('customer_orders', qs)
.then(function(rows){ return (rows && rows[0] && rows[0].order_count) || 0; })
.catch(function(){ return 0; });
};
window._fbBumpCustomerOrder = function(phone1, phone2) {
var filters = [];
if (phone1) filters.push('phone.eq.' + encodeURIComponent(phone1));
if (phone2) filters.push('phone.eq.' + encodeURIComponent(phone2));
if (!filters.length) return Promise.resolve(1);
var qs = 'select=phone,order_count&or=(' + filters.join(',') + ')&order=order_count.desc&limit=1';
return GET('customer_orders', qs).then(function(rows){
var row = rows && rows[0];
var current = row ? (row.order_count || 0) : 0;
var next = current + 1;
if (next > 9) next = 1;
var primaryPhone = (row && row.phone) || phone1 || phone2;
if (row) {
return PATCH('customer_orders', 'phone=eq.' + encodeURIComponent(primaryPhone), { order_count: next })
.then(function(){ return next; });
} else {
return POST('customer_orders', {
phone: primaryPhone,
order_count: next,
created_at: new Date().toISOString()
}).then(function(){ return next; });
}
}).catch(function(){ return 1; });
};
window._fbGetBirthdayReminders = function() {
return GET('birthday_reminders', 'select=*').then(function(rows){ return rows || []; }).catch(function(){ return []; });
};
window._fbInsertBirthdayReminder = function(row) {
return POST('birthday_reminders', row);
};
window._fbGetBirthdayLikes = function() {
return GET('birthday_likes', 'select=*').then(function(rows){ return rows || []; }).catch(function(){ return []; });
};
window._fbIncrementBirthdayLike = function(reservationId, childKey, jalaliYear) {
var qs = 'reservation_id=eq.' + encodeURIComponent(reservationId) + '&child_key=eq.' + encodeURIComponent(childKey) + '&jalali_year=eq.' + jalaliYear + '&select=count';
return GET('birthday_likes', qs).then(function(rows) {
var current = (rows && rows[0] && rows[0].count) || 0;
var next = current + 1;
return supa('birthday_likes?on_conflict=reservation_id,child_key,jalali_year', {
method: 'POST',
headers: Object.assign({}, getSupabaseHeaders(), { 'Prefer': 'resolution=merge-duplicates,return=representation' }),
body: JSON.stringify({ reservation_id: reservationId, child_key: childKey, jalali_year: jalaliYear, count: next })
}).then(function(rows2){ return (rows2 && rows2[0] && rows2[0].count) || next; });
}).catch(function(){ return null; });
};
window._fbAdjustBirthdayLike = function(reservationId, childKey, jalaliYear, delta) {
var qs = 'reservation_id=eq.' + encodeURIComponent(reservationId) + '&child_key=eq.' + encodeURIComponent(childKey) + '&jalali_year=eq.' + jalaliYear + '&select=count';
return GET('birthday_likes', qs).then(function(rows) {
var current = (rows && rows[0] && rows[0].count) || 0;
var next = Math.max(0, current + delta);
return supa('birthday_likes?on_conflict=reservation_id,child_key,jalali_year', {
method: 'POST',
headers: Object.assign({}, getSupabaseHeaders(), { 'Prefer': 'resolution=merge-duplicates,return=representation' }),
body: JSON.stringify({ reservation_id: reservationId, child_key: childKey, jalali_year: jalaliYear, count: next })
}).then(function(rows2){ return (rows2 && rows2[0] && rows2[0].count) || next; });
}).catch(function(){ return null; });
};
/* برخلاف دو تابع بالا که با GET قبلی محاسبه می‌کنند (و در ضربات پیاپی و سریع دچار رقابت/گم‌شدن داده می‌شوند)،
این تابع مقدار نهایی را که خودِ رابط کاربری (از روی کش محلی) محاسبه کرده مستقیم می‌نویسد */
window._fbSetBirthdayLikeCount = function(reservationId, childKey, jalaliYear, count) {
return supa('birthday_likes?on_conflict=reservation_id,child_key,jalali_year', {
method: 'POST',
headers: Object.assign({}, getSupabaseHeaders(), { 'Prefer': 'resolution=merge-duplicates,return=representation' }),
body: JSON.stringify({ reservation_id: reservationId, child_key: childKey, jalali_year: jalaliYear, count: count })
}).then(function(rows2){ return (rows2 && rows2[0] && rows2[0].count) != null ? rows2[0].count : count; })
.catch(function(e){ console.error('birthday like save failed:', e); return null; });
};
window._fbReady = true;
window.dispatchEvent(new Event('firebase-ready'));
console.log('Supabase REST ready');
})();
;
var currentStep = 0;
var selectedDate = null;
var selectedTime = null;
var discountApplied = false;
var discountPct = 0;
var loyaltyOrderNumber = 1;
var loyaltyDiscountPct = 0;
var LOYALTY_DISCOUNT_TABLE = {1:0, 2:0, 3:0, 4:0, 5:0, 6:0, 7:0, 8:0, 9:0};
var reservationsData = {};
var calYear, calMonth;
var scrolledRules = false;
var adminLoggedIn = false;
var _seenReservationIds = [];
var _seenFeedbackIds    = [];
var _seenListsLoaded    = false;
var PRICE_PER_PHOTO = 150000;
var VIP_PRICE = 20000;
var PHOTO_DURATION = 15;
var PERSIAN_MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
var PHOTO_SIZES = ['10×15','13×18','15×21','20×25','20×30','24×30','30×40','30×60','40×60','50×70','60×90'];
var pricelistData = {};
var TEXTBEE_DEVICE_ID = '6a568efa806d9579a8d54c25';
var TEXTBEE_API_KEY   = 'c52894f7-8133-481c-a8b5-9dd0787691dd';
var TEXTBEE_API_URL   = 'https://api.textbee.dev/api/v1/gateway/devices/' + TEXTBEE_DEVICE_ID + '/send-sms';
function sendSms(phoneNumber, message) {
var phone = (phoneNumber || '').trim();
if (!phone) return Promise.reject(new Error('شماره تلفن خالی است'));
return fetch(TEXTBEE_API_URL, {
method: 'POST',
headers: { 'Content-Type': 'application/json', 'x-api-key': TEXTBEE_API_KEY },
body: JSON.stringify({ recipients: [phone], message: message })
}).then(function(res) {
return res.json().catch(function(){ return {}; }).then(function(body) {
if (!res.ok || body.success === false) {
var errMsg = (body && (body.error || body.message)) || ('خطای سرور TextBee (کد ' + res.status + ')');
throw new Error(errMsg);
}
/* فقط پیامک‌های واقعاً موفق در سقف روزانه/ماهانه TextBee شمرده شوند */
recordSmsUsage(countSmsPages(message));
return body;
});
}).catch(function(e) {
if (e instanceof TypeError) throw new Error('اتصال به سرویس پیامک برقرار نشد (اینترنت/فیلترینگ را بررسی کنید)');
throw e;
});
}
/* ===== شمارنده پیامک ارسالی TextBee (سقف روزانه ۵۰ و ماهانه ۳۰۰ — هر ۷۰ کاراکتر = یک عدد) ===== */
var SMS_DAILY_LIMIT = 50;
var SMS_MONTHLY_LIMIT = 300;
var SMS_CHARS_PER_PAGE = 70;
function countSmsPages(message) {
var len = Array.from(String(message || '')).length;
if (len <= 0) return 0;
return Math.ceil(len / SMS_CHARS_PER_PAGE);
}
function _smsUsageDateKeys() {
var now = new Date();
var pad2 = function(n) { return String(n).padStart(2,'0'); };
/* ماه میلادی (Date جاوااسکریپت) — دقیقاً همان روزی که TextBee شارژ ماهانه را ریست می‌کند */
return {
dateKey: now.getFullYear()+'-'+pad2(now.getMonth()+1)+'-'+pad2(now.getDate()),
monthKey: now.getFullYear()+'-'+pad2(now.getMonth()+1)
};
}
function recordSmsUsage(pages) {
if (!pages || pages <= 0) return Promise.resolve();
return waitForFb('_fbGetSmsUsage')().then(function(row) {
var keys = _smsUsageDateKeys();
var daily = {}; var monthly = {};
try { daily = JSON.parse((row && row.daily) || '{}'); } catch(e){}
try { monthly = JSON.parse((row && row.monthly) || '{}'); } catch(e){}
var total = (row ? (row.total || 0) : 0) + pages;
daily[keys.dateKey] = (daily[keys.dateKey] || 0) + pages;
monthly[keys.monthKey] = (monthly[keys.monthKey] || 0) + pages;
var body = { total: total, daily: JSON.stringify(daily), monthly: JSON.stringify(monthly) };
return waitForFb('_fbSetSmsUsage')(row ? row.id : null, body).then(function() {
window._smsUsageStats = { total: total, today: daily[keys.dateKey], month: monthly[keys.monthKey] };
if (typeof window._updateSmsUsageUI === 'function') window._updateSmsUsageUI();
});
}).catch(function(e) { console.log('sms usage tracking error:', e.message); });
}
window._updateSmsUsageUI = function() {
var s = window._smsUsageStats;
if (!s) return;
var elT = document.getElementById('sms-usage-today');
var elM = document.getElementById('sms-usage-month');
if (elT) elT.textContent = toFarsiNum(s.today || 0) + ' / ' + toFarsiNum(SMS_DAILY_LIMIT);
if (elM) elM.textContent = toFarsiNum(s.month || 0) + ' / ' + toFarsiNum(SMS_MONTHLY_LIMIT);
function colorFor(used, limit) {
var pct = limit ? (used / limit) : 0;
if (pct >= 1) return '#dc2626';
if (pct >= 0.8) return '#b45309';
return '#15803d';
}
var boxT = document.getElementById('sms-usage-today-box');
var boxM = document.getElementById('sms-usage-month-box');
if (boxT) boxT.style.color = colorFor(s.today || 0, SMS_DAILY_LIMIT);
if (boxM) boxM.style.color = colorFor(s.month || 0, SMS_MONTHLY_LIMIT);
/* نسخه کوچک بدون نوشته، زیر نشانگر آنلاین/آفلاین در صفحه اصلی */
var miniT = document.getElementById('sms-usage-mini-today');
var miniM = document.getElementById('sms-usage-mini-month');
if (miniT) {
miniT.textContent = (s.today || 0) + '<' + SMS_DAILY_LIMIT;
miniT.style.color = colorFor(s.today || 0, SMS_DAILY_LIMIT);
miniT.style.display = 'block';
}
if (miniM) {
miniM.textContent = (s.month || 0) + '<' + SMS_MONTHLY_LIMIT;
miniM.style.color = colorFor(s.month || 0, SMS_MONTHLY_LIMIT);
miniM.style.display = 'block';
}
};
function loadSmsUsageStats() {
var msg = document.getElementById('sms-usage-msg');
if (msg) msg.innerHTML = '<span style="color:#0ea5e9">⏳ در حال بارگذاری...</span>';
waitForFb('_fbGetSmsUsage')().then(function(row) {
var keys = _smsUsageDateKeys();
var daily = {}; var monthly = {};
try { daily = JSON.parse((row && row.daily) || '{}'); } catch(e){}
try { monthly = JSON.parse((row && row.monthly) || '{}'); } catch(e){}
window._smsUsageStats = {
total: row ? (row.total || 0) : 0,
today: daily[keys.dateKey] || 0,
month: monthly[keys.monthKey] || 0
};
window._updateSmsUsageUI();
if (msg) msg.innerHTML = '';
}).catch(function(e) {
if (msg) msg.innerHTML = '<span style="color:#ef4444">❌ خطا: ' + e.message + '</span>';
});
}
function saveSmsUsageManual() {
var todayInput = document.getElementById('sms-usage-edit-today');
var monthInput = document.getElementById('sms-usage-edit-month');
var msg = document.getElementById('sms-usage-msg');
if (todayInput.value.trim() === '' && monthInput.value.trim() === '') return;
var msgSave = msg;
if (msgSave) msgSave.innerHTML = '<span style="color:#0ea5e9">⏳ در حال ذخیره...</span>';
waitForFb('_fbGetSmsUsage')().then(function(row) {
var keys = _smsUsageDateKeys();
var daily = {}; var monthly = {};
try { daily = JSON.parse((row && row.daily) || '{}'); } catch(e){}
try { monthly = JSON.parse((row && row.monthly) || '{}'); } catch(e){}
if (todayInput.value.trim() !== '') daily[keys.dateKey] = parseInt(todayInput.value, 10) || 0;
if (monthInput.value.trim() !== '') monthly[keys.monthKey] = parseInt(monthInput.value, 10) || 0;
var total = row ? (row.total || 0) : 0;
var body = { total: total, daily: JSON.stringify(daily), monthly: JSON.stringify(monthly) };
return waitForFb('_fbSetSmsUsage')(row ? row.id : null, body).then(function() {
window._smsUsageStats = { total: total, today: daily[keys.dateKey] || 0, month: monthly[keys.monthKey] || 0 };
window._updateSmsUsageUI();
todayInput.value = ''; monthInput.value = '';
if (msgSave) { msgSave.innerHTML = '<span style="color:#16a34a">✅ ذخیره شد</span>'; setTimeout(function(){ msgSave.innerHTML=''; }, 2000); }
});
}).catch(function(e) {
if (msgSave) msgSave.innerHTML = '<span style="color:#ef4444">❌ خطا: ' + e.message + '</span>';
});
}
function resetSmsUsage(type) {
var labels = { today: 'شمارش امروز', month: 'شمارش این ماه' };
if (!confirm('آیا مطمئنید؟\n' + labels[type] + ' به صفر ریست می‌شود.')) return;
var msg = document.getElementById('sms-usage-msg');
if (msg) msg.innerHTML = '<span style="color:#0ea5e9">⏳ در حال ریست...</span>';
waitForFb('_fbGetSmsUsage')().then(function(row) {
var keys = _smsUsageDateKeys();
var daily = {}; var monthly = {};
try { daily = JSON.parse((row && row.daily) || '{}'); } catch(e){}
try { monthly = JSON.parse((row && row.monthly) || '{}'); } catch(e){}
if (type === 'today') daily[keys.dateKey] = 0;
if (type === 'month') monthly[keys.monthKey] = 0;
var total = row ? (row.total || 0) : 0;
var body = { total: total, daily: JSON.stringify(daily), monthly: JSON.stringify(monthly) };
return waitForFb('_fbSetSmsUsage')(row ? row.id : null, body).then(function() {
window._smsUsageStats = { total: total, today: daily[keys.dateKey] || 0, month: monthly[keys.monthKey] || 0 };
window._updateSmsUsageUI();
});
}).then(function() {
if (msg) { msg.innerHTML = '<span style="color:#16a34a">✅ ریست شد</span>'; setTimeout(function(){ msg.innerHTML=''; }, 2000); }
}).catch(function(e) {
if (msg) msg.innerHTML = '<span style="color:#ef4444">❌ خطا: ' + e.message + '</span>';
});
}
function buildTrackingCodeSms(code) {
return '♾️ وبسایت آتلیه فرشتگان\n' +
'کد شما جهت پیگیری : ' + (code || '—') + '\n' +
'( پیگیری سفارشات ، دریافت فایل و...)\n\n' +
'📲 https://fereshteganphoto.ir';
}
function buildAutoReminderSms(r) {
var template = (window.siteSettings && window.siteSettings.smsReminderTemplate) ||
'سلام {نام}، نوبت عکاسی شما در آتلیه فرشتگان برای تاریخ {تاریخ} ساعت {ساعت} ثبت شد. لطفاً ۱۵ دقیقه قبل حضور داشته باشید.';
var name    = r.childName || 'مشتری عزیز';
var dateStr = (r.date || '').replace(/-/g, '/');
return template
.replace(/{نام مشتری}/g, name)
.replace(/{نام}/g, name)
.replace(/{تاریخ}/g, dateStr)
.replace(/{ساعت}/g, r.time || '');
}
/* ===== یادآوری چاپ (طراحی‌شده ولی چاپ‌نشده) — ارسال دستی از طریق Google Messages وب ===== */
function buildPrintReminderSms(name, code) {
var template = (window.siteSettings && window.siteSettings.printReminderSmsTemplate) ||
'سلام {نام}، عکس‌های شما آماده شده و منتظر مراجعه شما برای دریافت و چاپ هستیم. آتلیه فرشتگان';
return template
.replace(/{نام}/g, name || 'مشتری عزیز')
.replace(/{کد}/g, code != null ? code : '');
}
function _toIntlPhoneIR(phone) {
var p = (phone || '').trim().replace(/[\s-]/g, '');
if (!p) return '';
if (p.charAt(0) === '+') return p;
if (p.indexOf('0098') === 0) return '+98' + p.slice(4);
if (p.indexOf('98') === 0 && p.length > 10) return '+' + p;
if (p.charAt(0) === '0') return '+98' + p.slice(1);
return p;
}
var _printReminderList = [];
var _printReminderMsgByCode = {};
function loadPrintReminderList() {
var wrap = document.getElementById('print-reminder-list');
var summary = document.getElementById('print-reminder-summary');
if (wrap) wrap.innerHTML = '<div class="spinner"></div>';
Promise.all([
waitForFb('_fbGetReadyHistory')(),
typeof window._fbLoadRes === 'function' ? window._fbLoadRes() : Promise.resolve(reservationsData || {})
]).then(function(results) {
var history = results[0] || [];
var resData = results[1] || reservationsData || {};
reservationsData = resData;
var byCode = {};
Object.keys(resData).forEach(function(id) {
var r = resData[id];
if (r && r.customerCode) byCode[parseInt(r.customerCode, 10)] = r;
});
var list = [];
history.forEach(function(h) {
if (!h || !h.date || h.readyDate || h.deliveredDate) return; // طراحی‌شده باید باشد، آماده/تحویل (حتی بدون آماده) نباید باشد
var code = parseInt(h.code, 10);
var r = byCode[code]; // ممکن است این کد به هیچ رزروی وصل نباشد (مثلاً کدهای متفرقه/حضوری) — باز هم در لیست بماند، فقط بدون شماره
list.push({
code: code,
name: r ? (r.childName || 'مشتری') : 'بدون رزرو متصل',
phone1: r ? (r.phone1 || '') : '',
phone2: r ? (r.phone2 || '') : '',
noReservation: !r,
reminderSentDate: h.printReminderSentDate || null,
designDate: h.date || ''
});
});
list.sort(function(a, b) { return b.code - a.code; });
_printReminderList = list;
renderPrintReminderList();
}).catch(function(e) {
if (wrap) wrap.innerHTML = '<div class="alert alert-error">❌ خطا در بارگذاری لیست: ' + (e.message || e) + '</div>';
if (summary) summary.textContent = '';
});
}
function _printReminderYearOf(item) {
var d = (item && item.designDate) || '';
var m = /^(\d{4})/.exec(d);
return m ? m[1] : 'نامشخص';
}
function _printReminderGroupByYear(list) {
var groups = {};
list.forEach(function(item) {
var y = _printReminderYearOf(item);
if (!groups[y]) groups[y] = [];
groups[y].push(item);
});
var years = Object.keys(groups).sort(function(a, b) {
if (a === 'نامشخص') return 1;
if (b === 'نامشخص') return -1;
return parseInt(b, 10) - parseInt(a, 10);
});
return { groups: groups, years: years };
}
function renderPrintReminderList() {
var wrap = document.getElementById('print-reminder-list');
var summary = document.getElementById('print-reminder-summary');
if (!wrap) return;
var list = _printReminderList;
var pendingCount = list.filter(function(x){ return !x.reminderSentDate; }).length;
var noPhoneCount = list.filter(function(x){ return !(x.phone1 || x.phone2); }).length;
var summaryText = '👥 ' + toFarsiNum(list.length) + ' مشتری در انتظار چاپ (کل)';
if (pendingCount !== list.length) summaryText += ' — ' + toFarsiNum(pendingCount) + ' نفر هنوز یادآوری نشده';
if (noPhoneCount) summaryText += ' — ⚠️ ' + toFarsiNum(noPhoneCount) + ' نفر بدون رزرو/شماره متصل (کد متفرقه یا حضوری)';
if (summary) summary.textContent = summaryText;
if (!list.length) {
wrap.innerHTML = '<div style="color:var(--gray);font-size:0.8rem;text-align:center;padding:10px">🎉 در حال حاضر کسی در انتظار چاپ نیست</div>';
return;
}
_printReminderMsgByCode = {};
var grouped = _printReminderGroupByYear(list);
wrap.innerHTML = grouped.years.map(function(year) {
var items = grouped.groups[year];
var yearLabel = (year === 'نامشخص') ? 'نامشخص' : toFarsiNum(year);
var itemsHtml = items.map(function(item) {
var phone = item.phone1 || item.phone2 || '';
var msg = buildPrintReminderSms(item.name, item.code);
_printReminderMsgByCode[item.code] = msg;
var sentBadge = item.reminderSentDate
? '<span style="font-size:0.6rem;color:#16a34a;font-weight:700;white-space:nowrap">✅ ' + item.reminderSentDate + '</span>'
: '<span style="font-size:0.6rem;color:#cbd5e1;white-space:nowrap">—</span>';
return '<div style="display:flex;align-items:center;gap:6px;border:1.5px solid #e5e7eb;border-radius:10px;padding:9px 11px;background:#fff;flex-wrap:wrap">' +
'<div style="flex:1;min-width:110px">' +
'<div style="font-weight:800;font-size:0.83rem;color:#1e293b">' + esc(item.name) + ' <span style="font-weight:700;color:var(--blue);font-size:0.72rem">(کد ' + toFarsiNum(item.code) + ')</span></div>' +
'<div style="font-size:0.7rem;color:var(--gray);direction:ltr;text-align:right">' + esc(phone || '—') + '</div>' +
'</div>' +
'<label style="display:flex;flex-direction:column;align-items:center;gap:2px;font-size:0.6rem;color:var(--gray);white-space:nowrap;cursor:pointer">' +
'<input type="checkbox" ' + (item.reminderSentDate ? 'checked' : '') + ' onchange="togglePrintReminderSent(' + item.code + ', this.checked)" style="width:15px;height:15px">' +
sentBadge +
'</label>' +
(phone
? ('<button onclick="copyPrintReminderPhone(\'' + esc(phone) + '\')" title="کپی شماره (ارسال تکی)" style="padding:7px 9px;background:#ede9fe;border:1.5px solid #8b5cf6;color:#6d28d9;border-radius:8px;font-size:0.7rem;font-weight:700;white-space:nowrap;cursor:pointer">📋 شماره</button>' +
'<button onclick="copyPrintReminderMessage(' + item.code + ')" title="کپی متن پیامک (ارسال تکی)" style="padding:7px 9px;background:#dbeafe;border:1.5px solid #3b82f6;color:#1d4ed8;border-radius:8px;font-size:0.7rem;font-weight:700;white-space:nowrap;cursor:pointer">📋 متن</button>')
: '<span style="font-size:0.68rem;color:#dc2626;white-space:nowrap">بدون شماره</span>') +
'<button onclick="exportPrintReminderContactVcfSingle(' + item.code + ')" title="ذخیره مخاطب این فرد (تکی)" style="padding:7px 9px;background:#ecfdf5;border:1.5px solid #10b981;color:#047857;border-radius:8px;font-size:0.7rem;font-weight:700;white-space:nowrap;cursor:pointer">⬇️ ذخیره</button>' +
'</div>';
}).join('');
return '<div style="margin-bottom:14px">' +
'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:#f1f5f9;border:1.5px solid #e2e8f0;border-radius:9px;padding:8px 10px;margin-bottom:8px">' +
'<div style="font-weight:800;font-size:0.82rem;color:var(--blue);white-space:nowrap">📅 سال ' + yearLabel + ' <span style="font-weight:700;color:var(--gray);font-size:0.72rem">(' + toFarsiNum(items.length) + ' نفر)</span></div>' +
'<div style="display:flex;gap:6px;flex-wrap:wrap">' +
'<button onclick="copyPrintReminderPhonesForYear(\'' + year + '\')" title="کپی شماره‌های این سال (ارسال گروهی)" style="padding:6px 9px;background:#ede9fe;border:1.5px solid #8b5cf6;color:#6d28d9;border-radius:8px;font-size:0.68rem;font-weight:700;white-space:nowrap;cursor:pointer">📋 شماره‌های این سال (گروهی)</button>' +
'<button onclick="exportPrintReminderContactsVcfForYear(\'' + year + '\')" title="خروجی مخاطبین این سال" style="padding:6px 9px;background:#ecfdf5;border:1.5px solid #10b981;color:#047857;border-radius:8px;font-size:0.68rem;font-weight:700;white-space:nowrap;cursor:pointer">⬇️ ذخیره این سال</button>' +
'</div>' +
'</div>' +
'<div style="display:flex;flex-direction:column;gap:8px">' + itemsHtml + '</div>' +
'</div>';
}).join('');
}
function togglePrintReminderSent(code, checked) {
var item = _printReminderList.find(function(x){ return x.code === code; });
if (item) item.reminderSentDate = checked ? (getTodayJalali ? (function(){ var t=getTodayJalali(); return t[0]+'-'+(t[1]<10?'0':'')+t[1]+'-'+(t[2]<10?'0':'')+t[2]; })() : new Date().toISOString().slice(0,10)) : null;
waitForFb('_fbGetReadyHistory')().then(function(history) {
history = history || [];
for (var i = 0; i < history.length; i++) {
if (parseInt(history[i].code, 10) === code) {
if (checked) history[i].printReminderSentDate = item ? item.reminderSentDate : null;
else delete history[i].printReminderSentDate;
break;
}
}
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
renderPrintReminderList();
}).catch(function(e) {
alert('خطا در ذخیره وضعیت یادآوری: ' + (e.message || e));
});
}
function _copyTextToClipboard(text, onDone) {
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(text).then(function(){ onDone(true); }).catch(function() {
var ta = document.createElement('textarea');
ta.value = text; document.body.appendChild(ta); ta.select();
var ok; try { ok = document.execCommand('copy'); } catch(e) { ok = false; }
ta.remove();
onDone(!!ok);
});
} else {
var ta2 = document.createElement('textarea');
ta2.value = text; document.body.appendChild(ta2); ta2.select();
var ok2; try { ok2 = document.execCommand('copy'); } catch(e) { ok2 = false; }
ta2.remove();
onDone(!!ok2);
}
}
function copyAllPrintReminderPhones() {
var lines = _printReminderList
.map(function(x){ return x.phone1 || x.phone2 || ''; })
.filter(Boolean);
if (!lines.length) { alert('لیستی برای کپی وجود ندارد — ابتدا «بروزرسانی لیست» را بزنید'); return; }
_copyTextToClipboard(lines.join('\n'), function(ok) {
showToast(ok ? ('✅ ' + toFarsiNum(lines.length) + ' شماره (کل) کپی شد') : '❌ کپی ناموفق بود');
});
}
function copyPrintReminderPhonesForYear(year) {
var lines = _printReminderList
.filter(function(x){ return _printReminderYearOf(x) === year; })
.map(function(x){ return x.phone1 || x.phone2 || ''; })
.filter(Boolean);
if (!lines.length) { alert('شماره‌ای برای سال ' + toFarsiNum(year) + ' یافت نشد'); return; }
_copyTextToClipboard(lines.join('\n'), function(ok) {
showToast(ok ? ('✅ ' + toFarsiNum(lines.length) + ' شماره سال ' + toFarsiNum(year) + ' کپی شد') : '❌ کپی ناموفق بود');
});
}
function copyPrintReminderPhone(phone) {
_copyTextToClipboard(phone, function(ok) {
showToast(ok ? '✅ شماره کپی شد — در Google Messages وب پیست کنید' : '❌ کپی ناموفق بود');
});
}
function copyPrintReminderMessage(code) {
var msg = _printReminderMsgByCode[code] || '';
_copyTextToClipboard(msg, function(ok) {
showToast(ok ? '✅ متن پیامک کپی شد — در کادر پیام پیست کنید' : '❌ کپی ناموفق بود');
});
}
function _buildPrintReminderVcf(items) {
var cards = items.map(function(item) {
var lines = ['BEGIN:VCARD', 'VERSION:3.0'];
var fn = item.name + ' (کد ' + item.code + ')';
lines.push('FN:' + fn);
lines.push('N:' + fn + ';;;;');
if (item.phone1) lines.push('TEL;TYPE=CELL,PREF:' + _toIntlPhoneIR(item.phone1));
if (item.phone2) lines.push('TEL;TYPE=CELL:' + _toIntlPhoneIR(item.phone2));
lines.push('NOTE:در انتظار چاپ - آتلیه فرشتگان');
lines.push('END:VCARD');
return lines.join('\r\n');
});
return cards.join('\r\n');
}
function _downloadPrintReminderVcf(items, filename) {
var vcardText = _buildPrintReminderVcf(items);
try {
var blob = new Blob([vcardText], { type: 'text/vcard;charset=utf-8' });
var url  = URL.createObjectURL(blob);
var a    = document.createElement('a');
a.href     = url;
a.download = filename;
document.body.appendChild(a);
a.click();
setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 1000);
} catch(e) {
var dataUri = 'data:text/vcard;charset=utf-8,' + encodeURIComponent(vcardText);
var a2 = document.createElement('a');
a2.href = dataUri;
a2.download = filename;
document.body.appendChild(a2);
a2.click();
a2.remove();
}
}
function exportPrintReminderContactsVcf() {
if (!_printReminderList.length) { alert('لیستی برای خروجی گرفتن وجود ندارد — ابتدا «بروزرسانی لیست» را بزنید'); return; }
_downloadPrintReminderVcf(_printReminderList, 'یادآوری-چاپ-کل.vcf');
}
function exportPrintReminderContactsVcfForYear(year) {
var items = _printReminderList.filter(function(x){ return _printReminderYearOf(x) === year; });
if (!items.length) { alert('مخاطبی برای سال ' + toFarsiNum(year) + ' یافت نشد'); return; }
_downloadPrintReminderVcf(items, 'یادآوری-چاپ-' + year + '.vcf');
}
function exportPrintReminderContactVcfSingle(code) {
var item = _printReminderList.find(function(x){ return x.code === code; });
if (!item) { alert('این مخاطب یافت نشد'); return; }
_downloadPrintReminderVcf([item], 'یادآوری-چاپ-کد-' + item.code + '.vcf');
}
var _smsSendCtx = null;
function _openSmsPhoneChoice(cfg) {
_smsSendCtx = cfg;
var overlay   = document.getElementById('sms-send-overlay');
var titleEl   = document.getElementById('sms-send-title');
var msgEl     = document.getElementById('sms-send-message');
var choicesEl = document.getElementById('sms-send-phone-choices');
var statusEl  = document.getElementById('sms-send-status');
if (titleEl)   titleEl.textContent = cfg.title || '📩 ارسال پیامک';
if (msgEl)     msgEl.value = cfg.message || '';
if (statusEl)  statusEl.innerHTML = '';
var btns = '';
if (cfg.phone1) btns += '<button type="button" class="btn btn-primary btn-block" onclick="smsPhoneChoiceSend(\'phone1\')">📱 ارسال به شماره اول (' + cfg.phone1 + ')</button>';
if (cfg.phone2) btns += '<button type="button" class="btn btn-primary btn-block" onclick="smsPhoneChoiceSend(\'phone2\')">📱 ارسال به شماره دوم (' + cfg.phone2 + ')</button>';
if (cfg.phone1 && cfg.phone2) btns += '<button type="button" class="btn btn-block" style="background:linear-gradient(135deg,#0ea5e9,#7c3aed);color:#fff;border:none" onclick="smsPhoneChoiceSend(\'both\')">📲 ارسال به هر دو شماره</button>';
if (!cfg.phone1 && !cfg.phone2) btns += '<div style="text-align:center;color:#dc2626;font-size:0.85rem;font-weight:700;padding:8px 0">⚠️ شماره تماسی برای این مشتری ثبت نشده است</div>';
if (choicesEl) choicesEl.innerHTML = btns;
if (overlay) overlay.style.display = 'flex';
}
function closeSmsPhoneChoice() {
var overlay = document.getElementById('sms-send-overlay');
if (overlay) overlay.style.display = 'none';
}
function cancelSmsPhoneChoice() {
var ctx = _smsSendCtx;
closeSmsPhoneChoice();
_smsSendCtx = null;
if (ctx && typeof ctx.onDone === 'function') ctx.onDone();
}
function _setSmsChoiceButtonsDisabled(disabled) {
var choicesEl = document.getElementById('sms-send-phone-choices');
if (!choicesEl) return;
choicesEl.querySelectorAll('button').forEach(function(b){ b.disabled = disabled; b.style.opacity = disabled ? '0.55' : '1'; });
}
function smsPhoneChoiceSend(target) {
var ctx = _smsSendCtx;
if (!ctx) return;
var textarea = document.getElementById('sms-send-message');
var message  = textarea ? textarea.value.trim() : (ctx.message || '');
if (!message) { showToast('❌ متن پیامک خالی است'); return; }
var numbers = [];
if ((target === 'phone1' || target === 'both') && ctx.phone1) numbers.push(ctx.phone1);
if ((target === 'phone2' || target === 'both') && ctx.phone2) numbers.push(ctx.phone2);
if (!numbers.length) { showToast('❌ شماره‌ای برای ارسال یافت نشد'); return; }
_setSmsChoiceButtonsDisabled(true);
var statusEl = document.getElementById('sms-send-status');
if (statusEl) statusEl.innerHTML = '⏳ در حال ارسال...';
var results = [];
var chain = Promise.resolve();
numbers.forEach(function(num) {
chain = chain.then(function() {
return sendSms(num, message).then(function() {
results.push({ num: num, ok: true });
}).catch(function(e) {
results.push({ num: num, ok: false, err: e.message });
});
});
});
chain.then(function() {
var okList   = results.filter(function(x){ return x.ok; }).map(function(x){ return x.num; });
var failList = results.filter(function(x){ return !x.ok; });
var html = '';
if (okList.length) html += '<div style="color:#15803d;font-weight:700">✅ ارسال موفق به: ' + okList.join('، ') + '</div>';
failList.forEach(function(f) {
html += '<div style="color:#dc2626;font-weight:700">❌ خطا در ارسال به ' + f.num + ': ' + esc2(f.err) + '</div>';
});
if (statusEl) statusEl.innerHTML = html;
showToast(failList.length ? '⚠️ ارسال با خطا مواجه شد' : '✅ پیامک با موفقیت ارسال شد');
_setSmsChoiceButtonsDisabled(false);
setTimeout(function() {
closeSmsPhoneChoice();
var doneCb = ctx.onDone;
_smsSendCtx = null;
if (typeof doneCb === 'function') doneCb();
}, failList.length ? 1800 : 1000);
});
}
function openSmsSendModal(resId) {
var r = (window.reservationsData || {})[resId] || {};
var code = r.customerCode || '';
_openSmsPhoneChoice({
phone1: r.phone1 || '',
phone2: r.phone2 || '',
message: buildTrackingCodeSms(code),
title: '📩 ارسال پیامک به ' + (r.childName || 'مشتری'),
onDone: function() {}
});
}
var AUTO_SMS_STORAGE_KEY = 'atelierAutoSmsSentLog';
var AUTO_SMS_MAX_RETRY   = 3;
var AUTO_SMS_RETRY_MS    = 5 * 60 * 1000;
function _autoSmsGetLog() {
try { return JSON.parse(localStorage.getItem(AUTO_SMS_STORAGE_KEY) || '{}'); } catch(e) { return {}; }
}
function _autoSmsMarkSent(id) {
try {
var log = _autoSmsGetLog();
log[id] = Date.now();
localStorage.setItem(AUTO_SMS_STORAGE_KEY, JSON.stringify(log));
} catch(e) {}
}
function _autoSmsWasSent(id) {
return !!(_autoSmsGetLog()[id]);
}
function _autoSmsAttemptSend(id, r, attempt) {
attempt = attempt || 1;
var phone = r.phone1 || r.phone2;
if (!phone) return;
sendSms(phone, buildAutoReminderSms(r)).then(function() {
_autoSmsMarkSent(id);
}).catch(function(e) {
console.error('خطا در ارسال خودکار پیامک یادآور (تلاش ' + attempt + '):', e.message);
if (attempt < AUTO_SMS_MAX_RETRY) {
setTimeout(function() { _autoSmsAttemptSend(id, r, attempt + 1); }, AUTO_SMS_RETRY_MS);
}
});
}
function runAutoSmsReminderCheck() {
var s = window.siteSettings || siteSettings || {};
if (!s.autoSmsReminderEnabled) return;
var hoursBefore = parseFloat(s.autoSmsReminderHours) || 3;
var now = new Date();
Object.entries(window.reservationsData || {}).forEach(function(entry) {
var id = entry[0], r = entry[1];
if (!r || !r.date || !r.time) return;
if (_autoSmsWasSent(id)) return;
if (r.status === 'cancelled' || r.status === 'rejected') return;
var parts = r.date.split('-');
if (parts.length < 3) return;
try {
var jy = parseInt(parts[0]), jm = parseInt(parts[1]), jd = parseInt(parts[2]);
var gDate = jalaliToGregorian(jy, jm, jd);
var timeParts = r.time.split(':');
if (timeParts.length < 2) return;
var resDate = new Date(gDate[0], gDate[1]-1, gDate[2], parseInt(timeParts[0]), parseInt(timeParts[1]), 0);
var diffHours = (resDate - now) / 3600000;
if (diffHours > 0 && diffHours <= hoursBefore) {
_autoSmsAttemptSend(id, r, 1);
}
} catch(e) {}
});
}
setInterval(runAutoSmsReminderCheck, 60 * 1000);

/* ===================== 🎂 سیستم تولد کودکان ===================== */
function _getAllChildrenWithKeysOf(id, r) {
var list = [];
if (r && r.gender && r.birthYear) {
list.push({
reservationId: id,
childKey: 'main',
nameFa: r.childNameFa || r.childName || '',
nameEn: r.childNameEn || '',
gender: r.gender,
birthYear: r.birthYear,
birthMonth: r.birthMonth,
birthDay: r.birthDay,
phone1: r.phone1 || '',
phone2: r.phone2 || ''
});
}
if (r && r.childrenExtra) {
try {
var extra = typeof r.childrenExtra === 'string' ? JSON.parse(r.childrenExtra) : r.childrenExtra;
if (Array.isArray(extra)) {
extra.forEach(function(c, idx) {
if (c && c.gender && c.birthYear) {
list.push({
reservationId: id,
childKey: 'extra' + idx,
nameFa: c.nameFa || c.name || '',
nameEn: c.nameEn || '',
gender: c.gender,
birthYear: c.birthYear,
birthMonth: c.birthMonth,
birthDay: c.birthDay,
phone1: r.phone1 || '',
phone2: r.phone2 || ''
});
}
});
}
} catch(e) {}
}
return list;
}
function _nextBirthdayInfo(birthMonth, birthDay, todayJalali) {
var ty = todayJalali[0], tm = todayJalali[1], td = todayJalali[2];
var bm = parseInt(birthMonth, 10), bd = parseInt(birthDay, 10);
if (!bm || !bd) return null;
function toDateObj(jy, jm, jd) {
var maxDay = jalaliDaysInMonth(jy, jm);
if (jd > maxDay) jd = maxDay;
var g = jalaliToGregorian(jy, jm, jd);
return new Date(g[0], g[1]-1, g[2]);
}
var todayDate = toDateObj(ty, tm, td);
var candYear = ty;
var candidate = toDateObj(candYear, bm, bd);
var diffDays = Math.round((candidate - todayDate) / 86400000);
if (diffDays < 0) {
candYear = ty + 1;
candidate = toDateObj(candYear, bm, bd);
diffDays = Math.round((candidate - todayDate) / 86400000);
}
return { daysUntil: diffDays, jalaliYear: candYear };
}
function getBirthdayChildrenByDaysUntil(minDays, maxDays) {
var today = getTodayJalali();
var results = [];
Object.entries(window.reservationsData || {}).forEach(function(entry) {
var id = entry[0], r = entry[1];
if (!r) return;
_getAllChildrenWithKeysOf(id, r).forEach(function(c) {
var info = _nextBirthdayInfo(c.birthMonth, c.birthDay, today);
if (!info) return;
if (info.daysUntil >= minDays && info.daysUntil <= maxDays) {
c.daysUntil  = info.daysUntil;
c.jalaliYear = info.jalaliYear;
results.push(c);
}
});
});
return results;
}
function buildBirthdaySms(childNameFa) {
var template = (window.siteSettings && window.siteSettings.birthdaySmsTemplate) ||
'🎂 تولدت پیشاپیش مبارک\n{نام_کودک}\nآتلیه فرشتگان به مناسبت تولدت، یک تخفیف ویژه برای تو داره؛ 💕';
var name = childNameFa || 'عزیز';
return template.replace(/{نام_کودک}/g, name).replace(/{نام کودک}/g, name);
}
var _birthdayRemindersCache = null;
function _loadBirthdayRemindersCache() {
return window._fbGetBirthdayReminders().then(function(rows) {
_birthdayRemindersCache = rows || [];
return _birthdayRemindersCache;
});
}
function _birthdayReminderAlreadySent(reservationId, childKey, jalaliYear) {
if (!_birthdayRemindersCache) return false;
return _birthdayRemindersCache.some(function(row) {
return row.reservation_id === reservationId && row.child_key === childKey &&
row.jalali_year === jalaliYear && row.status === 'sent';
});
}
function _sendOneBirthdaySms(c) {
var phone = c.phone1 || c.phone2;
if (!phone) return Promise.resolve();
var message = buildBirthdaySms(c.nameFa);
return sendSms(phone, message).then(function() {
return window._fbInsertBirthdayReminder({
reservation_id: c.reservationId, child_key: c.childKey, child_name: c.nameFa,
birth_month: c.birthMonth, birth_day: c.birthDay, jalali_year: c.jalaliYear,
phone1: c.phone1 || '', phone2: c.phone2 || '', message: message,
status: 'sent', sent_at: new Date().toISOString()
});
}).catch(function(e) {
console.error('خطا در ارسال پیامک تولد:', e.message);
return window._fbInsertBirthdayReminder({
reservation_id: c.reservationId, child_key: c.childKey, child_name: c.nameFa,
birth_month: c.birthMonth, birth_day: c.birthDay, jalali_year: c.jalaliYear,
phone1: c.phone1 || '', phone2: c.phone2 || '', message: message,
status: 'failed', sent_at: new Date().toISOString()
}).then(function(){ return Promise.reject(e); });
});
}
function _isBirthdaySmsQuietHour() {
var h = new Date().getHours();
return (h >= 0 && h < 7) || (h >= 13 && h < 16);
}
function runBirthdayReminderCheck() {
var s = window.siteSettings || siteSettings || {};
if (!s.birthdaySmsEnabled) return;
if (_isBirthdaySmsQuietHour()) return;
_loadBirthdayRemindersCache().then(function() {
var children = getBirthdayChildrenByDaysUntil(3, 3);
var chain = Promise.resolve();
children.forEach(function(c) {
if (_birthdayReminderAlreadySent(c.reservationId, c.childKey, c.jalaliYear)) return;
chain = chain.then(function() { return _sendOneBirthdaySms(c).catch(function(){}); });
});
chain.then(function() {
if (typeof renderBirthdayAdminSection === 'function') renderBirthdayAdminSection(true);
});
});
}
function manualSendBirthdaySms(reservationId, childKey) {
var children = getBirthdayChildrenByDaysUntil(0, 3);
var c = children.find(function(x){ return x.reservationId === reservationId && x.childKey === childKey; });
if (!c) { showToast('❌ اطلاعات کودک یافت نشد'); return; }
if (!(c.phone1 || c.phone2)) { showToast('❌ شماره تماسی ثبت نشده'); return; }
showToast('⏳ در حال ارسال پیامک...');
_sendOneBirthdaySms(c).then(function() {
showToast('✅ پیامک تولد ارسال شد');
renderBirthdayAdminSection(true);
}).catch(function(e) {
showToast('❌ خطا در ارسال: ' + e.message);
renderBirthdayAdminSection(true);
});
}
function renderBirthdayAdminSection(forceRefresh) {
var host = document.getElementById('birthday-admin-list');
if (!host) return;
var loadCache = (forceRefresh || !_birthdayRemindersCache) ? _loadBirthdayRemindersCache() : Promise.resolve(_birthdayRemindersCache);
loadCache.then(function(reminders) {
_birthdayRemindersCache = reminders;
var children = getBirthdayChildrenByDaysUntil(0, 3);
children.sort(function(a,b){ return a.daysUntil - b.daysUntil; });
if (!children.length) {
host.innerHTML = '<div style="text-align:center;padding:14px;color:var(--gray);font-size:0.85rem">🎈 در ۳ روز آینده تولدی ثبت نشده است</div>';
return;
}
host.innerHTML = children.map(function(c) {
var sentRow = (reminders || []).find(function(row){
return row.reservation_id === c.reservationId && row.child_key === c.childKey && row.jalali_year === c.jalaliYear;
});
var isSent = sentRow && sentRow.status === 'sent';
var dayLabel = c.daysUntil === 0 ? 'امروز 🎉' : (toFarsiNum(c.daysUntil) + ' روز دیگر');
var genderColor = (c.gender === 'girl' || c.gender === 'دختر') ? '#f472b6' : '#38bdf8';
return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;border:1.5px solid ' + genderColor + '55;background:' + genderColor + '14;border-radius:11px;padding:10px 12px;margin-bottom:8px">' +
'<div>' +
'<div style="font-weight:800;font-size:0.88rem;color:#1e293b">' + esc(c.nameFa || c.nameEn || 'بدون نام') + '</div>' +
'<div style="font-size:0.76rem;color:var(--gray);margin-top:2px">' + dayLabel + ' — ' + esc(c.phone1 || c.phone2 || 'بدون شماره') + '</div>' +
'</div>' +
'<div style="display:flex;align-items:center;gap:6px">' +
(isSent
? '<span style="font-size:0.74rem;font-weight:800;color:#15803d;background:#dcfce7;padding:5px 9px;border-radius:7px;white-space:nowrap">✅ ارسال شد</span>'
: '<span style="font-size:0.74rem;font-weight:800;color:#b45309;background:#fef3c7;padding:5px 9px;border-radius:7px;white-space:nowrap">⏳ ارسال نشده</span>') +
'<button onclick="manualSendBirthdaySms(\'' + c.reservationId + '\',\'' + c.childKey + '\')" style="padding:6px 10px;background:' + genderColor + ';color:#fff;border:none;border-radius:8px;font-size:0.74rem;font-weight:800;cursor:pointer;white-space:nowrap">📩 ارسال دستی</button>' +
'<button onclick="bdayAdminDeleteBirthday(\'' + c.reservationId + '\',\'' + c.childKey + '\')" title="حذف این تولد از سیستم" style="padding:6px 9px;background:#fef2f2;color:#dc2626;border:1.5px solid #fecaca;border-radius:8px;font-size:0.74rem;font-weight:800;cursor:pointer;white-space:nowrap">🗑</button>' +
'</div>' +
'</div>';
}).join('');
});
}
function bdayAdminDeleteBirthday(reservationId, childKey) {
if (!confirm('این تولد از سیستم حذف شود؟\nاطلاعات تولد این کودک پاک می‌شود و دیگر در یادآوری‌ها و ویجت تولدهای نزدیک نمایش داده نمی‌شود.')) return;
var store = window.reservationsData || reservationsData || {};
var r = store[reservationId];
if (!r) { showToast('❌ رزرو یافت نشد'); return; }
var patch;
if (childKey === 'main') {
r.gender = ''; r.birthYear = ''; r.birthMonth = ''; r.birthDay = '';
patch = { gender: '', birth_year: '', birth_month: '', birth_day: '' };
} else if (childKey.indexOf('extra') === 0) {
var idx = parseInt(childKey.replace('extra', ''), 10);
var extra = [];
try { extra = typeof r.childrenExtra === 'string' ? JSON.parse(r.childrenExtra) : (r.childrenExtra || []); } catch(e) { extra = []; }
if (Array.isArray(extra) && extra[idx]) extra.splice(idx, 1);
r.childrenExtra = extra;
patch = { children_extra: JSON.stringify(extra) };
} else {
showToast('❌ نوع کودک نامعتبر'); return;
}
showToast('⏳ در حال حذف...');
window._fbUpdateReservationFields(reservationId, patch).then(function() {
showToast('✅ تولد از سیستم حذف شد');
_birthdayRemindersCache = null;
renderBirthdayAdminSection(true);
if (typeof renderCustomerBirthdaySections === 'function') renderCustomerBirthdaySections();
}).catch(function(e) {
showToast('❌ خطا در حذف: ' + (e.message || e));
});
}
/* ---- نمایش در پنل مشتری: ۳ تولد نزدیک + روزشمار + لایک ---- */
var _birthdayLikesCache = null;
function _ensureBirthdayLikesCache() {
if (_birthdayLikesCache) return Promise.resolve(_birthdayLikesCache);
return window._fbGetBirthdayLikes().then(function(rows) { _birthdayLikesCache = rows || []; return _birthdayLikesCache; });
}
function _ensureBirthdayRemindersCache() {
if (_birthdayRemindersCache) return Promise.resolve(_birthdayRemindersCache);
return _loadBirthdayRemindersCache();
}
/* عدد لایک فیک پایه (۱ تا ۵۰)، بر اساس شناسه هر کودک ساخته می‌شود؛ همیشه برای همان کودک همان عدد ثابت است */
function _fakeBirthdayLikeBase(reservationId, childKey, jalaliYear) {
var str = String(reservationId) + '_' + String(childKey) + '_' + String(jalaliYear);
var hash = 0;
for (var i = 0; i < str.length; i++) {
hash = ((hash << 5) - hash) + str.charCodeAt(i);
hash |= 0;
}
return (Math.abs(hash) % 50) + 1;
}
var _bdayHeartPath = 'm11.645 20.91-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z';
var _bdayNearMap = {};
function renderCustomerBirthdaySections() {
var wrap = document.getElementById('birthday-nearby-wrap');
if (!wrap) return;
var all = getBirthdayChildrenByDaysUntil(0, 366);
all.sort(function(a,b){ return a.daysUntil - b.daysUntil; });
var top3 = all.slice(0, 3);
if (!top3.length) { wrap.style.display = 'none'; wrap.innerHTML = ''; return; }
_ensureBirthdayLikesCache().then(function(likes) {
_ensureBirthdayRemindersCache().then(function() {
wrap.style.display = 'block';
wrap.innerHTML = '<div style="font-size:0.85rem;font-weight:800;color:var(--blue);margin-bottom:8px;padding:0 2px">🎂 تولدهای نزدیک</div>' +
'<div class="bday-near-scroll">' +
top3.map(function(c) {
var likeRow = likes.find(function(l){ return l.reservation_id === c.reservationId && l.child_key === c.childKey && l.jalali_year === c.jalaliYear; });
var realCount = likeRow ? (likeRow.count || 0) : 0;
var fakeBase  = _fakeBirthdayLikeBase(c.reservationId, c.childKey, c.jalaliYear);
var total     = fakeBase + realCount;
var smsSent = _birthdayReminderAlreadySent(c.reservationId, c.childKey, c.jalaliYear);
var isGirl      = (c.gender === 'girl' || c.gender === 'دختر');
var isToday     = c.daysUntil === 0;
var genderClass = isGirl ? 'girl' : 'boy';
var genderColor = isGirl ? '#f472b6' : '#38bdf8';
var textColor   = isGirl ? '#be185d' : '#0369a1';
var fullName    = esc(c.nameFa || c.nameEn || 'کودک عزیز');
var msg = isToday
? (fullName + ' عزیز امروز تولدشه 🎉')
: (toFarsiNum(c.daysUntil) + ' روز مانده تا تولد ' + fullName);
var uid = 'bdaynear_' + c.reservationId + '_' + c.childKey;
_bdayNearMap[uid] = { reservationId: c.reservationId, childKey: c.childKey, jalaliYear: c.jalaliYear, nameFa: c.nameFa || c.nameEn || '', phone1: c.phone1 || '', phone2: c.phone2 || '', birthMonth: c.birthMonth, birthDay: c.birthDay };
var smsBadge = '<span class="bday-sms-dot ' + (smsSent ? 'sent' : 'not-sent') + '" title="' + (smsSent ? 'پیامک تبریک ارسال شده' : 'پیامک تبریک ارسال نشده') + '"></span>';
var boxHtml = '<div class="bday-near-box ' + genderClass + '">' +
smsBadge +
'<div class="bday-near-msg" style="color:' + textColor + '">' + msg + '</div>' +
'</div>';
var boxWrapped = isToday ? ('<div class="bday-near-ring ' + genderClass + '"><div class="bday-near-ring-spin"></div>' + boxHtml + '</div>') : boxHtml;
var heartIcon = '<svg id="' + uid + '_heart" class="bday-near-like-icon liked" style="fill:#ef4444" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="' + _bdayHeartPath + '"/></svg>';
var holdAttrs = 'onmousedown="bdayLikeHoldStart(event,\'' + uid + '\')" onmouseup="bdayLikeHoldEnd()" onmouseleave="bdayLikeHoldEnd()" ontouchstart="bdayLikeHoldStart(event,\'' + uid + '\')" ontouchend="bdayLikeHoldEnd()" ontouchcancel="bdayLikeHoldEnd()"';
return '<div class="bday-near-item">' +
boxWrapped +
'<button id="' + uid + '_btn" onclick="handleBirthdayLike(\'' + c.reservationId + '\',\'' + c.childKey + '\',' + c.jalaliYear + ',\'' + uid + '\',' + fakeBase + ')" ' + holdAttrs + ' class="bday-near-like" style="border-color:' + genderColor + '99">' +
'<span class="bday-near-like-main">' + heartIcon + '<span class="bday-near-like-text" style="direction:ltr">Like</span></span>' +
'<span id="' + uid + '_count" class="bday-near-like-count" data-real="' + realCount + '" style="color:' + genderColor + ';border-right:1.5px solid ' + genderColor + '55">' + toFarsiNum(total) + '</span>' +
'</button>' +
'</div>';
}).join('') +
'</div>';
});
});
}
var _bdayLikePendingTimers = {};
function handleBirthdayLike(reservationId, childKey, jalaliYear, uid, fakeBase) {
/* دکمه صرفاً لایک است؛ هر ضربه بدون محدودیت و بدون دیس‌لایک، یک واحد به شمارنده اضافه می‌کند */
if (_bdayHoldFired) { _bdayHoldFired = false; return; }
var btn       = document.getElementById(uid + '_btn');
var heartIcon = document.getElementById(uid + '_heart');
var countSpan = document.getElementById(uid + '_count');
/* واکنش فوری در ظاهر تا با هر ضربه بلافاصله عدد لایک بالا برود */
if (btn) { btn.classList.add('is-liked'); btn.classList.remove('bday-like-bump'); void btn.offsetWidth; btn.classList.add('bday-like-bump'); }
if (heartIcon) { heartIcon.classList.add('liked'); heartIcon.style.fill = '#ef4444'; heartIcon.classList.remove('bday-heart-bump'); void heartIcon.offsetWidth; heartIcon.classList.add('bday-heart-bump'); }
/* عدد را همین الان و به‌صورت قطعی در کش محلی هم ثبت می‌کنیم؛ اگر رفرش خودکار هر ۲۰ ثانیه قبل از پاسخ سرور اجرا شود،
دیگر عدد به مقدار قبلی برنمی‌گردد، چون رندر مجدد هم از همین کش می‌خواند */
if (!_birthdayLikesCache) _birthdayLikesCache = [];
var row = _birthdayLikesCache.find(function(l){ return l.reservation_id === reservationId && l.child_key === childKey && l.jalali_year === jalaliYear; });
if (!row) { row = { reservation_id: reservationId, child_key: childKey, jalali_year: jalaliYear, count: 0 }; _birthdayLikesCache.push(row); }
row.count = (row.count || 0) + 1;
if (countSpan) { countSpan.textContent = toFarsiNum((fakeBase || 0) + row.count); countSpan.dataset.real = row.count; }
spawnHeartConfetti(btn);
/* ضربات پیاپی را جمع کرده و فقط یک درخواست نهایی (بعد از ۹۰۰ میلی‌ثانیه سکوت) به سرور می‌فرستیم؛
این کار از رقابت چند درخواست هم‌زمان جلوگیری می‌کند و باعث نمی‌شود بعضی لایک‌ها گم شوند */
var key = reservationId + '_' + childKey + '_' + jalaliYear;
if (_bdayLikePendingTimers[key]) clearTimeout(_bdayLikePendingTimers[key]);
_bdayLikePendingTimers[key] = setTimeout(function() {
delete _bdayLikePendingTimers[key];
var targetCount = row.count;
window._fbSetBirthdayLikeCount(reservationId, childKey, jalaliYear, targetCount).then(function(newCount) {
if (newCount == null) return; /* خطای شبکه؛ عدد محلی همچنان حفظ می‌شود */
row.count = Math.max(row.count, newCount);
if (countSpan) { countSpan.textContent = toFarsiNum((fakeBase || 0) + row.count); countSpan.dataset.real = row.count; }
});
}, 900);
}
/* ---- ارسال پنهانی پیامک تبریک تولد با نگه‌داشتن ۵ ثانیه دکمه لایک ---- */
var _bdayHoldTimer = null;
var _bdayHoldFired = false;
var _bdaySendActiveUid = null;
function bdayLikeHoldStart(e, uid) {
_bdayHoldFired = false;
clearTimeout(_bdayHoldTimer);
_bdayHoldTimer = setTimeout(function() {
_bdayHoldFired = true;
openBdaySendModal(uid);
}, 5000);
}
function bdayLikeHoldEnd() {
clearTimeout(_bdayHoldTimer);
}
function _ensureBdaySendModal() {
if (document.getElementById('bday-send-modal')) return;
var el = document.createElement('div');
el.id = 'bday-send-modal';
el.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9000;align-items:center;justify-content:center';
el.innerHTML =
'<div style="background:#fff;border-radius:18px;padding:22px 20px;max-width:320px;width:90%;text-align:center;box-shadow:0 8px 32px rgba(0,0,0,0.18)">' +
'<div style="font-size:1rem;font-weight:900;color:var(--blue);margin-bottom:14px">🎂 ارسال پیامک تبریک تولد</div>' +
'<div id="bday-send-step-pass">' +
'<p style="font-size:0.82rem;color:var(--gray);margin-bottom:9px">رمز را وارد کنید</p>' +
'<input type="password" id="bday-send-pass-input" class="form-control" placeholder="••••••" style="text-align:center;letter-spacing:4px;font-size:1.1rem;margin-bottom:10px" onkeydown="if(event.key===\'Enter\')bdaySendConfirmPass()">' +
'<div id="bday-send-pass-msg" style="font-size:0.8rem;margin-bottom:8px"></div>' +
'<div style="display:flex;gap:8px">' +
'<button onclick="bdaySendCloseModal()" style="flex:1;padding:10px;background:#f1f5f9;border:none;border-radius:10px;font-family:Tahoma,Arial,sans-serif;font-size:0.88rem;font-weight:700;cursor:pointer;color:#64748b">انصراف</button>' +
'<button onclick="bdaySendConfirmPass()" style="flex:1;padding:10px;background:var(--blue);border:none;border-radius:10px;font-family:Tahoma,Arial,sans-serif;font-size:0.88rem;font-weight:700;cursor:pointer;color:#fff">تأیید</button>' +
'</div>' +
'</div>' +
'<div id="bday-send-step-phones" style="display:none">' +
'<p id="bday-send-child-name" style="font-size:0.9rem;font-weight:800;color:#1e293b;margin-bottom:10px"></p>' +
'<div id="bday-send-phone-btns" style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px"></div>' +
'<div id="bday-send-result-msg" style="font-size:0.8rem;margin-bottom:8px"></div>' +
'<button onclick="bdaySendCloseModal()" style="width:100%;padding:10px;background:#f1f5f9;border:none;border-radius:10px;font-family:Tahoma,Arial,sans-serif;font-size:0.88rem;font-weight:700;cursor:pointer;color:#64748b">بستن</button>' +
'</div>' +
'</div>';
document.body.appendChild(el);
}
function openBdaySendModal(uid) {
_ensureBdaySendModal();
_bdaySendActiveUid = uid;
document.getElementById('bday-send-pass-input').value = '';
document.getElementById('bday-send-pass-msg').innerHTML = '';
document.getElementById('bday-send-result-msg').innerHTML = '';
document.getElementById('bday-send-step-pass').style.display = 'block';
document.getElementById('bday-send-step-phones').style.display = 'none';
document.getElementById('bday-send-modal').style.display = 'flex';
setTimeout(function(){ document.getElementById('bday-send-pass-input').focus(); }, 100);
}
function bdaySendCloseModal() {
var m = document.getElementById('bday-send-modal');
if (m) m.style.display = 'none';
_bdaySendActiveUid = null;
}
async function bdaySendConfirmPass() {
var pass = document.getElementById('bday-send-pass-input').value;
var msgEl = document.getElementById('bday-send-pass-msg');
msgEl.innerHTML = '<span style="color:#64748b">⏳ در حال بررسی...</span>';
var ok = await _staffPassCheck(pass, msgEl);
if (!ok) return;
var c = _bdayNearMap[_bdaySendActiveUid];
if (!c) { msgEl.innerHTML = '<span style="color:#dc2626">❌ اطلاعات یافت نشد</span>'; return; }
msgEl.innerHTML = '';
document.getElementById('bday-send-step-pass').style.display = 'none';
document.getElementById('bday-send-step-phones').style.display = 'block';
document.getElementById('bday-send-child-name').textContent = '🎂 ' + (c.nameFa || 'کودک');
var btns = document.getElementById('bday-send-phone-btns');
var html = '';
if (c.phone1) html += '<button onclick="bdaySendToPhone(\'phone1\')" style="padding:11px;background:#eff6ff;border:1.5px solid #38bdf8;border-radius:10px;font-family:Tahoma,Arial,sans-serif;font-size:0.85rem;font-weight:800;cursor:pointer;color:#0369a1;direction:ltr">📩 ' + esc(c.phone1) + '</button>';
if (c.phone2) html += '<button onclick="bdaySendToPhone(\'phone2\')" style="padding:11px;background:#eff6ff;border:1.5px solid #38bdf8;border-radius:10px;font-family:Tahoma,Arial,sans-serif;font-size:0.85rem;font-weight:800;cursor:pointer;color:#0369a1;direction:ltr">📩 ' + esc(c.phone2) + '</button>';
if (c.phone1 && c.phone2) html += '<button onclick="bdaySendToPhone(\'both\')" style="padding:11px;background:#f0fdf4;border:1.5px solid #22c55e;border-radius:10px;font-family:Tahoma,Arial,sans-serif;font-size:0.85rem;font-weight:800;cursor:pointer;color:#15803d">📩 ارسال به هر دو شماره</button>';
if (!c.phone1 && !c.phone2) html = '<div style="color:#dc2626;font-size:0.85rem">❌ شماره تماسی برای این کودک ثبت نشده</div>';
btns.innerHTML = html;
}
function bdaySendToPhone(which) {
var c = _bdayNearMap[_bdaySendActiveUid];
var resultEl = document.getElementById('bday-send-result-msg');
if (!c) return;
var phones = which === 'both' ? [c.phone1, c.phone2].filter(Boolean) : [c[which]].filter(Boolean);
if (!phones.length) return;
resultEl.innerHTML = '<span style="color:#0369a1">⏳ در حال ارسال...</span>';
var message = buildBirthdaySms(c.nameFa);
var chain = Promise.resolve();
var okCount = 0, failCount = 0;
phones.forEach(function(phone) {
chain = chain.then(function() {
return sendSms(phone, message).then(function() {
okCount++;
return window._fbInsertBirthdayReminder({
reservation_id: c.reservationId, child_key: c.childKey, child_name: c.nameFa,
birth_month: c.birthMonth, birth_day: c.birthDay, jalali_year: c.jalaliYear,
phone1: c.phone1 || '', phone2: c.phone2 || '', message: message,
status: 'sent', sent_at: new Date().toISOString()
});
}).catch(function() { failCount++; });
});
});
chain.then(function() {
if (failCount === 0) resultEl.innerHTML = '<span style="color:#16a34a">✅ پیامک با موفقیت ارسال شد</span>';
else if (okCount > 0) resultEl.innerHTML = '<span style="color:#d97706">⚠️ برخی ارسال‌ها ناموفق بود</span>';
else resultEl.innerHTML = '<span style="color:#dc2626">❌ ارسال ناموفق بود</span>';
if (okCount > 0) {
_birthdayRemindersCache = null;
if (typeof renderCustomerBirthdaySections === 'function') renderCustomerBirthdaySections();
}
});
}
function spawnHeartConfetti(anchorEl) {
if (!anchorEl) return;
var rect = anchorEl.getBoundingClientRect();
var cx = rect.left + rect.width / 2;
var cy = rect.top + rect.height / 2;
var colors = ['#f43f5e','#fb7185','#fbbf24','#38bdf8','#a78bfa','#34d399','#fb923c','#22d3ee'];
for (var i = 0; i < 16; i++) {
var p = document.createElement('div');
var angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.4;
var dist  = 55 + Math.random() * 45;
var dx = Math.cos(angle) * dist;
var dy = Math.sin(angle) * dist;
var size = 6 + Math.random() * 6;
var color = colors[i % colors.length];
p.style.cssText = 'position:fixed;left:' + cx + 'px;top:' + cy + 'px;width:' + size + 'px;height:' + size + 'px;border-radius:50%;background:' + color + ';box-shadow:0 0 5px ' + color + ';pointer-events:none;z-index:99999;' +
'transition:transform 0.75s cubic-bezier(0.2,0.8,0.3,1),opacity 0.75s ease-out;transform:translate(-50%,-50%) scale(1);opacity:1;';
document.body.appendChild(p);
requestAnimationFrame(function() {
requestAnimationFrame(function() {
p.style.transform = 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px)) scale(0.25)';
p.style.opacity = '0';
});
});
(function(el){ setTimeout(function(){ el.remove(); }, 800); })(p);
}
}
setInterval(runBirthdayReminderCheck, 30 * 60 * 1000);
setTimeout(runBirthdayReminderCheck, 6000);
/* ارسال مطمئن اطلاعات تولدها: منتظر آماده شدن دیتابیس می‌ماند و چند بار (و به‌صورت دوره‌ای) امتحان می‌کند تا در صورت کندی اتصال، نیازی به رفرش دستی نباشد */
function _bdayCustomerRefreshCycle() {
if (!window._fbReady) { window.addEventListener('firebase-ready', _bdayCustomerRefreshCycle); return; }
if (typeof window._fbLoadRes === 'function') {
window._fbLoadRes().then(function(d) {
if (d) reservationsData = d;
renderCustomerBirthdaySections();
}).catch(function() {
renderCustomerBirthdaySections();
});
} else {
renderCustomerBirthdaySections();
}
}
_bdayCustomerRefreshCycle();
setTimeout(_bdayCustomerRefreshCycle, 2500);
setTimeout(_bdayCustomerRefreshCycle, 6000);
setTimeout(_bdayCustomerRefreshCycle, 12000);
setInterval(_bdayCustomerRefreshCycle, 20000);
setTimeout(renderBirthdayAdminSection, 2500);
/* =================== پایان سیستم تولد کودکان =================== */

/* =================== همکاری با موسسات، مدارس و مهدکودک‌ها (نمایش مشتری) =================== */
/* ---- به‌سبک گالری عکس داشبورد: ۵ کادر گرد (دور، نزدیک، مرکز، نزدیک، دور) از راست به چپ می‌چرخند؛
   فقط موسسه‌ی مرکزی یک حلقه‌ی رنگی زمان‌دار دارد؛ با کامل شدن حلقه (به مدت اختصاصی همان موسسه)
   نوبت به موسسه‌ی بعدی می‌رسد و صف به‌صورت دایمی می‌چرخد. ---- */
var PARTNER_COLORS = [
{ c: '#ec4899', shadow: 'rgba(236,72,153,0.35)', bg: 'rgba(236,72,153,0.14)', badgeBg: 'rgba(236,72,153,0.72)' },
{ c: '#38bdf8', shadow: 'rgba(56,189,248,0.35)', bg: 'rgba(56,189,248,0.14)', badgeBg: 'rgba(56,189,248,0.72)' },
{ c: '#f59e0b', shadow: 'rgba(245,158,11,0.35)', bg: 'rgba(245,158,11,0.14)', badgeBg: 'rgba(245,158,11,0.72)' },
{ c: '#22c55e', shadow: 'rgba(34,197,94,0.35)',  bg: 'rgba(34,197,94,0.14)', badgeBg: 'rgba(34,197,94,0.72)' },
{ c: '#a855f7', shadow: 'rgba(168,85,247,0.35)', bg: 'rgba(168,85,247,0.14)', badgeBg: 'rgba(168,85,247,0.72)' },
{ c: '#ef4444', shadow: 'rgba(239,68,68,0.35)',  bg: 'rgba(239,68,68,0.14)', badgeBg: 'rgba(239,68,68,0.72)' }
];
var _partnersLastSignature = null;
var _partnersCurrentList = [];
var _partnerSpotlightIndex = 0;
var _partnerRingAnim = null;
var _partnerAdvanceTimer = null;
var PARTNER_RING_R = 44; /* شعاع دایره svg (viewBox 100x100) */
var PARTNER_RING_CIRC = 2 * Math.PI * PARTNER_RING_R;

function renderPartnersSection() {
var wrap = document.getElementById('partners-section-wrap');
if (!wrap) return;
Promise.all([waitForFb('_fbGetPartnersEnabled')(), waitForFb('_fbGetPartners')()]).then(function(res) {
var enabled = res[0] === '1' || res[0] === 'true';
var list = (res[1] || []).filter(function(p){ return p.status !== 'pending'; }).sort(function(a,b){ return (a.order||0)-(b.order||0); });
if (!enabled || !list.length) { wrap.style.display = 'none'; _partnersLastSignature = null; _stopPartnerSpotlight(); return; }
var signature = enabled + '|' + list.map(function(p){ return [p.id,p.name,p.logoUrl,p.foundedYear,p.managerName,p.bio,p.phone,p.website,p.displaySeconds].join(':'); }).join(',');
wrap.style.display = 'block';
_initPartnerVisibilityWatcher();
if (signature === _partnersLastSignature) { return; }
_partnersLastSignature = signature;
_partnersCurrentList = list;
if (_partnerSpotlightIndex >= list.length) _partnerSpotlightIndex = 0;
buildPartnerTrack();
_startPartnerSpotlight();
}).catch(function(){ wrap.style.display = 'none'; });
}
function _partnerStatFontSize(text) {
var len = (text || '').length;
if (len <= 3) return '0.56rem';
if (len <= 5) return '0.5rem';
if (len <= 7) return '0.42rem';
return '0.36rem';
}
function _partnerStatBadge(p, col) {
var initial = toFarsiNum(p.clickCount || 0) + '/' + toFarsiNum(p.viewCount || 0);
return '<div class="partner-stats-badge" data-text="' + esc(initial) + '" style="background:' + col.badgeBg + ';font-size:' + _partnerStatFontSize(initial) + '"><span class="gallery-caption-text">' + initial + '</span></div>';
}
function setPartnerStatBadge(containerEl, text) {
if (!containerEl) return;
containerEl.setAttribute('data-text', text);
containerEl.style.fontSize = _partnerStatFontSize(text);
/* Bug fix: this can be called twice back-to-back on the same badge (once from _advancePartnerSpotlight's
loop, once from _armPartnerRingForCenter right after) before the previous span's 580ms removal timer has
fired. querySelector() used to grab the FIRST (stale, still-fading-out) span, which never matched the new
text, so a duplicate span was created and stacked on top every single rotation instead of being skipped —
these never-cleaned-up overlapping spans piled up over time into an unreadable smear/"white line". Fix:
treat the LAST span (most recently added) as the current one for comparison, and defensively remove any
extra stray spans immediately so at most one old + one new ever coexist. */
var spans = containerEl.querySelectorAll('.gallery-caption-text');
var old = spans.length ? spans[spans.length - 1] : null;
for (var i = 0; i < spans.length - 1; i++) {
if (spans[i] && spans[i].parentNode) spans[i].parentNode.removeChild(spans[i]);
}
if (old && old.textContent === text) return;
var next = document.createElement('span');
next.className = 'gallery-caption-text gc-enter';
next.textContent = text;
containerEl.appendChild(next);
void next.offsetWidth;
if (old) old.classList.add('gc-exit');
requestAnimationFrame(function() {
requestAnimationFrame(function() { next.classList.remove('gc-enter'); });
});
setTimeout(function() {
if (old && old.parentNode) old.parentNode.removeChild(old);
}, 580);
}
function _partnerSlotHtml(p, i, cls, key) {
var col = PARTNER_COLORS[i % PARTNER_COLORS.length];
var inner = p.logoUrl
? '<img src="' + esc(p.logoUrl) + '" alt="' + esc(p.name) + '">'
: '<div class="partner-slot-fallback" style="--accent:' + col.c + ';--accent-bg:' + col.bg + '">🏫</div>';
var ring = (cls === 'partner-slot-center')
? ('<svg class="partner-slot-ring" viewBox="0 0 100 100"><circle class="partner-slot-track" cx="50" cy="50" r="' + PARTNER_RING_R + '"></circle><circle class="partner-slot-progress" id="partner-slot-progress" cx="50" cy="50" r="' + PARTNER_RING_R + '" stroke-dasharray="' + PARTNER_RING_CIRC + '" stroke-dashoffset="' + PARTNER_RING_CIRC + '"></circle></svg>')
: '';
var idAttr = key ? ' id="partner-slot-' + key + '"' : '';
return '<div class="partner-slot ' + cls + '"' + idAttr + ' data-idx="' + i + '" onclick="openPartnerDetailModal(' + i + ')">' + ring + '<div class="partner-slot-logo">' + inner + '</div>' + _partnerStatBadge(p, col) + '</div>';
}
function buildPartnerTrack() {
var track = document.getElementById('partner-gallery-track');
if (!track) return;
var list = _partnersCurrentList;
var n = list.length;
if (n < 5) {
track.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
track.innerHTML = list.map(function(p, i) {
var isCenter = (i === _partnerSpotlightIndex);
return _partnerSlotHtml(p, i, isCenter ? 'partner-slot-center' : 'partner-slot-near');
}).join('');
return;
}
track.style.gridTemplateColumns = '0.55fr 0.85fr 1.3fr 0.85fr 0.55fr';
var idx = function(off){ return ((_partnerSpotlightIndex + off) % n + n) % n; };
var slots = [
{ off: -2, cls: 'partner-slot-far',    key: 'far-l'  },
{ off: -1, cls: 'partner-slot-near',   key: 'near-l' },
{ off:  0, cls: 'partner-slot-center', key: 'center' },
{ off:  1, cls: 'partner-slot-near',   key: 'near-r' },
{ off:  2, cls: 'partner-slot-far',    key: 'far-r'  }
];
track.innerHTML = slots.map(function(s) {
var i = idx(s.off);
return _partnerSlotHtml(list[i], i, s.cls, s.key);
}).join('');
}
function _bumpPartnerClick(id) {
var p = _partnersCurrentList.find(function(x){ return x.id === id; });
if (!p) return;
p.clickCount = (p.clickCount || 0) + 1;
if (typeof window._fbIncrementPartnerClick === 'function') {
window._fbIncrementPartnerClick(id, p.clickCount).catch(function(){});
}
}
var _partnerSectionVisible = false;
var _partnerVisibilityObserver = null;
function _initPartnerVisibilityWatcher() {
var wrap = document.getElementById('partners-section-wrap');
if (!wrap || _partnerVisibilityObserver) return;
if (!('IntersectionObserver' in window)) { _partnerSectionVisible = true; return; }
_partnerVisibilityObserver = new IntersectionObserver(function(entries) {
entries.forEach(function(en) {
var wasVisible = _partnerSectionVisible;
_partnerSectionVisible = en.isIntersecting;
if (_partnerSectionVisible && !wasVisible) {
var list = _partnersCurrentList;
var p = list[_partnerSpotlightIndex];
if (p) _bumpPartnerView(p.id);
}
});
}, { threshold: 0.45 });
_partnerVisibilityObserver.observe(wrap);
}
function _bumpPartnerView(id) {
if (!_partnerSectionVisible) return;
var p = _partnersCurrentList.find(function(x){ return x.id === id; });
if (!p) return;
p.viewCount = (p.viewCount || 0) + 1;
if (typeof window._fbIncrementPartnerView === 'function') {
window._fbIncrementPartnerView(id, p.viewCount).catch(function(){});
}
}
function _stopPartnerSpotlight() {
if (_partnerRingAnim && _partnerRingAnim.cancel) { try { _partnerRingAnim.cancel(); } catch(e){} }
_partnerRingAnim = null;
if (_partnerAdvanceTimer) { clearTimeout(_partnerAdvanceTimer); _partnerAdvanceTimer = null; }
}
function _startPartnerSpotlight() {
_stopPartnerSpotlight();
_armPartnerRingForCenter();
}
/* ---- نوبت بعدی: مثل افکت گالری عکس، همه‌ی کادرها محو می‌شوند، محتوا یک پله جابه‌جا می‌شود (راست به چپ) و دوباره ظاهر می‌شوند ---- */
function _advancePartnerSpotlight() {
var list = _partnersCurrentList;
var n = list.length;
if (n < 2) return;
if (n < 5) {
_partnerSpotlightIndex = (_partnerSpotlightIndex + 1) % n;
buildPartnerTrack();
_armPartnerRingForCenter();
return;
}
var keys = ['far-l', 'near-l', 'center', 'near-r', 'far-r'];
var slotEls = {};
var ok = true;
keys.forEach(function(k){ slotEls[k] = document.getElementById('partner-slot-' + k); if (!slotEls[k]) ok = false; });
if (!ok) { buildPartnerTrack(); _armPartnerRingForCenter(); return; }
if (_partnerRingAnim && _partnerRingAnim.cancel) { try { _partnerRingAnim.cancel(); } catch(e){} }
keys.forEach(function(k){ slotEls[k].classList.add('partner-fx-out'); });
setTimeout(function() {
_partnerSpotlightIndex = (_partnerSpotlightIndex + 1) % n;
var idx = function(off){ return ((_partnerSpotlightIndex + off) % n + n) % n; };
var offsets = { 'far-l': -2, 'near-l': -1, 'center': 0, 'near-r': 1, 'far-r': 2 };
keys.forEach(function(k) {
var i = idx(offsets[k]);
var p = list[i];
var col = PARTNER_COLORS[i % PARTNER_COLORS.length];
var logoBox = slotEls[k].querySelector('.partner-slot-logo');
if (logoBox) {
logoBox.innerHTML = p.logoUrl
? '<img src="' + esc(p.logoUrl) + '" alt="' + esc(p.name) + '">'
: '<div class="partner-slot-fallback" style="--accent:' + col.c + ';--accent-bg:' + col.bg + '">🏫</div>';
}
var statsBox = slotEls[k].querySelector('.partner-stats-badge');
if (statsBox) {
statsBox.style.background = col.badgeBg;
setPartnerStatBadge(statsBox, toFarsiNum(p.clickCount || 0) + '/' + toFarsiNum(p.viewCount || 0));
}
slotEls[k].setAttribute('onclick', 'openPartnerDetailModal(' + i + ')');
slotEls[k].setAttribute('data-idx', i);
});
keys.forEach(function(k){ slotEls[k].classList.remove('partner-fx-out'); });
_armPartnerRingForCenter();
}, 340);
}
/* ---- شروع/ری‌ست حلقه‌ی زمانی موسسه‌ی مرکزی + به‌روزرسانی نام/مدیریت/دکمه‌ی جزئیات و زمان‌بندی نوبت بعد ---- */
function _armPartnerRingForCenter() {
var list = _partnersCurrentList;
if (!list.length) return;
var p = list[_partnerSpotlightIndex];
var col = PARTNER_COLORS[_partnerSpotlightIndex % PARTNER_COLORS.length];
var seconds = Math.max(3, parseInt(p.displaySeconds, 10) || 8);
_bumpPartnerView(p.id);
var centerStatsBox = document.querySelector('.partner-slot-center .partner-stats-badge, #partner-slot-center .partner-stats-badge');
if (centerStatsBox) setPartnerStatBadge(centerStatsBox, toFarsiNum(p.clickCount || 0) + '/' + toFarsiNum(p.viewCount || 0));

var caption = document.getElementById('partner-spotlight-caption');
if (caption) {
caption.innerHTML =
'<div class="partner-spotlight-name" style="color:' + col.c + '">' + esc(p.name) + '</div>' +
(p.managerName ? '<div class="partner-spotlight-manager">مدیریت: ' + esc(p.managerName) + '</div>' : '') +
'<button type="button" class="partner-spotlight-details-btn" style="--accent:' + col.c + '" onclick="openPartnerDetailModal(' + _partnerSpotlightIndex + ')">جزئیات بیشتر</button>';
}

var ring = document.getElementById('partner-slot-progress');
if (ring) {
ring.style.stroke = col.c;
ring.setAttribute('stroke-dasharray', PARTNER_RING_CIRC);
ring.setAttribute('stroke-dashoffset', PARTNER_RING_CIRC);
if (_partnerRingAnim && _partnerRingAnim.cancel) { try { _partnerRingAnim.cancel(); } catch(e){} }
if (typeof ring.animate === 'function') {
_partnerRingAnim = ring.animate(
[{ strokeDashoffset: PARTNER_RING_CIRC }, { strokeDashoffset: 0 }],
{ duration: seconds * 1000, easing: 'linear', fill: 'forwards' }
);
} else {
ring.setAttribute('stroke-dashoffset', 0);
}
}

if (_partnerAdvanceTimer) clearTimeout(_partnerAdvanceTimer);
if (list.length > 1) {
_partnerAdvanceTimer = setTimeout(_advancePartnerSpotlight, seconds * 1000);
}
}
/* ---- مودال جزئیات کامل موسسه ---- */
function _ensurePartnerDetailModal() {
if (document.getElementById('partner-detail-modal')) return;
var elx = document.createElement('div');
elx.id = 'partner-detail-modal';
elx.className = 'partner-detail-modal';
elx.innerHTML = '<div class="partner-detail-box" id="partner-detail-content"></div>';
elx.addEventListener('click', function(e){ if (e.target === elx) closePartnerDetailModal(); });
document.body.appendChild(elx);
}
function openPartnerDetailModal(selected) {
var p = _partnersCurrentList[selected];
if (!p) return;
_bumpPartnerClick(p.id);
var clickedSlot = document.querySelector('.partner-slot[data-idx="' + selected + '"] .partner-stats-badge');
if (clickedSlot) setPartnerStatBadge(clickedSlot, toFarsiNum(p.clickCount || 0) + '/' + toFarsiNum(p.viewCount || 0));
_ensurePartnerDetailModal();
var col = PARTNER_COLORS[selected % PARTNER_COLORS.length];
var todayJ = getTodayJalali();
var currentJYear = (todayJ && todayJ[0]) ? todayJ[0] : null;
var metaRows = '';
if (p.foundedYear) {
var fy = parseInt(p.foundedYear, 10);
if (currentJYear && !isNaN(fy) && currentJYear > fy) {
metaRows += '<div class="partner-cf-meta-row"><span class="partner-cf-meta-label">سابقه</span><span class="partner-cf-meta-value">' + toFarsiNum(currentJYear - fy) + ' سال</span></div>';
}
metaRows += '<div class="partner-cf-meta-row"><span class="partner-cf-meta-label">سال تاسیس</span><span class="partner-cf-meta-value">' + esc(p.foundedYear) + '</span></div>';
}
if (p.managerName) metaRows += '<div class="partner-cf-meta-row"><span class="partner-cf-meta-label">مدیریت</span><span class="partner-cf-meta-value">' + esc(p.managerName) + '</span></div>';
var logo = p.logoUrl ? '<img class="partner-detail-logo" src="' + esc(p.logoUrl) + '" alt="">'
: '<div class="partner-detail-logo" style="display:flex;align-items:center;justify-content:center;color:' + col.c + ';font-size:1.8rem;background:' + col.bg + '">🏫</div>';
var actions = '';
if (p.phone) actions += '<a href="tel:' + esc(p.phone) + '" style="--accent:' + col.c + '">📞 تماس</a>';
if (p.website) { var site = p.website.indexOf('http') === 0 ? p.website : 'https://' + p.website; actions += '<a href="' + esc(site) + '" target="_blank" rel="noopener" style="--accent:' + col.c + '">🌐 وب‌سایت</a>'; }
document.getElementById('partner-detail-content').innerHTML =
logo +
'<div class="partner-detail-name" style="color:' + col.c + '">' + esc(p.name) + '</div>' +
(p.bio ? '<div class="partner-detail-bio">' + esc(p.bio) + '</div>' : '') +
(metaRows ? '<div class="partner-cf-meta" style="margin:0 auto 12px">' + metaRows + '</div>' : '') +
(actions ? '<div class="partner-detail-actions">' + actions + '</div>' : '') +
'<button class="partner-detail-close" onclick="closePartnerDetailModal()">بستن</button>';
document.getElementById('partner-detail-modal').classList.add('show');
_pushModal('partner-detail-modal', function(){
var m = document.getElementById('partner-detail-modal');
if (m) m.classList.remove('show');
});
}
function closePartnerDetailModal() { _requestCloseModal('partner-detail-modal'); }
/* ---- فرم ثبت درخواست همکاری توسط خود موسسات (نیازمند تایید ادمین) ---- */
var _partnerSelfUploadedFile = null;
function _ensurePartnerSubmitModal() {
if (document.getElementById('partner-submit-modal')) return;
var el = document.createElement('div');
el.id = 'partner-submit-modal';
el.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9000;align-items:center;justify-content:center;padding:16px';
el.innerHTML =
'<div style="background:#fff;border-radius:18px;padding:20px 18px;max-width:360px;width:100%;max-height:88vh;overflow-y:auto;box-shadow:0 8px 32px rgba(0,0,0,0.2)">' +
'<div style="font-size:1rem;font-weight:900;color:var(--blue);margin-bottom:12px;text-align:center">🏫 ثبت درخواست همکاری</div>' +
'<p style="font-size:0.78rem;color:var(--gray);margin-bottom:12px;text-align:center">اطلاعات موسسه خود را وارد کنید. پس از تایید مدیریت آتلیه، در این بخش نمایش داده می‌شود.</p>' +
'<div class="form-group">' +
'<label class="form-label">لوگو</label>' +
'<div id="partner-self-logo-box" onclick="document.getElementById(\'partner-self-logo-input\').click()" style="border:2px dashed var(--blue);border-radius:12px;padding:12px;text-align:center;cursor:pointer;background:#f7fbff">' +
'<img id="partner-self-logo-preview" style="display:none;max-width:90px;max-height:90px;border-radius:50%;margin-bottom:6px;object-fit:cover">' +
'<div id="partner-self-logo-placeholder" style="font-size:0.78rem;color:var(--gray)">📷 انتخاب لوگو</div>' +
'</div>' +
'<input type="file" id="partner-self-logo-input" accept="image/*" style="display:none" onchange="onPartnerSelfLogoSelected(this)">' +
'</div>' +
'<div class="form-group"><label class="form-label">نام موسسه *</label><input type="text" class="form-control" id="partner-self-name" placeholder="مثال: مهدکودک آفتاب"></div>' +
'<div class="form-group"><label class="form-label">سال تاسیس</label><input type="text" class="form-control" id="partner-self-founded" dir="ltr" placeholder="مثال: ۱۳۹۵"></div>' +
'<div class="form-group"><label class="form-label">نام مدیریت</label><input type="text" class="form-control" id="partner-self-manager" placeholder="مثال: خانم رضایی"></div>' +
'<div class="form-group"><label class="form-label">بیوگرافی کوتاه</label><textarea class="form-control" id="partner-self-bio" style="min-height:64px" placeholder="معرفی کوتاهی از موسسه (۵۰ تا ۱۰۰ کلمه)..."></textarea></div>' +
'<div class="form-group"><label class="form-label">شماره تماس</label><input type="text" class="form-control" id="partner-self-phone" dir="ltr" placeholder="مثال: 031xxxxxxxx"></div>' +
'<div class="form-group"><label class="form-label">وب‌سایت (اختیاری)</label><input type="text" class="form-control" id="partner-self-website" dir="ltr" placeholder="example.com"></div>' +
'<div id="partner-self-msg" class="mt-1"></div>' +
'<div style="display:flex;gap:8px;margin-top:8px">' +
'<button onclick="closePartnerSubmitForm()" style="flex:1;padding:11px;background:#f1f5f9;border:none;border-radius:10px;font-family:Tahoma,Arial,sans-serif;font-size:0.85rem;font-weight:700;cursor:pointer;color:#64748b">انصراف</button>' +
'<button onclick="submitPartnerSelfForm()" style="flex:1;padding:11px;background:var(--blue);border:none;border-radius:10px;font-family:Tahoma,Arial,sans-serif;font-size:0.85rem;font-weight:800;cursor:pointer;color:#fff">📨 ارسال برای بررسی</button>' +
'</div>' +
'</div>';
document.body.appendChild(el);
}
function openPartnerSubmitForm() {
_ensurePartnerSubmitModal();
document.getElementById('partner-submit-modal').style.display = 'flex';
_pushModal('partner-submit-modal', function(){
var m = document.getElementById('partner-submit-modal');
if (m) m.style.display = 'none';
});
}
function closePartnerSubmitForm() { _requestCloseModal('partner-submit-modal'); }
function onPartnerSelfLogoSelected(input) {
var file = input.files && input.files[0];
if (!file) return;
_partnerSelfUploadedFile = file;
var reader = new FileReader();
reader.onload = function(e) {
var img = document.getElementById('partner-self-logo-preview');
img.src = e.target.result; img.style.display = 'block';
document.getElementById('partner-self-logo-placeholder').style.display = 'none';
};
reader.readAsDataURL(file);
}
function submitPartnerSelfForm() {
var name = document.getElementById('partner-self-name').value.trim();
var founded = document.getElementById('partner-self-founded').value.trim();
var manager = document.getElementById('partner-self-manager').value.trim();
var bio = document.getElementById('partner-self-bio').value.trim();
var phone = document.getElementById('partner-self-phone').value.trim();
var website = document.getElementById('partner-self-website').value.trim();
var msg = document.getElementById('partner-self-msg');
if (!name) { msg.innerHTML = '<div class="alert alert-error">⚠️ نام موسسه الزامی است</div>'; return; }
msg.innerHTML = '<p style="font-size:0.8rem;color:var(--gray)">⏳ در حال ارسال...</p>';
function saveWithUrl(logoUrl) {
waitForFb('_fbSavePartner')({ name: name, foundedYear: founded, managerName: manager, bio: bio, phone: phone, website: website, logoUrl: logoUrl, status: 'pending' }).then(function() {
msg.innerHTML = '<div class="alert alert-success">✅ درخواست شما ثبت شد و پس از تایید مدیریت نمایش داده می‌شود.</div>';
setTimeout(function(){ closePartnerSubmitForm(); }, 2200);
}).catch(function(e) {
msg.innerHTML = '<div class="alert alert-error">❌ خطا: ' + esc(e.message) + '</div>';
});
}
if (_partnerSelfUploadedFile) {
waitForFb('_sbUploadPartnerLogo')(_partnerSelfUploadedFile).then(saveWithUrl)
.catch(function(e){ msg.innerHTML = '<div class="alert alert-error">❌ خطا در آپلود لوگو: ' + esc(e.message) + '</div>'; });
} else {
saveWithUrl('');
}
}
if (window._fbReady) renderPartnersSection(); else window.addEventListener('firebase-ready', renderPartnersSection);
setTimeout(renderPartnersSection, 2500);
setTimeout(renderPartnersSection, 6000);
setTimeout(renderPartnersSection, 12000);
setInterval(renderPartnersSection, 30000);
/* =================== پایان بخش موسسات همکار =================== */

function showVpnWarning(pendingAction) {
if (pendingAction === 'reservation') {
loadReservationsForCalendar();
openReservationPopup();
} else if (pendingAction === 'pricelist') {
hideAllPages();
_navPush('pricelist-page');
var pl = document.getElementById('pricelist-page');
pl.classList.add('show'); pl.style.display = 'flex'; loadPricelist();
} else if (pendingAction === 'feedback') {
hideAllPages();
_navPush('feedback-page');
var fb = document.getElementById('feedback-page');
fb.classList.add('show'); fb.style.display = 'flex';
document.getElementById('feedback-name').value = '';
document.getElementById('feedback-text').value = '';
document.getElementById('feedback-error').innerHTML = '';
document.getElementById('feedback-form-section').style.display = 'block';
document.getElementById('feedback-success').style.display = 'none';
document.getElementById('feedback-btn').disabled = false;
loadPublicFeedbacks();
} else { showWelcomePage(); }
}
function dismissVpnWarning() { showWelcomePage(); }
function openPricelist() {
showVpnWarning('pricelist');
}
function loadPricelist() {
function doLoad() {
window._fbGetPricelist().then(function(data) {
pricelistData = data || {};
renderPricelist(false);
}).catch(function(){ renderPricelist(false); });
}
if (window._fbReady) doLoad();
else window.addEventListener('firebase-ready', doLoad);
}
function renderPricelist(editable) {
var tbody = document.getElementById('pricelist-tbody');
tbody.innerHTML = PHOTO_SIZES.map(function(size) {
var row = pricelistData[size] || {};
var p = row.photo || '', s = row.shasi || '', f = row.frame || '';
if (editable) {
return '<tr>' +
'<td class="size-col">' + size + '</td>' +
'<td><input class="price-cell-input" data-size="'+size+'" data-field="photo" value="'+p+'" placeholder="—"></td>' +
'<td><input class="price-cell-input" data-size="'+size+'" data-field="shasi" value="'+s+'" placeholder="—"></td>' +
'<td><input class="price-cell-input" data-size="'+size+'" data-field="frame" value="'+f+'" placeholder="—"></td>' +
'</tr>';
} else {
return '<tr>' +
'<td class="size-col">' + size + '</td>' +
'<td class="'+(p?'price-display':'price-empty')+'">' + (p ? p+' تومان' : '—') + '</td>' +
'<td class="'+(s?'price-display':'price-empty')+'">' + (s ? s+' تومان' : '—') + '</td>' +
'<td class="'+(f?'price-display':'price-empty')+'">' + (f ? f+' تومان' : '—') + '</td>' +
'</tr>';
}
}).join('');
}
function renderAdminPricelist() {
var wrap = document.getElementById('admin-pricelist-wrap');
wrap.innerHTML = '<div class="pricelist-table-wrap"><table class="pricelist-table" id="admin-price-table">' +
'<thead><tr><th>سایز</th><th>عکس (تومان)</th><th>شاسی (تومان)</th><th>قاب (تومان)</th></tr></thead>' +
'<tbody>' + PHOTO_SIZES.map(function(size) {
var row = pricelistData[size] || {};
return '<tr>' +
'<td class="size-col">' + size + '</td>' +
'<td><input class="price-cell-input" data-size="'+size+'" data-field="photo" value="'+(row.photo||'')+'" placeholder="—"></td>' +
'<td><input class="price-cell-input" data-size="'+size+'" data-field="shasi" value="'+(row.shasi||'')+'" placeholder="—"></td>' +
'<td><input class="price-cell-input" data-size="'+size+'" data-field="frame" value="'+(row.frame||'')+'" placeholder="—"></td>' +
'</tr>';
}).join('') +
'</tbody></table></div>';
}
function saveAdminPricelist() {
var inputs = document.querySelectorAll('#admin-pricelist-wrap .price-cell-input');
var newData = {};
inputs.forEach(function(inp) {
var size = inp.getAttribute('data-size');
var field = inp.getAttribute('data-field');
if (!newData[size]) newData[size] = {};
newData[size][field] = inp.value.trim();
});
var msgEl = document.getElementById('admin-price-msg');
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ذخیره...</div>';
waitForFb('_fbSetPricelist')(newData).then(function() {
pricelistData = newData;
msgEl.innerHTML = '<div class="alert alert-success">✅ نرخنامه با موفقیت ذخیره شد</div>';
setTimeout(function(){ msgEl.innerHTML = ''; }, 3000);
}).catch(function(e) {
msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + e.message + '</div>';
});
}
var STUDIO_CONTACT_VCF_B64 = "QkVHSU46VkNBUkQNClZFUlNJT046Mi4xDQpOO0NIQVJTRVQ9VVRGLTg7RU5DT0RJTkc9UVVPVEVELVBSSU5UQUJMRTo9NTA9Njg9NkY9NzQ9NkY7PUQ4PUEyPUQ4PUFBPUQ5PTg0PURCPThDPUQ5PTg3PTIwPUQ5PTgxPUQ4PUIxPUQ4PUI0PUQ4PUFBPURBPUFGPUQ4PUE3PQ0KPUQ5PTg2PTIwPUUyPTkzPTgyPUVGPUI4PThGOz00Nj02NT03Mj02NT03Mz02OD03ND02NT02Nz02MT02RTs7DQpGTjtDSEFSU0VUPVVURi04O0VOQ09ESU5HPVFVT1RFRC1QUklOVEFCTEU6PUQ4PUEyPUQ4PUFBPUQ5PTg0PURCPThDPUQ5PTg3PTIwPUQ5PTgxPUQ4PUIxPUQ4PUI0PUQ4PUFBPURBPUFGPUQ4PUE3PQ0KPUQ5PTg2PTIwPUUyPTkzPTgyPUVGPUI4PThGPTIwPTQ2PTY1PTcyPTY1PTczPTY4PTc0PTY1PTY3PTYxPTZFPTIwPTUwPQ0KPTY4PTZGPTc0PTZGDQpYLVBIT05FVElDLUZJUlNULU5BTUU7Q0hBUlNFVD1VVEYtODtFTkNPRElORz1RVU9URUQtUFJJTlRBQkxFOj1EQT1BOT1EOT04OD1EOD1BRj1EQT1BOT0yMD1EOD1BRT1EOT04NT1EQj04Qz1EOT04Nj1EQj04Qz0yMD1EOD1CND1EOT0NCj04Nz1EOD1CMQ0KWC1QSE9ORVRJQy1NSURETEUtTkFNRTtDSEFSU0VUPVVURi04O0VOQ09ESU5HPVFVT1RFRC1QUklOVEFCTEU6PUQ4PUE3PUQ4PUFBPUQ5PTg0PURCPThDPUQ5PTg3DQpYLVBIT05FVElDLUxBU1QtTkFNRTtDSEFSU0VUPVVURi04O0VOQ09ESU5HPVFVT1RFRC1QUklOVEFCTEU6PUQ4PUE4PUQ5PTg3PUQ4PUFBPUQ4PUIxPURCPThDPUQ5PTg2DQpYLUFORFJPSUQtQ1VTVE9NO0NIQVJTRVQ9VVRGLTg7RU5DT0RJTkc9UVVPVEVELVBSSU5UQUJMRTp2bmQuYW5kcm9pZC5jdXJzb3IuaXRlbS9uaWNrbmFtZTs9RDg9QTc9RDg9QUE9RDk9ODQ9REI9OEM9RDk9ODc9MjA9RDg9Qjk9REE9QTk9RDg9QjM9REI9OEM9RDg9QjE9RDg9QTc9DQo9RDk9ODY9MjA9RDg9QjM9RDg9QTc9RDg9QTg9RDk9ODI7Ozs7Ozs7Ozs7Ozs7Ow0KVEVMO0NFTEw6Kzk4OTEwMzE1MjM5Mw0KT1JHOg0KVElUTEU7Q0hBUlNFVD1VVEYtODtFTkNPRElORz1RVU9URUQtUFJJTlRBQkxFOj1EOD1BNz1EOD1BQT1EOT04ND1EQj04Qz1EOT04Nz0yMD1EQT1BOT1EOT04OD1EOD1BRj1EQT1BOT0yMD1EOD04Qz0yMD0NCj1EOD1BNz1EOD1BQT1EOT04ND1EQj04Qz1EOT04Nz0yMD1EOD1BOD1EOD1BNz1EOD1CMT1EOD1BRj1EOD1BNz1EOD1CMT0NCj1EQj04Qz0yMD1EOD04Qz0yMD1EOT1CRT1EOD1CMT1EOD1CMz1EOT04Nj1EOT04ND1EQj04Qz0yMD1EOD04Qz0yMD1EOT0NCj04NT1EOD1BRD1EOT04MT1EOT04ND1EQj04Qw0KVVJMOld3dy5mZXJlc2h0ZWdhbnBob3RvLmlyDQpQSE9UTztFTkNPRElORz1CQVNFNjQ7UE5HOmlWQk9SdzBLR2dvQUFBQU5TVWhFVWdBQUFHQUFBQUJnQ0FZQUFBRGltSGM0QUFBQQ0KIEJITkNTVlFJQ0FnSWZBaGtpQUFBQUFGelVrZENBSzdPSE9rQUFDQUFTVVJCVkhpY1hMeDV1RzFYVmViOW04MWFhN2VuUCtlMnUNCiBVMzZoSFFRa2hBa0RRZ0tpU0tGSUFwWUlqWlZDRWdoNktjaWlOWm5XNVo4VWhSWWxOaWdZZ2VJRFNCRmFFTDZoSFEzeVUzdVRXDQogNS8rbTczZTdWenp2cGpycjNQOVR2UGt5YzNKM2VmczlhWVk3N2pmZDh4NWhTVlVEdUVCTURoY0E2Y0VBQUl3RkYrT2Y4bjZjQQ0KIDRoNVRTZjhJNWhKUTQ2eEJDNEhBZ0JEam5QKy9BNGloL0pEZ0IvcU1JQk01YXdMRjMvMTR1UEh5WWxlVWxpbDZiVngxYzRJWUQNCiBDMlJwUWIwUjBXald5WVNnTlJqeTdPSUttNjBPTTdVR3NZclF1L2R6WW5XVDU1NC9SVkhrRklVaFNYTHlvZ0FIRW9GVUlJWEZHDQogSEQ0OTVWQ1lLd0JJUWkwb2xJTmNkYVJwUVVJUnhCb3NxeWdNSlpBQzBLdEVNNHhVMVBzYldndW5hOVMxWkx0WWM3RFN6R250eA0KIExDUURKYkQ5QUMxbm9aaFhWWXkzbGZ6c2UwREpPK2RiNEcxbUdkNEd4bVdJd0xjbXQ5NUlWQXVQRkhtSWcwQjV1YXlZckdGRDYNCiBvYVdHd1FwQlloM1dTekRrMit5bjl6UGtsRkE2SjhJRVFmakVvZjd4ei9pa0VVSzNXcU5TcUNLSEFHT1liTlJibVpyQW1SMFVSDQogT1pZMFRta1BFb2FaSVppZVI4N3RCUkhTSmlESjE2bEhpZ1NMY3hiaGJKa0VBaWY4eTFwYkprajVQdjdQQXV0OERncm44d1Boaw0KIEVvZ3BmQlpDQ2dwcVFhU3FVaHk3ZTRhMXgyWTR2RHVCa2xxZVBMME5vMk5EQ0VFMG9IRUI5MlZhU3lGdzVaQkw2T0NsQUlwUUwNCiA5MHBvSjBrZ0tCN1dYMFhjcG1uQ01vZzFVdWxYQ09YWTJBbS9ZMHVIaXFnVUVnYkVHT0lITlFGSlljaUkzaC91VXV4elpqc3FJDQogTWdITm9CYlZBK2JkRWtCbExrdHR5QVFSNW51RVFQaXVrb2hLRk5LZHFQcHNMaHkwSzRqeUhLS0srYXo5SlVHZmJPTmJYTjFsZQ0KIFc2SGY2Mk96QkFsWTR5aXNMVFBOSXBBWTQzKzIwZ0pUK01CWTY5OVBJcEJDSUxYQ0dWTm1xa0FLV2U1cS8xV1BOSWVuUXE1WXENCiBMRjNmb0xtVklOS25GSUwydGh5d2JYMHYwZEtpY0FocGNDWkVacnNySUJ3RGljRk90SWh5a0hxSEVFWWdNckJPYXh6WS93Um8wDQogVVFncGxxd1B4RWlGQUtvU1FTUVdFZFNJbVNrcXd3Yk9XT3hXNUdabktVRUZnY2pUQmd2aWFwQkJIVldrUW5keXkxK2lSSmhoQw0KIFNTcVhDM1B3Q0s4dHJ1S2lMMHhwandVbE5Yc1JrVXBGV3AraUtuSGFTc3JLMHdzYkdGaHViMi9UaUdHc2QwNDBJcFJVeTl3c3YNCiA4WEM2OCtJQ2EwWlFhOHNnK3dBTEtUeXNscnVtVEZoRXVVT0ZGSVJLVWc4RXM3V1FmcEpUVDNKVUdDSERBRWU1VzZUQXVYTFJoDQogQS8rYUFGTEZNY0J4b0VySFBxQnJRRVgxd09xb2NZaHNDUEFHdTJWRVhpWG1DMkVSQ3FKRkxLRUVBaTF3amlCc1E0RFJGcWd4Tw0KIGpqa2tnSnRKWUVRWVdvVnFNNjJTVHVEUWhrek5CYXdsQVRoaUdCRUFncE1UaFNZMGh6UXlZa0xSU3JBOHRTWjhEeWRwK1R5NnQNCiBzYjdWSTRvVGNXdkxjSW9WQUtVazFDRWdLaXh0Vk1MSHo3R0N4MW45RE9KK3BvaXhKMXZoNlpwM3paVXJzUUsrdkY3NXVKSVdsDQogbnhZc1RDbUNNR0JtcHNHdXFScno5WUJqWmJ5MGttZ0pnWktZRW92Y0tKN2psUGJQcHUvZkdMSVNhdzVQMUZCaGlKRFMvejMvQg0KIERnSFVhZ1FDTFNFdkRBK3NPeGd1Z1VLSExtekpXejVBaWVFSUFna29aSTRLZG1LYzlvbXdRMHlLSElHY1lJeFVCaExwVlpIQkINCiBGQ09Bb0RpWFVzSllaMm1uQnFhOENaN1E2THErdTBPajNhblFGNVlkRktJQVBwc2RvQlRxQ2t3Tm5SMWhXVStZM0RJcHdFajhZDQogNDRRZ2thQ0VvUnJ4aFRCYWN6MkkzUW5FQVMyNHMvVUl3TTFuaHNrdjNvS01xemtDU09WUWdmU0pwalJPUzFCai9lOHVLSzhaLw0KIEJpRTgvQWdIT3JHTzUvc0ZDVEhOUnZsNFFvRDFUeFVGa3YxelRRcGpxWVpRT0V0UkdFS3RQVlFCZVY3Z3BNQVdGaXNrdVJYWWsNCiB2MFV4b0sxbUJ5Y3M5aCtqRU5RRko3OStBTHBYelkxT2M1YUNpVlpUQzM1Um8vVDZ5MVd0MXFzYm14VEZCbW1zRDVMbmNNSmdVDQogTDZ3bGx1dWNKWWovL09nZ0RwUEFSS0lVSFljV0NWZ2txZ2ZmMHBjZ0NVVk9UR2xKWFlsUXVpRU1LV2tPYklEVmloYUU3TklNSQ0KIGFjYS9MYWpkbHNaVjViaVVFZVZFd0ZjR210VWhFQ1lObE1uaHM4cVVRZ1hiT1VWZzQxOHVZUWxFWTV3dEttVDNWS01RWVN5QUYNCiBjVzVvcHdXRmRXaGhzRTZRR1VOdUlETUZSa2dLQzkwMEp6TU9yQ0MzaHJRTTJIZ0RDaDhzVno2RWN3NVRPQ3BTZ1JBa2hlUDU5DQogVzJPclc3UWFuVkpCd2s1RmkzbGVSbnBpN1ZRQWxjQTFoR25odFE0NGpqZmdkRXk0NDIxZUloM0hxNkVRTXZSY3drdTNMZUgxWA0KIGJudkxwWElnQUZEb2Qxa05zeUpsclFXbGxtczV1UXBUbmtPY1pZNHJUQUdjUGJyMjNTakRSL2QzeklxZTJzaEVDN1V5ZEd1OEMNCiBCbHVXV00xWXdpRk9ja0VpazM3ak9Na3d5ckRQa21hRVJLTHBOVGVHZ3NKYk1RdTVnbUJzeUI4WVVvRFNac1ZobnhoanEzUG1RDQogTUNKQ291UjlQcUpPT0pSV2FDRkpoa00yaXB4aG1wQm54UmcvblhKZ0hjYmFFako4d1J2eHU4SmFUSkpqckN2Sm0wTktoVEhHRg0KIDFzSFNzSkVyY0xoZ3dkWVh6eExFQW9HclppVGk4dFVhaFdNc1NpbHdCVWdGSlE3eHBiNnB5RXRuYTF0MW1YQmthVStwN2RqT24NCiBIT1JDakw0RHBlZkhpU1hST0Nwelp6VG0ybkpSWGVJVFVBZ1JBVWdKeW9SV2dsUVRxeXdwSVhwdVRDbmtIa3VhRTN6RWd5UTI0DQogTlZncjZlVUU3em9nTFF6KzNESXlqaytTc3h6bm51akViY1VHYWUxcm1BeUhIZFFQQXlUSTluU2dwbVNCUVFZbmRsc0V3WWJ2Yg0KIEowNEtzc0tSRjQ2MGNBeVRna0Z1S2JXYjU5S3laQ3JsKy9zWWpONVVJRVl2N21CK3Nza3RONzJFSC8rSnQ0TVRmT3lUL3dzWFQNCiB2QzY3MytOL3p1Wllib1NFU3BQU1dkblpoaC9tSjNpdk5WS2VPTFlPbDkvZHB0SHp2VFpIRnEya3JHNDRjSzlWZVptYXpRcWVxDQogZis3RlJnUUNCVldheUxrdmM2QzFLQmtHQ0xuYi9vb2NKWGJJdGdXRGhhYVVHZ0ZTNTN0Sk9DVG01cER6UGFhUUZTMEJsNm1BSw0KIEJrQjVyeHR2UCtZQ1Bkb2NvdjJtZHdRaUJHWlVmYXdIUHRCd2duZlRVdUdRUERuendSMEtxcEx0Q2xEV2gvSjV5Z2xCTER1eVoNCiA0ZjIvK0l0b0YvTEM0dk84ODEzL2taV2xaZDcyOWgvamhlZGY0R04vOVAveDFLUGY1ZGJiYnVIbjMvOUJWSnJRM3R6eXV3MmdUDQogS0xjUUtobFdVczg1UmdhU0hKVHhrbnkrQXQ5NmlFOHM1NlVrQ2ZIS0ZCR2drQXFNbVBRdzlTVUtPQUxyaE9LTE0vSzJJK0toMw0KIDlqYXgyWmNXd25odHptOU5LQzlhRmhLeW5veERtWnNkU3JJUmxpUkN0S2xCa0YvN3c5T0lhZUVrcUU5UC9iTU02V0VZTUJzRzQNCiBFTytWbnBjT2JES3JjRFdYQ2xObm1jQVJLZ29QYlgzNFRMN25wQmg1NjRBRnVmdkVOM1BmTnV6bTVleStkVHBjNFNWaGNXK090DQogYjNzTHYvTDVMM0RSaFFmWVBUWEp3UVBYMEp5cGNkYzM3NmM3akFHTGtpRldRR284SGEwR2dvSHh5Q0ZLQm1XdDVlK09iRE1SUw0KIHM1MEMxL3Z6bU5DSTNLcmxjVGlmQkhHQ1NxaG9GR0ppRTNKeVlUMGtuNzBFUW1GZFN6M0N3d0ovY3pRU1RPR3FTVXgxck1kUUENCiBiT1p6M2pndTlUZWdTQXp1UDllQTJzZi9DUlpXQjNxcFFuQTZOZFVnb3FNU29uVHZtZGdvV3l1Q29CUlprc3doc2dOT3MxWkJqDQogUzcvWjU0SUZINlhZVExyL3ljbHF0RHB2dERudjI3T0lIWG5JdGIvL0pkK0dLakU5LzltOHBpb3p0Zm90VHk2ZDQyeHZ1NU9OLw0KIDl0YzBtN1d5RUR1R21hR3FDcjc0NGN2Wlh1cndNMys2VENmeHp5MkZwSmY3eExKdXAvNUpJZGhKZGRBNFRHbGRVTldPQzJkcVQNCiBOZENSTGtnWGxONEx1OWZXRkFZeDJvLzRkbk5BYWUyaDZ4MlV2cHBRWklia3R5UzVJNjBzT1RHL3lLL0RqdjVmQjdzZTkrazNCDQogbldPYXcxYUtWaHBFUEs1MkMwQTBkOFh1d3NySklPTFdCVVlZejFsRmRJQ0xUZ3Nvc09ZYXpGWlNrbXozQlM4RzkzZlpQWlJwTg0KIG5uam5LbFpkZHpKMnZmUzJmK1l2UHNYZjNiaWJyRTd6MDJ1dm9EVk9PUG51Q00yZldPTDI0eURXWFhzVEJoZG14N2hrVWhoLzcNCiBnUU1Fa3cyQ2l1VFg3OXcvVnMwT1FiOFFiTVVXWTJ6NXJtTXRQTTVEcmIwbHFHYXIrcU5YenRTNGRLYUtsWkt0WVVhU20xRVMrDQogZ0FJTVRJNEthd2xMN3dveWEzREdJZXhPeGhmQ1VPVWxDUko1aUZDN0d5OTBXTDZ3cndUVktVVkM3djJzR2ZQYmxhV2w5aGNXeQ0KIC85Rkw4TFJxN0k2Q091NVBWQnFKRlNrbytlVndwczRhalhJcEtzb0ZhdGM4MVZsM1BiSzI5bGJYMlRWOTE2SzJjV0YvblNWNzkNCiBCRUZWd3R1QnovL0JGUXExWVhGNURhczNKRXllNDhkcXI2Y1lEc2l6anlITW42UFJqMGpRaENEVlY0WmlLSkx0MHdhRXI1aWdHDQogZmY3cHZoYVByQmJFcVVFbzd3UllJTTU5akh3dEFvTW9VVVhRcUdpTWNlZzdMcHpoZ21hTlJyTks2MXgzdkpLVTNQMThaU2c4Qw0KIDhRSzc2V1Vkc3BZTTBnaENMUUdVWHFPenZxaU9GYWpvd3pZc1dSeGR1eTRabkZLbm5zT0wrVklpWjdQSHNhcng5alZGQkxrcU0NCiBRNGpIUDArekc3WnFkNTA1dmZ5RmUrOG1VKzkxZC93OTQ5ZTlsZTMrRFdtMTVDUEJ5U3BBa1BQdm9VRWtkVWlWQkswdS8zeUxLDQogQ3I5MTlMeTkrMGVXY1dWejFSUjVEb3psRjJ1OWpHcEp1SWZqT2laUXpuejdLMmUyVWU5WU5FakNBY2g2cWZmS01LcWlIU1ZIcw0KIDFFT0JkMXoxRFJmTVlRdER6emhVNmNlNjgxOTBoR05DWUlVN3o5UVFZd3RYbHB3K0RCUmhLQ2xNV1FmS0JUcS85cDYzdFhiNkINCiAwQ2VKUlI1RENiZkNiWHpZa1dVdjU4eGxQbi9Icm1WSTUvR0YwckJ3dnd1WnFhbitPeG4vOUlMNUNDZzBtcnh3cmtscnJyeUVtDQogNjQ1bksrOXUzN0VRSUNyVEhHRUNoSmxtVTRJQW9qanA4NHhkekVCSnVkRHM0SUZwZlhtSm1lQktYSVhNR3BydVhwalp6RUdHSg0KIGI3c295WmlPV0xXUzVMR0lFdjNhY0tLUGNsVklLckJRbzZZV0dLZTBBNThDYWtldy8zNWdTcFgwclVVcWhBNFhXaWpEUUJFb2gNCiBoUnJwa1hGeEhSbGJZeTQ4QXZLeW1TT1ZRRmhIUDhsS2tqYkNlVkV1cmhndHVVOTRJVXNvS2lsQ1dheWxBR01kMjl1Ym5EaDFpDQogdHR2dVprUC8rYUhDSEE4KzhJSmlpemxscHRmeG10Zjk0TWNXcGpoOXovOGN4eGNtT0hWdDd5TVdqVWdxZ1JVS2dHRE9LSFRqeA0KIGttQTBJcHlBcERaaDFybXkzYXFhR2ZReSszckNhV2N6MUhVc2d4cVhabDg4RjdZWElNM1l4cVhra29iT2xYNmR3NEZ0c0phMG4NCiBHMmM2UWVNeG5HUUd1RDRpMVpSZU1NVVZWSXpXTGg2YkNsUXNtUFI0Ylk3d2RYZjRNS2J3TkMzNkxWa0tKZFJBcWlZR3h2MVFTDQogNzNLdGRoSmdWSnpMelBHTEoxVnBHZS9VbW1GbU9IekJQSU4rbis5KzVSOTUvZldYOE55NU5YUWcrZnFYdm9nMWhxc1A3dUVOZA0KIDc2QjF1bG51ZnVoNXdpRlpKQmIvdXJUbitEOUgvNE5OalpiSkduaGhkV0J2Wnc0dTRMV2lraEorb1docGdTcDhlNXY2Znd6U2cNCiBrbFNtc2I0NSt0MUM4Ky9DV2FsRVJIUDdEWTRuUW5wcE1Vck1ZRmFlR0Q0emYwQ0FwR1hLUVVWamdFRnVzOGtSY1NaTWxhcEhEDQogSU1zTmxtUW4ydk4yamxTL01nWmFNRzA1S0VnUWhZVlJCNjJDTS9TUGQ1VXBSTmFJL285MFlTSVdRWW95S3h2dHZSRnBpc29JNQ0KIDIrTlgzdkVmU0xlM21MM2lScEprd05TQnkwbjFQS3RQMzQwY2JQSEtHMjlpOGRnWlRKNHpGU2lPSFgyR3RaVjFkczAyV2QvdW8NCiAzWEFSSzFHU1hnUk92QTJqUEhlam5WZ25Sa2pwTUE3dzZxMHRrZEIvM2VWek8wa3JYNXdwVXN2THd0Q0ZOR0lxbWlweUxLTUpJDQogNnhwZS95NzZYMFNGYjRnQ3ZoRjZZYUJUVHJOYks4WUxQY2d1V0h5MjNqc3pzb0xlUE1lcW9XU1kxUUdxbkFDbDhibEJqcEJVOA0KIEVSdlIxQjNvRVRsaHcwamRUaElmTVVHdVNOQ2VxVjNqNzk3MllxZmxkUkZmZWdJd21xTWtLMU9lb29EajhzanR3U1l2NStTWjYNCiA2d3gzUDdQTTA2ZFgrY1FmL3duVlVOUHF4aURnZ29VcGpody9YV0s4SUU2RzFBTkZKbndqcWpDR1NoZ2loQjNEaTdPQUdrTi9DDQogVWZnU2tOTzRMQkNJcHhEbTlva2s5VWFVVmpCU2dpaUtpNDN0TGUzeU5NRWEzYzBnUlFscHhVT2dTU1FVQWtEdENjaVREUWltcA0KIFdBZ1MzOEwvRWFGd2tVZ0xYKzUrUTRadW9CRTVVQWxHSmdKQlFaZVpvankzNkRHek9JRVZuZHFlWWVWMjFwbjdoU2IvZ3ZIV2kNCiB1ZjlIbG5INytCZll1ekJCb2lVTmlpeFNxRFdSWWd5TEZGWG1wR1JUWHZ1clZYUEhpVlpaUEhPZkdyOE9qWjdkNWJMbkRlaFp4DQogZW5XTGhia1oxamRiS09VRGJCQklKeWljdDdpbEVJelFHVW9HTnhLRWdoMjJPUDd5elN0bkhIcHV6MTZxelNZNkNDaXlnbmd3eA0KIEFZUUJkcFhjV0ZMWmVudDIwQkxySFVVcGUvaG5DWFNBYUgwTEtvU0tGcUYyYUdjSTVwcXZKbmxyR0YzTStDR0M2ZTRjTmMwNncNCiBQRGN4dERyUENtbXhXK29Ea2h5MDNQaUdPV05hSGNTS1dsUE5JSXFtd0ZtaUxudTQ4ZDRicERzN2dpSVkrNzZLaUZESnNJMGNZDQogNWc4MHlGSllpR1NDc0phcE5vTU9BZlJqZVVLc3cvYTJIbU5TV3YzbXVqWlNTbGJWTmxOSWMycjlBR2ljWTY2bTR3S0hrQ0hiTA0KIE9sWHVZQ2wzMUw0YzZ4Zi9IWWZBR0l1ekRqMjdlemZPR3BSU1JQVTZSYlBCb051bXUxWHFnREtJRG90VUk4eDFPQ2ZKQ2t1Z0YNCiBBNUhiQ3pLUVc1eTcybzZTcG9vY1JpY0dJMnRDQTdPMXJqNWtnVU9IZGpEaWZVaEsvRUtHNFgvSGFOTzNCallTL0V4S3JGalVTDQoga2N4bG1rOHlwZENvVVRqZ043OTdMVjdwQmxCY0ptNU1NdUFvV0wycmh1Q0NwRWFrMWVHR3lXVU9RWndpUStNSVVsVkk1TERpMw0KIFFhWGVZWHk1WTNPNk5iUkZYTm5mOC9uY29xWEFPcE5RZzh6RlNLQ25HcHVCWWhPNHNCd0NGOGV4Tjc5dXpCK0VjU1J3ejZQZUoNCiAyMXUwVzlza3lZQ1JDVGRDZmVkQUM0KzVoY2xCU0lUMDFNODViMFJKNFZ0ek94eC9OQjdDV0lScExXbUdtaUx6d210RTA0d3g1DQogS2JBQzM1VmlzRlIvU2lmd282Y1Q1OUx4Z2svcDRTdlZSc2JHM1FIUTY2OGFBN3BIQ1llWUlNYVFvVTRrZU9Lbkh5UWViMlI5TA0KIDMzWkIwMjdSRzN0bW10clRIc0RhZ0ZraXNPSGVETTVsUFlrbHhvNlhld2t3cndqU3R2b1RpL0M0UkE0UmRBampmdXY5Y3dJMEsNCiBSVzIrcnk2cXd0RmJQc1hqeU9HZU9IV1ZsYVpFc1NUeVZLbFhtdUlHc0pLRUdyVnpablhJNEt6Qk9FQmVPWVc0b0RFamxpNitmDQogZmZHN2dGRW1DRUdhRlNSSlNqeUlmU1BmZVEvSFA2djBFeGRpaEtNNzlOTVBnWWx4UVJSQ29wVDJhaHJCMFNjZTQrYnJyMFVLeQ0KIFNXelRhSks0SGVpamxCUkhWRnBvQ29OcE5Cay9SN3hJQ2JyZHNqNmJicWJtNnljUE12cTBnYm56cTJ4MFUxNTZzd1NnWklvNloNCiBsTWtlZmo5NVpDK3FFcnNSUGtrWGNtOFRGUXBRNG8xUXJqS1lDeUhnTG9wNTU4aEU2cmh6VmVUZ2RLK3N3ZVMyYi9ieWs5NWtaDQogYW9hUWd0MkN5QXFVZ2xPQ1VJRkFhSlMzV2xQbnB4STRSSmNGWm4yMWF5akdMc3NiZ3JPK2c0U3pDbXZOWVJQblowalcwNXhWbg0KIC8yMkhLQXZqci8ySG01bDJxOVJkU2owSytPQlAzMGwxYmc5VXA0bXpITEcxU25WNmxqdzFwSU8rLzUzWkFCbFV5RG9kZWx0YjkNCiBIb0ROcmY3SkZtQmxZN09kaHZKRHI2UGtORUpYd01kdnBWcW5jU1ZUUlFoQkFiUTQ0VHp0VXd5NmdQLys0cXMxMWMyZkRES2doDQogWW9oMUNnU3A5aHhFQ1VnQ0NRU0lsdmNpaUZqS0FlYUFMcEJaWldZRkJZV3daSmpDd0xDNlowUjRWdm5HLzFVc0lnSUl0ejhpVA0KIERxcHJuMWFXc0g3VUNFVHYvSG1YNkNCZXRrU2psYWQ1cjdRcmYrTWd2OGNDVHgvajR1KzVrN3NLcmVPQ3ViM0oycTgrOXo1em0NCiA0RXlUbDEyK2o2WXFtSnFaSW9wQ3BKUUVWVW1jWktSeGh0U0tKQ3ZJc3B6dGJzNTFlNm84dVpaaW5TVUlvNUxwakt0UkNlbVN3DQogcGh4eWNwR0RSeTNNK1l5YWxXTTdYUXg4c0lFZXRRRlVlVjhwMVlCYUlYVUJpRVZVaGdQQTBvUVNNYkNTZ2lIczVBVkJoRXFQdw0KIDFSR0V4UmxFVkpsSzB0U252Q2pBUFhpVFBXdXpGQ09wTFVnaTJ3d3VLc1JlbGd2R1g5bGg3VmdmTzF5SWo5dUxFdXVPQkgzMEgNCiA2YjEraEd5ZmNldnZOZlA2ZnZzVzViMytEUjVZR25Cd2FtdC8vYXQ3K2gxL2twZnVtZU5zTkI5ZzkzU1NxUkVTTkJra2NrNllaDQogNit0YjlKSU1KeVdWS0tROTdHS2xUNFpERit4RzJvTFVKUmpoWXpWS0RpRWtRaHFjRStQZXN5elpFT1YwQnM3WENTUEVtTWs1SA0KIExvYVN1WWJkZXFCQkdFd0ZoSlJZVGszYUNISXk3Q0o4b2RMTWFKOGZzcEFDVDliWTRXZkZnaUZvMmZ6OFFNcXFTaUtBb0gxeGQNCiBOQ1AzTU00d1RkQ0pnT0paTVZSYWNvTzZkbHVmRDJnc0JTOWtkSEZzVjVwRUNNckJVY0xvNTUvTUdqVE5Zalh2cW1YK1kvWHo3DQogRi96bTF6WE5kUzg4NFh2ajhsMmtFZ21LWThjeEdUcHBzTUJ6bXRBczQwVTVZRytTWTNKQm1PVXBaWHJxN3lWeGRjNktYWVN3RQ0KIE9tQXdUTWJ0VWpkYUJFcnhXRDZjS1p0UFk2QVJBa3FDNEoyRDg0YVlBYmxRQzVuU0JkWEFVSkdlWHBtOEdFUFNxSGc0TitybmUNCiBFQ1hRdEFJSllkbkFtN2NFL0hUTDU3a3QrODh3QnV1bWliU1phUkszdWhLSld6THJhaWxWNUdCc2h5WXFUTlRVMGpwWDhHWUhWDQogay9icjZNS2RDNEpJRHdBN05LU25RUVVydjFMYnoxVC8rVTczM1JQcTZwQ2lZMVhETVJjZFZVbGZsSW9mMmNJcysyaG56ajhSZg0KIG94eGxyblFIbk9nVmZmT3djRDUzZTRxbVZEaXY5bEkyQm9aY1pob1dsY0g3aTdqMnZlelhPVWtyTGtpbUxIWXRoWjVmNkFtdksNCiAyZFF4aXh2OXpSR2tsbHBHVDlVMXMxVkZUa0F2eTZsb1NTZjIwTElUZkFmQ2Eyc0pTQ3lSVnN4WFlIOVRjOGxNd0d0ZnRwZDlsDQogMTNFd2VWdDdqM1I0OWx6bnJyNTd0cG8yNDNZZ3FTaVlmZFV5TzdaaU9uVkNORXZYVkZLZjJsY1FuYWFRVHM3b0tSNjBxdGNrNg0KIFdrcDU3QXJoL2xiWGQ4RDEvcmROZzdFM0JnN3pUNVUydG9MSmtJT2ROTGNVcmlkSUJWQWM5djVEeTZ1czVsQjNiVEhnNHdhYzYNCiAxMHhFM0hKcGhjYXVQUUpKbEJiOTYzUzVtSHZvM1A3SWlGVTU0L2FGUVdPRm5xTTZYd2xLcDBub1lOYUhjemdhVzNoVzExaGR4DQogcWJTbTBCV01oRzVxYWFlUVdBQ0ZwYVNHSlg4WHBiaXFoSUthRmh5Y0NybHVQdVRRUW9YcFBmTlVGdzR6dlRCTFZYdW1VNGIrUA0KIEJ0aGxNbUdKRGQwWXN1WnpaaWxUdUpuY1hDRWVvZDErV20wVWVhY3R4UE9ReVFwSE00WXdxbFpudm51RVhZdHpOR1ltbURiMU0NCiBnTHVPM1FGTFZJSUlWQlNNbGxlNlo1NThzdjVhZC83Y05rUWNEUUNOWTN0MG42Q1lmM3piQnBISGNmVytlWnBUWXIvWlRERGNXDQogVmgyZG9iZlg4eElpd3BlL3BkbnEreG1KSDAzaU16TGtSbTdUZXVobjFRQmlaaDM3SHk5Lzd2Zi9LbFJmdTRvTGRjOXgrOVg1dQ0KIHVteUJBek5OcEpabDlqcGNLVEtrRk5Rcm1vV2FacTZtbWEwRkdLVjRmajNoeWNkUGMvYkk0eng3b3NmNm9EalBBYVgwanNRNEcNCiA3Wml3OU5yS2Y5OFpKMi9mWGlKWjFkNkpGbU9Rb3dkemRIblJ0TDNmQzlvdElWTlNVM1JBZjNIdmtYM3VlTW9KWGpYaDkvRHc4DQogY1dhVzF1WXd2RFZWTVJUU2U0OVlKcHFubktUL3ptZjRVc29WcUpDSVRBRkpiYkQwMnhqNHk0bDdCcnVzcVZGOHpRU3VISFg3UQ0KIExVUlNvNlFaYUNxOER4RTRpT1NBclIrREh3VDJ2cHo3eWhGeEpXejJ1bHhNZVFpQm5GL2J5czcvd0sxeHphSjZMZGsyeHAxbWgNCiBXVkZNUnNxcnhCR0xLYTI5SkRNTWpDQXhEdE9ZNGYxZmVJWVBmZUVodnIxVTRSOGZYT2UrNHkwNk9TV04zT2tGbEQ4SUlTWER6DQogSEcyay9IZGxaaEhGbnVjM1k1UnlxdHFaN3pZSDJIbi85K0ZCZDhMb1BTVlRPNXJ4b1UvOHpIZThpOG5pS2JtU2R2YnZPdHRyMg0KIEZEVC9EMFZzeDZQK1BkNzM0YlZ6Y2xmLysxdjZkNjZBYmkxWk9jUFgyV0d5OW9NbDlWUEx2UzVZWDFQZ0hRM3V5eHZORmxwaEgNCiBSYVE5QmgvemhtWTdQQnlseDFqdWVWaWlmTUE2c05XUHk0THVIbmdUS1VSMG9TY1dPdFY2TzBFc2h5RnJMVENoTFRSWk1SaEpwDQogY3ZwcE9nNjZ3MmRiWWkydE9PTnNLMmFqbi9PaG4zb2o2VE5maHUwemZPeExEL0RlajN5TVhqQkJwVnJEajRKYm42RWxNeEJPag0KIEFNYjU1YThLSzBGS2JGTytRSW55eG93R20wWk04OGRDdVNjdzFsUGc3V1FPQXRLSzV5QWpaUEhPSDMwT1piWE5yajJrbmxlZGYNCiBWdWJyeG9tbVRwRlAvbGEvY2pLdE5rN1dYU2ZvYzMzbmlZTTV0RElsRk9WQnVvSzJpR2ltWVk4UWV2T2NSYUwrWDAyUTNXYzQzDQogVzBsc05xbncrWWNmV0ZVcU9vVkZLNmNjaC9WdDdONEF5NDRVNHJ6QTc5Ti8rai8rWDF1b2FyWDdLTUMzb3BKYlZWR09kUXVLRA0KIE04SnZZNkdUR2F5RmdJeG43L2tPeVZmdlluS2l6ZzAvOVg2YVY3MlczL3VqVDNMTExkK0xFQkt0UE9ITm5aOWs5aGpwdkZBck8NCiBiNlFBdUZYaVZENUIvVWo1bVVmWW15bGxEYjFhTXBDZ0xNRnVSMXBmVDlJM05ucWNPYmtLZXBZNG02SDVWN0dWaUtaeUJMV3YvDQogSXA1bTkvSzJiMU9Hc25UcE9sbGpkZHVjRGRKN2ZZR0dRMFEwbGRDNllxbXVXb3poZnVPOFhWQjJiNTdJa09CWXJDS0pTVXBkSQ0KIEhnWGVMcmZPOWlKSGJrRnRMVlN1YzgyZlVuSEMrcitMR1ErZmw5SjVBMy9QbzgyQUw0c3d4eUF2Q0lDUXBvQ2h5WDBqS0hTQUYNCiBCRXBndGFJd2xrZi80cmRaZi9KQnZ2TDR3L3kzNzY3eW9yOTlnRisrN1dLZXJDNWdyQ0hRaWl3dnhuNlFkWDVlWjZSTGxBUWxQDQogSmRYU2hEcWdDaUl1Q0JRbk1VeGF5d0RLY2RObWZGRGxDYVlGQklsQlZFWU1vaUhDQUUzWGpSSHU5VkNPRXVjSnp6ZHltbGxBaA0KIGxXK2Riem0zejc2Yi9tblU4K2dUSUYvVGpoanUrNW1MdnZlNWFmdUhFL2YvYmdXYVlVWERJZHNpUVUvWGFIMTErOWg4Ukl6c1ENCiB0S3FFQ1BJWE9oV2Y2QnU5b0d1T2h0dHpuWlMwempGM2cwaFVZRGVoNlhWVk95QjFmN3pOSWNnb0xRUmdTaEFVeWlNYllMY3FEDQogQkhlODhoVjg1aS8vamg5KzdXMTg0V3ZmWVBEQTMvT3ZYN21meng3WjRELzk1NS9sWlpkZndWdmU5MzcyN3QzRE4rKytsMXUvNQ0KIHhadWZzbTEzUHVkYjJLdDRWT2YrcC84M00rOWgwQnIwaUlGSjlrckJGOTkzL3VZbkp4QUtvbHB0YWp1dlozc3Rwc1k5Z1pFWVkNCiBXVnhSVytPUnp3aHV1dTQ2NUhIK040dDh2YnJuOEoxWXFtR1ZXSWdpcjV5V1BrQzd1WmVzdjFmT0ZQUHV2N0JGSlM1RG16dFFiDQogN3B1b3M5elBhUmNMdmYrbEJxbHJUVFhKcVdyRlE5ZEQxL3RlOWlFcEZnNEN6clpnSG5tK3hiODg4Yi9uaVVUK2NZSTBmL0ZJUw0KIHBRUjU3anVCVmdqUGRvUWJEd2hiNnllc2haTUlaM0ZpUkVsR2xOcHZnMENDT0x4MzFyVUdHVUpDbzFGam90RkFxb0JCSExPOTMNCiBTVk5ZcXJLY2ZaZlAwYmx1aDhFa3lDcWt4UkpEeXB6ckR6eklIYzl2Y2dYLy9JditOVmYvdzArOGFsUG9ZTUt2L3BMdjhJcmJyDQogMkovL0lMSDhRQjlWcU50ZlVOL3VFdlA4dVBYM1VGNzd2dVduU29FQ2FESk1YbEJjSllxRmJaT3ZJNDB4ZGZpbXJXNlR6NU9MVg0KIDlCNkZadzU0NVM3aHJEcU5EcXZPekpPMCt2ZFBubUgzcGRhemRmQjF6OVI0ZmVkOXZjdnZMTG1GeGNaMWpxMjFPcjZlODZOTGQNCiAzSEhMMVJ5OTYyRmEvWnpjK2NNZ2VTVFpIbVEwbXhVTzFSVXZ2ZW9RMjcwaEgvalNVVFlMUlJpRkpHbE9ubWRFb2VMQVRJTjY0DQogQ2NFdTBsT21tWWsxaEhwZ0xRd3RMb3hTaXRtbXlHVlFMSGU5Z2NWY1FhSkpEVWpKZ1RWU0ZFUE5USXQvTXFPRENVcEZVb3BuQw0KIG5wa2hTODYrMXZ4TzY3aGtjK2ZxYVBiZ0FBSUFCSlJFRlU5VXRzMy9NNVhuL0g2emwwNllzNWRPZ3dQL1RPRDdCeDVoVGZQWEsNCiBNZDczM3ZYenhpMS9pNGtzUDh3dS85QUYrNjdkL2wwR3ZUeVVJcUVVUllSVHhPeC83N3p3T0hORVNlK29VOGRvYWRudURmR3VMDQogdkwyRnl4T2FrMU1VMlpCc2ZZMm9YaWZkV0NWZFhVTk9OYjM1dGIxTjBXb2prcFQ2L0J3Zi8vUFBzTy93SEdtM3pXMnZ1SWFsVg0KIHN5dVhUTXNUTlM0NC9xTFdEK2I4VmZmUHM1MWIzb3RWN3ppWWw3MXVtdTU4dUk1THQ4enc2M1hYOHErWmtnbmMyeTBCMnoyRWwNCiBaaXltbU0wWGs1UWFRVWpVQXdHU2txZ1JlU1dtdUNzbit0UnZLOFpIREdqRWJIeW9sdG5POGJsOGlpdGErUjJwVEQ5a0xJRVpNDQogZER3NGhISi8vOUIvdy9XLzhFZEFObm1sY3d3Lzg1RzlSNUFWQklCSEdzSGoySkwvMSsvK05SbU9LbTYrNWpHdXV1b2JOOVMzdQ0KIHYrOGV2djJOdXdoQ3plV1hYOEVQdmVsTlREYWJmT0Q5N3lkdnQzbnJmZmZUTEN6M3Z2WjJtSjVFcEgyc0Vpd2ZlWXJkaHkvd0oNCiAxNVdWOUZSU0dYWExzN2UveEFIYm5nSnBqOGduSndrMjl5RUpNZldHM3p3N244aVdUbUp6VE11dVdDT0w5LzdERzkrN1Exa3A3DQogY1IwakkzSTVsemtpLy83Nit6MmU5eGZMUGp0WTBTWEhPd3laN3BHcGN0Vk9rT1lqN3lqVE9sMGVoWjFxam5PWm9Ra1VvU0d1cw0KIFBzVGlMSzgxSjQwYkhXOTFJckpmc3g1dWRZM2UzcE5XamdUZHRHWEYyai9kT0tKejFqVzRwNEtwd2pmVnYvRG16MTcrYTkzN3cNCiB3MHcyNmxoaFNBdExtdWFBcEZvTlNkTStDNGN1Wit2NXh6bDJiSnNmK3NFNzZmY0szdm4yTi9ENnQvdzRqejMrT1BWYWxicUN5DQogeTg4eU5LWnMvU1VZTGl5eGxQUEhPZEZseHhBMVd2YzlkaFQzSmxtaEpGM1JmTTBKWnFlWkdwK3pqLzdSSk90eDQ4d2YvVVZwSA0KIG1IdkI1UTlMWnh6bEd0MVpDQndwbUNGODR1WWFWZ0VCY0luVE16RnpDblF1WWJUUTdPTjhpS2hQbTVLcTFoek1HWkN1MDQ1NCsNCiBQckpQSkFDRlNyMnl4bmhhUE8xd1NaOHc0c3owOWR5ZzdhbEtXaGJnTXRHVjB0cUcwVnM0N3ZtcU5SV2lKdE9VWW9SclBYUGtqDQogUUZZbzV1b1IrMzdvZzB6ZjlsUE1YUEp5SnVwVmhuSGloN2VzWlg2aURuaVZuQnZMSno3eFIvekxQWTl5NGNJa1owNmZJYWpDUA0KIDkvMURXNis2YVY4K3BkL25qVExhQ2NacjMvSHo3RDM2cGZ3N3NzdXhvYStsenZvOUpDNVphb3h5VnFyUXlVS3liT2N5bVNUZUgNCiAyVCtxNTVzdHlRcmExUm5ackExcXE0T09YMC9ubmZic3hUdXB1cnhOME8wOVdBKzQ0dTg4NTN2SmtPbWp3citOUTlSL21OaDA3DQogeTU2ZldlYWJYWldhMmdwSUdGVXJXZXhtL2Q5OHlHMFhnVzZzbFZSUmxpM0YwaU5DV1IveWQ5Y05ydVMyOHAxUDJnRXZPNmFObw0KIEhhUGhaRW9OY0w2bUZOSTd5S3BhalQ1cXJmTmJLOVJVb3dwV2VDRng3eWQvQVIxdjhHZC8veTk4NWE2N3NjNHl6SEpDclNreVENCiA2QUUxYXFtTjBqOUtMYVFYSGJGRlh6M3dmdTU1ZFpYOHNqREQvSFVrU01ZYTdudnlhTmNmOFAxU0sxNS90aHg0bmpBVFQveG4vDQogaHlyOGVMNHg2aHN6eTN0TUpNR0hGb2ZvcW9YbVBZN2xKZG1NR2xDZldMTDRKQWtweFpvbjdCQWJyTEs4Z2s0OUxmK1RXSzFncA0KIEZaeE1UOTZoVWF6eis5QXRzdFFjMHF6VzZneUZSYzVKTDkweGdCakhTRmJ4NFg0T3FjclFOUkpVS3YvcjFVMlJTVTZsV01NWlENCiBHTi80Q1FPTnhWUG9RRWthRlUwZ0JibDF4TGtqeVMzR09RTHBKMFVHYVk1VVVJMENBaVVZWmdVZW1ieGdLOHlPUFJNcWYzcEhWDQogYUxnbzM1bExKV29nZzRDbklVa3o3anRRSlAxRTgveEM1LzRBa0lLc2l6M2pXUm5zUUxpekJCRUFTOTkrVXVnaUJrT2MxcnROdA0KIExrUEh2OEJIRzNSV0ZCQzhlNWxYWHVuTmE4a0RoZWRPVmxiTGE3UFBIWVE5eC8vd044ZHEzTjA3dG1hUjA3elkzejAwek9UNksNCiBqaWsrS3lTbms5RFRvZ0swbm55YXNWS251MjhWZ2JSMkE2bTNYa1hVM3NHbE1iMjJGM3ZvR0ZRd3VOeHc5L2dMR0ZHamgwR25NDQogZkRQa2twa3EvZHlTT0VGcUhXay9JK3hybGx5QmRRNWpETGE4QjBNSEdpZjlHTG1VZ3JEVUxwbUZRV2JJaThMYjFkTERUNXdhcA0KIEpSVXRFSkpINStpbktDalBHSTE2ajVLZ2I5cElOU1NhL2RXZWRPMXU5azdHUkZoTU03d1BTODZ3TXQvOUtjNDkvd1pWdFkyQ2MNCiBNS0RrRVFhZ29MMW9EVWdxSW8wT3VuMmRycW9iVmlvbGtuTHd3NHd5REpFRW95clRYR1dCNTgvaXpWU3NnUDNuRUh6dVNzcnE0DQogeU05T2tHa3JPbkYybU1JWmRjOU1FelNhRC9wRGF2ajJJbVVtY2xHUWJxNGlpb0w1M2dYUVlNeEdHcFAyWXZOOG03V3lSdExlSg0KIGh6RWJheHVZTEtNaDRhTHBLdTJOYld5L2k4SXlWUXVZcWlwMlRZUU1VME1qejNsNmM4aFVaaWdLUzVwbUZJWEJzaU1hUFZ4NGYNCiBNNExRMmJLRzFkR1FrcnVpS3JSaExRVTQzUDZaZXZSK1pIK2tpaTUwVDhPMVB4MDdhTS9jdVVFaHlZRFhuWGhCTWRhaHJpQXYvDQogN0REL092bi9oZFRweGE0dW0rWXRldUJYOGhoblVVZVFFQ3dsQlJyNFlFQWphNktVcEhURXcwTWNNdWNaS2hoQ0RMYzliYVhTNg0KIDg4Q0RMNjF1RUU1Tjg1OTc3TUVYTytzb2E3VUZNR0ZZNGFBcCsreVZYRUlTS29GcERWRU5FRUNLdEpkQ1NzNDg4eGNTQkN4QksNCiArWm1rd1pBc0hwTHQxNlJ4SDVObkREWTJPUEg4SXNMNVo0eUErWHBFT2hoU3hER2QzcEQrTUNlMEdSR0drOXNKMjZrbGJ5ZThwDQogajdGRVF6R21ISFhTbW1KRUFwckRZRVFURVNLU0h1bW1EdEpZUW8vM3lrVlZnamlKRU1LZndBOFZKSTRzNlVuVkk0anVwMldmQw0KIEFaajY4UWhRR1g3YTV3ZUZkRVBiQlVwT1BjMFNjd1VySm43d3dIZDg4UkJBRlhYM00xdFVhZGw5OTZNN1ZhNU1kTGNzdHo2d00NCiBhelJvQzJOcmNwQmxJSXVGb2hKcTZFaWdoT1hObWtac1dabmp6ajd5WnFPS1BJbW5saUxSaXltWXN4VEdodFZTbkowamFQZEx0DQogRHFiVlJneUhyRHowR0ZONzVsRlJnSE9DWW51REhFZlJpMWw3NUdsTWxyTis1aXpuVGkrVFpqbjkzcEFBQ0tSRDJZSkdwSm1xQg0KIHV4dktIWlhKYzdBUmlmbTVQYVFyWDdLd0JyTzlUcThZV3ErTEw0anQ5VlM1SmtmWEpQZWhGTlNvcVVzTTkwM25VUnAxd3RSbm8NCiBwMy9yYVdFYjBmTVNOdml1NFluQUJxc2xuNzZFWjdTSnc2em00T09UTlFmUDNyWCtGYmYvY1pLb0gyVTJudERjSURseFBwZ0FQDQogNzkvSFdONzhab2VEWjU0N1JxRlg5cFVyMUpudjI3R1krMjJaNU82WldDM0VDbEhNY25LbXpQa2haRzZZODhzUVRWS0tJenRvcQ0KIGNaWlRGNUFrR1ZmV3Evekl4UWRSVVVoUkZDanJDS2NhNUdrR1FsSnQxcEdWQ21FOVFoWUZ3Y1FNV2JmTlpEVE5vbTJ6dWJiTzANCiBya3RjSlpLcUttRUdtRU5lVjRRNlhKWVRFcVNOR2V0bDdBeUtCaWlDRFp6Y3Z5MUFwZUtnTnVuWjdsLzBFZEpoUkNTd2hwc1hoDQogQUZpcWtvS0llcS9MbmxyREE0NFNlK0haSituQ0lsUktGR1MwbVNXMzhPb0p4dE11VkNsRFkwZ1Zib3pCaUNRRk9QSlBWNmxULw0KICs1UTl4NXQ1L3BDSWRJczlSNUlRMnB4cFdTYk9DZC96SEgrZDNmdWUzdU9PT08zbkxHelhQSEgyT2JuL0F3cTVkUFBmVVk5eDYNCiBRWk8rVmFScFNpLzNGMEd0RDFLa01aemJPRU8ydFVobDM5VzRaSXVMRDE2Q1JCRldLcng2Y2dKandBd1NpQk9DWnAxZ1pvN1Q5DQogejdJd3V3VVJUOG14REhZM2tKWEdxUkpRbGl2YytyWlV3d2FjeXd1YmhDbk9WRVFNaGoybWFoSGpIcFFXa3VTcktDYkdycURqTw0KIDNVc1pVNWhoczVDa2NDVklUZ3U5MXRwcm90TG84aVhoQUdJUjBVRGlFVkRzbzdLUHpvaVNtYk1YbmhaMkt0T08rMEo2UHhUYmYNCiBUbVBwM1l6VWVmZ1FDOWJOdmYrMUhEeDdZdytHTEx1RW5QL0FSbHI1N0YwY2VlNExKcVNiTlNORloyMmIvd2pSWFR1VFVML3NlDQogUHZKckgrRXpuL2tNamNZa1ZzSHNydDJjT1htU3pjVXoxQldzeHpuOTFMSTJ6QW1rb2hQbjlOT0NuNzUyRDlVbnY4eWV1WkFnTQ0KIEtqNkhML3dheC9paHc5Wi91RHozK2FlN3BEM1hucVFJQXBRemxHWm4rYmNrV2VvU2syVzVsU2JWV1NqenZGblRqQTdOMG5hN3ANCiBCbkdadmRIbzJsaEVleUhwdmRtRzZTb2FVZ1RnMEZqbG9sWUpqbURIUERXaitsYndSSHQzUHNkb0UwaGd4QklhRHF2Sk41UmFQDQogSjFWR0RmZlVHenhjWktPV2RYR1E1OStTVHlycHlRYXhFYUQ4dFBVd0xsQkpVUTMrRFMxS1VOMmM1eW10cmRyU0FWdVY5RlZkZQ0KIDgySis5TlczWUoxZ3VIRVdwVU9raEdJd29EazV3YjVMRHRIdDlBaVY1c2J2ZnBXTGhTR1E4S0dQL0NyR3dNVVhIV2I1N0NteTMNCiBETFZpSWhqUTF3WUtsclJUbktVTlJpbCtQT2phM3o5MURZZnpBSU9WdjZaU3FTWm1HcHcvTXdHMDRIZ2x3NWZBTUpoMG94d29vDQogSExMRmxtbU44N3g4clpUVXlXNDlLTVFaNnp0YktCVUFwZHIzQm9kcEovUFhhTzd6K3duOTlZZTQ3NVJrUXJoOGxxd0VLazJSNg0KIGtyUGN6c3NMU3l4eGZmYjdGRlNwRUFIRXBsQW9IZ1ZJWVp6aytIRkJrYlg1bzN3VThnZVJzT1NFdXBDQ3ovaEJlSUVzSWtRS3INCiBIWUVRWk9VSm9wRUszcG1XS0krcWx0UGJvN2FxY1k2ME1JaXRSLzdlYWVuSWVsdTB6NTJnT3JPYngrNzVEaTRlY1BMTUtwT1RUDQogVFphTWUvY2V5WFZKQ1haYkRQWTZyQzVaemV2K09yWFVWS1JwSG1wL25ZYXVySXNQa3I1UzZDa2xFU0JZTFpaNWREc0ZOdHJHLw0KIHp1RzY1RTZKRE1TSzQ5bGxKcFZDalNnc2J1T1U0OWNaUmFvKzdISllNQUhRWDBrNXpGNVhXMDFreE8xWmpidDRjNHpubjR5SEcNCiArczlWbWR5WGtIWGZleG9jZnVvY2tDRmp1OUZuckYyQXRqVUl3WC9acUIyNThqUWlwa05SeEZNQzBEQ2lzWWVnTXMxS2prWnlvDQogMTNqZUZOUXJta1lvd0ZxVWtoaG5FTmFSR2orU254YU9yYzRBclNYMVNraE5DYmFHT1ZsdXdCUTRJU2pLTyt0MmhoVWMwc1o5Qg0KIG92SFNGdHJCTlVtV3lzckZQR0FPRFAwRThQeHM1dTg4TUlxN3V3S25lVk50bHR0Zm10NWcvZDk0enNFT2dEODdZS1g3SjhsakgNCiBRSmR3S3BGTTc1dHVSTUxlQTNmK3gyTmhlUGMvU2JueWR1YmZITVZzeXdNMlNpVVdWamM1c0JxY2ZHU3NUYTZiUFVHbFhxelhwDQogNSs2RkZSUldXdGxwb0NVbVJVYVFGdzgwV2E0dExYSG5qdGJ4aWZvS3pTY0xILytrYnNCUmpUclNaMjhxNU5IVmNta3Rtck0rNg0KIG9ZUFJPVXhianJ4VXlzWlQxeFlNcmI5b3FhbzBqVERrcmJVcEtoSjBPV3FpdFM3dmp4RGtyanlZNFhhT3BPTDhsUTV4WWN1Q1cNCiAxNHE0bmFLOFk1aEo1QmJKNS9oK0dOUDBOblk0TlRSSXp6M3hPTXNyYlpaMzJpVDVUbFpsdkh1RC93VXFjazVkbTZGVDYrMCtFDQogS254ZU9tSUUwTGhuR09zSmFsclM2VlVGT3RoRXcyYTB4VVE1eXgvRCt2ZVJHZitlQ1A4WjVmZkErYlgvNGs1RU8rZmYvWGFUMw0KIDJqNXdjU0o0NXRvZ01RK1NQM0l3TEFvd3BTSktjK2tTVHRDalFvU2FzS0lRb09MSGRKWXhDZGs4MGlIUkFJQlVIOXl5dzl2QmoNCiBuT3NPMlRzM3paNXFqZDFLb29RakxwbEhncU9INzJRWkhEVWgwR1V2dDI0dE9ZNEtFRHJRVWhJSVFiY29tTkNhVThNKy8zUHZZDQogWlQxSjJFbUtvcXBlc1QrNlRwWFh6REZ5eTZjWmI0Um9CSGVLeXJsbDJWbklNRTVrT1ZSdnBFNkM1VkFTNFhlV2w2aTNxeFNPTQ0KIEh5OGliZ2FEWXFiR3gxVVVJd1RBejFaSWsvNlN4eHlUQm5qeFZNaHJxOGtzc1NSb3E4Z0RUT0VFQzFFaEFuR1ZvSVB2R2oxM1ANCiBSeFllSThqYVAvdFgvcG9qN3hBODl6RlV2ZndXTjJWbmUrd2UveHljLzlGR215eU91VzZRRTdSNHpzNVArUmkxbnFUUWluSk1VDQogYVlGV0piVXpHYzFxZ0ZFUUNManNrdjFrNjIxZTJPZ2dOY1RXb1lWQ0M0ZkNENWxWeXRaMkJVRldBa0hkK2VtNjNEa0tJYWdJUw0KIEp3Z3hGSFZtbWNIWGRvV3p2WGJ2Ry9YWHI0MTU5Zy9FekZSMFZSRHhkNzVhUUxodU9mWkpkWjZPVW9vQWkyb2FZWEZFVXRabnINCiBIelp4aEdIVEZmQTd4Rm8zZnQyOGZwRjA2eWNueVJLRlJZYTBuemxFaHJ0Z3RMa2VmYy82MUhPWGhna2tmUG51TE1ac3FsRGk0DQogSEVxRTRWYSt5MGt1d2hjZi93dmlERmdzVE5hb0svdGMvM00yL1BiOU5xQVI5Ni9qdnI3K1NYYzg5eWRITk5sZC83L2Z4OHgvLw0KIEgxZ1V6MzdoanhIdEROS01JSndrSC9SSThvTEp5VW1jZEhSN1F3YUZZVFBKMkQvZDlBZjZpb0orVVpEbU9RMEJQM3JqRlRUbjUNCiA3anZvYWY0MDVQbjZGcExVMGd5S1pnU2ttN3BMV2puTDFzSkpLVE9VdUNiS2dOckVjSlR6dWZ5aExvUTdBcENkdXVBUjdjM2VGDQogbGpONmNuQ3BaYk9kVnF3TUIybUtwWDJlaDdpeUtJTk0xNmxZbDY1THRtV1FjS2dYUGxnSmIwVXlBT0IxWmdwRU0vZmVSbzZmbw0KIFpBcVdJYzRPVW1qaVBpVk0vclB2b3FTMGF0WUQ2cGJPME54ZUo4SXJ3RVd0NFhXSDVGK0hRMmpmSWt6VERXa3QvTU9UL0hOdmsNCiBqZDk3QTUvNzJxOWplK3ZJMmYyOC85MGY0T2pmM01PYnZ1OGFPaXVMTkpaUEUrUmRMcnZsKzFqOGw2ZFJ0U3FEMXBEZU1LRVNSDQogY1REQVJiQnVkVVd6U2lnbFNSTXR3eVRleFpvZFFiTXpFNnhNRG5CdnYyN1dWcGE0NVAzSCtHUlFVSWlITk5Ta1FKN2hLSmpDeQ0KIGFrUkR0QlVuYjYrbGpLMjVJSXJML0JxZ1pzT2NzRk1tUkNLeVFLSlFRVnA1a2RXRDczMkNxYnlsRVlSNVpicEJRMHF4R1ZTb1UNCiBjUVJCVXlLeWlNRG1xdkR2VTMxbkhlQ0o2ZEs1WkNvbjRrNSs1M1RVcmlqeExmY1BBT3VJa1k2c3pZSG05dzludEFRY21GTHVuDQogNmdSaGhjbXE1Z3RmT1ViZ05QZlYvS1YzYVJsMFp5d1dRVjRZM3ZYcXE3bmpwaXVRTHFmWjJlRFF5MTlCT0QyTGlDSm1ydjVlVA0KIEpaaXNwanRaeC9rK0QvK0hhdWJIVzd1VCtMU25MQmFKUm5HaElIRUZKWmhtbkgzeVZVNnBtQmZGSEQ1VklPWnlRbk90RHBVS3gNCiBIMUtPU2hzNnM4M09yUnNvWmNDajUrK3czODlyMVBranBMdXpCbzZabEw0U1NaOEQyUGJlRjNRMU1xT2hnQ0o1aFFrcnl3VEljDQogaFZhSEpiY0hBR3FhQ2tOdjJIT1M1elRYK0pPK1E1V1o4Nm5ONm9vSVFrbDZjK1pIS2N2Nm5LQXpDT1l3MVNBdHBlWW1WdnpUUQ0KIFQ5bHBhM0l3Z25xdFdzS0lvOU1kWW8xRkNjbDJOK2JTbVNraXBaaXZSK2hRODVZZnVBd0dpdm1Iei9ENVhoK3JGSUZXaUREd3kNCiBqUEx1V1JTOGNURFQ3RFpHZkw0aVhWK2JwaXdmLzkrc2p6bEtsa0ZHek43MHcrekVDcSsvVmQveWJuMmtGZW9DWExyYUxjN05DDQogcFYwcVRBU1grdHNRZ1UwOG9YMU1YT2tFcXRnUW9DdW5IT2swdHJQTmtkTW5TT1NBbys5dXJyYWN4T002c0ZwekxqSjdTZHd4Kw0KIGVkUVRBSm82S0V6U0ZaTU1WMUlXa0tpV3BkVlNVdjgxcXphWWNpQ0oycVFyWFRVeXoxV2tocmVGbkZnN3lpY1dUSlpXeTQ3RjkNCiBVK1NnRkdFWWVGTlBTSnd6S09mM3dZai9qT3FBd0tJYjFZaDZOU1RKY3B4ekRQckRNWSszd0NWelZacWhKSW9pWkRWRTFpZW9ODQogMmQ0OTJmK2pXWTFZcUUyUlJocFhqaXpSUlNGS0FFSHB1cHNEeTJ2ZU9VdHZQSWQ3NkZ6N0JFbXIzZ0ZhbVl2Yjd6bUt0NjYxTw0KIEZWUC9sMmp2LzViN0w0NUpPMEJnbVQ5U3FEZG81TGMycTFDS2tsSmpQa2c1eWxZWmYxWWNMRlUwMlNKT1B3L25scVd0UEpGVVUNCiAyNUxGZVFpRUVzMXJ6NGJlOGhrcXR6dnJUeDFqTWNnb0hUYVVZV2orWk42RVV4L09FYWFtb0lsbXpCWHQwd01BYU1tR1pVQ0hMDQogZVVKTmlQL2IxSm5IV25yZTlmM3pMTzk2dHJ2TzVobDdWcStKSFNja3RnT1lrQkJDMU5BV1VnZ1NxTFFWTFVXaXBXclZva0tiVw0KIHJSaWFlbENRZXdSU3lNUUlUUnBnSkNGaERpYlNXd25qcGZFdTJlL2MrK2R1ZWVlN2QyZXJYODhaOGI1ZDZTUlpzNDU3L3M4disNCiAvdisvMThPU3hUZWpMamxYckc1ZDBGQjNUS3NVRWZNOTYvY2JzUmNwa0RreElwRkdXZU1ScjA2TnFPYWROaE84czN6Vit2MmxQDQogd0pEcEY5M3BGM09wb1RkdTJ5L0ZBWUozald0VnlhcEN4T3V5Ulp3bUxmSTAvZTNxYkMxZWVqUnA5Q1BSMFFsaUd1YlgwNU03eQ0KIFg5N3pQYmhtRHptNXdsTi85TDg0OS9TelBQZ2pCcWtUL3VUL3ZRODV1Z2toUEk5OTZFOFoxdzNPeFF5Vk1ZWk1xNmpKVzAvVFcNCiBqYUdCUytQWnlSUzhzcDB6dEVpUjdwQUtCUmJzemxWWXppYUtxYkc4NisvNncya2FjN2s0aGEvOXZnM1VBSDZVbEdIZUMwOGtHDQogck9kb1oxb2RCQ3NmQ1dJeXBseDNiMGxXSk5wVHpXVmh5WG1pTnB4am5UY3E2YWNFQnBTaUZaU3hMYXpqRDFnWjd6ek9WeTFnbA0KIGlTZjM5cHYyeGVCWEljV00zY0NQZkZraTBpdkR1Y04wbUxRV29GSlVLUXUxQUtPNVlTVGx5WUlUWXVJbjMvdVZYT2JyWmttaEYNCiAwOFhKVnZwQUp3ZGNQbitPb3V6aENVd2N2T2RYUDRSTVVtNDlNc1Rhd0d3eTViZEdBNnl6UFBBOTM4TzFGLytFekxXY3UzQUZHDQogNko2T041dnNVN2hUWXNQZ3RwWUJtWEdaRkt4dFdnNFg3Y2NTaE1POVRLU1ZHSHdaRXB6MmRlOC9kUlJUaHcvU0RJWTBWeTV4aw0KIGNmK1JxVjlSeFVjR3BZOERmakJRT3BhYjNIQms5UFNCcnY2U25ObnV0WTB3a2pxZmxzcytDMU9rTkl5VmZxT2ZjV2Zad1BtT0ENCiBJU25DdTYxalZtaU9GNW1jTzM4N1B2UHg4akNjdC9aTlNTbVNRSkdWQlBoZ3dhN2Zvckx4aFVid1JlaEdCWEFuS0ZHU1M5NUVxDQogeGZyb2VSUUJsSlpJcFRoeThoUS85ZkZYK01uM2Y1NjZOZXpYRFpVeE5OYmduY2Q2eC83K0hzUDFUWVJPb2tOTUtkSWlROWlPbw0KIFk4VDM2eHovSU5mL1JRaUtUbjM2Ti95N05lZjU3a1hYcjZCUWZaTFQ3b3hMVnBxT3UrNE5GK1FaNXBXS3JhdG9SQVNTeUFQa0oNCiBVbDA3MTljcTJRUG5EMHdJaGt0QUttNDROZi9DcTdUY2VCSk9VOXQ1N2dPOCtjWUQxSkdhVUpXMTNIaWxSVXdUTVNnb20xck1tDQogRU5hVjVwS2w0YzlxamxvR2VrcnkrNkxGWVlqcDN2ZU5TMTNMZU5EeFJMM2gyVm5GeDl3cEt5bGN6WVVxUWFFbWlGVW1hNGJ3ag0KIFRkSTRraTF6WVRkU05DR1NGOWNMaFhaZGkweExrcXhIcmdUTmZNYmpXM1ArOG9VNTR5OWZqb3ZrcFZXZ1RGTU9yWTNvbW83bnoNCiBtNnpDSUhSK2lqdVhaV2kxeXRvSFZ6ZDNrSWdlUHppSGtFSytpSFFBdi8rRHovTGIvMkxkekRzWlV6bkZWNHA2c2JTeXhQd2xpDQogb2ZJanJMdGNad2NqU2dxeTJMcm1IYWVhU1M5QUVoTmZYK2xQN3FHdU1yTzd6dGpsdEloeXMwNHpuUFAvY0tGK3FXMVVUeHBsNQ0KIEpvaVdEOVJVMGdzbzVNcWx3M3BOTHdZNjNIRllwV3NKalRjMkRSY0dUWGNNcEVZbGZjKy94RXJJUXVMdm9NN2NXRVR5cGpFYmoNCiBoVkpJdGJUeklKYnhwZmhGT0ZQaGNhUTU5RnhDTlcxdkxHT3VRL3lzQzVRYTlFOTk4QkZrQ05SVlI5TjA5TXNFbFpaTFRmdDY0DQogc01qUkNDVkV0Y1owa1F4SEsweW0wNW81dnNJcVZnZERRbkIwZGJ6K0hlV2VrdVJKNFRHOExrMzNzc2wyWUlNNkRMSHoyWXNXaw0KIGVpWUh0L3pzNnM1WXZUT1k5ZG12SzdOeDhoMVJFay91SzRRanBERnlTREpBTUNUbXNrSHRNNU5nOXVNdHU1eXBWSnpaUGpLY0kNCiA3T3E4NWNXaUYxYlVoaWRRNElkbnJHbnBDa2luSlJkT3hxVkl5SkptRSs0cUNLOVp3U21uR0lTQ3NZVjFwZWxLd2F3Mlh1b1pTDQogU1BvcUJyVDZXY0o0NmY5WFNnQ2VvNGMzK1phVHA3ajA4c3Vzcm9IUmx2UG5ERTNkc21SNjNKQXA0cm90a011QTdoWk5GSXVjSQ0KIHhNQzAzaXNOd2lwYnJSQUNLbXdUaktlVlppdTVmTGVsTVZzZ1RFT0tUU0RNb2xjNXM0UXZJc05Fa3RuV0YxMURDVzRlazVXU2wNCiBxdjZKVUY1Y29LK3ZLRU5ORTB2dVZxQjFlU05RNk9KSC9nQTdmUjhzNUdzbFYzNUhsS2FEc09EWHFNMjQ2aGNWeVpWVXlVNHVODQogZmVocGpMSTBRWEp5M2pGVEsyMDhjcE9zOC9jMTE5bmIzME1HU0lDa0ZmTDJyT2FKVFNoSHRobnN1U2dpclN2RkMyM0lxTDJpcw0KIDRZcnJPQ3d5Vm1UQ3Brb2lORmFFSlU1SGN2dDltL3g0dDBKdDRaWDlsbS81MXZ0NHcrdGZ6Nlh0Qzd5eTh5VGo2WlR6NS9hV1MNCiBWMko0OVZpQ0loTzgwd3JwR2dzVkIxdVliRzFJVmhQMDVoNGdpOTNuZkVFOFRqdnFab1c3eHhsbXNiMHZKSm9QTTUyN081UDJGDQogZ1pJSVFnVFNMWW95aFNHcWw0MnpNdnNOSkNOWjBSOEdRYWJqMjJUcFlvK21YR2FGQndkRFduc283SllzSGYrZG4zc3QxWmt1RA0KIFpiZ3hTS0Rwck9iZ3lRQ1FhNlQxS1NuYWFqclVzSlRHV3dnY1NheGdWT1N2ckkvYXVYT1BDMlF2OHZkdFBjSE9TOEx4cFdSZVMNCiBQRUFoRkE5WFU2NTZ6emFXdlFDYlNySGJOUlJJYmtrS2hqS0tkamJZSllJbW9FVEVOUnpaS0RpelVYQm1jMENwQTJjdnY4TGUxDQogbG5Pbm51SzhiVXhzOG1Dc2xmUTYyZGtSZkpOR21qMG5LWXFoaEpWTHRWRDNrVHlxL2RMUDJPU1JIeU5kVmhuUVFqeVZMTTVHdA0KIERMVTVxMnhoakg1dnJxY3UwV0orZzdianZKOXU0ZWJkTkc1NWR6cEltOGNkRCsyenZPY0hVZ0NNR1NaUWx0WGRGMmxzSHFDcU8NCiAxZFo1YkpPeGN2VVlZcnZLNVAva2dUNjF2Y0g4Ym5YaTlSSFBYb1EyRTdkZ1k5ZkhPOHR6MmhQVThwZC9MMlpyT1NLVWtUUkx1DQogUExwTzBpK1pqdmM1ZnZzWnV0bUNENS9mb2hPd0poVUgwb3dYdTVieklYQjdtakN4anRZNStrTFNYMUpPWkFqVTNsTXZ0Mkc5Sg0KIEkydllRRWJLd08rN0R4UFg2bTRXQW1xcEVmVnREejJ6UE0wd2JDb082NXM3Yk0zcmpIVzQ5cVlkUjRXQ1N1bGlrNkxBQXNEMmcNCiBhUER1SkcxY2Yxa3hxaVFmVTY2VnlyZUcrdDJoYnZBc1pEbnVYc3p4ZDQ3K2s2eTFOZmZ6SEtyRXJRR3NkTlJRUTRpWG5EL1p2DQogcnRNNHorUHdGcG04K1FyR1pvTk9VWThkR1dKMGpLOC8zSFY3aFk5THgrRk12WTdPRU45eDdENzBuSDhQc3oxaERzak9lY21xag0KIHozUXlKOHN5YmlrekRxNlB1THczWWVZQ2hSQThlSFNkckNoUWFjS2hPMjVqLzhJV3YvbkVzMVFFU3FIWVNGTXVHc01Ydk9HRWwNCiBBeFV3cHBNb3JrcU9JeVBCSzlNS1l4M2RNWVJwTWVHRHVNZGd5VGx5ejBCdGFXeEFVeWdLQk9rMUl6V1Z0bFlXZWRhUFdNeXZrDQogUldsbmhiMFJDMXNsc1BEN2p0VUovSFh0cmovSDdEcFZtSDdqeFk0UkUrTGhVeUdUOTBqMXdPRmhHdDFYYVdhZDFTTnpYVHlsRA0KIFZMZWN1WHFicExDSEV3Y0w1Z0RGeGJaY0x3UlZqMlhhQlQ3M3VOVWhqOGJPYVZHbnl6NXhsTEQzdXU4L1FHVXMxRzlNN2N4L0QNCiB4UTcvNkozM2Ntb2o1NVdyaHNYNTUzbkxRei9NNUtkL0R6K3RPRkNtYUJSS2Fzb3NZN1hNcVZyRFZ0UFNsNElUYTBOVzE0YjBEDQogbXd3MjczRy92WXIvTWJqMzZBbklFV3dvUlZkZ0MrYWh1L1NLY2Z6a25ud3VPRHBiTWNrT0RvWGNFUlBrMFNnQ2FRb2NnS0ZVcQ0KIHhtbW9XWnN6dTJYSmxieWt5VHBCcmpJazNtcHB1UDR4VUVweWl6a3BhR3pnUzhjMnowRXc2dERCamtremd6cUlEVWlTS0kyTnYNCiBpRUZpaElnOG5SSTFETENjNDd6MjJzelN0WmJpeXpwR0RtMVJOUzU2bmJHNXVzTGErUVZua2NSbnRsb2ZWOGxsS2dtZDEwQ2NaDQogNUxUekJRbVN5OWRtL1BQZmVaam5MbzFSTjkvRjF4NytCTXEyc1BVU0d5c1p0N0tOdS9JU1RrcSs3emQvaHMzYkRqQXFNM3lJVg0KIFNsN2t4bHJxd09DTXpSTng5UUY3ank4UnYva3NYaTl2YnJISHoveExNNEgra0d3cWlRM0ZUMithbHArcUxmR2JYa2Y3ejE2Q2QNCiBmSVpjS0dUam1ZNUJ6TlNvNm1KVWVUbE0xRXNhYWpBNjdVQW4xeXlBUEhlbXowTkdXcTJDZ1ZPWTd4Wk1IZXBDS2tQUTRlUGNsDQogZ3VNcmU5ZzdWb2lFczdleG5keGQ4NDhKVkdodllIT1lNK2dYcXdJSDFoNHp6NUdWQmxtY1VaVW1SWlFpcGFZM0JMa20yV2lsVQ0KIG9sZ3NPdTdZTlFSSkFBQVUxRWxFUVZTKzV4NE9IanpFK3NZYVcxczdXTk5SVlhQOEVvVXZmTFRvQlJGSDg3OWY5RmtmOVpudlgNCiBNUDRnTEdPOVNManE2c2xIM3ZxTWtjM1MrcmRYVWFEbkxCNmd2RFNFK3hjcS9pdSsyL250dGZkUzFvazNIei9YVnk4Y0pGaWJtDQogaTdsdG9GYkd2WW5pNHdTbkx2Z1NGblhuc2JvdGRuL09JNVB2VGt5eXk2dUlzZEpKcTMzbjZLdjdsMGhYVWhPRm1Vb0tOZkxSRQ0KIFJ0MWw1UiswdGRyblZhb09qd1dNSlNDTHAvR2laOGNKbXljeHJaa2JRT2xqdnBRU2RzVEFCcVJYOVFaKzB0OExaNTUrbHJqcTgNCiBkNVI1OU50T3FvN0wreTJkOWFScGdnMENYZlFIbUFCWmx0SXZlMUhaVTVyRmZNb3N1RzhLSlFlY2NhUks4UFd2UGNxOTk3Nk9WDQogMTU4a1g2L3hEdUw4d25lbWRqQ0pBV05jUkZZNUFOcldRNUNZSVdnY1JGemdJU0h2T0xmcksveUhYZmR3Z2N1YnRPUlU3ejhHQQ0KIGRYVnlsN2ZZNmRPb0UxRFZTU2JqSGxyaDk1Ry9YV2dyM2YrQWlGZ09lM0p5am5PVFVvdWZjTmQrS2tvajEvaVU4KzlRTDdYUVANCiBBaWhUODBKdnU0aU5QdjhSYmp4MUQxdzFqNDhBN1dtZVh3UlFWVXk0Qkd1OW94WFhOSGtaUzBWZXdrbWI4cVlUdWxRbFN5MmpjDQogMG9xS2pNMkRHeHcrbXBGcFNYL1FSNm1hK3FZRG5MMTRHU0VTOEFGWlFOT0E4U0NkSjNVV2J6enF3T2JHUTZhejlNdVNYcTlFTA0KIFEvYnB1MW9xaVptZlpjbnM5Q0N6amptVlV1em1OTWFSMVUzQkJScFZtQzZHbVBpTy9XWUZFeGxwT3YreE5IRDZCRFkyNTlTT2MNCiB1QlFVNXdNS3RyM3Awb1B2TFl5N3p1Uko4aks1b2kxN1Fta0VwWVRQWTVzRGtpR1F6QVJ3TnQvK2hCK20rNW0ydWZmNFlqd3g2DQogOUl1WDJlMjRqOUFlWXZYMCs5dGhUUEwwL1I0YTQ4UGk3ZDU1a2ZXT05SMmNWSjFETW5lY05wNDh5M1ovaWxNWVRZN1NGRlBSMA0KIFFxRVVpa0FxQWtNZDA0NUtLYklpNTVQem1ubG5xYnFJV2xqVWxublQ0WkYwTG02OG5IY3M1aFZYOThiczdjMW91MWpIZFQyeUINCiBIRXJWcmNPWXh4YVNva1BGdXNzcG11UkttWmhiZkJMcVRWcTNWSktUQmVaUGxKSVZnOGM0Y0xUejBROVJIb200ekd4cFNpT3diDQogWHdyTG1BQ0k2MHpHa21Vd2llSTJzanlrU3lYODFJRThuVUdONlNGV3gvN2lMMjNVTmNpTXlGK2FMQnpHcXFSWVU1ZjVaeWJaTg0KIHM3UkNtbXFEVGhPUC83dDFzLys3SHVYbnpGSWtVekhmMitQU2p6L0QwZUlZa1VJbkFVRW5PdlBZTWYvNlp4L2lwSDN0UExOdFoNCiBORFNUS2FlUEgrYjNQdjVJeEcycWhMbHRHWnVhaHVzZE5ZSkZpRGJFQS8yVVg1bk91UjY4Q0RwZ3JZbERsaEZNejEyK2NYUFVTDQogNGhoQ0lHdWU1V0hSMWgyYWk3VE1qZHdQb04rK1pEcFhNd0JhNDBTMTd0WkVsclRZWjNET0JjRnBEUmhPRmpsM252dlpudjNLcQ0KIGRPMzhvRDMvcnRKQnArNkFlK243UG5MeEtjSmM4MFpobjYrTWhidm9PVkxHRXhtMUk3aDdjZ2ZhQTFsaUxQbVp1T3lieG1KVWsNCiBZWGUxb2pnMFJpVVQ0U0VUWnViUkZtVWl3TlRwSlNIb2piTnVSOW5vTXZ2Tit5amZjeXVPLytVRWVmZmtDWDluZFJ3Ym9SQUNwDQogK1E4LzhIWm1rem12ZWNmYmNIV0ZuODJRWFlkdkRVckE4eTlkSUpNeFdPMkZRS2dFamFSUUNWb3Foa3B6UEU5NDBjSFpKSUlJMg0KIHk3dW9HT2RsbisxVnN2SER6M2lLS01UcnQ4cmtNdndlYlJNWFUvU2NBTnJJT3VtcFdscW1yWmhNcDJ3UDUweG1jNlp6aGVSaDcNCiBCVVNJVUE3d3hGcitET3UrNW10ajltNitJNUh2bnNwOW5ldXN5N3Z2Y2RETXVNa3dkN21NNnlMZ01wTUdzYTJ0YlFkcGFxN1NoDQogU2hVOWtQT3k4cDU4WHJCWUZpTURscS90Yy9mUUw0RDFkWjhqS2pNNEZubi9wQXBmUFhXWjI2VHp6Q3kraGhjV21KY3JWZUc5NA0KIC9hLzlTNllyQ2lra2hqZzQ5ZE1FbGFkOCtZbXZJNE5GWnduR2VteWE0TEtNeGU0ZTMvdXRkL09PMjQ5eGN4SHphSUxBaGs1WVYNCiA1STFDUzJHSjZ1S3YwYWdFNzJrUVM2djZTSGdYUVFPeGdLS2dFNDA2cm9xTERYOTRaQ1YwZkFHcmprMnRFclNMQ0ZObHVpRFJPDQogdUhuQWZ2SEsyeGRNWkVOckxwTU5iU3RkSEVvWlhBR2NQeFk1djg1Y2MrU1pvcUJ2MCtuZWxJcE9EVEgvOTRyRGpaSFdOTmJHUQ0KIHRoZVFXTFRsYTltaXJpbW5YY3RQYWdFdlhwcFNwWXVFYzFqZ3k3Nm1Yc3U2Uk5HZDczakM4YVlTMVVVRnBPMGRkTmV4ZHVVeVcNCiBDSHpUUUxPSVY5d3lSMHJGdmU5OGtMZjlrM2Z4d3FOUFV1KzEvT3k3MzhIWnA1N2xnWi84cDVpdUpzem1vRFhLZTF4bjBMME1oDQogYVJNRTE1ejVqZ1AzSEdDVmV0NGVueVZyYTZoSmxDN1FMY3k1SnozRkZrT0FwcW1pV2ZpOWRhbXBWU2pwS1EvR0pCbUtVckhZbw0KIGxCdnlTSUNHbHRXNE9TbWl4TFNMU0syOE5Fb1lWU2lCQlptSWxlL2c2Q3dBZU5sTkVCckpidlBwa2tWUE9LRTRjM21jd1dqTWMNCiBUakxIVWJjdEtieGtwU2xOTVp6RXU0b3JmZk91dGhOMGRyTFVNaXBJZ0ZMMDhSUVFvcGFERzB4QkJmc0VMdG1jTCtvMm11UFV3DQogMlRCalBtc3dYY1ZzYm1nU3lVc3ZYZVQwU1lkcGFxeXQ4ZDJjWXZPbXBXUXUrWWxmKzJsODIrTCs5SE04L1BJbFRqMzRlb1libQ0KIHdpdGVlTERuMkQ5YzErZ0xGUE16Z3pmZEZ6ck9zeTFHWC8xOUhOY2FtcXFLTzdqRWR5N01lUy9MdXJsc2tvUUM0T3VlNjZYR3QNCiBueWdxSVNSWklWUzFTZW9Hc2JwTmFrU3FOMXcvVVdFcWswV1piR0FFZ0lxTFRJSDNMT291UXlZT05qR2pENFNQeHpYWWRReTIyDQogUGxPenVUWmhWZFV3MjFoMVpWbkRveUUxSW5RTlF0L0hKY2Q3VFIvS1BpNEx0cXNFVEtKVmttR2ltODVyVjRRQXZBcjAwQnVHbQ0KIGJZT1dpcFZlaWVoYXpqNnp4ZUQwSmxySFY2Qno4VkxnZ2NsNFJqQk41RTFJQ2FiRGRoMHlrUVRUSW9kcmlMdHU1dDRmZkN2QkwNCiBkQlppdEFabTNmZHcvQ3QzMGI2eGp2NDVWLzVkZDYwY1JCdE91YnpscDVXN0hjV0VXQlZLNDZVR1gvVXRGUkxPSzFPY2pTQ3BtDQogMldzSTdyRHM5NCtLWkp5c3I2R2xsUlJLYW9NL1RMQXEwMVhkdFIxMVg4Z1dZNWFab3M5d01TVldiRlEwRVFBYWpMbElkWWNqMA0KIGxBck5zdE5CQ1JJZ1Q4TVkzdkpGcjE2NVNOeTBDejJSL24wQ2dyaXZhenRDMmxnQzB6dk5FdmVDdFpjbWk2emk0TXFUWHo1SEcNCiBZcjFqMGtYY3IxWjYrWjZFdW0yWk80OU1jM3BiYzhyYjFtNlVTQWdsNDMrbTdkaWJMT2psQ2UxMFFUMGRvM3lMVkRLaWlFTkFPDQogSVBVR3AwbHREc1hFU3BiWnIwOFRDN3o1bmU4aWV5dVF6ejVtV2RRYmN1bHlZS3BhWmo0NkJsYStNQ1hrbVNwWUVxS0xFZElRYg0KIFZZdk5vNHV4U1hCUUtsVTFiVzFrbVNIS1VsMW5yeUlpTk5FNHd4VkxNS0lTVjVrYU8xUmlwRklqVXF5L09IcEJLa1dxT1VXcUwNCiBEbGxRL0lhSmZTQWgwb3ZpNVgveGxScU0xN3JqN0huN3NILzRvSC8zb1gxQlZEU3NyQTlKRVlVMUxsaVVnQkxlZVBzMzkzL0VnDQogVDF5OHdBZjN4dno1ZE1xUGJxd3ptOHhKdEtSWnBoRlhpNHlGTVFnZkdIZlJYNVFxVGVVZHlsbktLeDNpeEFvaGVQSnNxZENHZw0KIEFpQjJhekNlb2VwRzJiVEdhYXVvRzFJcE1QVWMzQUdONzBHTXFIWmZwbHVkaFdaYU54a2kvbkZsNWh0WDZZNFhmTFF4eDdqdGkNCiBTakNZR3hzK1NKNXF1SGozQzFyaEJCZ0lRMHo1RkEzVFRSNzNQakcxanErNG1tMXgrZ2svamhkN1piUGdHS3BsbXdtQzhRVXFHDQogWFNyTUlzYjlaRldYK0VGeG4zTWVUUldsTm9sS2NqZVpjcFJTSjFqejZwYS93a1QvN0FKOTkrRFBzVDJmODkxLzRUL3poSC93Zg0KIGlsN0JkTGJBT3NBN2lpeGhQcjdLMTU5N2dWLzhoVi9pNUtuVDNITnlnN3ZHWTZhTGlxRldUTm80ZSt4M3NZMUNhWVVDZ25HTXkNCiBwVEdPZ1pGUnEvSXlHY2Q5WUdTTWxjM1hNYWRjd2drczdxbGwybXNEMHl1N2JHM2U0MW12RStTS3BxbVJrcEZ0N2VETXkzQk9uDQogdzl3MDJ1c3RqZFptLzdHdnZYOWlrenhkZnFPZTI0eFF2RktFOTVjclRDZkRiSExxMzFTYnA4eGRiVk1oUDlLbHhmSUpCS2t1UQ0KIGwzb0h0V2pyVDB1djFDQUxxYXM0b2c2TFE2S3lnTEF1Q1gzNEJvN1cxaDVSUzlBY0RsSTV0ZG9tTTZ6WmpQY1kweTQyLzRuLy8NCiB5cy96K2IvK0ZMT200M2ZlOXo0Kys1RVBzTFUzUjJpMVJFZ0syczdnUStEdTR3ZVlta0RUZG56aW8zK0I2RnBldUxqTkNTODVNDQogT3JUR1l0V0d1c3MzNWd1T05qUDBWNnczczl4UWJBYkFydUxobG5UY1ZpbHFFVkh2WmJHUVNkRU1FQ3FKWjIxVkZWSDA5allkNA0KIHhpTnE4NWYzWUwwYmEwODRxMnJqRk53L2pDQmFvcmw1aGZ1OHJaNTgvenpITVh1TGl6ejZScVdSa1dYR3dxRHFGNDVOUVpLdXUNCiBwNTRzYjVLdEVSd1oyWGRWNGE5QnBpbHMyUUVFY1ZNdXlCOHM5aVBPZXN0L0RPMGRSRkpROWlkUUpLNnNiQkFUT1JyQ2Z6cktDDQogTkJGc2JCN0NkbDNFRkRqTC9tUktYYlUzYUxCMzMvMTZmdXpIL3hXRGZvLzN2dmU5N0YrOXlsZjNRT3VFeWY2TXRWR1B6dHM0ZA0KIEJqSG95L3VrT1VKMS9iMjJWL1VmT3J4cDdrcEszalhUVDJ1VFN2V1ZucE01eFhURGs2dXIzRCs2b1JSbmlCMWoxSUZWZ1djSHYNCiBXcFF1QWJ1Mk5tbHcyM0hCL1NLVXVaSy9Lc1IxTzN5Q0FSVXNVcnREV2t5dEEyTFRiQS9uVE9nWTAxUkxBNDY4bDZCWnNiYSt4DQogc2JYRmhlOHgrNDZqYmxqeE5LTXVVOHRoUjFBczd6RzJjNE4xeUtJM3U1dWpBa0VLUzlVYXNiR3d3Mnh1em1JMlhVbG5BK2tDQg0KIFFtb3dMaDdvVGtDL1A2U3RvYlZ6ZE5kaVcwdmJ0R1I1aXU2NmpwWGhHaHVibTZSSlF0dTF0RTJEMEpyOXlTUmVsNlFrTHdzZWYNCiBPdmJ1ZjNNR1M1ZnZFU2lKY1lGRHF3TjJOcmRqLzhBNTdFdThQSjNQOGp4ajMrR29zaTRlT0ZscEJKa1JjN2NlWGJyQnBVbkpKDQogVkdKNXFCRXJpcTRVQ1pNYkVPVVZVTUU4V2RteXU4TWw2dzEzWmNhbHFlbXkxNDVJOGY1d2QvK0Z1b0dvc1VEaGM4L1NLbDdlSQ0KIEdyak9PdVRIeENteGk4bjErK1JyV1dySXNaWHB1RnlVdUlyV2lhdHA0NlpDUzNtQkFKM0srK01oWEdKNCtpVEV0ZmhsSGNnR2MNCiBpSjA1SUNKaTJYWTRZekdtdVZIVUdhNUxObHJnVENTblcrL3gxaUpFUkFHMVRZT1VpcWFPZFZuZWVxUnpjZGZyckVFRVQ1R2w1DQogRm1CbEpFYkVRbUZDb2NnelhKR0szMSsvL2QvN3diSmZGNDN5MGFObUNRUEJPNzg3Q00zcW1rbmszMkVVRWlWWUFUNDBaQmVvcw0KIG55Sk40RWhLWXNlNnhrR2F0SnlscS9KQzh5VE52U1N5VmZueTZZMnhpcXNBSGUvLzdINHF2UkJySkVVeFFaWlJudEpXbXFVVnENCiBSSjRwUnY2QklOTUU2ckhQTUZ3MVNLNlNXR0d1aUd6Q1JySXlHWFBZWi8rMkxMM0Y1Tk9DS2w4dGE5OWdHRmE3M0gxdy9ING5ODQogMjdidFNCTE4ydm9LZzJHSjFuSE42RDFJTFpGSzQzM3NRcGpzN2JHL055YUltTWxPZFVUaUIrK1JybXR4enFFSkJHZVhpK2RBMQ0KIDNVeFZDRGhqZmZkVHlCd2FHT05qZlVWZG5kMkFNSEd4anBLNlNWQy9ucnhmYUJ0RFAvNWRhK0p1SHFodU8yT08waVNCS1RrNTENCiA1OGtZa0xURTNVM2FXS3l4c3JKV21tNkt4amZ6SG5nakdZUmN2M0h6OUVvZ1VUQXBZWSsvbS9IM2lTcWhITVc4ZWlhY21TaENMDQogUEtMS0VmcXB2d0Y4dEFpY0ZYU1RqNDYybmFnMWVTTElzb1QvczhkUSt2TytMTHk0UlBaSWtVV1I1UVpybnNXZ1VzVVNQeFYxSA0KIGI5Um51RG9rSzFPU0pLSFhMeWp5Z2p4TlVES0NaSjF6Q0FKTlZWTlZMZHVYZDdseWVZZnB0U203Tzd0VTFZS3FxcWliR21tTXgNCiBkbU8yWHdlNVllbVkxRlZ0RzBUSGI3WCsrRk5CSFg0MXFHVnhDNVRKODZIK0pRc1lSU3BsT0E5MzdlUzB4bURJSERsd2l0eE9BDQogc0JuNlJVZFlNUERxVWxvelJqZDlGd2Zqb255MUoyWnd0MjBDUTZSZlp5dnJhenozWWQzK214UVQ1bXV6NzA0U2ZaM3JONElaag0KIFc4WWNqUTZDWEoyU0p3cll0cVJZVUtxTDJMWjdXZVZycjBWS2cwb1RmZXVRaUgzN21NbElwVXAyaWRVSW1GV21xeWJVbTFVdEcNCiByZ2dvcFNqS2pMS2ZzM3B3bFpVREI4bDdBeUpwSmw1RGNSMWR2Y0MwTmM0WXF2bVVlamFscmh1czlTenFsdkY0eG1JUm04SzdyDQoga1ByUktDQk5CRjBYUU5JNXRVaUx1VGpzSTB4bHJ4ZmNPYk1hWDc5dDMrYldEb2JkWFFwQkdXZWtxY3BzOFdDVGEzNS9JTnZZbg0KIHMyUjZnSUprb1N6WERZWjdvL0JlODR0anJpYXRVeFhyVGMwaTg0dVRaZ1p6cGp2T2c0ZFdpTnlzUDVhY1hGOFppem5XWGZXcEoNCiBseGlzczR6NE8rTlJmUHd0YThLNjNuNllzRWhJVjhKMmp6QXVrVk16bUZWNUlla25BT2VnVktjWjdLSHY4ejgrOGd0TUtJVDNlDQogUzV5SU54MFRBaEtGbFFxem5MZVVpSkdtSWt1b0Z4MlRxeE9rdHBpbWpnZUZpRSt2ZDU2dWl5WE9XVkdTbHl0VXJVVTJ6YkxNag0KIFZlbEM2VmlhVWFSNVd5dXIzTEw0VTJPYks2eHR0SWprUkszSExkdDEyR2RSWHJCLy9pbG4yZTZkeFhyQXVzYjY0ektOTzVWcGENCiBUN3B0NzJiRzJBTm9hVnhoQ2ZzTWh0UmdvcUgraGxLYVdVYkF4S2pJQ21NZ3lMQW04NlBuZCttNjNaak9mSEU3N1d0SXhOaHhEDQogRVhOZXlTQ2Q2cE9Jd2xsaDQ3Qk12VUY2WU01NDNUR3RQWXh6ZUIxWldoM0VhMVlKQm5oR0VwTjh2K09XSHo5UEpKZlZXeFhORA0KIHFLai9DQUhXdEZ6SEMxK2ZkcVVVY1RYcEEwMXIyTCs2UTdXWVJkbGR4RDhYU3FHdWs2K0NRS1U1U1JLdjFkY0pLVEZwR2M4VHENCiBSUTZIdzVZWFY5ak5GcUxJR3p2bWM5cnRxL3VvWlNnN0JmczdlN3c3Vzk1QzEvNTBoZXd0aUVnU0JOSjFSaVVFdFN0UVdsRm1xDQogYmNsQ3E2YXhOR294VSs4Y0E5M1BmWTAweG5VNGFqdFhnN3NaWnhWYk5TRkx3OEhuTnNOS1NmS2E0MURlL2Z1a29pQW4rN1dOeA0KIG9vZ3RMWG9NSll2bjZDY3VBbXlSYnh2MS84TWdHZi9UVmkxZ0pkMy9iTFdSWlNxRTEzamhXaGoxc251QVE3QnJKZi95cjU1QksNCiBnWGVvUkNObEhES2pMV1Zway9jT25JK1FEcGJnWHlHUk9pTk5Dd29DQkVVek4yUkZMNHFMU0t6cjZKb09heXU2cGlKSWpkVFpxDQogMmliWmJHZGttcjVKVWprQS9jL3dGMTN2NTVqcDI1bDg4Z1JEaDg5eG1nMEpDQlpXMTNoM252dW9TaEwwaVFqS3pLbTA0cmp4dw0KIDR6SEF3NXNMR0dNVjBNWTl0WXpQUFBUcHltc282OHpEQ2Q0OVAzM1V2VFdiUVNyRzhjUUNlYVZpbDZoZUw0b01lOGJUazNtWEsNCiBwYXJtN2wxTzVnUEVPQzNSQUc2SklHSDlVVVovS0pSUktrRW5GNlZ6enZvdmJrZDBXQk05KzRRSTdlMU91TGxwcUQ0dTY1c3JNDQogTXFmSEwzNytmSVNuTHUyRkVjem5NVjJIczNHQmJsMjBrbHNmc1RWdStlRXBBa2tTYjNOcGtzWjVTUXBTS2NueW5LTE1XUjMwNg0KIFEvNjVFV0oxSG9wUmJ2bFFiN0VsbmxQYXpvNlk2S3ArYjY3YjZlM3NrNmFsbmkzenFLdXlQdWp1S1F2VXJ4UTNQYWExL0x3dzUNCiA5aE5wdVE1eW1uVDUzQUdrTTluNlBRVVNUekJpa0ZUMTdhNHY0N1Q3SjFkWmVxdFl3NmczV2V1cWxaMlZ5alh2UjU3NHV2OEw0DQogN3oxQWpTTElVQXV6UHBzeGM0SFNhY3RFWjJyQXNQdzRCTHdTRmtEZFdvNHJvMXZiQjhWSm5HU1NLeW52bXpoTnM0Sk1QWCtUNw0KIDMza1hpUlMwSlB6Tko3K0dCdG9pWHF2ek5GbCtzR0g1YnBZNEh4QXkxcUtMRUphK0hYbmp2YTJTcUhHVi9UNTJXdU5zVE9BTHANCiBWQ0pKcEd4dGlmVENTTWhXTlFOSXNscEdoTVZVeEZ2U0VKS3JMVXhsQ0k3L2o5c05NcWhoWlgwemdBQUFBQkpSVTVFcmtKZ2dnDQogPT0NCg0KWC1XSEFUU0FQUDpAZmVyZXNodGVnYW5waG90bw0KWC1GQUNFQk9PSzpAZmVyZXNodGVnYW5waG90bw0KRU5EOlZDQVJEDQo=";
var VCF_MENU_ITEMS = [
{ key: 'btn_samples',  label: 'نمونه کار' },
{ key: 'btn_filereq',  label: 'دریافت فایل عکس' },
{ key: 'btn_address',  label: 'آدرس و مسیریاب' },
{ key: 'btn_sendfile', label: 'ارسال فایل به آتلیه' }
];
var VCF_MENU_DEFAULT_CONFIG = { btn_samples: true, btn_filereq: true, btn_address: true, btn_sendfile: true };
var _vcfMenuConfigPromise = null;
function _getVcfMenuConfig(forceRefresh) {
if (forceRefresh) _vcfMenuConfigPromise = null;
if (!_vcfMenuConfigPromise) {
_vcfMenuConfigPromise = waitForFb('_fbGetVcfMenuConfig')().then(function(cfg) {
return Object.assign({}, VCF_MENU_DEFAULT_CONFIG, cfg || {});
}).catch(function() {
return Object.assign({}, VCF_MENU_DEFAULT_CONFIG);
});
}
return _vcfMenuConfigPromise;
}
function _doDownloadStudioContactVcf() {
try {
var binaryStr = atob(STUDIO_CONTACT_VCF_B64);
var len = binaryStr.length;
var bytes = new Uint8Array(len);
for (var i = 0; i < len; i++) bytes[i] = binaryStr.charCodeAt(i);
var blob = new Blob([bytes], { type: 'text/x-vcard;charset=utf-8' });
var url = URL.createObjectURL(blob);
var a = document.createElement('a');
a.href = url;
a.download = 'آتلیه فرشتگان - Fereshtegan Photo.vcf';
document.body.appendChild(a);
a.click();
setTimeout(function() {
if (a.parentNode) a.parentNode.removeChild(a);
URL.revokeObjectURL(url);
}, 4000);
} catch (e) {}
}
function _downloadStudioContactVcf(menuKey) {
if (!menuKey) { _doDownloadStudioContactVcf(); return; }
_getVcfMenuConfig().then(function(cfg) {
if (cfg[menuKey] !== false) _doDownloadStudioContactVcf();
});
}
function renderVcfMenuAdminList(cfg) {
var wrap = document.getElementById('vcf-menu-admin-list');
if (!wrap) return;
wrap.innerHTML = VCF_MENU_ITEMS.map(function(item) {
var checked = cfg[item.key] !== false;
return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px;border:1.5px solid rgba(14,165,233,0.2);border-radius:9px;margin-bottom:8px;background:#fff">' +
'<span style="font-size:0.85rem;font-weight:700">' + item.label + '</span>' +
'<label class="switch">' +
'<input type="checkbox" data-vcf-key="' + item.key + '" ' + (checked ? 'checked' : '') + ' onchange="onVcfMenuToggle(this)">' +
'<span class="slider"></span>' +
'</label>' +
'</div>';
}).join('');
}
function loadVcfMenuAdmin() {
var wrap = document.getElementById('vcf-menu-admin-list');
if (wrap) wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetVcfMenuConfig')().then(function(cfg) {
var merged = Object.assign({}, VCF_MENU_DEFAULT_CONFIG, cfg || {});
renderVcfMenuAdminList(merged);
}).catch(function() {
renderVcfMenuAdminList(Object.assign({}, VCF_MENU_DEFAULT_CONFIG));
});
}
function onVcfMenuToggle(cb) {
var key = cb.getAttribute('data-vcf-key');
var msg = document.getElementById('vcf-menu-admin-msg');
if (msg) msg.innerHTML = '<span style="color:var(--gray)">⏳ در حال ذخیره...</span>';
waitForFb('_fbGetVcfMenuConfig')().then(function(cfg) {
var merged = Object.assign({}, VCF_MENU_DEFAULT_CONFIG, cfg || {});
merged[key] = cb.checked;
return waitForFb('_fbSetVcfMenuConfig')(merged);
}).then(function() {
_getVcfMenuConfig(true);
if (msg) { msg.innerHTML = '<span style="color:#16a34a">✅ ذخیره شد</span>'; setTimeout(function(){ msg.innerHTML=''; }, 1800); }
}).catch(function(e) {
cb.checked = !cb.checked;
if (msg) msg.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + esc(e.message) + '</span>';
});
}
function openAddressModal() {
_downloadStudioContactVcf('btn_address');
openModal('modal-address');
}

var condLinksClicked = {};
function openFileRequest() {
_downloadStudioContactVcf('btn_filereq');
hideAllPages();
_navPush('filerequest-page');
var pg = document.getElementById('filerequest-page');
pg.classList.add('show');
pg.style.display = 'flex';
condLinksClicked = {};
_condReset(2);
var btn = document.getElementById('file-confirm-btn');
btn.disabled = true;
btn.style.opacity = '0.45';
btn.textContent = '🔒 ابتدا مرحله بالا را انجام دهید';
document.getElementById('file-conditions-section').style.display = 'block';
document.getElementById('file-confirm-result').classList.remove('show');
document.getElementById('cond-modal-overlay').style.display = 'none';
}
function _condReset(n) {
var wrap   = document.getElementById('cond-wrap-' + n);
var icon   = document.getElementById('cond-icon-' + n);
var status = document.getElementById('cond-status-' + n);
if (wrap)   { wrap.style.borderColor = 'var(--pink-light)'; wrap.style.background = '#fff8fc'; }
if (icon)   icon.textContent = n === 1 ? '🔗' : '⭐';
if (status) { status.innerHTML = 'ضربه<br>بزنید'; status.style.color = 'var(--gray)'; }
}
function condTap(n, url) {
var overlay = document.getElementById('cond-modal-overlay');
var title    = document.getElementById('cond-modal-title');
var enterBtn = document.getElementById('cond-modal-enter');
title.innerHTML = '🌸 ممنونیم که ثبت لبخندهای شیرین کوچولوتون رو به ما سپردید 🙏<br><br>از اعتماد شما بی‌نهایت سپاسگذاریم<br>خوشحال می‌شیم شما هم با ۵ ستاره ⭐⭐⭐⭐⭐ از ما حمایت کنید. 💖';
enterBtn.onclick = function() {
window.open(url, '_blank');
overlay.style.display = 'none';
condLinksClicked[n] = true;
var wrap   = document.getElementById('cond-wrap-' + n);
var icon   = document.getElementById('cond-icon-' + n);
var status = document.getElementById('cond-status-' + n);
if (wrap)   { wrap.style.borderColor = 'var(--success)'; wrap.style.background = '#f0fdf4'; }
if (icon)   icon.textContent = '✅';
if (status) { status.innerHTML = 'انجام<br>شد ✅'; status.style.color = 'var(--success)'; }
_checkAllConds();
};
overlay.style.display = 'flex';
}
function _checkAllConds() {
if (condLinksClicked[2]) {
var btn = document.getElementById('file-confirm-btn');
btn.disabled = false;
btn.style.opacity = '1';
btn.textContent = '✅ دریافت فایل عکس';
}
}
function checkConditions() { _checkAllConds(); }
function confirmFileRequest() {
document.getElementById('file-conditions-section').style.display = 'none';
document.getElementById('file-confirm-result').classList.add('show');
}
function openSamplesPage() {
_downloadStudioContactVcf('btn_samples');
hideAllPages();
_navPush('samples-page');
var pg = document.getElementById('samples-page');
pg.style.display = 'flex';
}
function openSendFile() {
_downloadStudioContactVcf('btn_sendfile');
hideAllPages();
_navPush('sendfile-page');
var pg = document.getElementById('sendfile-page');
pg.classList.add('show');
pg.style.display = 'flex';
loadDiscountContent('sendfile-discount-wrap');
}
function openFeedback() {
showVpnWarning('feedback');
}
function loadPublicFeedbacks() {
var wrap = document.getElementById('public-feedbacks-wrap');
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetFeedbacks')().then(function(data) {
renderPublicFeedbacks(data || {});
}).catch(function() {
wrap.innerHTML = '<p style="color:var(--gray);text-align:center;padding:14px;font-size:0.88rem">خطا در بارگذاری نظرات</p>';
});
}
function renderPublicFeedbacks(data) {
var wrap = document.getElementById('public-feedbacks-wrap');
var approved = Object.entries(data).filter(function(e){ return e[1].status === 'approved'; });
if (!approved.length) {
wrap.innerHTML = '<p style="color:var(--gray);text-align:center;padding:18px;font-size:0.88rem">هنوز نظری تایید نشده است</p>';
return;
}
approved.sort(function(a,b){ return (b[1].createdAt||'').localeCompare(a[1].createdAt||''); });
wrap.innerHTML = approved.map(function(entry) {
var id = entry[0], f = entry[1];
var likes    = f.likes    || 0;
var dislikes = f.dislikes || 0;
var d = f.createdAt ? new Date(f.createdAt).toLocaleDateString('fa-IR') : '';
return '<div style="border:1.5px solid var(--pink-light);border-radius:13px;padding:14px;margin-bottom:12px;background:#fff8fc">' +
'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
'<strong style="font-size:0.9rem;color:var(--text)">👤 ' + esc(f.name||'ناشناس') + '</strong>' +
'<span style="font-size:0.72rem;color:var(--gray)">' + d + '</span>' +
'</div>' +
'<p style="font-size:0.9rem;line-height:1.85;color:var(--text);margin-bottom:12px">' + esc(f.text) + '</p>' +
(f.adminReply ? '<div style="background:#eef2ff;border-right:3px solid #6366f1;border-radius:8px;padding:9px 11px;margin-bottom:12px">' +
'<div style="font-size:0.74rem;font-weight:800;color:#4338ca;margin-bottom:3px">💬 پاسخ آتلیه فرشتگان</div>' +
'<p style="font-size:0.84rem;line-height:1.8;color:var(--text);margin:0">' + esc(f.adminReply) + '</p>' +
'</div>' : '') +
'<div style="display:flex;gap:9px">' +
'<button onclick="voteFeedback(\'' + id + '\',\'likes\',' + likes + ')" ' +
'style="flex:1;padding:9px;border:2px solid #22c55e;border-radius:10px;background:#f0fdf4;color:#16a34a;font-family:Tahoma,Arial,sans-serif;font-size:0.88rem;font-weight:700;cursor:pointer">'+
'👍 موافقم &nbsp;<span id="lk-' + id + '">' + toFarsiNum(likes) + '</span>' +
'</button>' +
'<button onclick="voteFeedback(\'' + id + '\',\'dislikes\',' + dislikes + ')" ' +
'style="flex:1;padding:9px;border:2px solid #ef4444;border-radius:10px;background:#fef2f2;color:#dc2626;font-family:Tahoma,Arial,sans-serif;font-size:0.88rem;font-weight:700;cursor:pointer">'+
'👎 مخالفم &nbsp;<span id="dk-' + id + '">' + toFarsiNum(dislikes) + '</span>' +
'</button>' +
'</div>' +
'</div>';
}).join('');
}
function voteFeedback(id, field, current) {
var newVal = current + 1;
waitForFb('_fbVoteFeedback')(id, field, newVal).then(function() {
var el = document.getElementById((field === 'likes' ? 'lk-' : 'dk-') + id);
if (el) el.textContent = toFarsiNum(newVal);
});
}
function esc(str) {
return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function submitFeedback() {
var name = document.getElementById('feedback-name').value.trim();
var phone = document.getElementById('feedback-phone').value.trim();
var text = document.getElementById('feedback-text').value.trim();
var errEl = document.getElementById('feedback-error');
if (!phone || phone.length !== 11 || !phone.startsWith('09')) {
errEl.innerHTML = '<div class="alert alert-error">⚠️ لطفاً شماره تماس ۱۱ رقمی معتبر وارد کنید</div>';
return;
}
if (!text) {
errEl.innerHTML = '<div class="alert alert-error">⚠️ لطفاً متن نظر را بنویسید</div>';
return;
}
var btn = document.getElementById('feedback-btn');
btn.disabled = true;
btn.textContent = '⏳ در حال ارسال...';
errEl.innerHTML = '';
var data = {
name: name || 'ناشناس',
phone: phone,
text: text,
createdAt: new Date().toISOString(),
status: 'pending',
likes: 0,
dislikes: 0
};
waitForFb('_fbSaveFeedback')(data).then(function() {
document.getElementById('feedback-form-section').style.display = 'none';
document.getElementById('feedback-success').style.display = 'block';
loadPublicFeedbacks();
}).catch(function(e) {
errEl.innerHTML = '<div class="alert alert-error">❌ خطا در ارسال: ' + e.message + '</div>';
btn.disabled = false;
btn.textContent = '📨 ارسال نظر';
});
}
function updateLiveClock() {
var now = new Date();
var jal = toJalali(now.getFullYear(), now.getMonth()+1, now.getDate());
var pMonths = ['\u0641\u0631\u0648\u0631\u062f\u06cc\u0646','\u0627\u0631\u062f\u06cc\u0628\u0647\u0634\u062a','\u062e\u0631\u062f\u0627\u062f','\u062a\u06cc\u0631','\u0645\u0631\u062f\u0627\u062f','\u0634\u0647\u0631\u06cc\u0648\u0631','\u0645\u0647\u0631','\u0622\u0628\u0627\u0646','\u0622\u0630\u0631','\u062f\u06cc','\u0628\u0647\u0645\u0646','\u0627\u0633\u0641\u0646\u062f'];
var pDays = ['\u0634\u0646\u0628\u0647','\u06cc\u06a9\u0634\u0646\u0628\u0647','\u062f\u0648\u0634\u0646\u0628\u0647','\u0633\u0647\u200c\u0634\u0646\u0628\u0647','\u0686\u0647\u0627\u0631\u0634\u0646\u0628\u0647','\u067e\u0646\u062c\u0634\u0646\u0628\u0647','\u062c\u0645\u0639\u0647'];
var dateStr = jal[0] + '-' + pad(jal[1]) + '-' + pad(jal[2]);
var dowIndex = getDayOfWeek(jal[0], jal[1], jal[2]);
var dayStr = pDays[dowIndex] + ' / ' + pMonths[jal[1]-1] + ' \u0645\u0627\u0647';
var hh = pad(now.getHours()), mm = pad(now.getMinutes()), ss = pad(now.getSeconds());
var timeStr = toFarsiNum(hh) + ':' + toFarsiNum(mm) + ':' + toFarsiNum(ss);
var dateEl = document.getElementById('live-date');
var dayEl  = document.getElementById('live-day');
var timeEl = document.getElementById('live-time');
if (dateEl) dateEl.textContent = dateStr;
if (dayEl)  dayEl.textContent  = dayStr;
if (timeEl) timeEl.textContent = timeStr;
var miniEl = document.getElementById('ph-home-dt');
if (miniEl) miniEl.textContent = toFarsiNum(jal[0]) + '/' + toFarsiNum(pad(jal[1])) + '/' + toFarsiNum(pad(jal[2])) + '  ' + toFarsiNum(hh) + ':' + toFarsiNum(mm) + ':' + toFarsiNum(ss);
}
setInterval(updateLiveClock, 1000);
updateLiveClock();
function loadReadyCodes() {
waitForFb('_fbGetReadyCodes')().then(function(val) {
var el = document.getElementById('ready-codes-display');
if (el) el.textContent = val || '---';
var adminEl = document.getElementById('admin-ready-codes');
if (adminEl) adminEl.value = val || '';
}).catch(function(){});
}
function saveReadyCodes() {
var toEn = function(s){ return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var val = document.getElementById('admin-ready-codes').value.trim();
var msgEl = document.getElementById('admin-ready-msg');
var code = parseInt(toEn(val), 10);
if (isNaN(code) || code <= 0) {
msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>';
return;
}
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ثبت...</div>';
function todayJalali() {
var d = new Date();
try {
var parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
var y='',m='',dd='';
parts.forEach(function(p){if(p.type==='year')y=p.value;else if(p.type==='month')m=p.value;else if(p.type==='day')dd=p.value;});
var e=function(s){return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;});};
return e(y)+'/'+e(m)+'/'+e(dd);
} catch(ex) {
var jd=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate());
return jd[0]+'/'+(jd[1]<10?'0':'')+jd[1]+'/'+(jd[2]<10?'0':'')+jd[2];
}
}
waitForFb('_fbGetReadyHistory')().then(function(history) {
var exists = history.some(function(r){ return parseInt(r.code,10) === code; });
if (exists) {
msgEl.innerHTML = '<div class="alert alert-warning">⚠️ این کد قبلاً ثبت شده است</div>';
return Promise.reject('exists');
}
history.push({ code: code, date: todayJalali() });
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
return waitForFb('_fbGetReadyCodes')();
}).then(function(curRaw) {
var cur = parseInt(curRaw, 10) || 0;
var dispEl = document.getElementById('ready-codes-display');
if (code > cur) {
return waitForFb('_fbSetReadyCodes')(String(code)).then(function(){
if (dispEl) dispEl.textContent = String(code);
});
} else {
if (dispEl) dispEl.textContent = String(cur);
}
}).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ کد ' + code + ' ثبت شد</div>';
document.getElementById('admin-ready-codes').value = '';
loadReadyHistoryTable();
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e){ if(e!=='exists') msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: '+(e.message||e)+'</div>'; });
}
function forceSetReadyCodes() {
var toEn = function(s){ return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var val = document.getElementById('admin-force-ready-code').value.trim();
var msgEl = document.getElementById('admin-ready-msg');
var code = parseInt(toEn(val), 10);
if (isNaN(code) || code <= 0) {
msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>';
return;
}
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال اصلاح...</div>';
waitForFb('_fbSetReadyCodes')(String(code)).then(function() {
var dispEl = document.getElementById('ready-codes-display');
if (dispEl) dispEl.textContent = String(code);
var adminEl = document.getElementById('admin-ready-codes');
if (adminEl) adminEl.value = String(code);
msgEl.innerHTML = '<div class="alert alert-success">✅ عدد اصلی به ' + code + ' تغییر کرد</div>';
document.getElementById('admin-force-ready-code').value = '';
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e) {
msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + (e.message || e) + '</div>';
});
}
function saveMiscCode() {
var toEn = function(s){ return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var val = document.getElementById('admin-misc-code').value.trim();
var msgEl = document.getElementById('admin-ready-msg');
var code = parseInt(toEn(val), 10);
if (isNaN(code) || code <= 0) {
msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>';
return;
}
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ثبت...</div>';
function todayJalali() {
var d = new Date();
try {
var parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
var y='',m='',dd='';
parts.forEach(function(p){if(p.type==='year')y=p.value;else if(p.type==='month')m=p.value;else if(p.type==='day')dd=p.value;});
var e=function(s){return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;});};
return e(y)+'/'+e(m)+'/'+e(dd);
} catch(ex) {
var jd=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate());
return jd[0]+'/'+(jd[1]<10?'0':'')+jd[1]+'/'+(jd[2]<10?'0':'')+jd[2];
}
}
waitForFb('_fbGetReadyHistory')().then(function(history) {
var exists = history.some(function(r){ return parseInt(r.code,10) === code; });
if (exists) {
msgEl.innerHTML = '<div class="alert alert-warning">⚠️ این کد قبلاً ثبت شده است</div>';
return Promise.reject('exists');
}
history.push({ code: code, date: todayJalali(), misc: true });
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ کد متفرقه ' + code + ' ثبت شد</div>';
document.getElementById('admin-misc-code').value = '';
loadReadyHistoryTable();
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e){ if(e!=='exists') msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: '+(e.message||e)+'</div>'; });
}
function saveCodeCustomDate() {
var toEn = function(s){ return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var msgEl = document.getElementById('admin-ready-msg');
var rawCode = document.getElementById('admin-custom-code').value.trim();
var rawDate = document.getElementById('admin-custom-date').value.trim();
var code = parseInt(toEn(rawCode), 10);
var date = toEn(rawDate).trim();
if (isNaN(code) || code <= 0) {
msgEl.innerHTML = '<div class="alert alert-error">❌ شماره کد معتبر نیست</div>';
return;
}
if (!date || !/^\d{4}\/\d{2}\/\d{2}$/.test(date)) {
msgEl.innerHTML = '<div class="alert alert-error">❌ فرمت تاریخ اشتباه است — باید مثل: ۱۴۰۳/۰۳/۲۰</div>';
return;
}
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ثبت...</div>';
waitForFb('_fbGetReadyHistory')().then(function(history) {
var exists = history.some(function(r){ return parseInt(r.code,10) === code; });
if (exists) {
msgEl.innerHTML = '<div class="alert alert-warning">⚠️ این کد قبلاً ثبت شده است</div>';
return Promise.reject('exists');
}
history.push({ code: code, date: date });
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ کد ' + code + ' با تاریخ ' + date + ' ثبت شد</div>';
document.getElementById('admin-custom-code').value = '';
document.getElementById('admin-custom-date').value = '';
loadReadyHistoryTable();
setTimeout(function(){ msgEl.innerHTML = ''; }, 3000);
}).catch(function(e){ if(e!=='exists') msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + (e.message||e) + '</div>'; });
}
function deleteOneCode() {
var val = document.getElementById('admin-delete-code').value.trim();
var msgEl = document.getElementById('admin-ready-msg');
var toEn = function(s){ return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var code = parseInt(toEn(val), 10);
if (isNaN(code) || code <= 0) {
msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>';
return;
}
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال حذف...</div>';
waitForFb('_fbGetReadyHistory')().then(function(history) {
var newHistory = history.filter(function(r){ return parseInt(r.code,10) !== code; });
if (newHistory.length === history.length) {
msgEl.innerHTML = '<div class="alert alert-warning">⚠️ این کد در تاریخچه یافت نشد</div>';
return Promise.reject('notfound');
}
return waitForFb('_fbSetReadyHistory')(newHistory);
}).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ کد ' + code + ' از تاریخچه حذف شد</div>';
document.getElementById('admin-delete-code').value = '';
loadReadyHistoryTable();
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e){ if(e!=='notfound') msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + (e.message||e) + '</div>'; });
}
var _qeHoldTimer = null;
var _qeProgTimer = null;
var _qeActiveType = null;
var _qeDeleteSubType = null;
var _qeRSubType = null;
var _qeShootDate = null;
function startQE(type, e) {
if (e && e.preventDefault) e.preventDefault();
_qeActiveType = type;
var prog = document.getElementById('qe-prog-' + type);
if (prog) { prog.style.transition = 'none'; prog.style.width = '0%'; setTimeout(function(){ prog.style.transition = 'width 2s linear'; prog.style.width = '100%'; }, 20); }
_qeHoldTimer = setTimeout(function() {
_qeActiveType = type;
_qeDeleteSubType = null;
_qeRSubType = null;
_qeShootDate = null;
var titles = { R: '📅 ثبت طراحی شده', T: '🖨 ثبت آماده / چاپ شده', D: '✔️ ثبت تحویل داده شد', V: '⭐ ثبت VIP', DEL: '🗑 حذف اطلاعات یک کد', HASH: '📸 ثبت کد متفرقه با تاریخ عکس‌برداری', S: '📤 ارسال مجدد پیامک کد پیگیری', AA: '🗂 ثبت همه‌ی مراحل یک کد', RES: '🗓 رزرو موقت سریع', INFO: '🔎 نمایش و تکمیل تاریخ‌های یک کد' };
document.getElementById('qe-modal-title').textContent = titles[type];
document.getElementById('qe-step-pass').style.display = 'block';
document.getElementById('qe-step-delchoice').style.display = 'none';
document.getElementById('qe-step-r-choice').style.display = 'none';
document.getElementById('qe-step-shoot-date').style.display = 'none';
document.getElementById('qe-step-code').style.display = 'none';
document.getElementById('qe-step-aa').style.display = 'none';
var _infoStep = document.getElementById('qe-step-info'); if (_infoStep) _infoStep.style.display = 'none';
document.getElementById('qe-pass-input').value = '';
document.getElementById('qe-code-input').value = '';
document.getElementById('qe-shoot-date-input').value = '';
document.getElementById('qe-aa-code-input').value = '';
document.getElementById('qe-aa-shoot-date').value = '';
document.getElementById('qe-aa-design-date').value = '';
document.getElementById('qe-aa-ready-date').value = '';
document.getElementById('qe-aa-delivered-date').value = '';
var descEl = document.getElementById('qe-code-step-desc');
if (descEl) descEl.innerHTML = (type === 'S')
? '📤 شماره کد پیگیری مشتری را وارد کنید تا پیامک کد برایش دوباره ارسال شود'
: 'شماره کد را وارد کنید<br><span style="font-size:0.72rem;color:#94a3b8">برای چند کد، هرکدام را با فاصله، کاما یا خط جدید جدا کنید</span>';
var submitBtn = document.getElementById('qe-code-submit-btn');
if (submitBtn) submitBtn.textContent = (type === 'S') ? 'ادامه' : 'ثبت';
var vipDaysWrap = document.getElementById('qe-vip-days-wrap');
if (vipDaysWrap) {
vipDaysWrap.style.display = (type === 'V') ? 'block' : 'none';
document.getElementById('qe-vip-days-input').value = '';
}
document.getElementById('qe-modal-msg').innerHTML = '';
document.getElementById('qe-modal').style.display = 'flex';
setTimeout(function(){ document.getElementById('qe-pass-input').focus(); }, 100);
cancelQE(type);
}, 2000);
}
function cancelQE(type) {
clearTimeout(_qeHoldTimer);
var prog = document.getElementById('qe-prog-' + type);
if (prog) { prog.style.transition = 'none'; prog.style.width = '0%'; }
}
function qeCloseModal() {
document.getElementById('qe-modal').style.display = 'none';
document.getElementById('qe-step-aa').style.display = 'none';
var _infoStep2 = document.getElementById('qe-step-info'); if (_infoStep2) _infoStep2.style.display = 'none';
_qeActiveType = null;
_qeInfoCode = null;
_qeDeleteSubType = null;
_qeRSubType = null;
_qeShootDate = null;
}
async function qeConfirmPass() {
var pass = document.getElementById('qe-pass-input').value;
var msgEl = document.getElementById('qe-modal-msg');
msgEl.innerHTML = '<span style="color:#64748b">⏳ در حال بررسی...</span>';
var ok = await _staffPassCheck(pass, msgEl);
if (!ok) return;
document.getElementById('qe-step-pass').style.display = 'none';
document.getElementById('qe-modal-msg').innerHTML = '';
if (_qeActiveType === 'RES') {
qeCloseModal();
qeStartQuickReserve();
} else if (_qeActiveType === 'DEL') {
document.getElementById('qe-step-delchoice').style.display = 'block';
} else if (_qeActiveType === 'R') {
document.getElementById('qe-step-r-choice').style.display = 'block';
} else if (_qeActiveType === 'HASH') {
document.getElementById('qe-step-shoot-date').style.display = 'block';
setTimeout(function(){ document.getElementById('qe-shoot-date-input').focus(); }, 100);
} else if (_qeActiveType === 'INFO') {
qeInfoOpen();
} else if (_qeActiveType === 'AA') {
document.getElementById('qe-step-aa').style.display = 'block';
setTimeout(function(){ document.getElementById('qe-aa-code-input').focus(); }, 100);
} else {
document.getElementById('qe-step-code').style.display = 'block';
setTimeout(function(){ document.getElementById('qe-code-input').focus(); }, 100);
}
}
function qeConfirmShootDate() {
var toEn = function(s){ return String(s).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var raw = toEn(document.getElementById('qe-shoot-date-input').value || '').trim();
var m = raw.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
if (!m) { document.getElementById('qe-modal-msg').innerHTML = '<span style="color:#dc2626">❌ تاریخ را به‌شکل 1404/04/15 وارد کنید</span>'; return; }
var jy = m[1], jm = pad(parseInt(m[2],10)), jd = pad(parseInt(m[3],10));
_qeShootDate = jy + '-' + jm + '-' + jd;
document.getElementById('qe-modal-msg').innerHTML = '';
document.getElementById('qe-step-shoot-date').style.display = 'none';
document.getElementById('qe-step-code').style.display = 'block';
document.getElementById('qe-code-input').value = '';
var descEl = document.getElementById('qe-code-step-desc');
if (descEl) descEl.innerHTML = '📸 شماره کدی که در تاریخ ' + jy + '/' + jm + '/' + jd + ' عکسبرداری شده را وارد کنید<br><span style="font-size:0.72rem;color:#94a3b8">برای چند کد، هرکدام را با فاصله، کاما یا خط جدید جدا کنید</span>';
document.getElementById('qe-modal-title').textContent = '📸 ثبت تاریخ عکس‌برداری';
setTimeout(function(){ document.getElementById('qe-code-input').focus(); }, 100);
}
function qeChooseRSubType(subtype) {
_qeRSubType = subtype;
document.getElementById('qe-step-r-choice').style.display = 'none';
document.getElementById('qe-step-code').style.display = 'block';
document.getElementById('qe-code-input').value = '';
var descEl = document.getElementById('qe-code-step-desc');
var descText = (subtype === 'misc')
? '🏷 شماره کد متفرقه را وارد کنید — با تاریخ امروز ثبت می‌شود ولی روی صف انتظار بقیه تأثیری ندارد'
: '📋 شماره کد (عادی) را وارد کنید — با تاریخ امروز ثبت شده و صف انتظار بر اساس آن به‌روزرسانی می‌شود';
if (descEl) descEl.innerHTML = descText + '<br><span style="font-size:0.72rem;color:#94a3b8">برای چند کد، هرکدام را با فاصله، کاما یا خط جدید جدا کنید</span>';
document.getElementById('qe-modal-title').textContent = (subtype === 'misc') ? '🏷 ثبت کد متفرقه' : '📅 ثبت طراحی شده (کد عادی)';
setTimeout(function(){ document.getElementById('qe-code-input').focus(); }, 100);
}
function qeChooseDeleteType(subtype) {
_qeDeleteSubType = subtype;
document.getElementById('qe-step-delchoice').style.display = 'none';
document.getElementById('qe-step-code').style.display = 'block';
document.getElementById('qe-code-input').value = '';
var labels = { R: 'طراحی‌شده', T: 'آماده/چاپ‌شده', D: 'تحویل‌داده‌شده', V: 'VIP', ALL: 'کل رکورد کد' };
var descEl = document.getElementById('qe-code-step-desc');
var descText = (subtype === 'ALL')
? 'شماره کدی که می‌خواهید کاملاً از تاریخچه حذف شود (همه‌ی تاریخ‌ها و اطلاعاتش) را وارد کنید'
: 'شماره کدی که می‌خواهید تاریخ «' + labels[subtype] + '» آن حذف شود را وارد کنید';
if (descEl) descEl.innerHTML = descText + '<br><span style="font-size:0.72rem;color:#94a3b8">برای چند کد، هرکدام را با فاصله، کاما یا خط جدید جدا کنید</span>';
var submitBtn = document.getElementById('qe-code-submit-btn');
if (submitBtn) submitBtn.textContent = 'حذف';
document.getElementById('qe-modal-title').textContent = '🗑 حذف ' + labels[subtype];
setTimeout(function(){ document.getElementById('qe-code-input').focus(); }, 100);
}
function qeStepCodeSubmit() {
if (_qeActiveType === 'DEL') qeConfirmDeleteCode();
else if (_qeActiveType === 'HASH') qeConfirmShootCode();
else if (_qeActiveType === 'S') qeConfirmResendCode();
else qeConfirmCode();
}
function qeConfirmResendCode() {
var toEn = function(s){ return String(s).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var raw = toEn(document.getElementById('qe-code-input').value || '').trim();
var firstToken = raw.split(/[\s,،\n]+/)[0];
var code = parseInt(firstToken, 10);
var msgEl = document.getElementById('qe-modal-msg');
if (!code || isNaN(code)) { msgEl.innerHTML = '<span style="color:#dc2626">❌ یک شماره کد معتبر وارد کنید</span>'; return; }
var res = findReservationByCustomerCode(code);
if (!res) { msgEl.innerHTML = '<span style="color:#dc2626">❌ رزروی با این کد پیگیری پیدا نشد</span>'; return; }
var phone1 = res.phone1 || '';
var phone2 = res.phone2 || '';
if (!phone1 && !phone2) { msgEl.innerHTML = '<span style="color:#dc2626">❌ شماره تماسی برای این مشتری ثبت نشده</span>'; return; }
msgEl.innerHTML = '';
qeCloseModal();
_openSmsPhoneChoice({
phone1: phone1,
phone2: phone2,
message: buildTrackingCodeSms(code),
title: '📤 ارسال مجدد کد پیگیری (' + toFarsiNum(code) + ')',
onDone: function() {}
});
}
function qeConfirmShootCode() {
var toEn = function(s){ return String(s).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var rawVal = document.getElementById('qe-code-input').value || '';
var codes = toEn(rawVal)
.split(/[\s,،\n]+/)
.map(function(s){ return s.trim(); })
.filter(function(s){ return s.length > 0; })
.map(function(s){ return parseInt(s, 10); })
.filter(function(n){ return !isNaN(n) && n > 0; });
codes = codes.filter(function(c, idx){ return codes.indexOf(c) === idx; });
var msgEl = document.getElementById('qe-modal-msg');
if (!codes.length) { msgEl.innerHTML = '<span style="color:#dc2626">❌ حداقل یک کد معتبر وارد کنید</span>'; return; }
if (!_qeShootDate) { msgEl.innerHTML = '<span style="color:#dc2626">❌ خطای داخلی؛ دوباره تلاش کنید</span>'; return; }
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال ثبت ' + toFarsiNum(codes.length) + ' کد...</span>';
var ci = 0;
(function nextCode() {
if (ci >= codes.length) {
msgEl.innerHTML = '<span style="color:#16a34a">✅ تاریخ عکس‌برداری برای ' + toFarsiNum(codes.length) + ' کد ثبت شد</span>';
setTimeout(function(){ qeCloseModal(); }, 1400);
return;
}
var c = codes[ci++];
addShootDateToReadyHistory(c, _qeShootDate).then(nextCode).catch(nextCode);
})();
}
function _offerDeliveryThanksSmsForCodes(codes) {
var idx = 0;
(function next() {
if (idx >= codes.length) return;
var code = codes[idx++];
var res = findReservationByCustomerCode(code);
if (!res || (!res.phone1 && !res.phone2)) { next(); return; }
_openSmsPhoneChoice({
phone1: res.phone1 || '',
phone2: res.phone2 || '',
message: buildDeliveryThanksSms(),
title: '🌹 ارسال پیامک تشکر — کد ' + toFarsiNum(code),
onDone: next
});
})();
}
function qeConfirmCode() {
var toEn = function(s){ return String(s).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var rawVal = document.getElementById('qe-code-input').value || '';
var codes = toEn(rawVal)
.split(/[\s,،\n]+/)
.map(function(s){ return s.trim(); })
.filter(function(s){ return s.length > 0; })
.map(function(s){ return parseInt(s, 10); })
.filter(function(n){ return !isNaN(n) && n > 0; });
codes = codes.filter(function(c, idx){ return codes.indexOf(c) === idx; });
var msgEl = document.getElementById('qe-modal-msg');
if (!codes.length) { msgEl.innerHTML = '<span style="color:#dc2626">❌ حداقل یک کد معتبر وارد کنید</span>'; return; }
var type = _qeActiveType;
if (type === 'V') {
var days = parseInt(toEn(document.getElementById('qe-vip-days-input').value), 10);
if (isNaN(days) || days <= 0) { msgEl.innerHTML = '<span style="color:#dc2626">❌ تعداد روز معتبر نیست</span>'; return; }
var target = _vipTargetFromDays(days);
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال ثبت ' + toFarsiNum(codes.length) + ' کد...</span>';
var vi = 0;
(function nextVip() {
if (vi >= codes.length) {
msgEl.innerHTML = '<span style="color:#16a34a">✅ ' + toFarsiNum(codes.length) + ' کد VIP ثبت شد</span>';
loadReadyHistoryTable && loadReadyHistoryTable();
if (typeof loadCustomerReadyHistory === 'function') loadCustomerReadyHistory();
if (typeof loadCustomerVipList === 'function') loadCustomerVipList();
setTimeout(function(){ qeCloseModal(); }, 1200);
return;
}
var c = codes[vi++];
saveVipTarget(c, target, days, 'qe-modal-msg', nextVip);
})();
return;
}
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال ثبت ' + toFarsiNum(codes.length) + ' کد...</span>';
function todayJalali() {
var d = new Date();
try {
var parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
var y='',m='',dd='';
parts.forEach(function(p){if(p.type==='year')y=p.value;else if(p.type==='month')m=p.value;else if(p.type==='day')dd=p.value;});
var e=function(s){return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;});};
return e(y)+'/'+e(m)+'/'+e(dd);
} catch(ex) { var jd=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate()); return jd[0]+'/'+(jd[1]<10?'0':'')+jd[1]+'/'+(jd[2]<10?'0':'')+jd[2]; }
}
waitForFb('_fbGetReadyHistory')().then(function(history) {
var today = todayJalali();
codes.forEach(function(code) {
var idx = -1;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === code) { idx = i; break; } }
if (idx === -1) {
var rec = { code: code };
if (type === 'R') { rec.date = today; if (_qeRSubType === 'misc') rec.misc = true; }
else if (type === 'T') rec.readyDate = today;
else if (type === 'D') rec.deliveredDate = today;
history.push(rec);
} else {
if (type === 'R') {
history[idx].date = today;
if (_qeRSubType === 'misc') history[idx].misc = true;
if (history[idx].vipTarget) {
history[idx].wasVip = true;
history[idx].vipCompletedDaysLeft = _vipDaysRemaining(history[idx].vipTarget);
delete history[idx].vipTarget;
delete history[idx].vipDays;
}
}
else if (type === 'T') history[idx].readyDate = today;
else if (type === 'D') history[idx].deliveredDate = today;
}
});
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
if (type === 'R' && _qeRSubType !== 'misc') {
var maxCode = Math.max.apply(null, codes);
return waitForFb('_fbGetReadyCodes')().then(function(curRaw) {
var cur = parseInt(curRaw, 10) || 0;
if (maxCode > cur) {
return waitForFb('_fbSetReadyCodes')(String(maxCode)).then(function(){
var dispEl = document.getElementById('ready-codes-display');
if (dispEl) dispEl.textContent = String(maxCode);
var adminEl = document.getElementById('admin-ready-codes');
if (adminEl) adminEl.value = String(maxCode);
});
}
});
}
}).then(function() {
var labels = { R: 'طراحی شده', T: 'آماده/چاپ شده', D: 'تحویل داده شد' };
var codesText = codes.map(function(c){ return toFarsiNum(c); }).join('، ');
var extraNote = (type === 'R' && _qeRSubType === 'misc') ? ' (کد متفرقه — بدون تأثیر بر صف انتظار)' : '';
msgEl.innerHTML = '<span style="color:#16a34a">✅ ' + toFarsiNum(codes.length) + ' کد (' + codesText + ') — ' + labels[type] + extraNote + ' ثبت شد</span>';
loadReadyHistoryTable && loadReadyHistoryTable();
if (typeof loadCustomerReadyHistory === 'function') loadCustomerReadyHistory();
if (typeof loadCustomerVipList === 'function') loadCustomerVipList();
if (type === 'D') {
var codesForSms = codes.slice();
setTimeout(function(){ qeCloseModal(); _offerDeliveryThanksSmsForCodes(codesForSms); }, 900);
} else {
setTimeout(function(){ qeCloseModal(); }, 1500);
}
}).catch(function(e){ if(e!=='notfound') msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: '+(e.message||e)+'</span>'; });
}
function qeConfirmDeleteCode() {
var toEn = function(s){ return String(s).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var rawVal = document.getElementById('qe-code-input').value || '';
var codes = toEn(rawVal)
.split(/[\s,،\n]+/)
.map(function(s){ return s.trim(); })
.filter(function(s){ return s.length > 0; })
.map(function(s){ return parseInt(s, 10); })
.filter(function(n){ return !isNaN(n) && n > 0; });
codes = codes.filter(function(c, idx){ return codes.indexOf(c) === idx; });
var msgEl = document.getElementById('qe-modal-msg');
if (!codes.length) { msgEl.innerHTML = '<span style="color:#dc2626">❌ حداقل یک کد معتبر وارد کنید</span>'; return; }
var subtype = _qeDeleteSubType;
var fieldMap = { R: 'date', T: 'readyDate', D: 'deliveredDate', V: 'vipTarget' };
var field = fieldMap[subtype];
if (!field && subtype !== 'ALL') { msgEl.innerHTML = '<span style="color:#dc2626">❌ خطای داخلی؛ دوباره تلاش کنید</span>'; return; }
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال حذف...</span>';
waitForFb('_fbGetReadyHistory')().then(function(history) {
var foundCount = 0, notFoundCodes = [];
if (subtype === 'ALL') {
var newHistory = history.filter(function(r){
var isMatch = codes.indexOf(parseInt(r.code,10)) !== -1;
if (isMatch) foundCount++;
return !isMatch;
});
notFoundCodes = codes.filter(function(c){
return !history.some(function(r){ return parseInt(r.code,10) === c; });
});
history = newHistory;
} else {
codes.forEach(function(code) {
var idx = -1;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === code) { idx = i; break; } }
if (idx === -1 || !history[idx][field]) { notFoundCodes.push(code); return; }
delete history[idx][field];
if (subtype === 'V') delete history[idx].vipDays;
foundCount++;
});
}
return waitForFb('_fbSetReadyHistory')(history).then(function(){ return { foundCount: foundCount, notFoundCodes: notFoundCodes }; });
}).then(function(res) {
var labels = { R: 'تاریخ طراحی‌شده', T: 'تاریخ آماده/چاپ‌شده', D: 'تاریخ تحویل‌داده‌شده', V: 'وضعیت VIP', ALL: 'رکورد کامل' };
var html = '';
if (res.foundCount) html += '<span style="color:#16a34a">✅ ' + labels[subtype] + ' برای ' + toFarsiNum(res.foundCount) + ' کد حذف شد</span>';
if (res.notFoundCodes.length) {
var listTxt = res.notFoundCodes.map(function(c){ return toFarsiNum(c); }).join('، ');
html += (html ? '<br>' : '') + '<span style="color:#b45309">⚠️ برای کد(های) ' + listTxt + ' چیزی برای حذف یافت نشد</span>';
}
msgEl.innerHTML = html;
loadReadyHistoryTable && loadReadyHistoryTable();
if (typeof loadCustomerReadyHistory === 'function') loadCustomerReadyHistory();
if (typeof loadCustomerVipList === 'function') loadCustomerVipList();
setTimeout(function(){ qeCloseModal(); }, 1800);
}).catch(function(e){ msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: '+(e.message||e)+'</span>'; });
}
function _qeAaTodayJalali() {
var d = new Date();
try {
var parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
var y='',m='',dd='';
parts.forEach(function(p){if(p.type==='year')y=p.value;else if(p.type==='month')m=p.value;else if(p.type==='day')dd=p.value;});
var e=function(s){return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;});};
return e(y)+'/'+e(m)+'/'+e(dd);
} catch(ex) { var jd=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate()); return jd[0]+'/'+(jd[1]<10?'0':'')+jd[1]+'/'+(jd[2]<10?'0':'')+jd[2]; }
}
function qeAaSetToday(field) {
var today = _qeAaTodayJalali();
var fieldMap = { shoot: 'qe-aa-shoot-date', design: 'qe-aa-design-date', ready: 'qe-aa-ready-date', delivered: 'qe-aa-delivered-date' };
var elId = fieldMap[field];
if (elId) document.getElementById(elId).value = today;
}
function qeAaSubmit() {
var toEn = function(s){ return String(s).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var msgEl = document.getElementById('qe-modal-msg');
var code = parseInt(toEn(document.getElementById('qe-aa-code-input').value || '').trim(), 10);
if (isNaN(code) || code <= 0) { msgEl.innerHTML = '<span style="color:#dc2626">❌ یک شماره کد معتبر وارد کنید</span>'; return; }

var dateRe = /^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/;
var fields = [
{ key: 'shoot', elId: 'qe-aa-shoot-date', label: '📸 عکس‌برداری' },
{ key: 'design', elId: 'qe-aa-design-date', label: '📅 طراحی' },
{ key: 'ready', elId: 'qe-aa-ready-date', label: '🖨 آماده/چاپ' },
{ key: 'delivered', elId: 'qe-aa-delivered-date', label: '✔️ تحویل' }
];
var values = {};
for (var i = 0; i < fields.length; i++) {
var raw = toEn(document.getElementById(fields[i].elId).value || '').trim();
if (!raw) continue;
var m = raw.match(dateRe);
if (!m) { msgEl.innerHTML = '<span style="color:#dc2626">❌ تاریخ ' + fields[i].label + ' را به‌شکل 1404/04/15 وارد کنید</span>'; return; }
var jy = m[1], jm = pad(parseInt(m[2],10)), jd = pad(parseInt(m[3],10));
values[fields[i].key] = { slash: jy + '/' + jm + '/' + jd, dash: jy + '-' + jm + '-' + jd };
}
if (!Object.keys(values).length) { msgEl.innerHTML = '<span style="color:#dc2626">❌ حداقل یک تاریخ را وارد یا با دکمه «امروز» ثبت کنید</span>'; return; }

msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال ثبت...</span>';
waitForFb('_fbGetReadyHistory')().then(function(history) {
var idx = -1;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === code) { idx = i; break; } }
if (idx === -1) { history.push({ code: code }); idx = history.length - 1; }
var rec = history[idx];
if (values.shoot) {
var existing = Array.isArray(rec.shootDates) ? rec.shootDates.slice() : (rec.shootDate ? [rec.shootDate] : []);
if (existing.indexOf(values.shoot.dash) === -1) existing.push(values.shoot.dash);
rec.shootDates = existing;
delete rec.shootDate;
}
if (values.design) {
rec.date = values.design.slash;
if (rec.vipTarget) {
rec.wasVip = true;
rec.vipCompletedDaysLeft = _vipDaysRemaining(rec.vipTarget);
delete rec.vipTarget;
delete rec.vipDays;
}
}
if (values.ready) rec.readyDate = values.ready.slash;
if (values.delivered) rec.deliveredDate = values.delivered.slash;
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
msgEl.innerHTML = '<span style="color:#16a34a">✅ اطلاعات کد ' + toFarsiNum(code) + ' ثبت شد</span>';
loadReadyHistoryTable && loadReadyHistoryTable();
if (typeof loadCustomerReadyHistory === 'function') loadCustomerReadyHistory();
if (typeof loadCustomerVipList === 'function') loadCustomerVipList();
setTimeout(function(){ qeCloseModal(); }, 1500);
}).catch(function(e){ msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: '+(e.message||e)+'</span>'; });
}
var _qeInfoCode = null;
function _qeInfoToEn(s) { return String(s).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); }
function qeInfoOpen() {
_qeInfoCode = null;
document.getElementById('qe-step-info').style.display = 'block';
document.getElementById('qe-info-search').style.display = 'block';
document.getElementById('qe-info-result').style.display = 'none';
document.getElementById('qe-info-code-input').value = '';
document.getElementById('qe-modal-title').textContent = '🔎 نمایش و تکمیل تاریخ‌های یک کد';
document.getElementById('qe-modal-msg').innerHTML = '';
setTimeout(function(){ document.getElementById('qe-info-code-input').focus(); }, 100);
}
function qeInfoBack() {
qeInfoOpen();
}
function qeInfoLoad() {
var msgEl = document.getElementById('qe-modal-msg');
var code = parseInt(_qeInfoToEn(document.getElementById('qe-info-code-input').value || '').trim(), 10);
if (isNaN(code) || code <= 0) { msgEl.innerHTML = '<span style="color:#dc2626">❌ یک شماره کد معتبر وارد کنید</span>'; return; }
_qeInfoCode = code;
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال دریافت اطلاعات...</span>';
waitForFb('_fbGetReadyHistory')().then(function(history) {
history = history || [];
var rec = null;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === code) { rec = history[i]; break; } }
msgEl.innerHTML = '';
qeInfoRender(code, rec);
}).catch(function(e){ msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: '+(e.message||e)+'</span>'; });
}
function _qeInfoRowHtml(key, label, color, bg, value, canSet) {
var h = '<div style="border:1.5px solid ' + color + ';background:' + bg + ';border-radius:12px;padding:9px 11px;margin-bottom:8px">';
h += '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">';
h += '<span style="font-size:0.8rem;font-weight:800;color:' + color + '">' + label + '</span>';
var vals = Array.isArray(value) ? value : (value ? [value] : []);
if (vals.length) {
h += '<span style="display:flex;flex-direction:column;gap:5px;align-items:flex-end">';
for (var vi = 0; vi < vals.length; vi++) {
h += '<span style="display:flex;align-items:center;gap:6px">';
h += '<span style="font-size:0.88rem;font-weight:900;color:#1e293b;direction:ltr">' + vals[vi] + '</span>';
h += '<button type="button" title="حذف این تاریخ" onclick="qeInfoDelete(\'' + key + '\',' + vi + ')" style="width:22px;height:22px;min-width:22px;padding:0;background:#fee2e2;border:1px solid #fca5a5;border-radius:50%;font-size:0.72rem;font-weight:900;line-height:1;cursor:pointer;color:#dc2626">✕</button>';
h += '</span>';
}
h += '</span>';
} else {
h += '<span style="font-size:0.76rem;font-weight:700;color:#94a3b8">ثبت نشده</span>';
}
h += '</div>';
if (!vals.length && canSet) {
h += '<div style="display:flex;gap:6px;margin-top:8px">';
h += '<button type="button" onclick="qeInfoSetToday(\'' + key + '\')" style="flex:1;padding:7px;background:#fff;border:1.5px solid ' + color + ';border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer;color:' + color + '">امروز</button>';
h += '<button type="button" onclick="qeInfoShowCustom(\'' + key + '\')" style="flex:1;padding:7px;background:#fff;border:1.5px solid ' + color + ';border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer;color:' + color + '">تاریخ دیگر</button>';
h += '</div>';
h += '<div id="qe-info-custom-' + key + '" style="display:none;gap:6px;margin-top:6px">';
h += '<input type="text" id="qe-info-custom-input-' + key + '" class="form-control" placeholder="1404/04/15" style="flex:1;text-align:center;font-size:0.88rem;direction:ltr" onkeydown="if(event.key===\'Enter\')qeInfoSetCustom(\'' + key + '\')">';
h += '<button type="button" onclick="qeInfoSetCustom(\'' + key + '\')" style="padding:0 14px;background:' + color + ';border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.8rem;font-weight:700;cursor:pointer;color:#fff">ثبت</button>';
h += '</div>';
}
h += '</div>';
return h;
}
function qeInfoRender(code, rec) {
var fa = function(s){ return (typeof toFarsiNum === 'function') ? toFarsiNum(s) : s; };
var shoots = [];
if (rec) {
if (Array.isArray(rec.shootDates)) shoots = rec.shootDates.slice();
else if (rec.shootDate) shoots = [rec.shootDate];
}
var shootTxt = shoots.map(function(d){ return fa(String(d).replace(/-/g,'/')); });
var designTxt = (rec && rec.date) ? fa(String(rec.date).replace(/-/g,'/')) : '';
var readyTxt = (rec && rec.readyDate) ? fa(String(rec.readyDate).replace(/-/g,'/')) : '';
var deliveredTxt = (rec && rec.deliveredDate) ? fa(String(rec.deliveredDate).replace(/-/g,'/')) : '';
var html = '<div style="text-align:center;font-size:0.95rem;font-weight:900;color:#a21caf;margin-bottom:10px">کد ' + fa(code) + '</div>';
if (!rec) html += '<div style="font-size:0.72rem;color:#b45309;background:#fffbeb;border-radius:8px;padding:6px 8px;margin-bottom:8px;text-align:center">این کد هنوز در تاریخچه ثبت نشده؛ با ثبت هر تاریخ، رکورد جدید ساخته می‌شود.</div>';
html += _qeInfoRowHtml('shoot', '📸 تاریخ عکس‌برداری', '#7c3aed', '#faf5ff', shootTxt, true);
html += _qeInfoRowHtml('design', '📅 تاریخ طراحی‌شده', '#c2410c', '#fff7ed', designTxt, true);
html += _qeInfoRowHtml('ready', '🖨 تاریخ آماده / چاپ', '#15803d', '#f0fdf4', readyTxt, true);
html += _qeInfoRowHtml('delivered', '✔️ تاریخ تحویل داده شد', '#dc2626', '#fef2f2', deliveredTxt, true);
if (rec && rec.vipTarget) html += '<div style="font-size:0.72rem;color:#a16207;text-align:center;margin-top:2px">⭐ این کد در لیست VIP است</div>';
document.getElementById('qe-info-rows').innerHTML = html;
document.getElementById('qe-info-search').style.display = 'none';
document.getElementById('qe-info-result').style.display = 'block';
document.getElementById('qe-modal-title').textContent = '🔎 تاریخ‌های کد ' + fa(code);
}
function qeInfoShowCustom(key) {
var wrap = document.getElementById('qe-info-custom-' + key);
if (!wrap) return;
wrap.style.display = 'flex';
var inp = document.getElementById('qe-info-custom-input-' + key);
if (inp) setTimeout(function(){ inp.focus(); }, 50);
}
function qeInfoSetToday(key) {
qeInfoSave(key, _qeAaTodayJalali());
}
function qeInfoSetCustom(key) {
var msgEl = document.getElementById('qe-modal-msg');
var raw = _qeInfoToEn(document.getElementById('qe-info-custom-input-' + key).value || '').trim();
var m = raw.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
if (!m) { msgEl.innerHTML = '<span style="color:#dc2626">❌ تاریخ را به‌شکل 1404/04/15 وارد کنید</span>'; return; }
qeInfoSave(key, m[1] + '/' + pad(parseInt(m[2],10)) + '/' + pad(parseInt(m[3],10)));
}
function qeInfoAskDesign(slashDate) {
var msgEl = document.getElementById('qe-modal-msg');
var fa = function(s){ return (typeof toFarsiNum === 'function') ? toFarsiNum(s) : s; };
var h = '<div style="background:#fff7ed;border:1.5px solid #fdba74;border-radius:10px;padding:9px;margin-top:4px;text-align:center">';
h += '<div style="font-size:0.8rem;font-weight:800;color:#c2410c;margin-bottom:4px">ثبت تاریخ طراحی‌شده: ' + fa(slashDate) + '</div>';
h += '<div style="font-size:0.74rem;color:#64748b;margin-bottom:8px;line-height:1.7">روی کد هم اعمال شود؟<br>(اعمال = به‌روزرسانی «کدهای آماده تا» و خروج از VIP)</div>';
h += '<div style="display:flex;gap:6px">';
h += '<button type="button" onclick="qeInfoSave(\'design\',\'' + slashDate + '\',false)" style="flex:1;padding:8px;background:#f1f5f9;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer;color:#475569">فقط ثبت تاریخ</button>';
h += '<button type="button" onclick="qeInfoSave(\'design\',\'' + slashDate + '\',true)" style="flex:1;padding:8px;background:#c2410c;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer;color:#fff">ثبت + اعمال روی کد</button>';
h += '</div>';
h += '<button type="button" onclick="document.getElementById(\'qe-modal-msg\').innerHTML=\'\'" style="margin-top:6px;background:none;border:none;font-family:Tahoma,Arial,sans-serif;font-size:0.72rem;color:#94a3b8;cursor:pointer">انصراف</button>';
h += '</div>';
msgEl.innerHTML = h;
}
function qeInfoSave(key, slashDate, affect) {
var code = _qeInfoCode;
var msgEl = document.getElementById('qe-modal-msg');
if (!code) return;
if (key === 'design' && affect === undefined) { qeInfoAskDesign(slashDate); return; }
var dash = slashDate.replace(/\//g, '-');
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال ثبت...</span>';
var savedRec = null;
waitForFb('_fbGetReadyHistory')().then(function(history) {
history = history || [];
var idx = -1;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === code) { idx = i; break; } }
if (idx === -1) { history.push({ code: code }); idx = history.length - 1; }
var rec = history[idx];
if (key === 'shoot') {
var existing = Array.isArray(rec.shootDates) ? rec.shootDates.slice() : (rec.shootDate ? [rec.shootDate] : []);
if (existing.indexOf(dash) === -1) existing.push(dash);
rec.shootDates = existing;
delete rec.shootDate;
} else if (key === 'design') {
rec.date = slashDate;
if (affect && rec.vipTarget) {
rec.wasVip = true;
rec.vipCompletedDaysLeft = _vipDaysRemaining(rec.vipTarget);
delete rec.vipTarget;
delete rec.vipDays;
}
} else if (key === 'ready') {
rec.readyDate = slashDate;
} else if (key === 'delivered') {
rec.deliveredDate = slashDate;
}
savedRec = rec;
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
if (key === 'design' && affect && savedRec && !savedRec.misc) {
return waitForFb('_fbGetReadyCodes')().then(function(curRaw) {
var cur = parseInt(curRaw, 10) || 0;
if (code > cur) {
return waitForFb('_fbSetReadyCodes')(String(code)).then(function(){
var dispEl = document.getElementById('ready-codes-display');
if (dispEl) dispEl.textContent = String(code);
var adminEl = document.getElementById('admin-ready-codes');
if (adminEl) adminEl.value = String(code);
});
}
});
}
}).then(function() {
msgEl.innerHTML = '<span style="color:#16a34a">✅ ثبت شد</span>';
loadReadyHistoryTable && loadReadyHistoryTable();
if (typeof loadCustomerReadyHistory === 'function') loadCustomerReadyHistory();
if (typeof loadCustomerVipList === 'function') loadCustomerVipList();
if (key === 'delivered') {
setTimeout(function(){ qeCloseModal(); _offerDeliveryThanksSmsForCodes([code]); }, 700);
return;
}
qeInfoRender(code, savedRec);
setTimeout(function(){ if (msgEl.innerHTML.indexOf('✅') !== -1) msgEl.innerHTML = ''; }, 1500);
}).catch(function(e){ msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: '+(e.message||e)+'</span>'; });
}
function qeInfoDelete(key, idx) {
var code = _qeInfoCode;
var msgEl = document.getElementById('qe-modal-msg');
if (!code) return;
var names = { shoot: 'عکس‌برداری', design: 'طراحی‌شده', ready: 'آماده/چاپ', delivered: 'تحویل داده شد' };
if (!confirm('تاریخ ' + names[key] + ' کد ' + code + ' حذف شود؟')) return;
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال حذف...</span>';
var savedRec = null;
waitForFb('_fbGetReadyHistory')().then(function(history) {
history = history || [];
var hidx = -1;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === code) { hidx = i; break; } }
if (hidx === -1) throw new Error('رکورد این کد پیدا نشد');
var rec = history[hidx];
if (key === 'shoot') {
var list = Array.isArray(rec.shootDates) ? rec.shootDates.slice() : (rec.shootDate ? [rec.shootDate] : []);
list.splice(idx, 1);
delete rec.shootDate;
if (list.length) rec.shootDates = list; else delete rec.shootDates;
} else if (key === 'design') {
delete rec.date;
} else if (key === 'ready') {
delete rec.readyDate;
} else if (key === 'delivered') {
delete rec.deliveredDate;
}
var hasAny = rec.date || rec.readyDate || rec.deliveredDate || rec.vipTarget || rec.wasVip || (Array.isArray(rec.shootDates) && rec.shootDates.length) || rec.shootDate;
if (!hasAny) { history.splice(hidx, 1); savedRec = null; } else { savedRec = rec; }
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
msgEl.innerHTML = '<span style="color:#16a34a">✅ حذف شد</span>';
qeInfoRender(code, savedRec);
loadReadyHistoryTable && loadReadyHistoryTable();
if (typeof loadCustomerReadyHistory === 'function') loadCustomerReadyHistory();
if (typeof loadCustomerVipList === 'function') loadCustomerVipList();
setTimeout(function(){ if (msgEl.innerHTML.indexOf('✅') !== -1) msgEl.innerHTML = ''; }, 1500);
}).catch(function(e){ msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: '+(e.message||e)+'</span>'; });
}
function markCodeAsDelivered() {
var toEn = function(s){ return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var val = document.getElementById('admin-mark-delivered-code').value.trim();
var msgEl = document.getElementById('admin-ready-msg');
var code = parseInt(toEn(val), 10);
if (isNaN(code) || code <= 0) { msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>'; return; }
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ثبت...</div>';
function todayJalali() {
var d = new Date();
try {
var parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
var y='',m='',dd='';
parts.forEach(function(p){if(p.type==='year')y=p.value;else if(p.type==='month')m=p.value;else if(p.type==='day')dd=p.value;});
var e=function(s){return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;});};
return e(y)+'/'+e(m)+'/'+e(dd);
} catch(ex) { var jd=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate()); return jd[0]+'/'+(jd[1]<10?'0':'')+jd[1]+'/'+(jd[2]<10?'0':'')+jd[2]; }
}
waitForFb('_fbGetReadyHistory')().then(function(history) {
var idx = -1;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === code) { idx = i; break; } }
if (idx === -1) { history.push({ code: String(code), deliveredDate: todayJalali() }); idx = history.length - 1; }
else { history[idx].deliveredDate = todayJalali(); }
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ کد ' + code + ' به عنوان تحویل داده شده ثبت شد</div>';
document.getElementById('admin-mark-delivered-code').value = '';
loadReadyHistoryTable();
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e){ if(e!=='notfound') msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: '+(e.message||e)+'</div>'; });
}
function clearCodeDeliveredDate() {
var toEn = function(s){ return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var val = document.getElementById('admin-clear-delivered-code').value.trim();
var msgEl = document.getElementById('admin-ready-msg');
var code = parseInt(toEn(val), 10);
if (isNaN(code) || code <= 0) { msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>'; return; }
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال حذف...</div>';
waitForFb('_fbGetReadyHistory')().then(function(history) {
var idx = -1;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === code) { idx = i; break; } }
if (idx === -1) { msgEl.innerHTML = '<div class="alert alert-warning">⚠️ این کد در تاریخچه یافت نشد</div>'; return Promise.reject('notfound'); }
if (!history[idx].deliveredDate) { msgEl.innerHTML = '<div class="alert alert-warning">⚠️ این کد تاریخ تحویل ندارد</div>'; return Promise.reject('notfound'); }
delete history[idx].deliveredDate;
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ تاریخ تحویل کد ' + code + ' حذف شد</div>';
document.getElementById('admin-clear-delivered-code').value = '';
loadReadyHistoryTable();
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e){ if(e!=='notfound') msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: '+(e.message||e)+'</div>'; });
}
function markCodeAsReady() {
var toEn = function(s){ return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var val = document.getElementById('admin-mark-ready-code').value.trim();
var msgEl = document.getElementById('admin-ready-msg');
var code = parseInt(toEn(val), 10);
if (isNaN(code) || code <= 0) {
msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>';
return;
}
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ثبت...</div>';
function todayJalali() {
var d = new Date();
try {
var parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
var y='',m='',dd='';
parts.forEach(function(p){if(p.type==='year')y=p.value;else if(p.type==='month')m=p.value;else if(p.type==='day')dd=p.value;});
var e=function(s){return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;});};
return e(y)+'/'+e(m)+'/'+e(dd);
} catch(ex) {
var jd=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate());
return jd[0]+'/'+(jd[1]<10?'0':'')+jd[1]+'/'+(jd[2]<10?'0':'')+jd[2];
}
}
waitForFb('_fbGetReadyHistory')().then(function(history) {
var idx = -1;
for (var i = 0; i < history.length; i++) {
if (parseInt(history[i].code, 10) === code) { idx = i; break; }
}
if (idx === -1) { history.push({ code: String(code), readyDate: todayJalali() }); idx = history.length - 1; }
else { history[idx].readyDate = todayJalali(); }
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ کد ' + code + ' به عنوان آماده/چاپ شده ثبت شد</div>';
document.getElementById('admin-mark-ready-code').value = '';
loadReadyHistoryTable();
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e){ if(e!=='notfound') msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: '+(e.message||e)+'</div>'; });
}
function clearCodeReadyDate() {
var toEn = function(s){ return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var val = document.getElementById('admin-clear-ready-code').value.trim();
var msgEl = document.getElementById('admin-ready-msg');
var code = parseInt(toEn(val), 10);
if (isNaN(code) || code <= 0) {
msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>';
return;
}
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال حذف...</div>';
waitForFb('_fbGetReadyHistory')().then(function(history) {
var idx = -1;
for (var i = 0; i < history.length; i++) {
if (parseInt(history[i].code, 10) === code) { idx = i; break; }
}
if (idx === -1) {
msgEl.innerHTML = '<div class="alert alert-warning">⚠️ این کد در تاریخچه یافت نشد</div>';
return Promise.reject('notfound');
}
if (!history[idx].readyDate) {
msgEl.innerHTML = '<div class="alert alert-warning">⚠️ این کد تاریخ آماده/چاپ ندارد</div>';
return Promise.reject('notfound');
}
delete history[idx].readyDate;
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ تاریخ آماده/چاپ کد ' + code + ' حذف شد</div>';
document.getElementById('admin-clear-ready-code').value = '';
loadReadyHistoryTable();
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e){ if(e!=='notfound') msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: '+(e.message||e)+'</div>'; });
}
function clearCodeDesignDate() {
var toEn = function(s){ return s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var val = document.getElementById('admin-clear-design-code').value.trim();
var msgEl = document.getElementById('admin-ready-msg');
var code = parseInt(toEn(val), 10);
if (isNaN(code) || code <= 0) {
msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>';
return;
}
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال حذف...</div>';
waitForFb('_fbGetReadyHistory')().then(function(history) {
var idx = -1;
for (var i = 0; i < history.length; i++) {
if (parseInt(history[i].code, 10) === code) { idx = i; break; }
}
if (idx === -1) {
msgEl.innerHTML = '<div class="alert alert-warning">⚠️ این کد در تاریخچه یافت نشد</div>';
return Promise.reject('notfound');
}
if (!history[idx].date) {
msgEl.innerHTML = '<div class="alert alert-warning">⚠️ این کد تاریخ طراحی ندارد</div>';
return Promise.reject('notfound');
}
delete history[idx].date;
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ تاریخ طراحی کد ' + code + ' حذف شد</div>';
document.getElementById('admin-clear-design-code').value = '';
loadReadyHistoryTable();
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e){ if(e!=='notfound') msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: '+(e.message||e)+'</div>'; });
}
function renderReadyHistoryTable(history) {
var wrap = document.getElementById('ready-history-table-wrap');
if (!wrap) return;
if (!history || !history.length) {
wrap.innerHTML = '<p style="text-align:center;color:var(--gray);font-size:0.82rem;padding:10px">هنوز کدی ثبت نشده</p>';
return;
}
var sorted = history.slice().sort(function(a,b){ return b.code - a.code; });
var rows = sorted.map(function(r){
var shootDatesArr = getShootDatesArray(r);
var shootCell = shootDatesArr.length
? '<td style="padding:4px 1px;text-align:center;color:#7c3aed;font-size:0.58rem;font-weight:700;direction:ltr;white-space:nowrap">📸 ' + String(shootDatesArr[shootDatesArr.length-1]).replace(/-/g,'/') + (shootDatesArr.length > 1 ? ' <span style="color:#a855f7">+' + toFarsiNum(shootDatesArr.length-1) + '</span>' : '') + '</td>'
: '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
var readyCell = r.readyDate
? '<td style="padding:4px 1px;text-align:center;color:#16a34a;font-size:0.58rem;font-weight:700;direction:ltr;white-space:nowrap">✅ ' + r.readyDate + '</td>'
: '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
var deliveredCell = r.deliveredDate
? '<td style="padding:4px 1px;text-align:center;color:#dc2626;font-size:0.58rem;font-weight:700;direction:ltr;white-space:nowrap">✔️ ' + r.deliveredDate + '</td>'
: '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
var designCell = r.date
? '<td style="padding:4px 1px;text-align:center;color:var(--gray);font-size:0.6rem;direction:ltr;white-space:nowrap">' + r.date + '</td>'
: '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
var vipCell;
if (r.vipTarget && !r.deliveredDate) {
var vd = _vipDaysRemaining(r.vipTarget);
var vLabel = (vd === null) ? r.vipTarget : (vd > 0 ? (toFarsiNum(vd) + 'D') : (vd === 0 ? 'امروز' : 'دیر'));
vipCell = '<td style="padding:4px 1px;text-align:center;font-size:0.55rem;white-space:nowrap"><span style="background:linear-gradient(135deg,#ec4899,#f59e0b);color:#fff;border-radius:20px;padding:1px 4px;font-weight:800;white-space:nowrap">⭐' + vLabel + '</span></td>';
} else if (r.wasVip) {
var wvd = r.vipCompletedDaysLeft;
var wvLabel = (wvd === null || wvd === undefined) ? 'VIP' : (wvd >= 0 ? ('+' + toFarsiNum(wvd)) : toFarsiNum(wvd));
vipCell = '<td style="padding:4px 1px;text-align:center;font-size:0.55rem;white-space:nowrap"><span title="این کد VIP بود" style="display:inline-flex;align-items:center;gap:3px;white-space:nowrap"><span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;font-size:0.32rem;font-weight:900;line-height:1;box-shadow:0 1px 3px rgba(217,119,6,0.4)">VIP</span><span style="font-weight:800;color:#92400e">' + wvLabel + '</span></span></td>';
} else {
vipCell = '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
}
return '<tr>' +
'<td style="padding:4px 1px;text-align:center;font-weight:800;color:var(--blue);font-size:0.68rem;white-space:nowrap">' + r.code + (r.misc ? ' <span style="font-size:0.5rem;background:#fce7f3;color:#be185d;border-radius:5px;padding:0 3px;font-weight:700">متف</span>' : '') + '</td>' +
shootCell +
designCell +
readyCell +
deliveredCell +
vipCell +
'</tr>';
}).join('');
wrap.innerHTML =
'<table style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:0.6rem">' +
'<colgroup>' +
'<col style="width:13%">' +
'<col style="width:19%">' +
'<col style="width:19%">' +
'<col style="width:19%">' +
'<col style="width:19%">' +
'<col style="width:11%">' +
'</colgroup>' +
'<thead><tr style="background:rgba(56,189,248,0.18);color:#0369a1">' +
'<th style="padding:5px 1px;text-align:center;border-radius:8px 0 0 0;font-size:0.55rem;white-space:nowrap">کد</th>' +
'<th style="padding:5px 1px;text-align:center;font-size:0.5rem;white-space:nowrap">عکسبرداری</th>' +
'<th style="padding:5px 1px;text-align:center;font-size:0.5rem;white-space:nowrap">طراحی شده</th>' +
'<th style="padding:5px 1px;text-align:center;font-size:0.48rem;white-space:nowrap">آماده/چاپ</th>' +
'<th style="padding:5px 1px;text-align:center;font-size:0.48rem;white-space:nowrap">تحویل شد</th>' +
'<th style="padding:5px 1px;text-align:center;border-radius:0 8px 0 0;font-size:0.55rem;white-space:nowrap">VIP</th>' +
'</tr></thead>' +
'<tbody>' + rows + '</tbody>' +
'</table>';
}
function getShootDatesArray(r) {
if (!r) return [];
if (Array.isArray(r.shootDates)) return r.shootDates.filter(Boolean);
if (r.shootDate) return [r.shootDate];
return [];
}
function addShootDateToReadyHistory(code, shootDate) {
if (!code) return Promise.resolve();
return waitForFb('_fbGetReadyHistory')().then(function(history) {
history = history || [];
var idx = -1;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === parseInt(code,10)) { idx = i; break; } }
if (idx === -1) {
history.push({ code: code, shootDates: shootDate ? [shootDate] : [] });
} else {
var existing = getShootDatesArray(history[idx]);
if (existing.length === 0) {
history[idx].shootDates = shootDate ? [shootDate] : [];
delete history[idx].shootDate;
} else if (shootDate && existing.indexOf(shootDate) === -1) {
var prevList = existing.map(function(d){ return String(d).replace(/-/g,'/'); }).join('، ');
var again = confirm('برای کد ' + code + ' قبلاً تاریخ عکسبرداری ثبت شده (' + prevList + ').\n\nآیا این کد مجدداً عکسبرداری شده است؟');
if (!again) return Promise.resolve();
existing.push(shootDate);
history[idx].shootDates = existing;
delete history[idx].shootDate;
} else {
return Promise.resolve();
}
}
return waitForFb('_fbSetReadyHistory')(history);
}).then(function(){
if (typeof loadReadyHistoryTable === 'function') loadReadyHistoryTable();
if (typeof loadCustomerReadyHistory === 'function') loadCustomerReadyHistory();
}).catch(function(e){ console.error('خطا در ثبت تاریخ عکس‌برداری:', e); });
}
function loadReadyHistoryTable() {
var wrap = document.getElementById('ready-history-table-wrap');
if (!wrap) return;
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetReadyHistory')().then(function(history){
renderReadyHistoryTable(history);
}).catch(function(){ wrap.innerHTML = '<p style="text-align:center;color:var(--gray);font-size:0.82rem">خطا در بارگذاری</p>'; });
}
function _parseJalaliStr(s) {
if (!s) return null;
var toEn = function(x){ return String(x).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var parts = toEn(s).split(/[-\/]/);
if (parts.length !== 3) return null;
var jy = parseInt(parts[0],10), jm = parseInt(parts[1],10), jd = parseInt(parts[2],10);
if (!jy || !jm || !jd) return null;
return [jy, jm, jd];
}
function _vipDaysRemaining(targetJalaliStr) {
var p = _parseJalaliStr(targetJalaliStr);
if (!p) return null;
try {
var g = jalaliToGregorian(p[0], p[1], p[2]);
var target = new Date(g[0], g[1]-1, g[2]);
var now = new Date();
var todayOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
var targetOnly = new Date(target.getFullYear(), target.getMonth(), target.getDate());
return Math.round((targetOnly - todayOnly) / (1000*60*60*24));
} catch(e) { return null; }
}
function _vipTargetFromDays(days) {
var n = new Date();
var future = new Date(n.getFullYear(), n.getMonth(), n.getDate() + days);
var j = toJalali(future.getFullYear(), future.getMonth()+1, future.getDate());
return j[0] + '/' + pad(j[1]) + '/' + pad(j[2]);
}
function saveVipTarget(code, targetJalaliStr, daysCount, msgElId, onDone) {
var msgEl = msgElId ? document.getElementById(msgElId) : null;
if (msgEl) msgEl.innerHTML = '<span style="color:#be185d">⏳ در حال ثبت...</span>';
waitForFb('_fbGetReadyHistory')().then(function(history) {
var idx = -1;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === parseInt(code,10)) { idx = i; break; } }
if (idx === -1) {
history.push({ code: String(code), vipTarget: targetJalaliStr, vipDays: daysCount || null });
} else {
history[idx].vipTarget = targetJalaliStr;
history[idx].vipDays = daysCount || null;
}
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
if (msgEl) msgEl.innerHTML = '<span style="color:#16a34a">✅ کد ' + code + ' به لیست VIP اضافه شد (' + targetJalaliStr + ')</span>';
if (typeof loadReadyHistoryTable === 'function') loadReadyHistoryTable();
if (typeof loadCustomerReadyHistory === 'function') loadCustomerReadyHistory();
if (typeof loadCustomerVipList === 'function') loadCustomerVipList();
if (onDone) onDone();
}).catch(function(e){
if (msgEl) msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + (e.message||e) + '</span>';
});
}
function removeVipTarget(code, msgElId, onDone) {
var msgEl = msgElId ? document.getElementById(msgElId) : null;
if (msgEl) msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال حذف...</span>';
waitForFb('_fbGetReadyHistory')().then(function(history) {
var idx = -1;
for (var i = 0; i < history.length; i++) { if (parseInt(history[i].code,10) === parseInt(code,10)) { idx = i; break; } }
if (idx === -1 || !history[idx].vipTarget) {
if (msgEl) msgEl.innerHTML = '<span style="color:#b45309">⚠️ این کد در لیست VIP نبود</span>';
return Promise.reject('notfound');
}
delete history[idx].vipTarget;
delete history[idx].vipDays;
return waitForFb('_fbSetReadyHistory')(history);
}).then(function() {
if (msgEl) msgEl.innerHTML = '<span style="color:#16a34a">✅ کد ' + code + ' از لیست VIP حذف شد</span>';
if (typeof loadReadyHistoryTable === 'function') loadReadyHistoryTable();
if (typeof loadCustomerReadyHistory === 'function') loadCustomerReadyHistory();
if (typeof loadCustomerVipList === 'function') loadCustomerVipList();
if (onDone) onDone();
}).catch(function(e){ if (e !== 'notfound' && msgEl) msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + (e.message||e) + '</span>'; });
}
function adminSetVipDays() {
var toEn = function(s){ return String(s).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var code = parseInt(toEn(document.getElementById('admin-vip-code').value.trim()), 10);
var days = parseInt(toEn(document.getElementById('admin-vip-days').value.trim()), 10);
var msgEl = document.getElementById('admin-ready-msg');
if (isNaN(code) || code <= 0) { msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>'; return; }
if (isNaN(days) || days <= 0) { msgEl.innerHTML = '<div class="alert alert-error">❌ تعداد روز معتبر نیست</div>'; return; }
var target = _vipTargetFromDays(days);
saveVipTarget(code, target, days, 'admin-ready-msg', function(){
document.getElementById('admin-vip-code').value = '';
document.getElementById('admin-vip-days').value = '';
setTimeout(function(){ msgEl.innerHTML=''; }, 3000);
});
}
function adminClearVip() {
var toEn = function(s){ return String(s).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var code = parseInt(toEn(document.getElementById('admin-vip-clear-code').value.trim()), 10);
var msgEl = document.getElementById('admin-ready-msg');
if (isNaN(code) || code <= 0) { msgEl.innerHTML = '<div class="alert alert-error">❌ کد معتبر نیست</div>'; return; }
removeVipTarget(code, 'admin-ready-msg', function(){
document.getElementById('admin-vip-clear-code').value = '';
setTimeout(function(){ msgEl.innerHTML=''; }, 2500);
});
}
var _vipCalYear = null, _vipCalMonth = null;
function openVipSetPopup() {
var meta = window._currentReceiptMeta || {};
var overlay = document.getElementById('vip-set-overlay');
var codeLine = document.getElementById('vip-set-code-line');
if (codeLine) codeLine.textContent = 'کد: ' + (meta.code || '—') + (meta.name ? ' — ' + meta.name : '');
var daysInput = document.getElementById('vip-days-input');
if (daysInput) daysInput.value = '';
var msgEl = document.getElementById('vip-set-msg');
if (msgEl) msgEl.innerHTML = '';
var calWrap = document.getElementById('vip-cal-wrap');
if (calWrap) calWrap.style.display = 'none';
if (overlay) overlay.style.display = 'flex';
}
function closeVipSetPopup() {
var overlay = document.getElementById('vip-set-overlay');
if (overlay) overlay.style.display = 'none';
}
function submitVipDaysFromForm() {
var meta = window._currentReceiptMeta || {};
var toEn = function(s){ return String(s).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}); };
var days = parseInt(toEn(document.getElementById('vip-days-input').value.trim()), 10);
var msgEl = document.getElementById('vip-set-msg');
if (!meta.code) { msgEl.innerHTML = '<span style="color:#dc2626">❌ کدی برای این فرم یافت نشد</span>'; return; }
if (isNaN(days) || days <= 0) { msgEl.innerHTML = '<span style="color:#dc2626">❌ تعداد روز معتبر نیست</span>'; return; }
var target = _vipTargetFromDays(days);
saveVipTarget(meta.code, target, days, 'vip-set-msg', function(){
setTimeout(function(){ closeVipSetPopup(); }, 1200);
});
}
function toggleVipCalendarPicker() {
var wrap = document.getElementById('vip-cal-wrap');
if (!wrap) return;
var show = wrap.style.display === 'none';
wrap.style.display = show ? 'block' : 'none';
if (show) {
var today = getTodayJalali();
_vipCalYear = today[0];
_vipCalMonth = today[1];
renderVipCalPicker();
}
}
function vipCalChangeMonth(dir) {
_vipCalMonth += dir;
if (_vipCalMonth > 12) { _vipCalMonth = 1; _vipCalYear++; }
if (_vipCalMonth < 1)  { _vipCalMonth = 12; _vipCalYear--; }
renderVipCalPicker();
}
function renderVipCalPicker() {
var titleEl = document.getElementById('vip-cal-title');
if (titleEl) titleEl.textContent = PERSIAN_MONTHS[_vipCalMonth-1] + ' ' + toFarsiNum(_vipCalYear);
var grid = document.getElementById('vip-cal-grid');
if (!grid) return;
var dayNames = grid.querySelectorAll('.cal-day-name');
grid.innerHTML = '';
dayNames.forEach(function(dn){ grid.appendChild(dn); });
var firstDow = getDayOfWeek(_vipCalYear, _vipCalMonth, 1);
var daysInM = jalaliDaysInMonth(_vipCalYear, _vipCalMonth);
var today = getTodayJalali();
for (var e = 0; e < firstDow; e++) {
var emp = document.createElement('div');
emp.className = 'cal-day empty';
grid.appendChild(emp);
}
for (var d = 1; d <= daysInM; d++) {
var cell = document.createElement('div');
cell.className = 'cal-day';
cell.textContent = toFarsiNum(d);
var isPast = (_vipCalYear < today[0]) ||
(_vipCalYear === today[0] && _vipCalMonth < today[1]) ||
(_vipCalYear === today[0] && _vipCalMonth === today[1] && d < today[2]);
if (isPast) {
cell.classList.add('disabled');
} else {
(function(jy,jm,jd){
cell.onclick = function(){ selectVipCalDay(jy,jm,jd); };
})(_vipCalYear, _vipCalMonth, d);
}
grid.appendChild(cell);
}
}
function selectVipCalDay(jy, jm, jd) {
var meta = window._currentReceiptMeta || {};
var msgEl = document.getElementById('vip-set-msg');
if (!meta.code) { msgEl.innerHTML = '<span style="color:#dc2626">❌ کدی برای این فرم یافت نشد</span>'; return; }
var target = jy + '/' + pad(jm) + '/' + pad(jd);
var days = _vipDaysRemaining(target);
saveVipTarget(meta.code, target, days, 'vip-set-msg', function(){
setTimeout(function(){ closeVipSetPopup(); }, 1200);
});
}
function loadCustomerVipList() {
var tbody = document.getElementById('customer-vip-tbody');
var wrap = document.getElementById('customer-vip-wrap');
if (!tbody || !wrap) return;
waitForFb('_fbGetReadyHistory')().then(function(history){
var list = (history || []).filter(function(r){ return r && r.vipTarget && !r.deliveredDate; });
list.forEach(function(r){ r._daysLeft = _vipDaysRemaining(r.vipTarget); });
list.sort(function(a,b){
var av = (a._daysLeft === null) ? 999999 : a._daysLeft;
var bv = (b._daysLeft === null) ? 999999 : b._daysLeft;
return av - bv;
});
if (!list.length) {
wrap.style.display = 'none';
return;
}
wrap.style.display = 'block';
tbody.innerHTML = list.map(function(r){
var dl = r._daysLeft;
var badge, badgeColor;
if (dl === null) { badge = '—'; badgeColor = '#9ca3af'; }
else if (dl > 0)  { badge = (dl <= 3 ? '⚠️ ' : '') + toFarsiNum(dl) + ' Day'; badgeColor = (dl <= 3) ? '#dc2626' : (dl <= 5 ? '#b45309' : '#374151'); }
else if (dl === 0){ badge = '⚠️ Today'; badgeColor = '#dc2626'; }
else              { badge = '⚠️ -' + toFarsiNum(Math.abs(dl)) + ' Day'; badgeColor = '#dc2626'; }
return '<tr>' +
'<td style="padding:4px 6px;text-align:center;font-weight:700;color:#374151;border-bottom:1px solid #f8fafc">' + r.code + '</td>' +
'<td style="padding:4px 6px;text-align:center;color:' + badgeColor + ';font-weight:700;border-bottom:1px solid #f8fafc">' + badge + '</td>' +
'</tr>';
}).join('');
}).catch(function(){ wrap.style.display = 'none'; });
}
function openActiveDiscounts() {
hideAllPages();
_navPush('discount-page');
var pg = document.getElementById('discount-page');
pg.style.display = 'flex';
loadDiscountContent('discount-content-wrap');
}
function loadDiscountContent(wrapId) {
var wrap = document.getElementById(wrapId);
if (!wrap) return;
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetDiscount')().then(function(text) {
if (text) {
wrap.innerHTML = '<div style="background:#fff0f8;border:2px solid var(--pink-light);border-radius:13px;padding:18px;font-size:1rem;font-weight:700;color:var(--text);line-height:1.9;text-align:right">' + esc(text) + '</div>';
} else {
wrap.innerHTML = '<p style="text-align:center;color:var(--gray);padding:18px;font-size:0.88rem">در حال حاضر تخفیف فعالی وجود ندارد</p>';
}
}).catch(function(){ wrap.innerHTML = '<p style="text-align:center;color:var(--gray);padding:14px">خطا در بارگذاری</p>'; });
}
function saveAdminDiscount() {
var text = document.getElementById('admin-discount-text').value.trim();
var msgEl = document.getElementById('admin-discount-msg');
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ذخیره...</div>';
waitForFb('_fbSetDiscount')(text).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ تخفیف ذخیره شد</div>';
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e){ msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + e.message + '</div>'; });
}
function clearAdminDiscount() {
if (!confirm('تخفیف حذف شود؟')) return;
document.getElementById('admin-discount-text').value = '';
saveAdminDiscount();
}
function openVipPlans() {
hideAllPages();
_navPush('vip-page');
var pg = document.getElementById('vip-page');
pg.style.display = 'flex';
loadVipContent('vip-content-wrap');
}
function loadVipContent(wrapId) {
var wrap = document.getElementById(wrapId);
if (!wrap) return;
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetVip')().then(function(text) {
if (text) {
wrap.innerHTML = '<div style="background:linear-gradient(135deg,#fff8f0,#fff0f8);border:2px solid #ffcc88;border-radius:13px;padding:18px;font-size:1rem;font-weight:700;color:var(--text);line-height:1.9;text-align:right">' + esc(text) + '</div>';
} else {
wrap.innerHTML = '<p style="text-align:center;color:var(--gray);padding:18px;font-size:0.88rem">طرح VIP فعلاً تعریف نشده است</p>';
}
}).catch(function(){ wrap.innerHTML = '<p style="text-align:center;color:var(--gray);padding:14px">خطا در بارگذاری</p>'; });
}
function saveAdminVip() {
var text = document.getElementById('admin-vip-text').value.trim();
var msgEl = document.getElementById('admin-vip-msg');
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ذخیره...</div>';
waitForFb('_fbSetVip')(text).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ طرح VIP ذخیره شد</div>';
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e){ msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + e.message + '</div>'; });
}
function clearAdminVip() {
if (!confirm('طرح VIP حذف شود؟')) return;
document.getElementById('admin-vip-text').value = '';
saveAdminVip();
}
var siteSettings = {};
function loadAdminGalleryList() {
var listEl = document.getElementById('admin-gallery-list');
if (!listEl) return;
listEl.innerHTML = '<div style="color:var(--gray);font-size:0.8rem">⏳ در حال بارگذاری...</div>';
waitForFb('_fbGetGalleryPhotos')().then(function(photos) {
_adminGalleryPhotos = photos || [];
renderAdminGalleryList();
}).catch(function() {
listEl.innerHTML = '<div style="color:#dc2626;font-size:0.8rem">❌ خطا در بارگذاری گالری</div>';
});
}
var _adminGalleryPhotos = [];
function renderAdminGalleryList() {
var listEl = document.getElementById('admin-gallery-list');
if (!listEl) return;
if (!_adminGalleryPhotos.length) {
listEl.innerHTML = '<div style="color:var(--gray);font-size:0.8rem">هنوز عکسی اضافه نشده</div>';
return;
}
listEl.innerHTML = _adminGalleryPhotos.map(function(p, idx) {
return '<div style="position:relative;width:88px">' +
'<img src="' + esc(p.url) + '" style="width:88px;height:88px;object-fit:cover;border-radius:9px;border:1.5px solid #e5e7eb">' +
'<button onclick="adminDeleteGalleryPhoto(\'' + p.id + '\')" title="حذف" style="position:absolute;top:-6px;left:-6px;width:20px;height:20px;background:#ef4444;color:#fff;border:2px solid #fff;border-radius:50%;font-size:0.65rem;cursor:pointer;padding:0;line-height:1">✕</button>' +
'<input type="text" value="' + esc(p.caption || '') + '" placeholder="عنوان عکس" onchange="adminUpdateGalleryCaption(\'' + p.id + '\', this.value)" style="width:88px;margin-top:4px;font-size:0.62rem;padding:4px 3px;border:1px solid #cbd5e1;border-radius:6px;font-family:inherit;text-align:center;box-sizing:border-box">' +
'<div style="display:flex;justify-content:center;gap:3px;margin-top:3px">' +
(idx > 0 ? '<button onclick="adminMoveGalleryPhoto(\'' + p.id + '\',-1)" title="جابه‌جایی به قبل" style="width:22px;height:18px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:4px;font-size:0.65rem;cursor:pointer;padding:0">◀</button>' : '') +
(idx < _adminGalleryPhotos.length - 1 ? '<button onclick="adminMoveGalleryPhoto(\'' + p.id + '\',1)" title="جابه‌جایی به بعد" style="width:22px;height:18px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:4px;font-size:0.65rem;cursor:pointer;padding:0">▶</button>' : '') +
'</div>' +
'</div>';
}).join('');
}
function adminUpdateGalleryCaption(id, val) {
var p = _adminGalleryPhotos.find(function(x){ return x.id === id; });
if (!p) return;
p.caption = (val || '').trim();
waitForFb('_fbSetGalleryPhotos')(_adminGalleryPhotos).catch(function(){});
}
function adminAddGalleryPhoto() {
var fileInput = document.getElementById('admin-gallery-file');
var captionInput = document.getElementById('admin-gallery-caption');
var msgEl = document.getElementById('admin-gallery-msg');
var btn = document.getElementById('admin-gallery-add-btn');
if (!fileInput || !fileInput.files || !fileInput.files[0]) {
msgEl.innerHTML = '<span style="color:#dc2626">❌ ابتدا یک عکس انتخاب کنید</span>';
return;
}
var file = fileInput.files[0];
var caption = (captionInput && captionInput.value || '').trim();
btn.disabled = true;
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال آپلود عکس...</span>';
waitForFb('_sbUploadGalleryPhoto')(file).then(function(url) {
var newPhoto = { id: Date.now() + '_' + Math.random().toString(36).slice(2,8), url: url, caption: caption };
_adminGalleryPhotos.push(newPhoto);
return waitForFb('_fbSetGalleryPhotos')(_adminGalleryPhotos);
}).then(function() {
msgEl.innerHTML = '<span style="color:#16a34a">✅ عکس اضافه شد</span>';
fileInput.value = '';
if (captionInput) captionInput.value = '';
renderAdminGalleryList();
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e) {
msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا در آپلود: ' + (e.message || e) + ' — مطمئن شوید باکت «gallery-photos» در Supabase Storage ساخته و Public شده باشد</span>';
}).finally(function() {
btn.disabled = false;
});
}
function adminDeleteGalleryPhoto(id) {
if (!confirm('این عکس از گالری حذف شود؟')) return;
_adminGalleryPhotos = _adminGalleryPhotos.filter(function(p){ return p.id !== id; });
waitForFb('_fbSetGalleryPhotos')(_adminGalleryPhotos).then(function() {
renderAdminGalleryList();
}).catch(function(e) {
document.getElementById('admin-gallery-msg').innerHTML = '<span style="color:#dc2626">❌ خطا: ' + (e.message||e) + '</span>';
});
}
function adminMoveGalleryPhoto(id, dir) {
var idx = _adminGalleryPhotos.findIndex(function(p){ return p.id === id; });
var newIdx = idx + dir;
if (idx === -1 || newIdx < 0 || newIdx >= _adminGalleryPhotos.length) return;
var tmp = _adminGalleryPhotos[idx];
_adminGalleryPhotos[idx] = _adminGalleryPhotos[newIdx];
_adminGalleryPhotos[newIdx] = tmp;
renderAdminGalleryList();
waitForFb('_fbSetGalleryPhotos')(_adminGalleryPhotos).catch(function(){});
}
function toggleParticleColorPicker() {
var mode = (document.getElementById('admin-particle-color-mode') || {}).value || 'multi';
var wrap = document.getElementById('admin-particle-color-wrap');
if (wrap) wrap.style.display = (mode === 'single') ? 'block' : 'none';
}
function saveParticleSettings() {
var msgEl = document.getElementById('admin-particle-settings-msg');
var colorMode = (document.getElementById('admin-particle-color-mode') || {}).value || 'multi';
var color = (document.getElementById('admin-particle-color') || {}).value || '#38bdf8';
var style = (document.getElementById('admin-particle-style') || {}).value || 'float';
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال ذخیره...</span>';
var merged = Object.assign({}, siteSettings, { headerParticleColorMode: colorMode, headerParticleColor: color, headerParticleStyle: style });
waitForFb('_fbSetSiteSettings')(merged).then(function() {
siteSettings = merged;
msgEl.innerHTML = '<span style="color:#16a34a">✅ تنظیمات ذرات نور ذخیره شد</span>';
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e) {
msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + (e.message||e) + '</span>';
});
}
function saveGallerySettings() {
var msgEl = document.getElementById('admin-gallery-settings-msg');
var effect = (document.getElementById('admin-gallery-effect') || {}).value || 'fade';
var interval = parseFloat((document.getElementById('admin-gallery-interval') || {}).value) || 3.5;
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال ذخیره...</span>';
var merged = Object.assign({}, siteSettings, { galleryEffect: effect, galleryInterval: interval });
waitForFb('_fbSetSiteSettings')(merged).then(function() {
siteSettings = merged;
msgEl.innerHTML = '<span style="color:#16a34a">✅ تنظیمات گالری ذخیره شد</span>';
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e) {
msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + (e.message||e) + '</span>';
});
}
function savePrintReminderTemplate() {
var msgEl = document.getElementById('print-reminder-template-msg');
var text = (document.getElementById('admin-print-reminder-template') || {}).value || '';
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال ذخیره...</span>';
var merged = Object.assign({}, siteSettings, { printReminderSmsTemplate: text });
waitForFb('_fbSetSiteSettings')(merged).then(function() {
siteSettings = merged;
msgEl.innerHTML = '<span style="color:#16a34a">✅ ذخیره شد</span>';
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e) {
msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + (e.message||e) + '</span>';
});
}
function adminLoadSiteSettings() {
waitForFb('_fbGetSiteSettings')().then(function(s) {
siteSettings = s || {};
var el = function(id){ return document.getElementById(id); };
if (el('admin-gallery-effect'))   el('admin-gallery-effect').value   = siteSettings.galleryEffect || 'fade';
if (el('admin-gallery-interval')) el('admin-gallery-interval').value = siteSettings.galleryInterval || 3.5;
if (typeof loadAdminGalleryList === 'function') loadAdminGalleryList();
if (el('admin-print-reminder-template')) el('admin-print-reminder-template').value = siteSettings.printReminderSmsTemplate || '';
if (el('admin-particle-color-mode')) el('admin-particle-color-mode').value = siteSettings.headerParticleColorMode || 'multi';
if (el('admin-particle-color'))      el('admin-particle-color').value      = siteSettings.headerParticleColor || '#38bdf8';
if (el('admin-particle-style'))      el('admin-particle-style').value      = siteSettings.headerParticleStyle || 'float';
if (typeof toggleParticleColorPicker === 'function') toggleParticleColorPicker();
if (el('admin-samples-links'))  el('admin-samples-links').value  = (siteSettings.samplesLinks  || []).join('\n');
if (el('admin-address-text'))   el('admin-address-text').value   = siteSettings.addressText   || '';
if (el('admin-address-links'))  el('admin-address-links').value  = (siteSettings.addressLinks  || []).join('\n');
if (el('admin-about-text'))     el('admin-about-text').value     = siteSettings.aboutText     || '';
if (el('admin-contact-phone'))  el('admin-contact-phone').value  = siteSettings.contactPhone  || '';
if (el('admin-filereq-link1'))  el('admin-filereq-link1').value  = siteSettings.fileReqLink1  || '';
if (el('admin-filereq-link2'))  el('admin-filereq-link2').value  = siteSettings.fileReqLink2  || '';
if (el('admin-sendfile-links')) el('admin-sendfile-links').value = (siteSettings.sendFileLinks || []).join('\n');
var curLogo = siteSettings.logoImage || (function(){
var existing = document.querySelector('.logo-img, .welcome-logo-img, .splash-logo-img');
return existing ? existing.src : '';
})();
if (el('admin-logo-current-preview')) el('admin-logo-current-preview').src = curLogo;
var hc = siteSettings.headerBgColor || '#ffffff';
if (el('admin-header-color'))      el('admin-header-color').value      = hc;
if (el('admin-header-color-text')) el('admin-header-color-text').value = hc;
if (el('admin-header-color-preview')) el('admin-header-color-preview').style.background = hc;
var cc = siteSettings.clockColor || '#1e293b';
if (el('admin-clock-color'))      el('admin-clock-color').value      = cc;
if (el('admin-clock-color-text')) el('admin-clock-color-text').value = cc;
if (el('admin-clock-color-preview')) el('admin-clock-color-preview').style.background = cc;
if (el('admin-sms-template'))    el('admin-sms-template').value    = siteSettings.smsReminderTemplate || '';
if (el('admin-auto-sms-enabled')) el('admin-auto-sms-enabled').checked = !!siteSettings.autoSmsReminderEnabled;
if (el('admin-auto-sms-hours'))   el('admin-auto-sms-hours').value     = siteSettings.autoSmsReminderHours || 3;
if (el('admin-birthday-sms-template')) el('admin-birthday-sms-template').value = siteSettings.birthdaySmsTemplate || '';
if (el('admin-birthday-sms-enabled'))  el('admin-birthday-sms-enabled').checked = !!siteSettings.birthdaySmsEnabled;
if (el('admin-header-titles-enabled')) el('admin-header-titles-enabled').checked = siteSettings.headerTitlesEnabled !== false;
var htOp = (siteSettings.headerTitlesOpacity !== undefined && siteSettings.headerTitlesOpacity !== null) ? siteSettings.headerTitlesOpacity : 1;
if (el('admin-header-titles-opacity')) el('admin-header-titles-opacity').value = htOp;
if (el('admin-header-titles-opacity-label')) el('admin-header-titles-opacity-label').textContent = Math.round(htOp*100) + '٪';
if (el('admin-banner-text'))              el('admin-banner-text').value              = siteSettings.bannerText || '';
var btc = siteSettings.bannerTextColor   || '#ffffff';
var bbc = siteSettings.bannerBorderColor || '#0ea5e9';
if (el('admin-banner-text-color'))        el('admin-banner-text-color').value        = btc;
if (el('admin-banner-text-color-text'))   el('admin-banner-text-color-text').value   = btc;
if (el('admin-banner-border-color'))      el('admin-banner-border-color').value      = bbc;
if (el('admin-banner-border-color-text')) el('admin-banner-border-color-text').value = bbc;
var bbgc = siteSettings.bannerBgColor || 'transparent';
if (el('admin-banner-bg-color-text')) el('admin-banner-bg-color-text').value = bbgc;
if (el('admin-banner-text-effect'))       el('admin-banner-text-effect').value       = siteSettings.bannerTextEffect   || 'none';
if (el('admin-banner-border-effect'))     el('admin-banner-border-effect').value     = siteSettings.bannerBorderEffect || 'solid';
previewBanner();
if (el('admin-marquee-text')) el('admin-marquee-text').value = siteSettings.marqueeText || '';
var mtc = siteSettings.marqueeTextColor || '#b45309';
var mbgc = siteSettings.marqueeBgColor  || '#fffbeb';
if (el('admin-marquee-text-color'))      el('admin-marquee-text-color').value      = mtc;
if (el('admin-marquee-text-color-text')) el('admin-marquee-text-color-text').value = mtc;
if (el('admin-marquee-bg-color'))         el('admin-marquee-bg-color').value         = (mbgc === 'transparent' ? '#ffffff' : mbgc);
if (el('admin-marquee-bg-color-text'))    el('admin-marquee-bg-color-text').value    = mbgc;
if (el('admin-marquee-speed')) {
var mspd = parseFloat(siteSettings.marqueeSpeed) || 1;
el('admin-marquee-speed').value = mspd;
if (el('admin-marquee-speed-label')) el('admin-marquee-speed-label').textContent = mspd.toFixed(1) + 'x';
}
var mdir = siteSettings.marqueeDirection || 'rtl';
var mdirRadio = document.querySelector('input[name="admin-marquee-direction"][value="' + mdir + '"]');
if (mdirRadio) mdirRadio.checked = true;
previewMarquee();
if (el('admin-marquee2-text')) el('admin-marquee2-text').value = siteSettings.marquee2Text || '';
var mtc2 = siteSettings.marquee2TextColor || '#0369a1';
var mbgc2 = siteSettings.marquee2BgColor  || '#f0f9ff';
if (el('admin-marquee2-text-color'))      el('admin-marquee2-text-color').value      = mtc2;
if (el('admin-marquee2-text-color-text')) el('admin-marquee2-text-color-text').value = mtc2;
if (el('admin-marquee2-bg-color'))         el('admin-marquee2-bg-color').value         = (mbgc2 === 'transparent' ? '#ffffff' : mbgc2);
if (el('admin-marquee2-bg-color-text'))    el('admin-marquee2-bg-color-text').value    = mbgc2;
if (el('admin-marquee2-speed')) {
var mspd2 = parseFloat(siteSettings.marquee2Speed) || 1;
el('admin-marquee2-speed').value = mspd2;
if (el('admin-marquee2-speed-label')) el('admin-marquee2-speed-label').textContent = mspd2.toFixed(1) + 'x';
}
var mdir2 = siteSettings.marquee2Direction || 'rtl';
var mdirRadio2 = document.querySelector('input[name="admin-marquee2-direction"][value="' + mdir2 + '"]');
if (mdirRadio2) mdirRadio2.checked = true;
previewMarquee2();
if (el('admin-wbtn-fx-type')) el('admin-wbtn-fx-type').value = siteSettings.wbtnFxType || 'pulse';
if (el('admin-wbtn-fx-speed')) {
var wspd = parseFloat(siteSettings.wbtnFxSpeed) || 1;
el('admin-wbtn-fx-speed').value = wspd;
if (el('admin-wbtn-fx-speed-label')) el('admin-wbtn-fx-speed-label').textContent = (wspd.toFixed(1).replace('.0','')) + ' ثانیه';
}
var wfxc = siteSettings.wbtnFxColor || '#38bdf8';
if (el('admin-wbtn-fx-color'))      el('admin-wbtn-fx-color').value      = wfxc;
if (el('admin-wbtn-fx-color-text')) el('admin-wbtn-fx-color-text').value = wfxc;
var lgeEnabled = !!siteSettings.logoGlowEnabled;
if (el('admin-logo-glow-enabled')) el('admin-logo-glow-enabled').checked = lgeEnabled;
if (el('admin-logo-glow-controls')) el('admin-logo-glow-controls').style.display = lgeEnabled ? 'block' : 'none';
if (el('admin-logo-glow-type')) el('admin-logo-glow-type').value = siteSettings.logoGlowType || 'pulse';
var lgc = siteSettings.logoGlowColor || '#f472b6';
if (el('admin-logo-glow-color'))      el('admin-logo-glow-color').value      = lgc;
if (el('admin-logo-glow-color-text')) el('admin-logo-glow-color-text').value = lgc;
if (el('admin-logo-glow-speed')) {
var lgspd = parseFloat(siteSettings.logoGlowSpeed) || 1.8;
el('admin-logo-glow-speed').value = lgspd;
if (el('admin-logo-glow-speed-label')) el('admin-logo-glow-speed-label').textContent = lgspd.toFixed(1) + ' ثانیه';
}
var sgc = siteSettings.statusGlowColor || '#38bdf8';
if (el('admin-status-glow-color'))      el('admin-status-glow-color').value      = sgc;
if (el('admin-status-glow-color-text')) el('admin-status-glow-color-text').value = sgc;
if (el('admin-sched-fx-type')) el('admin-sched-fx-type').value = siteSettings.schedFxType || 'pulse';
if (el('admin-sched-fx-speed')) {
var sfspd = parseFloat(siteSettings.schedFxSpeed) || 1.4;
el('admin-sched-fx-speed').value = sfspd;
if (el('admin-sched-fx-speed-label')) el('admin-sched-fx-speed-label').textContent = sfspd.toFixed(1) + ' ثانیه';
}
var sfxc = siteSettings.schedFxColor || '#38bdf8';
if (el('admin-sched-fx-color'))      el('admin-sched-fx-color').value      = sfxc;
if (el('admin-sched-fx-color-text')) el('admin-sched-fx-color-text').value = sfxc;
if (el('admin-receipt-next-code')) el('admin-receipt-next-code').value = siteSettings.receiptNextCode || 1;
if (el('admin-quick-entry-pass'))  el('admin-quick-entry-pass').value  = siteSettings.quickEntryPass || '';
if (el('admin-count-edit-pass'))   el('admin-count-edit-pass').value   = siteSettings.countEditPass  || '';
loadVcardAdminFields(siteSettings.atelierVcard || {});
applySiteSettings();
}).catch(function(){});
}
function loadVcardAdminFields(v) {
var el = function(id){ return document.getElementById(id); };
var defaults = {
fullname:  'آتلیه فرشتگان',
org:       'آتلیه فرشتگان خمینی‌شهر',
phone1:    '09103152393',
phone2:    '',
address:   'اصفهان، خمینی‌شهر، خیابان امام شمالی، جنب مسجد هاشمیه',
website:   '',
instagram: 'https://instagram.com/fereshteganphoto',
telegram:  '',
eitaa:     'https://eitaa.com/fereshteganphoto',
rubika:    ''
};
var data = Object.assign({}, defaults, v);
if (el('vcard-fullname'))  el('vcard-fullname').value  = data.fullname;
if (el('vcard-org'))       el('vcard-org').value       = data.org;
if (el('vcard-phone1'))    el('vcard-phone1').value    = data.phone1;
if (el('vcard-phone2'))    el('vcard-phone2').value    = data.phone2;
if (el('vcard-address'))   el('vcard-address').value   = data.address;
if (el('vcard-website'))   el('vcard-website').value   = data.website;
if (el('vcard-instagram')) el('vcard-instagram').value = data.instagram;
if (el('vcard-telegram'))  el('vcard-telegram').value  = data.telegram;
if (el('vcard-eitaa'))     el('vcard-eitaa').value     = data.eitaa;
if (el('vcard-rubika'))    el('vcard-rubika').value    = data.rubika;
var extras = v.extraFields || [];
var wrap = document.getElementById('vcard-extra-fields-wrap');
if (wrap) wrap.innerHTML = '';
_vcardExtraCount = 0;
extras.forEach(function(f) { addVcardExtraField(f.label, f.value); });
}
var _vcardExtraCount = 0;
function addVcardExtraField(labelVal, valueVal) {
_vcardExtraCount++;
var idx = _vcardExtraCount;
var wrap = document.getElementById('vcard-extra-fields-wrap');
if (!wrap) return;
var div = document.createElement('div');
div.id = 'vcard-extra-' + idx;
div.style.cssText = 'border:1.5px solid var(--pink-light);border-radius:11px;padding:12px;margin-bottom:10px;position:relative';
div.innerHTML =
'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">' +
'<div style="font-weight:700;font-size:0.85rem;color:var(--blue)">➕ فیلد دلخواه ' + idx + '</div>' +
'<button onclick="document.getElementById(\'vcard-extra-'+idx+'\').remove()" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:1rem;font-weight:700;padding:0;line-height:1">✕</button>' +
'</div>' +
'<div style="display:flex;gap:7px">' +
'<input type="text" class="form-control vcard-extra-label" placeholder="عنوان (مثلاً: واتساپ)" value="' + esc(labelVal||'') + '" style="flex:1;font-size:0.82rem">' +
'<input type="text" class="form-control vcard-extra-value" placeholder="مقدار (لینک یا شماره)" value="' + esc(valueVal||'') + '" dir="ltr" style="flex:2;font-size:0.82rem">' +
'</div>';
wrap.appendChild(div);
}
function getVcardData() {
var g = function(id){ var el=document.getElementById(id); return el?el.value.trim():''; };
var extras = [];
document.querySelectorAll('#vcard-extra-fields-wrap > div').forEach(function(div) {
var lbl = (div.querySelector('.vcard-extra-label')||{}).value||'';
var val = (div.querySelector('.vcard-extra-value')||{}).value||'';
if (lbl.trim() || val.trim()) extras.push({ label: lbl.trim(), value: val.trim() });
});
return {
fullname:  g('vcard-fullname')  || 'آتلیه فرشتگان',
org:       g('vcard-org'),
phone1:    g('vcard-phone1'),
phone2:    g('vcard-phone2'),
address:   g('vcard-address'),
website:   g('vcard-website'),
instagram: g('vcard-instagram'),
telegram:  g('vcard-telegram'),
eitaa:     g('vcard-eitaa'),
rubika:    g('vcard-rubika'),
extraFields: extras
};
}
function saveVcardSettings() {
var msgEl = document.getElementById('admin-vcard-msg');
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ذخیره...</div>';
var vcardData = getVcardData();
var merged = Object.assign({}, siteSettings, { atelierVcard: vcardData });
waitForFb('_fbSetSiteSettings')(merged).then(function() {
siteSettings = merged;
msgEl.innerHTML = '<div class="alert alert-success">✅ اطلاعات کارت ویزیت ذخیره شد</div>';
setTimeout(function(){ msgEl.innerHTML = ''; }, 3000);
}).catch(function(e) {
msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + e.message + '</div>';
});
}
function previewVcard() {
var v = getVcardData();
var lines = [];
if (v.fullname)  lines.push('👤 ' + v.fullname);
if (v.org)       lines.push('🏢 ' + v.org);
if (v.phone1)    lines.push('📞 ' + v.phone1);
if (v.phone2)    lines.push('📱 ' + v.phone2);
if (v.address)   lines.push('📍 ' + v.address);
if (v.website)   lines.push('🌐 ' + v.website);
if (v.instagram) lines.push('📷 اینستاگرام: ' + v.instagram);
if (v.telegram)  lines.push('✈️ تلگرام: ' + v.telegram);
if (v.eitaa)     lines.push('🟠 ایتا: ' + v.eitaa);
if (v.rubika)    lines.push('🟣 روبیکا: ' + v.rubika);
(v.extraFields||[]).forEach(function(f){ if(f.label||f.value) lines.push('➕ '+f.label+': '+f.value); });
var prev = document.getElementById('vcard-preview');
var cont = document.getElementById('vcard-preview-content');
if (prev && cont) {
cont.innerHTML = lines.map(function(l){ return '<div>'+esc(l)+'</div>'; }).join('');
prev.style.display = 'block';
}
}
function buildAtelierVcard() {
var v = (siteSettings && siteSettings.atelierVcard) ? siteSettings.atelierVcard : {
fullname: 'آتلیه فرشتگان',
org: 'آتلیه فرشتگان خمینی‌شهر',
phone1: '09103152393',
phone2: '',
address: 'اصفهان، خمینی‌شهر، خیابان امام شمالی، جنب مسجد هاشمیه',
website: '',
instagram: 'https://instagram.com/fereshteganphoto',
telegram: '',
eitaa: 'https://eitaa.com/fereshteganphoto',
rubika: '',
extraFields: []
};
var lines = ['BEGIN:VCARD', 'VERSION:3.0'];
lines.push('FN:' + (v.fullname || 'آتلیه فرشتگان'));
lines.push('N:' + (v.fullname || 'آتلیه فرشتگان') + ';;;;');
if (v.org)    lines.push('ORG:' + v.org);
if (v.phone1) lines.push('TEL;TYPE=CELL,PREF:' + v.phone1);
if (v.phone2) lines.push('TEL;TYPE=CELL:' + v.phone2);
if (v.address) lines.push('ADR;TYPE=WORK:;;' + v.address.replace(/\n/g,' ') + ';;;;');
if (v.website)   lines.push('URL;TYPE=HOMEPAGE:' + v.website);
if (v.instagram) lines.push('URL;TYPE=instagram:' + v.instagram);
if (v.telegram)  lines.push('URL;TYPE=telegram:' + v.telegram);
if (v.eitaa)     lines.push('URL;TYPE=eitaa:' + v.eitaa);
if (v.rubika)    lines.push('URL;TYPE=rubika:' + v.rubika);
(v.extraFields||[]).forEach(function(f){
if (f.value) {
if (/^https?:\/\//.test(f.value)) {
lines.push('URL;TYPE=' + (f.label||'extra').replace(/\s/g,'_') + ':' + f.value);
} else {
lines.push('NOTE;TYPE=' + (f.label||'extra').replace(/\s/g,'_') + ':' + f.value);
}
}
});
lines.push('NOTE:آتلیه عکاسی فرشتگان - خمینی‌شهر اصفهان');
lines.push('END:VCARD');
return lines.join('\r\n');
}
function saveAtelierContact() {
var vcardText = buildAtelierVcard();
var v = (siteSettings && siteSettings.atelierVcard) ? siteSettings.atelierVcard : { fullname: 'آتلیه فرشتگان' };
var filename = (v.fullname || 'آتلیه فرشتگان').replace(/[\\/:*?"<>|]/g,'') + '.vcf';
try {
var blob = new Blob([vcardText], { type: 'text/vcard;charset=utf-8' });
var url  = URL.createObjectURL(blob);
var a    = document.createElement('a');
a.href     = url;
a.download = filename;
document.body.appendChild(a);
a.click();
setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 1000);
} catch(e) {
var dataUri = 'data:text/vcard;charset=utf-8,' + encodeURIComponent(vcardText);
var a2 = document.createElement('a');
a2.href = dataUri;
a2.download = filename;
document.body.appendChild(a2);
a2.click();
a2.remove();
}
}
function shareAtelier() {
var v = (siteSettings && siteSettings.atelierVcard) ? siteSettings.atelierVcard : {
fullname: 'آتلیه فرشتگان',
phone1: '09103152393',
website: '',
instagram: 'https://instagram.com/fereshteganphoto'
};
var text = (v.fullname || 'آتلیه فرشتگان') + '\n';
if (v.phone1)    text += '📞 ' + v.phone1 + '\n';
if (v.phone2)    text += '📱 ' + v.phone2 + '\n';
if (v.address)   text += '📍 ' + v.address + '\n';
if (v.instagram) text += '📷 ' + v.instagram + '\n';
if (v.eitaa)     text += '🟠 ' + v.eitaa + '\n';
if (v.telegram)  text += '✈️ ' + v.telegram + '\n';
(v.extraFields||[]).forEach(function(f){ if(f.value) text += (f.label?f.label+': ':'')+f.value+'\n'; });
var shareUrl = v.website || v.instagram || location.href;
if (navigator.share) {
navigator.share({
title: v.fullname || 'آتلیه فرشتگان',
text: text,
url: shareUrl
}).catch(function(){});
} else {
try {
var ta = document.createElement('textarea');
ta.value = text + (shareUrl ? '\n🔗 ' + shareUrl : '');
ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px';
document.body.appendChild(ta);
ta.focus(); ta.select();
document.execCommand('copy');
ta.remove();
showToast('📋 اطلاعات آتلیه کپی شد!');
} catch(e) { showToast('اشتراک‌گذاری در این مرورگر پشتیبانی نمی‌شود'); }
}
}
function showToast(msg) {
var el = document.getElementById('atelier-share-toast');
if (!el) {
el = document.createElement('div');
el.id = 'atelier-share-toast';
el.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#1a1a2e;color:#fff;border-radius:14px;padding:11px 22px;font-size:0.88rem;font-weight:700;z-index:9999;pointer-events:none;font-family:Tahoma,Arial,sans-serif;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,0.25)';
document.body.appendChild(el);
}
el.textContent = msg;
el.style.opacity = '1';
el.style.display = 'block';
setTimeout(function(){ el.style.opacity = '0'; setTimeout(function(){ el.style.display='none'; }, 400); }, 2800);
}
function adminSaveSiteSettings() {
var el = function(id){ return document.getElementById(id); };
var parseLines = function(id){ return (el(id)&&el(id).value||'').split('\n').map(function(l){return l.trim();}).filter(Boolean); };
siteSettings = Object.assign({}, siteSettings, {
headerTitlesEnabled: el('admin-header-titles-enabled') ? el('admin-header-titles-enabled').checked : (siteSettings.headerTitlesEnabled !== false),
headerTitlesOpacity: el('admin-header-titles-opacity') ? parseFloat(el('admin-header-titles-opacity').value) : (siteSettings.headerTitlesOpacity !== undefined ? siteSettings.headerTitlesOpacity : 1),
logoImage:     siteSettings.logoImage || '',
samplesLinks:  parseLines('admin-samples-links'),
addressText:   el('admin-address-text')  ? el('admin-address-text').value.trim()  : siteSettings.addressText,
addressLinks:  parseLines('admin-address-links'),
aboutText:     el('admin-about-text')    ? el('admin-about-text').value.trim()    : siteSettings.aboutText,
contactPhone:  el('admin-contact-phone') ? el('admin-contact-phone').value.trim() : siteSettings.contactPhone,
fileReqLink1:  el('admin-filereq-link1') ? el('admin-filereq-link1').value.trim() : siteSettings.fileReqLink1,
fileReqLink2:  el('admin-filereq-link2') ? el('admin-filereq-link2').value.trim() : siteSettings.fileReqLink2,
sendFileLinks: parseLines('admin-sendfile-links'),
headerBgColor: el('admin-header-color-text') ? (el('admin-header-color-text').value.trim() || '#ffffff') : (siteSettings.headerBgColor || '#ffffff'),
clockColor: el('admin-clock-color-text') ? (el('admin-clock-color-text').value.trim() || '#1e293b') : (siteSettings.clockColor || '#1e293b'),
bannerText:        el('admin-banner-text')              ? el('admin-banner-text').value.trim()              : (siteSettings.bannerText || ''),
bannerTextColor:   el('admin-banner-text-color-text')   ? (el('admin-banner-text-color-text').value.trim() || '#ffffff') : (siteSettings.bannerTextColor || '#ffffff'),
bannerBorderColor: el('admin-banner-border-color-text') ? (el('admin-banner-border-color-text').value.trim() || '#0ea5e9') : (siteSettings.bannerBorderColor || '#0ea5e9'),
bannerBgColor:     el('admin-banner-bg-color-text')     ? (el('admin-banner-bg-color-text').value.trim() || 'transparent') : (siteSettings.bannerBgColor || 'transparent'),
bannerTextEffect:  el('admin-banner-text-effect')       ? el('admin-banner-text-effect').value              : (siteSettings.bannerTextEffect || 'none'),
bannerBorderEffect:el('admin-banner-border-effect')     ? el('admin-banner-border-effect').value             : (siteSettings.bannerBorderEffect || 'solid'),
marqueeText:       el('admin-marquee-text')             ? el('admin-marquee-text').value.trim()              : (siteSettings.marqueeText || ''),
marqueeTextColor:  el('admin-marquee-text-color-text')  ? (el('admin-marquee-text-color-text').value.trim() || '#b45309') : (siteSettings.marqueeTextColor || '#b45309'),
marqueeBgColor:    el('admin-marquee-bg-color-text')    ? (el('admin-marquee-bg-color-text').value.trim() || '#fffbeb') : (siteSettings.marqueeBgColor || '#fffbeb'),
marqueeSpeed:      el('admin-marquee-speed')            ? el('admin-marquee-speed').value                    : (siteSettings.marqueeSpeed || '1'),
marqueeDirection:  (document.querySelector('input[name="admin-marquee-direction"]:checked') || {}).value || (siteSettings.marqueeDirection || 'rtl'),
marquee2Text:       el('admin-marquee2-text')             ? el('admin-marquee2-text').value.trim()              : (siteSettings.marquee2Text || ''),
marquee2TextColor:  el('admin-marquee2-text-color-text')  ? (el('admin-marquee2-text-color-text').value.trim() || '#0369a1') : (siteSettings.marquee2TextColor || '#0369a1'),
marquee2BgColor:    el('admin-marquee2-bg-color-text')    ? (el('admin-marquee2-bg-color-text').value.trim() || '#f0f9ff') : (siteSettings.marquee2BgColor || '#f0f9ff'),
marquee2Speed:      el('admin-marquee2-speed')            ? el('admin-marquee2-speed').value                    : (siteSettings.marquee2Speed || '1'),
marquee2Direction:  (document.querySelector('input[name="admin-marquee2-direction"]:checked') || {}).value || (siteSettings.marquee2Direction || 'rtl'),
wbtnFxType:        el('admin-wbtn-fx-type')  ? el('admin-wbtn-fx-type').value                    : (siteSettings.wbtnFxType || 'pulse'),
wbtnFxSpeed:       el('admin-wbtn-fx-speed') ? el('admin-wbtn-fx-speed').value                    : (siteSettings.wbtnFxSpeed || '1'),
wbtnFxColor:       el('admin-wbtn-fx-color-text') ? (el('admin-wbtn-fx-color-text').value.trim() || '#38bdf8') : (siteSettings.wbtnFxColor || '#38bdf8'),
logoGlowEnabled:   el('admin-logo-glow-enabled') ? el('admin-logo-glow-enabled').checked              : (siteSettings.logoGlowEnabled || false),
logoGlowType:      el('admin-logo-glow-type') ? el('admin-logo-glow-type').value                      : (siteSettings.logoGlowType || 'pulse'),
logoGlowColor:     el('admin-logo-glow-color-text') ? (el('admin-logo-glow-color-text').value.trim() || '#f472b6') : (siteSettings.logoGlowColor || '#f472b6'),
logoGlowSpeed:     el('admin-logo-glow-speed') ? el('admin-logo-glow-speed').value                    : (siteSettings.logoGlowSpeed || '1.8'),
statusGlowColor:   el('admin-status-glow-color-text') ? (el('admin-status-glow-color-text').value.trim() || '#38bdf8') : (siteSettings.statusGlowColor || '#38bdf8'),
schedFxType:       el('admin-sched-fx-type') ? el('admin-sched-fx-type').value                    : (siteSettings.schedFxType || 'pulse'),
schedFxSpeed:      el('admin-sched-fx-speed') ? el('admin-sched-fx-speed').value                   : (siteSettings.schedFxSpeed || '1.4'),
schedFxColor:      el('admin-sched-fx-color-text') ? (el('admin-sched-fx-color-text').value.trim() || '#38bdf8') : (siteSettings.schedFxColor || '#38bdf8'),
receiptNextCode:   el('admin-receipt-next-code') ? (parseInt(el('admin-receipt-next-code').value) || (siteSettings.receiptNextCode || 1)) : (siteSettings.receiptNextCode || 1),
quickEntryPass:    el('admin-quick-entry-pass')  ? el('admin-quick-entry-pass').value.trim()        : (siteSettings.quickEntryPass || ''),
countEditPass:     el('admin-count-edit-pass')   ? el('admin-count-edit-pass').value.trim()         : (siteSettings.countEditPass  || ''),
smsReminderTemplate: el('admin-sms-template')    ? el('admin-sms-template').value.trim()           : (siteSettings.smsReminderTemplate || ''),
autoSmsReminderEnabled: el('admin-auto-sms-enabled') ? el('admin-auto-sms-enabled').checked              : (siteSettings.autoSmsReminderEnabled || false),
autoSmsReminderHours:   el('admin-auto-sms-hours')   ? (parseFloat(el('admin-auto-sms-hours').value) || 3) : (siteSettings.autoSmsReminderHours || 3),
birthdaySmsTemplate: el('admin-birthday-sms-template') ? el('admin-birthday-sms-template').value.trim() : (siteSettings.birthdaySmsTemplate || ''),
birthdaySmsEnabled:  el('admin-birthday-sms-enabled')  ? el('admin-birthday-sms-enabled').checked        : (siteSettings.birthdaySmsEnabled || false)
});
var msgEl = document.getElementById('site-settings-msg');
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ذخیره...</div>';
waitForFb('_fbSetSiteSettings')(siteSettings).then(function() {
msgEl.innerHTML = '<div class="alert alert-success">✅ محتوای سایت ذخیره شد</div>';
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
applySiteSettings();
}).catch(function(e){ msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + e.message + '</div>'; });
}
window.applyHeaderTitlesOpacity = function(val) {
var layer = document.getElementById('header-titles-layer');
if (layer) layer.style.opacity = (val === undefined || val === null) ? '1' : val;
};
function applySiteSettings() {
var s = siteSettings;
window.applyHeaderTitlesOpacity(s.headerTitlesOpacity !== undefined && s.headerTitlesOpacity !== null ? s.headerTitlesOpacity : 1);
var htLayer = document.getElementById('header-titles-layer');
if (htLayer) htLayer.style.display = (s.headerTitlesEnabled === false) ? 'none' : '';
if (s.logoImage) {
var favEl = document.getElementById('site-favicon');
var appleFavEl = document.getElementById('site-apple-icon');
if (favEl) favEl.href = s.logoImage;
if (appleFavEl) appleFavEl.href = s.logoImage;
}
var phDt = document.getElementById('ph-home-dt');
if (phDt) phDt.style.color = s.clockColor || '#1e293b';
if (s.headerBgColor) {
var wh = document.querySelector('.welcome-header');
if (wh) {
wh.style.background = s.headerBgColor;
wh.style.backdropFilter = 'none';
wh.style.webkitBackdropFilter = 'none';
var isDark = isColorDark(s.headerBgColor);
wh.style.color = isDark ? '#ffffff' : '';
var h2 = wh.querySelector('h2');
var ps = wh.querySelectorAll('p');
if (h2) h2.style.color = isDark ? '#ffffff' : '';
ps.forEach(function(p) { p.style.color = isDark ? 'rgba(255,255,255,0.8)' : ''; });
}
}
if (s.logoImage) {
document.querySelectorAll('.logo-img, .welcome-logo-img, .splash-logo-img').forEach(function(img){
img.src = s.logoImage;
});
var stickyLogo = document.getElementById('welcome-sticky-logo');
if (stickyLogo) { stickyLogo.src = s.logoImage; stickyLogo.style.display = 'block'; }
}
try { renderHeaderBanner(s); } catch (e) { console.error('renderHeaderBanner خطا داد:', e); }
try { renderHeaderMarquee(s); } catch (e) { console.error('renderHeaderMarquee خطا داد:', e); }
try { renderHeaderMarquee2(s); } catch (e) { console.error('renderHeaderMarquee2 خطا داد:', e); }
try { renderWelcomeBtnEffect(s); } catch (e) { console.error('renderWelcomeBtnEffect خطا داد:', e); }
try { renderLogoGlow(s); } catch (e) { console.error('renderLogoGlow خطا داد:', e); }
if (typeof renderStatusGlow === 'function') renderStatusGlow(s);
var addrText = document.getElementById('address-text-display');
if (addrText && s.addressText) {
addrText.innerHTML = s.addressText.replace(/\n/g,'<br>');
}
var addrLinks = document.getElementById('address-links-display');
if (addrLinks && s.addressLinks && s.addressLinks.length) {
addrLinks.innerHTML = s.addressLinks.map(function(line){
var p = line.split('|'); var name=p[0]||'', url=p[1]||'#';
return '<a href="'+url+'" target="_blank" class="nav-link"><span>🔗</span>'+name+'</a>';
}).join('');
}
var aboutEl = document.getElementById('about-text-display');
if (aboutEl && s.aboutText) {
aboutEl.innerHTML = '<div style="line-height:1.95;font-size:0.88rem;white-space:pre-line">'+s.aboutText+'</div>';
}
var phoneEl = document.getElementById('contact-phone-display');
if (phoneEl && s.contactPhone) {
phoneEl.innerHTML = '<a href="tel:'+s.contactPhone+'" style="display:inline-block;background:rgba(56,189,248,0.18);color:#0369a1;padding:15px 30px;border-radius:15px;font-size:1.45rem;font-weight:900;text-decoration:none;letter-spacing:2px;direction:ltr">'+s.contactPhone+'</a>';
}
var samplesWrap = document.getElementById('samples-links-dynamic');
if (samplesWrap && s.samplesLinks && s.samplesLinks.length) {
samplesWrap.innerHTML = s.samplesLinks.map(function(line){
var p = line.split('|'); var name=p[0]||'', url=p[1]||'#';
var appUrl = url;
if (url.indexOf('rubika.ir/') !== -1) {
appUrl = url.replace('https://rubika.ir/','rubika://channel/').replace('http://rubika.ir/','rubika://channel/');
} else if (url.indexOf('eitaa.com/') !== -1) {
appUrl = url.replace('https://eitaa.com/','eitaa://channel/').replace('http://eitaa.com/','eitaa://channel/');
} else if (url.indexOf('t.me/') !== -1) {
var tgUser = url.replace(/.*t\.me\//,'');
appUrl = 'tg://resolve?domain=' + tgUser;
} else if (url.indexOf('instagram.com/') !== -1) {
var igUser = url.replace(/.*instagram\.com\//,'').replace(/\//,'');
appUrl = 'instagram://user?username=' + igUser;
} else if (url.indexOf('ble.ir/') !== -1) {
appUrl = url.replace('https://ble.ir/','bale://channel/').replace('http://ble.ir/','bale://channel/');
} else if (url.indexOf('wa.me/') !== -1 || url.indexOf('whatsapp.com/') !== -1) {
appUrl = 'whatsapp://send?text=';
}
return '<button onclick="openAppLink(\''+appUrl+'\',\''+url+'\')" class="social-link" style="width:100%;text-align:right;cursor:pointer"><span class="s-icon">✳️</span>'+name+'</button>';
}).join('');
}
var cw1 = document.getElementById('cond-wrap-1');
if (cw1 && s.fileReqLink1) {
cw1.setAttribute('onclick', "condTap(1,'"+s.fileReqLink1+"')");
var urlEl1 = cw1.querySelector('.cond-url-1');
if (urlEl1) urlEl1.textContent = s.fileReqLink1.replace(/^https?:\/\//,'');
}
var cw2 = document.getElementById('cond-wrap-2');
if (cw2 && s.fileReqLink2) {
cw2.setAttribute('onclick', "condTap(2,'"+s.fileReqLink2+"')");
}
var sfWrap = document.getElementById('sendfile-messengers-dynamic');
if (sfWrap && s.sendFileLinks && s.sendFileLinks.length) {
sfWrap.innerHTML = s.sendFileLinks.map(function(line){
var p = line.split('|'); var name=p[0]||'', url=p[1]||'#', color=p[2]||'var(--blue)';
var appUrl = url;
if (url.indexOf('rubika.ir/') !== -1) {
appUrl = url.replace('https://rubika.ir/','rubika://channel/').replace('http://rubika.ir/','rubika://channel/');
} else if (url.indexOf('eitaa.com/') !== -1) {
appUrl = url.replace('https://eitaa.com/','eitaa://channel/').replace('http://eitaa.com/','eitaa://channel/');
} else if (url.indexOf('t.me/') !== -1) {
var tgUser = url.replace(/.*t\.me\//,'');
appUrl = 'tg://resolve?domain=' + tgUser;
} else if (url.indexOf('instagram.com/') !== -1) {
var igUser = url.replace(/.*instagram\.com\//,'').replace(/\//,'');
appUrl = 'instagram://user?username=' + igUser;
} else if (url.indexOf('ble.ir/') !== -1) {
appUrl = url.replace('https://ble.ir/','bale://channel/').replace('http://ble.ir/','bale://channel/');
} else if (url.indexOf('wa.me/') !== -1 || url.indexOf('whatsapp.com/') !== -1) {
appUrl = 'whatsapp://send?text=';
}
return '<button onclick="openAppLink(\''+appUrl+'\',\''+url+'\')" class="messenger-btn" style="background:'+color+'">' +
'<span class="m-icon" style="font-size:2rem">📲</span>' +
'<div class="m-info"><div class="m-name">'+name+'</div><div class="m-url">'+url.replace(/^https?:\/\//,'')+'</div></div>' +
'</button>';
}).join('');
}
}
(function() {
function doApply() {
waitForFb('_fbGetSiteSettings')().then(function(s){
siteSettings = s||{};
applySiteSettings();
loadCustomerGallery();
initHeaderParticles();
if (s && s.welcomeLayoutOrder && Array.isArray(s.welcomeLayoutOrder) && s.welcomeLayoutOrder.length) {
if (typeof applyLayoutToWelcomeGrid === 'function') {
applyLayoutToWelcomeGrid(s.welcomeLayoutOrder);
}
}
}).catch(function(){});
}
if (window._fbReady) doApply(); else window.addEventListener('firebase-ready', doApply);
})();
var _galleryPhotos = [];
var _galleryIndex = 0;
var _galleryEffect = 'fade';
var _galleryIntervalMs = 3500;
var _galleryTimer = null;
var _galleryLightboxIndex = 0;
function loadCustomerGallery() {
waitForFb('_fbGetGalleryPhotos')().then(function(photos) {
_galleryPhotos = (photos || []).filter(function(p){ return p && p.url; });
var wrap = document.getElementById('customer-gallery-wrap');
if (!_galleryPhotos.length) { if (wrap) wrap.style.display = 'none'; return; }
_galleryEffect = (window.siteSettings && window.siteSettings.galleryEffect) || 'fade';
_galleryIntervalMs = ((window.siteSettings && parseFloat(window.siteSettings.galleryInterval)) || 3.5) * 1000;
if (wrap) wrap.style.display = 'block';
_galleryIndex = 0;
buildGalleryTrack();
startGalleryAutoplay();
}).catch(function(){});
}
function galleryCaptionOf(p) {
var c = (p && p.caption || '').trim();
return c || 'نمونه عکاسی آتلیه فرشتگان';
}
function setGalleryCaption(text) {
var capEl = document.getElementById('gallery-caption');
if (!capEl) return;
var old = capEl.querySelector('.gallery-caption-text');
if (old && old.textContent === text) return;
var next = document.createElement('span');
next.className = 'gallery-caption-text gc-enter';
next.textContent = text;
capEl.appendChild(next);
void next.offsetWidth;
if (old) old.classList.add('gc-exit');
requestAnimationFrame(function() {
requestAnimationFrame(function() { next.classList.remove('gc-enter'); });
});
setTimeout(function() {
if (old && old.parentNode) old.parentNode.removeChild(old);
}, 580);
}
function buildGalleryTrack() {
var track = document.getElementById('gallery-track');
if (!track) return;
var n = _galleryPhotos.length;
var zoomIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="10" height="10"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';
var capEl = document.getElementById('gallery-caption');
if (capEl && _galleryPhotos[_galleryIndex]) setGalleryCaption(galleryCaptionOf(_galleryPhotos[_galleryIndex]));
if (n < 5) {
track.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
track.innerHTML = _galleryPhotos.map(function(p, i) {
var isCenter = (i === _galleryIndex);
return '<div class="gallery-slot ' + (isCenter ? 'gallery-slot-center' : 'gallery-slot-near') + '" onclick="openGalleryLightbox(' + i + ')">' +
'<img src="' + esc(p.url) + '" alt="' + esc(galleryCaptionOf(p)) + '">' +
(isCenter ? '<span class="gallery-zoom-badge">' + zoomIcon + '</span>' : '') +
'</div>';
}).join('');
return;
}
track.style.gridTemplateColumns = '0.55fr 0.85fr 1.3fr 0.85fr 0.55fr';
var idx = function(off){ return ((_galleryIndex + off) % n + n) % n; };
var slots = [
{ off: -2, cls: 'gallery-slot-far',    key: 'far-l'  },
{ off: -1, cls: 'gallery-slot-near',   key: 'near-l' },
{ off:  0, cls: 'gallery-slot-center', key: 'center' },
{ off:  1, cls: 'gallery-slot-near',   key: 'near-r' },
{ off:  2, cls: 'gallery-slot-far',    key: 'far-r'  }
];
track.innerHTML = slots.map(function(s) {
var i = idx(s.off);
return '<div class="gallery-slot ' + s.cls + '" id="gallery-slot-' + s.key + '" onclick="openGalleryLightbox(' + i + ')">' +
'<img id="gallery-img-' + s.key + '" src="' + esc(_galleryPhotos[i].url) + '" alt="' + esc(galleryCaptionOf(_galleryPhotos[i])) + '">' +
(s.key === 'center' ? '<span class="gallery-zoom-badge">' + zoomIcon + '</span>' : '') +
'</div>';
}).join('');
}
function startGalleryAutoplay() {
if (_galleryTimer) clearInterval(_galleryTimer);
if (_galleryPhotos.length < 2) return;
_galleryTimer = setInterval(function(){ galleryAdvance(1); }, _galleryIntervalMs);
}
function galleryStep(dir) {
galleryAdvance(dir);
startGalleryAutoplay();
}
function galleryAdvance(dir) {
var n = _galleryPhotos.length;
if (n < 2) return;
if (n < 5) { _galleryIndex = ((_galleryIndex + dir) % n + n) % n; buildGalleryTrack(); return; }
var keys = ['far-l', 'near-l', 'center', 'near-r', 'far-r'];
var slotEls = {};
var ok = true;
keys.forEach(function(k){ slotEls[k] = document.getElementById('gallery-slot-' + k); if (!slotEls[k]) ok = false; });
if (!ok) { buildGalleryTrack(); return; }
var outClass = 'gallery-fx-out-' + _galleryEffect;
keys.forEach(function(k){ slotEls[k].classList.add(outClass); });
setTimeout(function() {
_galleryIndex = ((_galleryIndex + dir) % n + n) % n;
var idx = function(off){ return ((_galleryIndex + off) % n + n) % n; };
var offsets = { 'far-l': -2, 'near-l': -1, 'center': 0, 'near-r': 1, 'far-r': 2 };
keys.forEach(function(k) {
var i = idx(offsets[k]);
var imgEl = document.getElementById('gallery-img-' + k);
if (imgEl) { imgEl.src = _galleryPhotos[i].url; imgEl.alt = galleryCaptionOf(_galleryPhotos[i]); }
slotEls[k].setAttribute('onclick', 'openGalleryLightbox(' + i + ')');
});
setGalleryCaption(galleryCaptionOf(_galleryPhotos[_galleryIndex]));
keys.forEach(function(k){ slotEls[k].classList.remove(outClass); });
}, 340);
}
function openGalleryLightbox(index) {
if (!_galleryPhotos.length) return;
_galleryLightboxIndex = ((index % _galleryPhotos.length) + _galleryPhotos.length) % _galleryPhotos.length;
var lb = document.getElementById('gallery-lightbox');
var img = document.getElementById('gallery-lightbox-img');
var cap = document.getElementById('gallery-lightbox-caption');
var p = _galleryPhotos[_galleryLightboxIndex];
if (img) { img.src = p.url; img.alt = galleryCaptionOf(p); }
if (cap) cap.textContent = galleryCaptionOf(p);
if (lb) lb.style.display = 'flex';
if (_galleryTimer) clearInterval(_galleryTimer);
_pushModal('gallery-lightbox', function(){
var lbEl = document.getElementById('gallery-lightbox');
if (lbEl) lbEl.style.display = 'none';
startGalleryAutoplay();
});
}
function galleryLightboxStep(dir) {
var n = _galleryPhotos.length;
if (!n) return;
_galleryLightboxIndex = ((_galleryLightboxIndex + dir) % n + n) % n;
var img = document.getElementById('gallery-lightbox-img');
var cap = document.getElementById('gallery-lightbox-caption');
var p = _galleryPhotos[_galleryLightboxIndex];
if (img) { img.src = p.url; img.alt = galleryCaptionOf(p); }
if (cap) cap.textContent = galleryCaptionOf(p);
}
function closeGalleryLightbox() { _requestCloseModal('gallery-lightbox'); }
function initHeaderParticles() {
var container = document.getElementById('header-particles');
if (!container) return;
container.innerHTML = '';
var s = window.siteSettings || {};
var colorMode   = s.headerParticleColorMode || 'multi';
var singleColor = s.headerParticleColor || '#38bdf8';
var multiColors = ['#38bdf8', '#f472b6', '#fbbf24', '#a78bfa', '#5eead4'];
var style = s.headerParticleStyle || 'float';
var frag = document.createDocumentFragment();
var count = 22;
for (var i = 0; i < count; i++) {
var span = document.createElement('span');
span.className = 'header-particle header-particle-' + style;
var size = (Math.random() * 5 + 3);
var left = (Math.random() * 100).toFixed(1);
var duration = (Math.random() * 7 + 8).toFixed(1);
var delay = (-Math.random() * 15).toFixed(1);
var drift = (Math.random() * 26 - 13).toFixed(0);
var color = colorMode === 'single' ? singleColor : multiColors[Math.floor(Math.random() * multiColors.length)];
var opacity = (Math.random() * 0.3 + 0.4).toFixed(2);
var glow = (size * 2.4).toFixed(0);
var posExtra = '';
if (style === 'twinkle') posExtra = 'top:' + (Math.random() * 90).toFixed(1) + '%;';
span.style.cssText =
'width:' + size.toFixed(1) + 'px;height:' + size.toFixed(1) + 'px;left:' + left + '%;' + posExtra +
'background:' + color + ';box-shadow:0 0 ' + glow + 'px 1px ' + color + ';' +
'animation-duration:' + duration + 's;animation-delay:' + delay + 's;' +
'--p-drift:' + drift + 'px;--p-op:' + opacity + ';';
frag.appendChild(span);
}
container.appendChild(frag);
}
function initHeaderMouseGlow() {
var header = document.querySelector('.welcome-header');
var canvas = document.getElementById('header-glow-canvas');
if (!header || !canvas) return;
if (header.dataset.glowInit) return;
header.dataset.glowInit = '1';
var ctx = canvas.getContext('2d');
var blobs = [];
var mouseX = null, mouseY = null;
var running = false;
var palette = [
[56, 189, 248],
[244, 114, 182],
[167, 139, 250],
[94, 234, 212],
[74, 222, 128],
[250, 204, 21],
[251, 146, 60],
[248, 113, 113]
];
var colorIdx = 0;
function resizeCanvas() {
var rect = header.getBoundingClientRect();
var w = Math.round(rect.width), h = Math.round(rect.height);
if (canvas.width === w && canvas.height === h) return;
canvas.width = w;
canvas.height = h;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
/* هدر با لود بنر/خط متحرک/شرایط دیگر ارتفاعش بعداً تغییر می‌کند؛
   رویداد resize پنجره در این حالت فایر نمی‌شود، پس خود هدر را رصد می‌کنیم
   تا بوم افکت نوری همیشه هم‌اندازه‌ی واقعی هدر بماند و موس از مرکز افکت خارج نشود. */
if (typeof ResizeObserver !== 'undefined') {
var _glowRO = new ResizeObserver(function() { resizeCanvas(); });
_glowRO.observe(header);
} else {
setInterval(resizeCanvas, 400);
}
function draw() {
ctx.clearRect(0, 0, canvas.width, canvas.height);
if (mouseX !== null) {
colorIdx = (colorIdx + 1) % (palette.length * 6);
var col = palette[Math.floor(colorIdx / 6) % palette.length];
blobs.push({ x: mouseX, y: mouseY, col: col, alpha: 0.9 });
}
ctx.globalCompositeOperation = 'lighter';
for (var i = blobs.length - 1; i >= 0; i--) {
var b = blobs[i];
var radius = 55;
var grd = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, radius);
grd.addColorStop(0,    'rgba(' + b.col[0] + ',' + b.col[1] + ',' + b.col[2] + ',' + (0.5 * b.alpha) + ')');
grd.addColorStop(0.4,  'rgba(' + b.col[0] + ',' + b.col[1] + ',' + b.col[2] + ',' + (0.28 * b.alpha) + ')');
grd.addColorStop(1,    'rgba(' + b.col[0] + ',' + b.col[1] + ',' + b.col[2] + ',0)');
ctx.fillStyle = grd;
ctx.beginPath();
ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);
ctx.fill();
b.alpha -= 0.035;
if (b.alpha <= 0) blobs.splice(i, 1);
}
ctx.globalCompositeOperation = 'source-over';
if (blobs.length || mouseX !== null) {
requestAnimationFrame(draw);
} else {
running = false;
}
}
function ensureRunning() {
if (!running) { running = true; requestAnimationFrame(draw); }
}
function setPos(clientX, clientY) {
var rect = header.getBoundingClientRect();
mouseX = clientX - rect.left;
mouseY = clientY - rect.top;
ensureRunning();
}
header.addEventListener('mousemove', function(e) { setPos(e.clientX, e.clientY); });
header.addEventListener('mouseleave', function() { mouseX = null; mouseY = null; });
header.addEventListener('touchmove', function(e) {
if (!e.touches || !e.touches[0]) return;
setPos(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
header.addEventListener('touchend', function() { mouseX = null; mouseY = null; });
}
document.addEventListener('DOMContentLoaded', initHeaderMouseGlow);
if (document.readyState === 'complete' || document.readyState === 'interactive') { initHeaderMouseGlow(); }
document.addEventListener('DOMContentLoaded', initHeaderParticles);
if (document.readyState === 'complete' || document.readyState === 'interactive') { initHeaderParticles(); }
/* رنگ اسپات‌لایت فقط روی خود دکمه نوشته می‌شود (نه روی :root)؛ نوشتن متغیر ارثی روی root
   باعث محاسبهٔ مجدد استایل کل صفحه در هر حرکت موس می‌شد و دلیل اصلی لگ دسکتاپ بود. */
function _updateGlowHue(clientX, btn) {
if (!btn) return;
var container = btn.closest('.welcome-grid') || btn.parentElement;
var rect = container ? container.getBoundingClientRect() : null;
var pct;
if (rect && rect.width > 0) {
pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
} else {
pct = Math.max(0, Math.min(1, clientX / window.innerWidth));
}
var hue = (pct * 360).toFixed(0);
if (btn._glowHue === hue) return;
btn._glowHue = hue;
btn.style.setProperty('--glow-hue', hue);
}
function _updateWelcomeBtnSpotlight(e, clientX, clientY) {
var btn = e.target.closest ? e.target.closest('.welcome-btn') : null;
_updateGlowHue(clientX, btn);
if (!btn) return;
var rect = btn.getBoundingClientRect();
var mx = ((clientX - rect.left) / rect.width) * 100;
var my = ((clientY - rect.top) / rect.height) * 100;
btn.style.setProperty('--mx', mx + '%');
btn.style.setProperty('--my', my + '%');
}
var _spotRaf = 0, _spotEv = null;
document.addEventListener('mousemove', function(e) {
if (!e.target.closest || !e.target.closest('.welcome-btn')) return;
_spotEv = e;
if (_spotRaf) return;
_spotRaf = requestAnimationFrame(function () {
_spotRaf = 0;
if (_spotEv) _updateWelcomeBtnSpotlight(_spotEv, _spotEv.clientX, _spotEv.clientY);
});
}, { passive: true });
document.addEventListener('touchstart', function(e) {
if (!e.touches || !e.touches[0]) return;
var btn = e.target.closest ? e.target.closest('.welcome-btn') : null;
if (!btn) return;
_updateWelcomeBtnSpotlight(e, e.touches[0].clientX, e.touches[0].clientY);
btn.classList.add('spotlight-active');
}, { passive: true });
document.addEventListener('touchmove', function(e) {
if (!e.touches || !e.touches[0]) return;
var btn = e.target.closest ? e.target.closest('.welcome-btn') : null;
if (!btn) return;
_updateWelcomeBtnSpotlight(e, e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
document.addEventListener('touchend', function(e) {
var btn = e.target.closest ? e.target.closest('.welcome-btn') : null;
if (btn) setTimeout(function(){ btn.classList.remove('spotlight-active'); }, 250);
}, { passive: true });
function hideAllPages() {
var s0 = document.getElementById('step-0');
if (s0) s0.style.display = 'none';
var wp = document.getElementById('welcome-page');
wp.classList.remove('show'); wp.style.display = 'none';
document.getElementById('main-app').classList.add('hidden');
document.getElementById('admin-login').style.display = 'none';
document.getElementById('admin-panel').style.display = 'none';
var pl = document.getElementById('pricelist-page');
pl.classList.remove('show'); pl.style.display = 'none';
var fr = document.getElementById('filerequest-page');
fr.classList.remove('show'); fr.style.display = 'none';
var sf = document.getElementById('sendfile-page');
sf.classList.remove('show'); sf.style.display = 'none';
var fb = document.getElementById('feedback-page');
fb.classList.remove('show'); fb.style.display = 'none';
var faqpg = document.getElementById('faq-page');
faqpg.classList.remove('show'); faqpg.style.display = 'none';
var dpg = document.getElementById('discount-page');
if (dpg) dpg.style.display = 'none';
var vpg = document.getElementById('vip-page');
if (vpg) vpg.style.display = 'none';
var spg = document.getElementById('samples-page');
if (spg) spg.style.display = 'none';
var lpg = document.getElementById('page-loyal');
if (lpg) lpg.style.display = 'none';
var ipg = document.getElementById('internship-page');
if (ipg) { ipg.classList.remove('show'); ipg.style.display = 'none'; }
var ppg = document.getElementById('personnel-page');
if (ppg) { ppg.classList.remove('show'); ppg.style.display = 'none'; }
var shpg = document.getElementById('shop-page');
if (shpg) shpg.style.display = 'none';
var jrpg = document.getElementById('journal-page');
if (jrpg) jrpg.style.display = 'none';
var shcpg = document.getElementById('shop-cart-page');
if (shcpg) shcpg.style.display = 'none';
var mgmtpg = document.getElementById('management-page');
if (mgmtpg) { mgmtpg.classList.remove('show'); mgmtpg.style.display = 'none'; }
}
function checkOnline() { return true; }
function toJalali(gy, gm, gd) {
var g_days_in_month = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
var j_days_in_month = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29];
var jy = gy - 1600, jm = gm - 1, jd = gd - 1;
var g_day_no = 365*jy + Math.floor((jy+3)/4) - Math.floor((jy+99)/100) +
Math.floor((jy+399)/400);
for (var i = 0; i < jm; i++) g_day_no += g_days_in_month[i];
if (jm > 1 && ((jy % 4 === 0 && jy % 100 !== 0) || (jy % 400 === 0))) g_day_no++;
g_day_no += jd;
var j_day_no = g_day_no - 79;
var j_np = Math.floor(j_day_no / 12053); j_day_no %= 12053;
var j_y = 979 + 33*j_np + 4*Math.floor(j_day_no/1461);
j_day_no %= 1461;
if (j_day_no >= 366) {
j_y += Math.floor((j_day_no - 1) / 365);
j_day_no = (j_day_no - 1) % 365;
}
for (i = 0; i < 11; i++) {
if (j_day_no < j_days_in_month[i]) break;
j_day_no -= j_days_in_month[i];
}
return [j_y, i + 1, j_day_no + 1];
}
function jalaliToGregorian(jy, jm, jd) {
var j_days_in_month = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29];
jy -= 979; jm -= 1; jd -= 1;
var j_day_no = 365*jy + Math.floor(jy/33)*8 + Math.floor((jy%33+3)/4);
for (var i = 0; i < jm; i++) j_day_no += j_days_in_month[i];
j_day_no += jd;
var g_day_no = j_day_no + 79;
var gy = Math.floor(1600 + 400*Math.floor(g_day_no/146097));
g_day_no = g_day_no % 146097;
var leap = true;
if (g_day_no >= 36525) {
g_day_no--;
gy += 100*Math.floor(g_day_no/36524);
g_day_no = g_day_no % 36524;
if (g_day_no >= 365) g_day_no++; else leap = false;
}
gy += 4*Math.floor(g_day_no/1461);
g_day_no %= 1461;
if (g_day_no >= 366) {
leap = false;
g_day_no--;
gy += Math.floor(g_day_no/365);
g_day_no = g_day_no % 365;
}
var g_days_in_month = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
for (i = 0; i < 12; i++) {
var month_len = g_days_in_month[i];
if (i === 1 && !leap) month_len = 28;
if (g_day_no < month_len) break;
g_day_no -= month_len;
}
return [gy, i+1, g_day_no+1];
}
function getDayOfWeek(jy, jm, jd) {
var g = jalaliToGregorian(jy, jm, jd);
var d = new Date(g[0], g[1]-1, g[2]);
return (d.getDay() + 1) % 7;
}
function _ageInMonthsAndYears(by, bm, bd) {
var jy = parseInt(by), jm = parseInt(bm) || 1, jd = parseInt(bd) || 1;
if (!jy) return null;
var g = jalaliToGregorian(jy, jm, jd);
var birth = new Date(g[0], g[1]-1, g[2]);
var now = new Date();
if (isNaN(birth.getTime())) return null;
var totalMonths = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
if (now.getDate() < birth.getDate()) totalMonths--;
if (totalMonths < 0) totalMonths = 0;
var years = Math.floor(totalMonths / 12);
return { months: totalMonths, years: years };
}
var AGE_GENDER_BUCKETS = [
{ key: 'm1',  label: '۱ ماهه',     test: function(a){ return a.months === 1; } },
{ key: 'm2',  label: '۲ ماهه',     test: function(a){ return a.months === 2; } },
{ key: 'm3',  label: '۳ ماهه',     test: function(a){ return a.months === 3; } },
{ key: 'm4',  label: '۴ ماهه',     test: function(a){ return a.months === 4; } },
{ key: 'm5',  label: '۵ ماهه',     test: function(a){ return a.months === 5; } },
{ key: 'm6',  label: '۶ ماهه',     test: function(a){ return a.months === 6; } },
{ key: 'm7',  label: '۷ ماهه',     test: function(a){ return a.months === 7; } },
{ key: 'm8',  label: '۸ ماهه',     test: function(a){ return a.months === 8; } },
{ key: 'm9',  label: '۹ ماهه',     test: function(a){ return a.months === 9; } },
{ key: 'm10', label: '۱۰ ماهه',    test: function(a){ return a.months === 10; } },
{ key: 'm11', label: '۱۱ ماهه',    test: function(a){ return a.months === 11; } },
{ key: 'm12', label: '۱۲ ماهه',    test: function(a){ return a.months === 12; } },
{ key: 'y1_2',   label: '۱ تا ۲ سال',   test: function(a){ return a.years >= 1  && a.years < 2;  } },
{ key: 'y2_3',   label: '۲ تا ۳ سال',   test: function(a){ return a.years >= 2  && a.years < 3;  } },
{ key: 'y3_4',   label: '۳ تا ۴ سال',   test: function(a){ return a.years >= 3  && a.years < 4;  } },
{ key: 'y4_5',   label: '۴ تا ۵ سال',   test: function(a){ return a.years >= 4  && a.years < 5;  } },
{ key: 'y5_6',   label: '۵ تا ۶ سال',   test: function(a){ return a.years >= 5  && a.years < 6;  } },
{ key: 'y6_7',   label: '۶ تا ۷ سال',   test: function(a){ return a.years >= 6  && a.years < 7;  } },
{ key: 'y7_8',   label: '۷ تا ۸ سال',   test: function(a){ return a.years >= 7  && a.years < 8;  } },
{ key: 'y8_9',   label: '۸ تا ۹ سال',   test: function(a){ return a.years >= 8  && a.years < 9;  } },
{ key: 'y9_10',  label: '۹ تا ۱۰ سال',  test: function(a){ return a.years >= 9  && a.years < 10; } },
{ key: 'y10_15', label: '۱۰ تا ۱۵ سال', test: function(a){ return a.years >= 10 && a.years < 15; } },
{ key: 'y15_20', label: '۱۵ تا ۲۰ سال', test: function(a){ return a.years >= 15 && a.years < 20; } },
{ key: 'y20_30', label: '۲۰ تا ۳۰ سال', test: function(a){ return a.years >= 20 && a.years < 30; } },
{ key: 'y30_50', label: '۳۰ تا ۵۰ سال', test: function(a){ return a.years >= 30 && a.years < 50; } },
{ key: 'y50_up', label: '۵۰ سال به بالا', test: function(a){ return a.years >= 50; } }
];
function _getAllChildrenOf(r) {
var list = [];
if (r && r.gender) {
list.push({ name: r.childName, gender: r.gender, birthYear: r.birthYear, birthMonth: r.birthMonth, birthDay: r.birthDay });
}
if (r && r.childrenExtra) {
try {
var extra = typeof r.childrenExtra === 'string' ? JSON.parse(r.childrenExtra) : r.childrenExtra;
if (Array.isArray(extra)) {
extra.forEach(function(c) {
if (c && c.gender) list.push(c);
});
}
} catch (e) {}
}
return list;
}
function _computeAgeGenderCounts(resData) {
var counts = {};
AGE_GENDER_BUCKETS.forEach(function(b) { counts[b.key] = { girl: 0, boy: 0 }; });
var girlsTotal = 0, boysTotal = 0;
var rows = Object.values(resData || {});
rows.forEach(function(r) {
if (!r) return;
var children = _getAllChildrenOf(r);
children.forEach(function(child) {
var age = _ageInMonthsAndYears(child.birthYear, child.birthMonth, child.birthDay);
if (!age) return;
var isGirl = (child.gender === 'دختر');
var isBoy  = (child.gender === 'پسر');
if (!isGirl && !isBoy) return;
if (isGirl) girlsTotal++; else boysTotal++;
for (var i = 0; i < AGE_GENDER_BUCKETS.length; i++) {
if (AGE_GENDER_BUCKETS[i].test(age)) {
if (isGirl) counts[AGE_GENDER_BUCKETS[i].key].girl++;
else counts[AGE_GENDER_BUCKETS[i].key].boy++;
break;
}
}
});
});
return { counts: counts, girlsTotal: girlsTotal, boysTotal: boysTotal };
}
function _computeAgeGenderRanks(counts) {
var arr = AGE_GENDER_BUCKETS.map(function(b){ return { key: b.key, sum: counts[b.key].girl + counts[b.key].boy }; });
var sorted = arr.slice().sort(function(a,b){ return b.sum - a.sum; });
var ranks = {}, rank = 0, prevSum = null, seen = 0;
sorted.forEach(function(item) {
seen++;
if (item.sum !== prevSum) { rank = seen; prevSum = item.sum; }
ranks[item.key] = item.sum > 0 ? rank : null;
});
return ranks;
}
function _rankBadgeHTML(rank) {
if (!rank) return '<span style="color:#d1d5db">—</span>';
var bg = 'rgba(147,51,234,0.12)', fg = '#9333ea';
if (rank === 1) { bg = 'rgba(34,197,94,0.15)';  fg = '#16a34a'; }
else if (rank === 2) { bg = 'rgba(234,179,8,0.18)';  fg = '#a16207'; }
else if (rank === 3) { bg = 'rgba(249,115,22,0.16)'; fg = '#c2410c'; }
return '<span style="display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:50%;background:' + bg + ';color:' + fg + ';font-size:0.55rem;font-weight:800" title="رتبه ' + toFarsiNum(rank) + '">' + toFarsiNum(rank) + '</span>';
}
function _ageGenderRowsHTML(counts) {
var ranks = _computeAgeGenderRanks(counts);
return AGE_GENDER_BUCKETS.map(function(b) {
var g = counts[b.key].girl, bo = counts[b.key].boy, sum = g + bo;
return '<tr style="border-bottom:1px solid rgba(168,85,247,0.12)">' +
'<td style="padding:6px 6px;text-align:center;white-space:nowrap">' + b.label + '</td>' +
'<td style="padding:6px 6px;text-align:center;color:#be185d;font-weight:700">' + toFarsiNum(g) + '</td>' +
'<td style="padding:6px 6px;text-align:center;color:#0369a1;font-weight:700">' + toFarsiNum(bo) + '</td>' +
'<td style="padding:6px 6px;text-align:center;font-weight:800">' + toFarsiNum(sum) + '</td>' +
'<td style="padding:6px 6px;text-align:center">' + _rankBadgeHTML(ranks[b.key]) + '</td>' +
'</tr>';
}).join('');
}
function renderAgeGenderStats() {
var tbody = document.getElementById('age-gender-tbody');
var msg = document.getElementById('age-gender-stats-msg');
if (!tbody) return;
if (msg) msg.innerHTML = '<span style="color:#9333ea">⏳ در حال محاسبه...</span>';
var r = _computeAgeGenderCounts(reservationsData);
var elGirls = document.getElementById('ag-stat-girls-total');
var elBoys  = document.getElementById('ag-stat-boys-total');
if (elGirls) elGirls.textContent = toFarsiNum(r.girlsTotal);
if (elBoys)  elBoys.textContent  = toFarsiNum(r.boysTotal);
tbody.innerHTML = _ageGenderRowsHTML(r.counts);
if (msg) { msg.innerHTML = '<span style="color:#16a34a">✅ آمار بروز شد</span>'; setTimeout(function(){ msg.innerHTML=''; }, 2000); }
}
var _customerAgeGenderLoaded = false;
function _renderCustomerAgeGenderFromData(data) {
var tbody = document.getElementById('cust-age-gender-tbody');
if (!tbody) return;
var r = _computeAgeGenderCounts(data);
var elGirls = document.getElementById('cust-ag-stat-girls-total');
var elBoys  = document.getElementById('cust-ag-stat-boys-total');
if (elGirls) elGirls.textContent = toFarsiNum(r.girlsTotal);
if (elBoys)  elBoys.textContent  = toFarsiNum(r.boysTotal);
tbody.innerHTML = _ageGenderRowsHTML(r.counts);
}
function loadCustomerAgeGenderStats() {
var tbody = document.getElementById('cust-age-gender-tbody');
if (!tbody) return;
function doLoad() {
if (typeof window._fbLoadRes === 'function') {
window._fbLoadRes().then(function(d) {
reservationsData = d || reservationsData || {};
_renderCustomerAgeGenderFromData(d || {});
}).catch(function() {
tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:12px;color:#ef4444">خطا در بارگذاری آمار</td></tr>';
});
}
}
if (window._fbReady) { doLoad(); }
else { window.addEventListener('firebase-ready', doLoad); }
}
function isJalaliLeap(jy) {
return [1,5,9,13,17,22,26,30].indexOf(((jy - 474) % 2820 + 474 + 38) % 2820 % 2820 % 474 % 38) > -1
|| [1,5,9,13,17,22,26,30].indexOf(jy % 33) > -1;
}
function jalaliDaysInMonth(jy, jm) {
if (jm <= 6) return 31;
if (jm <= 11) return 30;
return isJalaliLeap(jy) ? 30 : 29;
}
function getTodayJalali() {
var n = new Date();
return toJalali(n.getFullYear(), n.getMonth()+1, n.getDate());
}
function animateCountUp(el, target, duration) {
if (!el) return;
target = parseInt(target, 10) || 0;
duration = duration || 700;
if (target <= 1) { el.textContent = toFarsiNum(target); return; }
var startTime = null;
function step(ts) {
if (!startTime) startTime = ts;
var progress = Math.min((ts - startTime) / duration, 1);
var eased = 1 - Math.pow(1 - progress, 2);
var current = Math.max(1, Math.round(eased * target));
el.textContent = toFarsiNum(current);
if (progress < 1) requestAnimationFrame(step);
else el.textContent = toFarsiNum(target);
}
requestAnimationFrame(step);
}
window._updateVisitorUI = function() {
var s = window._visitorStats;
if (!s) return;
var el = function(id) { return document.getElementById(id); };
_triggerVisitorStatsAnimationIfVisible();
if (el('admin-stat-today-v')) el('admin-stat-today-v').textContent = toFarsiNum(s.today);
if (el('admin-stat-month-v')) el('admin-stat-month-v').textContent = toFarsiNum(s.month);
if (el('admin-stat-total-v')) el('admin-stat-total-v').textContent = toFarsiNum(s.total);
if (el('admin-edit-today') && !el('admin-edit-today').dataset.dirty) el('admin-edit-today').value = s.today;
if (el('admin-edit-month') && !el('admin-edit-month').dataset.dirty) el('admin-edit-month').value = s.month;
if (el('admin-edit-total') && !el('admin-edit-total').dataset.dirty) el('admin-edit-total').value = s.total;
};
if (window._visitorStats) window._updateVisitorUI();
var _visitorStatsAnimated = false;
var _visitorStatsObserverReady = false;
function _isElementInViewport(elm) {
if (!elm) return false;
var r = elm.getBoundingClientRect();
return r.top < (window.innerHeight || document.documentElement.clientHeight) && r.bottom > 0;
}
function _runVisitorStatsCountUp() {
var s = window._visitorStats;
if (!s || _visitorStatsAnimated) return;
_visitorStatsAnimated = true;
var el = function(id) { return document.getElementById(id); };
animateCountUp(el('stat-today-v'), s.today);
animateCountUp(el('stat-month-v'), s.month);
animateCountUp(el('stat-total-v'), s.total);
}
function _triggerVisitorStatsAnimationIfVisible() {
if (_visitorStatsAnimated) return;
var target = document.getElementById('visitor-stats-grid');
if (target && _isElementInViewport(target)) {
_runVisitorStatsCountUp();
return;
}
if (!_visitorStatsObserverReady) _initVisitorStatsObserver();
}
function _initVisitorStatsObserver() {
var target = document.getElementById('visitor-stats-grid');
if (!target) return;
_visitorStatsObserverReady = true;
if (!('IntersectionObserver' in window)) { _runVisitorStatsCountUp(); return; }
var obs = new IntersectionObserver(function(entries) {
entries.forEach(function(entry) {
if (entry.isIntersecting) {
_runVisitorStatsCountUp();
if (_visitorStatsAnimated) obs.disconnect();
}
});
}, { threshold: 0.4 });
obs.observe(target);
}
document.addEventListener('DOMContentLoaded', _initVisitorStatsObserver);
if (document.readyState === 'complete' || document.readyState === 'interactive') { _initVisitorStatsObserver(); }
function adminRefreshVisitorStats() {
var msg = document.getElementById('visitor-stats-msg');
if (msg) msg.innerHTML = '<span style="color:#0ea5e9">⏳ در حال بارگذاری...</span>';
['admin-edit-today','admin-edit-month','admin-edit-total'].forEach(function(id) {
var el = document.getElementById(id);
if (el) delete el.dataset.dirty;
});
waitForFb('_fbGetVisits')().then(function(row) {
if (!row) { if (msg) msg.innerHTML = '<span style="color:#ef4444">❌ داده‌ای یافت نشد</span>'; return; }
var now = new Date();
var pad2 = function(n) { return String(n).padStart(2,'0'); };
var dateKey  = now.getFullYear()+'-'+pad2(now.getMonth()+1)+'-'+pad2(now.getDate());
var monthKey = now.getFullYear()+'-'+pad2(now.getMonth()+1);
var daily = {}; var monthly = {};
try { daily   = JSON.parse(row.daily   || '{}'); } catch(e){}
try { monthly = JSON.parse(row.monthly || '{}'); } catch(e){}
window._visitorStats = {
total: row.total || 0,
today: daily[dateKey] || 0,
month: monthly[monthKey] || 0,
_daily: daily, _monthly: monthly, _id: row.id
};
window._updateVisitorUI();
adminRenderMenuVisits();
if (msg) { msg.innerHTML = '<span style="color:#16a34a">✅ آمار بروز شد</span>'; setTimeout(function(){ msg.innerHTML=''; }, 2000); }
}).catch(function(e) {
if (msg) msg.innerHTML = '<span style="color:#ef4444">❌ خطا: ' + e.message + '</span>';
});
}
function adminSaveVisitorStats() {
var todayVal = parseInt(document.getElementById('admin-edit-today').value) || 0;
var monthVal = parseInt(document.getElementById('admin-edit-month').value) || 0;
var totalVal = parseInt(document.getElementById('admin-edit-total').value) || 0;
var msg = document.getElementById('visitor-stats-msg');
if (msg) msg.innerHTML = '<span style="color:#0ea5e9">⏳ در حال ذخیره...</span>';
waitForFb('_fbGetVisits')().then(function(row) {
var now = new Date();
var pad2 = function(n) { return String(n).padStart(2,'0'); };
var dateKey  = now.getFullYear()+'-'+pad2(now.getMonth()+1)+'-'+pad2(now.getDate());
var monthKey = now.getFullYear()+'-'+pad2(now.getMonth()+1);
var daily = {}; var monthly = {};
try { daily   = JSON.parse(row && row.daily   || '{}'); } catch(e){}
try { monthly = JSON.parse(row && row.monthly || '{}'); } catch(e){}
daily[dateKey] = todayVal;
monthly[monthKey] = monthVal;
var body = { total: totalVal, daily: JSON.stringify(daily), monthly: JSON.stringify(monthly) };
return waitForFb('_fbSetVisits')(row ? row.id : null, body);
}).then(function() {
window._visitorStats = { today: todayVal, month: monthVal, total: totalVal };
window._updateVisitorUI();
if (msg) { msg.innerHTML = '<span style="color:#16a34a">✅ آمار با موفقیت ذخیره شد</span>'; setTimeout(function(){ msg.innerHTML=''; }, 2500); }
}).catch(function(e) {
if (msg) msg.innerHTML = '<span style="color:#ef4444">❌ خطا: ' + e.message + '</span>';
});
}
function adminResetVisitorStat(type) {
var labels = { today:'بازدید امروز', month:'بازدید این ماه', total:'بازدید کل', all:'همه آمارها' };
if (!confirm('آیا مطمئنید؟\n' + labels[type] + ' به صفر ریست می‌شود.')) return;
var msg = document.getElementById('visitor-stats-msg');
if (msg) msg.innerHTML = '<span style="color:#0ea5e9">⏳ در حال ریست...</span>';
waitForFb('_fbGetVisits')().then(function(row) {
var now = new Date();
var pad2 = function(n) { return String(n).padStart(2,'0'); };
var dateKey  = now.getFullYear()+'-'+pad2(now.getMonth()+1)+'-'+pad2(now.getDate());
var monthKey = now.getFullYear()+'-'+pad2(now.getMonth()+1);
var daily = {}; var monthly = {};
try { daily   = JSON.parse(row && row.daily   || '{}'); } catch(e){}
try { monthly = JSON.parse(row && row.monthly || '{}'); } catch(e){}
var total = row ? (row.total || 0) : 0;
if (type === 'today' || type === 'all') daily[dateKey] = 0;
if (type === 'month' || type === 'all') monthly[monthKey] = 0;
if (type === 'total' || type === 'all') total = 0;
if (type === 'all') { daily = {}; monthly = {}; }
var body = { total: total, daily: JSON.stringify(daily), monthly: JSON.stringify(monthly) };
return waitForFb('_fbSetVisits')(row ? row.id : null, body).then(function() {
window._visitorStats = {
today: daily[dateKey] || 0,
month: monthly[monthKey] || 0,
total: total
};
['admin-edit-today','admin-edit-month','admin-edit-total'].forEach(function(id) {
var el = document.getElementById(id);
if (el) delete el.dataset.dirty;
});
window._updateVisitorUI();
if (msg) { msg.innerHTML = '<span style="color:#16a34a">✅ ریست شد</span>'; setTimeout(function(){ msg.innerHTML=''; }, 2000); }
});
}).catch(function(e) {
if (msg) msg.innerHTML = '<span style="color:#ef4444">❌ خطا: ' + e.message + '</span>';
});
}
function adminRenderMenuVisits() {
var wrap = document.getElementById('admin-menu-visits-wrap');
if (!wrap) return;
try {
var visits = JSON.parse(localStorage.getItem('menu_visits_v1') || '{}');
var MENU_LABELS = {
samples:  '🖼️ نمونه کار',
reserve:  '📅 رزرو',
address:  '📍 آدرس',
price:    '📋 نرخنامه',
filereq:  '📸 دریافت فایل',
sendfile: '📤 ارسال فایل',
discount: '🏷️ تخفیف‌ها',
vip:      '⭐ VIP',
feedback: '💬 نظرات',
about:    'ℹ️ درباره',
contact:  '📞 تماس',
faq:      '❓ سوالات',
loyal:    '🤝 همراهان دائمی'
};
var html = '';
Object.keys(MENU_LABELS).forEach(function(key) {
var cnt = visits[key] || 0;
html += '<div style="background:rgba(255,255,255,0.8);border:1px solid rgba(124,58,237,0.15);border-radius:8px;padding:7px 10px;display:flex;justify-content:space-between;align-items:center;gap:6px">' +
'<span style="font-size:0.78rem;font-weight:600;color:#1e293b">' + MENU_LABELS[key] + '</span>' +
'<span style="font-size:0.88rem;font-weight:900;color:#7c3aed;min-width:26px;text-align:left">' + toFarsiNum(cnt) + '</span>' +
'</div>';
});
wrap.innerHTML = html || '<div style="color:#aaa;font-size:0.8rem;grid-column:1/-1;text-align:center">بازدیدی ثبت نشده</div>';
} catch(e) { wrap.innerHTML = '<div style="color:#aaa;font-size:0.8rem;grid-column:1/-1;text-align:center">خطا در بارگذاری</div>'; }
}
function adminResetMenuVisits() {
if (!confirm('آمار بازدید تمام منوهای داشبورد ریست شود؟')) return;
try { localStorage.removeItem('menu_visits_v1'); } catch(e){}
document.querySelectorAll('.menu-visit-badge').forEach(function(b){ b.remove(); });
adminRenderMenuVisits();
var msg = document.getElementById('visitor-stats-msg');
if (msg) { msg.innerHTML = '<span style="color:#16a34a">✅ آمار منوها ریست شد</span>'; setTimeout(function(){ msg.innerHTML=''; }, 2000); }
}
['admin-edit-today','admin-edit-month','admin-edit-total'].forEach(function(id) {
document.addEventListener('DOMContentLoaded', function() {
var el = document.getElementById(id);
if (el) el.addEventListener('input', function() { this.dataset.dirty = '1'; });
});
});
var _navStack = [];
var _backExitTimer = null;
var _backToastEl = null;
function _showBackExitToast() {
if (!_backToastEl) {
_backToastEl = document.createElement('div');
_backToastEl.style.cssText = [
'position:fixed','bottom:70px','right:50%','transform:translateX(50%)',
'background:rgba(30,41,59,0.88)','color:#fff','padding:11px 26px',
'border-radius:12px','font-family:Tahoma,Arial,sans-serif',
'font-size:0.93rem','font-weight:700','z-index:9999',
'pointer-events:none','transition:opacity 0.3s',
'backdrop-filter:blur(8px)'
].join(';');
document.body.appendChild(_backToastEl);
}
_backToastEl.textContent = 'برای خروج دوباره بک بزنید';
_backToastEl.style.opacity = '1';
clearTimeout(_backToastEl._t);
_backToastEl._t = setTimeout(function(){ _backToastEl.style.opacity = '0'; }, 2200);
}
function _navPush(pageId) {
_navStack.push(pageId);
history.pushState({ navPage: pageId, depth: _navStack.length }, '', '');
}
window.addEventListener('popstate', function(e) {
if (_openModalStack.length > 0) {
var _topModalId = _openModalStack.pop();
var _topModalFn = _modalCloseFns[_topModalId];
if (_topModalFn) _topModalFn();
delete _modalCloseFns[_topModalId];
return;
}
if (_navStack.length > 0) {
_navStack.pop();
_showWelcomeNoHistory();
return;
}
if (_backExitTimer) {
clearTimeout(_backExitTimer);
_backExitTimer = null;
history.back();
return;
}
history.pushState({ navPage: 'welcome', depth: 0 }, '', '');
_showBackExitToast();
_backExitTimer = setTimeout(function() { _backExitTimer = null; }, 2200);
});
function _showWelcomeNoHistory() {
hideAllPages();
var wp = document.getElementById('welcome-page');
wp.classList.add('show');
wp.style.display = 'flex';
if (typeof loadCustomerAgeGenderStats === 'function') loadCustomerAgeGenderStats();
if (typeof loadCustomerVipList === 'function') loadCustomerVipList();
if (typeof updateSecurityAlertBadge === 'function') updateSecurityAlertBadge();
if (typeof renderLogoGlow === 'function') renderLogoGlow(siteSettings);
if (typeof renderStatusGlow === 'function') renderStatusGlow(siteSettings);
}
function showWelcomePage() {
_navStack = [];
history.replaceState({ navPage: 'welcome', depth: 0 }, '', '');
_showWelcomeNoHistory();
}
(function() {
history.replaceState({ navPage: 'welcome', depth: 0 }, '', '');
})();
var _openModalStack = [];
var _modalCloseFns = {};
/* Generic helper: any popup/modal/overlay in the site can use this pair so the
phone Back button closes just that popup instead of exiting the site.
_pushModal registers it (and pushes a history entry); _requestCloseModal is what
any "close"/"cancel"/"X"/backdrop-click handler should call. */
function _pushModal(id, closeFn) {
_modalCloseFns[id] = closeFn;
_openModalStack.push(id);
history.pushState({ modalId: id }, '', '');
}
function _requestCloseModal(id) {
var idx = _openModalStack.lastIndexOf(id);
if (idx !== -1 && history.state && history.state.modalId === id) {
history.back();
return;
}
if (idx !== -1) _openModalStack.splice(idx, 1);
var fn = _modalCloseFns[id];
if (fn) fn();
delete _modalCloseFns[id];
}
function openModal(id) {
var el = document.getElementById(id);
if (!el) return;
el.classList.add('show');
_pushModal(id, function(){ el.classList.remove('show'); });
}
function closeModal(id) { _requestCloseModal(id); }
function modalOverlayClick(e, el) { if (e.target === el) closeModal(el.id); }
function startReservation() {
showVpnWarning('reservation');
}
function goToAdminLogin() {
hideAllPages();
if (adminLoggedIn) {
loadAdminPanel();
} else {
document.getElementById('admin-login').style.display = 'block';
setupAdminBiometricUI();
setupAdminPatternUI();
checkAdminLoginLocked(document.getElementById('admin-login-error'));
var badge = document.getElementById('security-warning-badge');
if (badge) badge.style.display = 'none';
}
}
function backFromAdmin() {
hideAllPages();
var wp = document.getElementById('welcome-page');
wp.classList.add('show');
wp.style.display = 'flex';
if (typeof updateSecurityAlertBadge === 'function') updateSecurityAlertBadge();
}
var STEP_TITLES = ['','۱. ثبت اطلاعات','۲. قوانین','۳. انتخاب نوبت','۴. تأیید و ثبت'];
function goStep(n) {
currentStep = n;
window.scrollTo(0,0);
}
function openReservationPopup() {
closeReservationPopups();
scrolledRules = false;
resetExtraChildren();
loyaltyOrderNumber = 1;
loyaltyDiscountPct = 0;
var chk = document.getElementById('rules-check');
if (chk) { chk.checked = false; chk.disabled = true; }
var lbl = document.getElementById('rules-check-label');
if (lbl) lbl.textContent = '⏳ ابتدا متن را تا انتها اسکرول کنید';
var wrap = document.getElementById('rules-check-wrap');
if (wrap) wrap.style.borderColor = '';
document.getElementById('res-popup-1a').classList.add('show');
document.getElementById('res-popup-1a').style.display = 'flex';
_pushModal('__reservation_flow__', function(){
closeReservationPopups();
_showWelcomeNoHistory();
});
}
function cancelReservationFlow() { _requestCloseModal('__reservation_flow__'); }
function closeReservationPopups() {
['res-popup-1a','res-popup-1b','res-popup-2','res-popup-3','res-popup-4','res-popup-5','res-popup-6','res-popup-6b','res-popup-success'].forEach(function(id) {
var el = document.getElementById(id);
if (el) { el.classList.remove('show'); el.style.display = 'none'; }
});
}
function resGoPopup(toId, fromId) {
var from = document.getElementById(fromId);
var to   = document.getElementById(toId);
if (from) { from.classList.remove('show'); from.style.display = 'none'; }
if (to)   { to.classList.add('show'); to.style.display = 'flex'; }
window.scrollTo(0,0);
}
function resShowPopup(id) {
closeReservationPopups();
var el = document.getElementById(id);
if (el) { el.classList.add('show'); el.style.display = 'flex'; }
window.scrollTo(0,0);
}
function showResError(errElId, messages) {
var el = document.getElementById(errElId);
if (!el) return;
if (!messages || !messages.length) { el.innerHTML = ''; return; }
el.innerHTML = '<div class="alert alert-error" style="margin-top:8px">⚠️ ' + messages.join('<br>⚠️ ') + '</div>';
}
var _prevCustomerCandidates = [];
var _selectedPrevCustomer = null;
var _childNameSearchTimer = null;
function combineChildNames(fa, en) {
fa = (fa || '').trim();
en = (en || '').trim();
if (fa && en) return fa + ' (' + en + ')';
return fa || en || '';
}
function joinNameParts(first, last) {
first = (first || '').trim();
last  = (last || '').trim();
return (first + ' ' + last).trim().replace(/\s+/g, ' ');
}
function getChildNameFaFromFields() {
var f = document.getElementById('childFirstNameFa');
var l = document.getElementById('childLastNameFa');
return joinNameParts(f ? f.value : '', l ? l.value : '');
}
function getChildNameEnFromFields() {
var f = document.getElementById('childFirstNameEn');
var l = document.getElementById('childLastNameEn');
return joinNameParts(f ? f.value : '', l ? l.value : '');
}
function splitFullName(full) {
full = (full || '').trim().replace(/\s+/g, ' ');
if (!full) return { first: '', last: '' };
var parts = full.split(' ');
if (parts.length === 1) return { first: parts[0], last: '' };
return { first: parts.slice(0, -1).join(' '), last: parts[parts.length - 1] };
}
function _levenshtein(a, b) {
a = a || ''; b = b || '';
var m = a.length, n = b.length;
if (!m) return n;
if (!n) return m;
var dp = [];
for (var i = 0; i <= m; i++) dp.push([i]);
for (var j = 0; j <= n; j++) dp[0][j] = j;
for (i = 1; i <= m; i++) {
for (j = 1; j <= n; j++) {
dp[i][j] = Math.min(
dp[i-1][j] + 1,
dp[i][j-1] + 1,
dp[i-1][j-1] + (a[i-1].toLowerCase() === b[j-1].toLowerCase() ? 0 : 1)
);
}
}
return dp[m][n];
}
function handleChildNameInput(typedValue) {
clearTimeout(_childNameSearchTimer);
var listEl = document.getElementById('childname-suggest-list');
var contEl = document.getElementById('childname-continue-block');
_selectedPrevCustomer = null;
if (contEl) contEl.style.display = 'none';
var q = String(typedValue == null ? '' : typedValue).trim();
if (q.length < 2) { if (listEl) listEl.style.display = 'none'; return; }
_childNameSearchTimer = setTimeout(function() {
var results = searchPreviousCustomers(q);
renderChildNameSuggestions(results);
}, 250);
}
function searchPreviousCustomers(query) {
var q = query.trim().toLowerCase();
if (!q) return [];
var seen = {};
var scored = [];
Object.values(reservationsData || {}).forEach(function(r) {
if (!r || !r.childName) return;
var name = r.childName.trim();
if (!name) return;
var dedupeKey = name.toLowerCase() + '|' + (r.phone1 || '');
if (seen[dedupeKey]) return;
var nameLower = name.toLowerCase();
var score = -1;
if (nameLower.indexOf(q) === 0) score = 100;
else if (nameLower.indexOf(q) !== -1) score = 70;
else {
var dist = _levenshtein(q, nameLower.slice(0, q.length));
if (dist <= Math.max(1, Math.floor(q.length * 0.34))) score = 40 - dist * 5;
}
if (score < 0) return;
seen[dedupeKey] = true;
scored.push({ r: r, score: score });
});
scored.sort(function(a, b) { return b.score - a.score; });
return scored.slice(0, 8).map(function(x) { return x.r; });
}
function maskPhone(phone) {
if (!phone) return null;
var p = String(phone).trim();
if (p.length <= 6) return p;
var start = p.slice(0, 4);
var end = p.slice(-2);
var midLen = p.length - start.length - end.length;
return start + '*'.repeat(midLen) + end;
}
function renderChildNameSuggestions(results) {
var listEl = document.getElementById('childname-suggest-list');
if (!listEl) return;
if (!results.length) { listEl.style.display = 'none'; listEl.innerHTML = ''; return; }
listEl.innerHTML = results.map(function(r, i) {
var maskedPhones = [maskPhone(r.phone1), maskPhone(r.phone2)].filter(Boolean).join(' &nbsp;|&nbsp; ');
return '<div onclick="selectPrevCustomer(' + i + ')" style="padding:9px 12px;border-bottom:1px solid #f1f5f9;cursor:pointer;font-size:0.82rem" onmouseover="this.style.background=\'#f0f9ff\'" onmouseout="this.style.background=\'transparent\'">' +
'<div style="font-weight:800;color:var(--text)">👤 ' + esc(r.childName) + '</div>' +
(maskedPhones ? '<div style="font-size:0.7rem;color:var(--gray);direction:ltr;text-align:right">📞 ' + maskedPhones + '</div>' : '') +
'</div>';
}).join('');
_prevCustomerCandidates = results;
listEl.style.display = 'block';
}
document.addEventListener('click', function(e) {
var listEl = document.getElementById('childname-suggest-list');
var nameFields = ['childFirstNameFa','childLastNameFa','childFirstNameEn','childLastNameEn'].map(function(id){ return document.getElementById(id); });
if (!listEl || listEl.style.display === 'none') return;
if (nameFields.indexOf(e.target) !== -1) return;
if (listEl.contains(e.target)) return;
listEl.style.display = 'none';
});
document.addEventListener('focusin', function(e) {
var listEl = document.getElementById('childname-suggest-list');
var nameFields = ['childFirstNameFa','childLastNameFa','childFirstNameEn','childLastNameEn'].map(function(id){ return document.getElementById(id); });
if (!listEl || listEl.style.display === 'none') return;
if (nameFields.indexOf(e.target) !== -1) return;
if (listEl.contains(e.target)) return;
listEl.style.display = 'none';
});
function selectPrevCustomer(idx) {
var r = _prevCustomerCandidates[idx];
if (!r) return;
_selectedPrevCustomer = r;
var listEl = document.getElementById('childname-suggest-list');
var contEl = document.getElementById('childname-continue-block');
var infoEl = document.getElementById('childname-continue-info');
if (listEl) listEl.style.display = 'none';
var maskedPhones = [maskPhone(r.phone1), maskPhone(r.phone2)].filter(Boolean).join(' | ');
if (infoEl) infoEl.innerHTML = 'قبلاً با نام «<b>' + esc(r.childName) + '</b>» (<span dir="ltr">' + maskedPhones + '</span>) ثبت شده. اگر همین مشتری است:';
if (contEl) contEl.style.display = 'block';
}
async function continuePrevCustomerInfo() {
if (!_selectedPrevCustomer) return;
var pass = prompt('🔒 برای تکمیل خودکار فیلدها با مشخصات کامل قبلی، رمز مدیر را وارد کنید:');
if (pass === null) return;
var ok = await _staffPassCheck(pass, null);
if (!ok) { alert('❌ رمز اشتباه است'); return; }
var r = _selectedPrevCustomer;
var el = function(id){ return document.getElementById(id); };
var faParts, enParts;
if (r.childFirstNameFa || r.childLastNameFa || r.childFirstNameEn || r.childLastNameEn) {
faParts = { first: r.childFirstNameFa || '', last: r.childLastNameFa || '' };
enParts = { first: r.childFirstNameEn || '', last: r.childLastNameEn || '' };
} else {
var prevFa = (r.childNameFa != null && r.childNameFa !== '') ? r.childNameFa : (r.childName || '');
var prevEn = r.childNameEn || '';
faParts = splitFullName(prevFa);
enParts = splitFullName(prevEn);
}
if (el('childFirstNameFa')) el('childFirstNameFa').value = faParts.first;
if (el('childLastNameFa'))  el('childLastNameFa').value  = faParts.last;
if (el('childFirstNameEn')) el('childFirstNameEn').value = enParts.first;
if (el('childLastNameEn'))  el('childLastNameEn').value  = enParts.last;
if (el('birthYear'))   el('birthYear').value   = r.birthYear || '';
if (el('birthMonth'))  el('birthMonth').value  = r.birthMonth || '';
if (el('birthDay'))    el('birthDay').value    = r.birthDay || '';
if (el('phone1'))      el('phone1').value      = r.phone1 || '';
if (el('phone2'))      el('phone2').value      = r.phone2 || '';
if (r.gender) {
document.querySelectorAll('input[name="gender"]').forEach(function(radio) {
radio.checked = (radio.value === r.gender);
var lbl = radio.closest('.radio-btn');
if (lbl) lbl.classList.toggle('selected', radio.checked);
});
}
if (r.socialMedia) {
document.querySelectorAll('input[name="social"]').forEach(function(radio) {
radio.checked = (radio.value === r.socialMedia);
var lbl = radio.closest('.radio-btn');
if (lbl) lbl.classList.toggle('selected', radio.checked);
});
}
document.getElementById('childname-continue-block').style.display = 'none';
document.getElementById('childname-suggest-list').style.display = 'none';
showToast('✅ اطلاعات با مشخصات قبلی پر شد');
}
function resGo1bFromA(skipBirth) {
var nmEn = getChildNameEnFromFields();
var nmFa = getChildNameFaFromFields();
var yr   = parseInt(document.getElementById('birthYear').value);
var mo   = parseInt(document.getElementById('birthMonth').value);
var dy   = parseInt(document.getElementById('birthDay').value);
var gend = document.querySelector('input[name="gender"]:checked');
var err  = [];
if (!nmEn && !nmFa) err.push('نام و نام‌خانوادگی کودک (فارسی یا لاتین) اجباری است');
if (!skipBirth) {
if (!yr || yr < 1300 || yr > 1500) err.push('سال تولد باید بین ۱۳۰۰ تا ۱۵۰۰ باشد');
if (!mo || mo < 1 || mo > 12) err.push('ماه تولد معتبر نیست');
if (!dy || dy < 1 || dy > 31) err.push('روز تولد معتبر نیست');
}
if (!gend) err.push('جنسیت اجباری است');
document.querySelectorAll('#extra-children-list .extra-child-block').forEach(function(block, i) {
var idx = i + 2;
var eyr = parseInt(block.querySelector('.extra-child-year').value);
var emo = parseInt(block.querySelector('.extra-child-month').value);
var edy = parseInt(block.querySelector('.extra-child-day').value);
var egend = block.querySelector('input[type="radio"]:checked');
if (!skipBirth) {
if (!eyr || eyr < 1300 || eyr > 1500) err.push('سال تولد فرزند ' + idx + ' معتبر نیست');
if (!emo || emo < 1 || emo > 12) err.push('ماه تولد فرزند ' + idx + ' معتبر نیست');
if (!edy || edy < 1 || edy > 31) err.push('روز تولد فرزند ' + idx + ' معتبر نیست');
}
if (!egend) err.push('جنسیت فرزند ' + idx + ' اجباری است');
});
if (err.length) { showResError('res1a-error', err); return; }
showResError('res1a-error', []);
resGoPopup('res-popup-1b', 'res-popup-1a');
}
/* ⏱ نگه داشتن ۵ ثانیه‌ای دکمه «ادامه» در مرحله ۱: صرف‌نظر از تاریخ تولد (بدون هیچ افکت بصری) */
(function initSkipBirthLongPress() {
var HOLD_MS = 5000;
var timer = null;
var swallowClick = false;
function clear() { if (timer) { clearTimeout(timer); timer = null; } }
function bind() {
var btn = document.getElementById('res1a-continue-btn');
if (!btn || btn._skipBirthBound) return;
btn._skipBirthBound = true;
btn.addEventListener('pointerdown', function(e) {
if (e.pointerType === 'mouse' && e.button !== 0) return;
clear();
timer = setTimeout(function() {
timer = null;
swallowClick = true;
resGo1bFromA(true);
}, HOLD_MS);
});
['pointerup', 'pointerleave', 'pointercancel'].forEach(function(ev) {
btn.addEventListener(ev, clear);
});
btn.addEventListener('contextmenu', function(e) { e.preventDefault(); });
// جلوگیری از اجرای کلیکِ معمولی بعد از رها کردن دکمه (پس از نگه داشتن ۵ ثانیه‌ای)
btn.addEventListener('click', function(e) {
if (swallowClick) { swallowClick = false; e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
else bind();
})();
var _extraChildCounter = 1;
function addExtraChild() {
_extraChildCounter++;
var idx = _extraChildCounter;
var wrap = document.createElement('div');
wrap.className = 'extra-child-block';
wrap.style.cssText = 'border-top:1.5px dashed #cbd5e1;padding-top:12px;margin-top:12px';
wrap.innerHTML =
'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
'<strong style="font-size:0.85rem;color:var(--blue-dark)">👶 فرزند ' + idx + '</strong>' +
'<button type="button" onclick="removeExtraChild(this)" style="background:#fef2f2;color:#dc2626;border:1px solid #fecaca;border-radius:7px;padding:3px 9px;font-size:0.75rem;font-weight:700;cursor:pointer">✕ حذف</button>' +
'</div>' +
'<div class="form-group">' +
'<div style="display:flex;gap:6px;margin-bottom:6px">' +
'<input type="text" class="form-control extra-child-firstname-fa" placeholder="نام (فارسی) — اختیاری" autocomplete="off" style="flex:1">' +
'<input type="text" class="form-control extra-child-lastname-fa" placeholder="نام‌خانوادگی (فارسی) — اختیاری" autocomplete="off" style="flex:1">' +
'</div>' +
'<div style="display:flex;gap:6px">' +
'<input type="text" class="form-control extra-child-firstname-en" placeholder="First Name — optional" autocomplete="off" dir="ltr" style="flex:1">' +
'<input type="text" class="form-control extra-child-lastname-en" placeholder="Last Name — optional" autocomplete="off" dir="ltr" style="flex:1">' +
'</div>' +
'</div>' +
'<div class="form-group">' +
'<p style="font-size:0.78rem;color:var(--gray);margin-bottom:6px">تاریخ تولد فرزند ' + idx + ' (شمسی)</p>' +
'<div class="date-row" style="grid-template-columns:1fr 1fr 1.6fr">' +
'<input type="number" class="form-control extra-child-day" placeholder="روز" min="1" max="31">' +
'<input type="number" class="form-control extra-child-month" placeholder="ماه" min="1" max="12">' +
'<input type="number" class="form-control extra-child-year" placeholder="سال" min="1300" max="1500">' +
'</div>' +
'</div>' +
'<div class="form-group">' +
'<div class="radio-group">' +
'<label class="radio-btn" id="extra-rb-girl-' + idx + '"><input type="radio" name="extra-gender-' + idx + '" value="دختر" onchange="selectRadio(\'extra-gender-' + idx + '\',\'extra-rb-girl-' + idx + '\')"> 👧 دختر</label>' +
'<label class="radio-btn" id="extra-rb-boy-' + idx + '"><input type="radio" name="extra-gender-' + idx + '" value="پسر" onchange="selectRadio(\'extra-gender-' + idx + '\',\'extra-rb-boy-' + idx + '\')"> 👦 پسر</label>' +
'</div>' +
'</div>';
document.getElementById('extra-children-list').appendChild(wrap);
}
function removeExtraChild(btn) {
var block = btn.closest('.extra-child-block');
if (block) block.remove();
}
function collectExtraChildren() {
var list = [];
document.querySelectorAll('#extra-children-list .extra-child-block').forEach(function(block) {
var gendEl = block.querySelector('input[type="radio"]:checked');
var yr = block.querySelector('.extra-child-year').value;
var mo = block.querySelector('.extra-child-month').value;
var dy = block.querySelector('.extra-child-day').value;
if (!gendEl) return;
var nameFa = joinNameParts(
block.querySelector('.extra-child-firstname-fa').value,
block.querySelector('.extra-child-lastname-fa').value
);
var nameEn = joinNameParts(
block.querySelector('.extra-child-firstname-en').value,
block.querySelector('.extra-child-lastname-en').value
);
list.push({
name: combineChildNames(nameFa, nameEn),
nameFa: nameFa,
nameEn: nameEn,
gender: gendEl.value,
birthYear: yr,
birthMonth: mo,
birthDay: dy
});
});
return list;
}
function resetExtraChildren() {
var list = document.getElementById('extra-children-list');
if (list) list.innerHTML = '';
_extraChildCounter = 1;
}
function resGo2FromB() {
var ph1 = document.getElementById('phone1').value.trim();
var ph2 = document.getElementById('phone2').value.trim();
var err = [];
if (!ph1 || ph1.length !== 11 || !ph1.startsWith('09')) err.push('شماره تماس اول معتبر نیست');
if (!ph2 || ph2.length !== 11 || !ph2.startsWith('09')) err.push('شماره تماس دوم معتبر نیست');
if (err.length) { showResError('res1b-error', err); return; }
showResError('res1b-error', []);
loyaltyOrderNumber = 1;
loyaltyDiscountPct = 0;
resGoPopup('res-popup-2', 'res-popup-1b');
}
function resGo3FromRules() {
var social = document.querySelector('input[name="social"]:checked');
var err = [];
if (!social) err.push('لطفاً گزینه انتشار در فضای مجازی را انتخاب کنید');
if (!scrolledRules) err.push('لطفاً ابتدا متن قوانین را تا انتها مطالعه کنید');
if (err.length) { showResError('res2-error', err); return; }
showResError('res2-error', []);
resGoPopup('res-popup-3', 'res-popup-2');
initCalendar();
}
function resGo4FromDate() {
if (!selectedDate) { showResError('res3-error', ['لطفاً یک تاریخ انتخاب کنید']); return; }
showResError('res3-error', []);
resGoPopup('res-popup-4', 'res-popup-3');
renderTimeSlots();
}
function resGo5FromTime() {
if (window._quickReserveMode) {
if (!selectedTime) { showResError('res4-error', ['لطفاً یک ساعت انتخاب کنید']); return; }
if (checkConflict(selectedTime, window._qrPhotoCount)) { showResError('res4-error', ['این بازه زمانی با رزرو دیگری تداخل دارد']); return; }
showResError('res4-error', []);
_quickReserveShowPhoneStep();
return;
}
if (!selectedTime) { showResError('res4-error', ['لطفاً یک ساعت انتخاب کنید']); return; }
showResError('res4-error', []);
var lbl = document.getElementById('res5-time-label');
if (lbl) lbl.textContent = '📅 ' + selectedDate + ' | ⏰ ساعت: ' + selectedTime;
var inp = document.getElementById('photo-count-input');
var prevCnt = parseInt(inp ? inp.value : 0) || 0;
_pendingTimeSlot = selectedTime;
updatePhotoPopupCalc(prevCnt);
highlightPhotoQuickBtn(prevCnt);
calcPrice();
resGoPopup('res-popup-5', 'res-popup-4');
}
function resGo6FromPhotos() {
if (window._quickReserveMode) {
var qcnt = parseInt(document.getElementById('photo-count-input').value) || 0;
if (qcnt < 1) { showResError('res5-error', ['تعداد عکس باید حداقل ۱ باشد']); return; }
showResError('res5-error', []);
window._qrPhotoCount = qcnt;
initCalendar();
resGoPopup('res-popup-3', 'res-popup-5');
return;
}
var inp = document.getElementById('photo-count-input');
var cnt = parseInt(inp ? inp.value : 0);
if (isNaN(cnt)) cnt = 0;
if (cnt < 1) { showResError('res5-error', ['تعداد عکس باید حداقل ۱ باشد']); return; }
if (checkConflict(selectedTime, cnt)) { showResError('res5-error', ['این بازه زمانی با رزرو دیگری تداخل دارد']); return; }
document.getElementById('photoCount').value = cnt;
confirmPhotoCountInline(cnt);
calcPrice();
var dp = (selectedDate || '').split('-');
var summEl = document.getElementById('res6-summary');
if (summEl) {
summEl.innerHTML =
'👶 <strong>' + combineChildNames(getChildNameFaFromFields(), getChildNameEnFromFields()) + '</strong><br>' +
'📅 تاریخ: ' + (dp[0]||'')+'/'+( dp[1]||'')+'/'+( dp[2]||'') + ' &nbsp;|&nbsp; ⏰ ساعت: ' + selectedTime + '<br>' +
'📷 تعداد عکس: ' + cnt + ' عکس';
}
showResError('res5-error', []);
resGoPopup('res-popup-6', 'res-popup-5');
}
function resBackFromCount() {
if (window._quickReserveMode) { _quickReserveCancel(); return; }
resGoPopup('res-popup-4', 'res-popup-5');
}
function resBackFromDate() {
if (window._quickReserveMode) { resGoPopup('res-popup-5', 'res-popup-3'); return; }
resGoPopup('res-popup-2', 'res-popup-3');
}
/* ===== رزرو موقت سریع (دکمه گرد Res): تعداد عکس ← تاریخ ← ساعت ← شماره ← ثبت + پیامک ===== */
function qeStartQuickReserve() {
window._quickReserveMode = true;
window._qrPhotoCount = 0;
selectedDate = null;
selectedTime = null;
closeReservationPopups();
var inp = document.getElementById('photo-count-input');
if (inp) inp.value = 0;
highlightPhotoQuickBtn(0);
var calcEl = document.getElementById('photo-popup-calc');
if (calcEl) calcEl.style.display = 'none';
var lbl = document.getElementById('res5-time-label');
if (lbl) lbl.textContent = '🗓 رزرو موقت سریع — ابتدا تعداد عکس را انتخاب کنید';
showResError('res5-error', []);
resShowPopup('res-popup-5');
}
function _quickReserveShowPhoneStep() {
resGoPopup('qr-phone-overlay', 'res-popup-4');
document.getElementById('qr-phone-overlay').style.display = 'flex';
var dp = (selectedDate || '').split('-');
var dateStr = (dp[0]||'')+'/'+(dp[1]||'')+'/'+(dp[2]||'');
var summEl = document.getElementById('qr-phone-summary');
if (summEl) summEl.innerHTML = '📅 ' + dateStr + ' &nbsp;|&nbsp; ⏰ ' + selectedTime + ' &nbsp;|&nbsp; 📷 ' + toFarsiNum(window._qrPhotoCount) + ' عکس';
document.getElementById('qr-phone-input').value = '';
document.getElementById('qr-phone-msg').innerHTML = '';
setTimeout(function(){ document.getElementById('qr-phone-input').focus(); }, 100);
}
function qrPhoneCancel() {
document.getElementById('qr-phone-overlay').style.display = 'none';
_quickReserveCancel();
}
function _quickReserveCancel() {
window._quickReserveMode = false;
window._qrPhotoCount = 0;
selectedDate = null;
selectedTime = null;
closeReservationPopups();
document.getElementById('qr-phone-overlay').style.display = 'none';
}
async function qrPhoneSubmit() {
var phone = (document.getElementById('qr-phone-input').value || '').trim();
var msgEl = document.getElementById('qr-phone-msg');
if (!phone || phone.length !== 11 || !phone.startsWith('09')) {
msgEl.innerHTML = '<span style="color:#dc2626">❌ شماره تماس معتبر نیست (باید ۱۱ رقم و با 09 شروع شود)</span>';
return;
}
if (!selectedDate || !selectedTime || !window._qrPhotoCount) {
msgEl.innerHTML = '<span style="color:#dc2626">❌ اطلاعات رزرو ناقص است</span>';
return;
}
msgEl.innerHTML = '<span style="color:#64748b">⏳ در حال ثبت...</span>';
var data = {
childName: 'رزرو موقت',
childNameFa: 'رزرو موقت',
childNameEn: '',
childFirstNameFa: '', childLastNameFa: '', childFirstNameEn: '', childLastNameEn: '',
birthYear: '', birthMonth: '', birthDay: '',
gender: '',
childrenExtra: '[]',
phone1: phone,
phone2: '',
snap: '',
notes: '',
socialMedia: '',
date: selectedDate,
time: selectedTime,
photoCount: window._qrPhotoCount,
vip: false,
discountCode: '',
discountApplied: false,
hasPaid: false,
receiptText: '',
status: 'pending',
createdAt: new Date().toISOString()
};
try {
var key = await waitForFb('_fbSaveRes')(data);
reservationsData[key] = data;
var dp = (data.date || '').split('-');
var dateStr = (dp[0]||'')+'/'+(dp[1]||'')+'/'+(dp[2]||'');
var smsText = 'نوبت شما ساعت  ' + data.time + ' \nدر تاریخ ' + dateStr + '\nثبت شد .\nWww.fereshteganphoto.ir';
msgEl.innerHTML = '<span style="color:#64748b">⏳ در حال ارسال پیامک...</span>';
try {
await sendSms(phone, smsText);
msgEl.innerHTML = '<span style="color:#15803d;font-weight:700">✅ نوبت ثبت شد و پیامک با موفقیت ارسال شد</span>';
} catch (smsErr) {
msgEl.innerHTML = '<span style="color:#dc2626;font-weight:700">✅ نوبت ثبت شد، ولی ارسال پیامک ناموفق بود: ' + esc2(smsErr.message) + '</span>';
}
setTimeout(function() {
document.getElementById('qr-phone-overlay').style.display = 'none';
window._quickReserveMode = false;
window._qrPhotoCount = 0;
selectedDate = null;
selectedTime = null;
closeReservationPopups();
}, 2200);
} catch (e) {
msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا در ذخیره‌سازی: ' + esc2(e.message) + '</span>';
}
}
function confirmPhotoCountInline(cnt) {
if (!selectedTime || cnt < 1) return;
document.getElementById('photoCount').value = cnt;
onPhotoCountChange();
}
function goStep2() { resGo1bFromA(); }
function goStep3() { resGo3FromRules(); }
async function submitBookingNoPay() {
await submitBookingCore(false);
}
function submitBookingByAdmin() {
if (!checkOnline()) return;
var m = document.getElementById('admin-booking-pass-modal');
if (!m) { return; }
document.getElementById('abp-pass-input').value = '';
document.getElementById('abp-pass-input').type = 'password';
document.getElementById('abp-show-pass').checked = false;
document.getElementById('abp-modal-msg').innerHTML = '';
document.getElementById('abp-step-pass').style.display = 'block';
document.getElementById('abp-step-choice').style.display = 'none';
m.style.display = 'flex';
setTimeout(function(){ document.getElementById('abp-pass-input').focus(); }, 100);
}
function abpToggleShowPass() {
var inp = document.getElementById('abp-pass-input');
inp.type = document.getElementById('abp-show-pass').checked ? 'text' : 'password';
}
function abpCloseModal() {
document.getElementById('admin-booking-pass-modal').style.display = 'none';
}
function _ensureDotsLoader() {
if (document.getElementById('dots-loader-overlay')) return;
var ov = document.createElement('div');
ov.id = 'dots-loader-overlay';
ov.className = 'dots-loader-overlay';
var dotsHtml = '';
for (var i = 0; i < 8; i++) dotsHtml += '<span></span>';
ov.innerHTML = '<div class="dots-loader">' + dotsHtml + '</div><div class="dots-loader-text" id="dots-loader-text">در حال پردازش...</div>';
document.body.appendChild(ov);
}
function showGlobalLoader(text) {
_ensureDotsLoader();
var t = document.getElementById('dots-loader-text');
if (t) t.textContent = text || 'در حال پردازش...';
document.getElementById('dots-loader-overlay').style.display = 'flex';
}
function hideGlobalLoader() {
var ov = document.getElementById('dots-loader-overlay');
if (ov) ov.style.display = 'none';
}
async function abpConfirmPass() {
var pass = document.getElementById('abp-pass-input').value;
var msgEl = document.getElementById('abp-modal-msg');
msgEl.innerHTML = '<span style="color:#64748b">⏳ در حال بررسی...</span>';
var ok = await _staffPassCheck(pass, msgEl);
if (!ok) return;
msgEl.innerHTML = '';
document.getElementById('abp-step-pass').style.display = 'none';
document.getElementById('abp-step-choice').style.display = 'block';
}
async function abpContinueWithForm() {
abpCloseModal();
/* مراحل بعدی (ذخیره در Supabase و باز شدن فرم تأیید) کمی طول می‌کشد؛ تا پایان آن یک لودر نقطه‌ای نمایش داده می‌شود */
showGlobalLoader('در حال ثبت نوبت...');
try {
await _submitBookingByAdminAfterAuth();
} finally {
hideGlobalLoader();
}
}
async function abpJustReserveSlot() {
abpCloseModal();
showGlobalLoader('در حال ثبت نوبت...');
try {
await _submitSlotOnlyByAdmin();
} finally {
hideGlobalLoader();
}
}
async function _submitBookingByAdminAfterAuth() {
var errElId = 'res6-error';
var err = [];
if (!selectedDate) err.push('لطفاً تاریخ انتخاب کنید');
if (!selectedTime) err.push('لطفاً ساعت انتخاب کنید');
var cnt = parseInt(document.getElementById('photoCount').value);
if (!cnt || cnt < 1) err.push('تعداد عکس اجباری است');
if (err.length) { showResError(errElId, err); return; }
if (checkConflict(selectedTime, cnt)) { showConflictPopup(); return; }
var data = {
childName:   combineChildNames(getChildNameFaFromFields(), getChildNameEnFromFields()),
childNameFa: getChildNameFaFromFields(),
childNameEn: getChildNameEnFromFields(),
childFirstNameFa: document.getElementById('childFirstNameFa').value.trim(),
childLastNameFa:  document.getElementById('childLastNameFa').value.trim(),
childFirstNameEn: document.getElementById('childFirstNameEn').value.trim(),
childLastNameEn:  document.getElementById('childLastNameEn').value.trim(),
birthYear:   document.getElementById('birthYear').value,
birthMonth:  document.getElementById('birthMonth').value,
birthDay:    document.getElementById('birthDay').value,
gender:      (document.querySelector('input[name="gender"]:checked')||{}).value,
childrenExtra: JSON.stringify(collectExtraChildren()),
phone1:      document.getElementById('phone1').value.trim(),
phone2:      document.getElementById('phone2').value.trim(),
snap:        (document.querySelector('input[name="snap"]:checked')||{}).value,
notes:       document.getElementById('notes').value.trim(),
socialMedia: (document.querySelector('input[name="social"]:checked')||{}).value,
date:        selectedDate,
time:        selectedTime,
photoCount:  cnt,
vip:         false,
discountCode:    '',
discountApplied: false,
hasPaid:     false,
receiptText: '',
status:      'pending',
createdAt:   new Date().toISOString()
};
try {
var key = await waitForFb('_fbSaveRes')(data);
reservationsData[key] = data;
closeReservationPopups();
adminConfirmAndFormFromNotice(key);
} catch(e) {
showResError(errElId, ['خطا در ذخیره‌سازی: ' + e.message]);
}
}
async function _submitSlotOnlyByAdmin() {
var errElId = 'res6-error';
var err = [];
if (!selectedDate) err.push('لطفاً تاریخ انتخاب کنید');
if (!selectedTime) err.push('لطفاً ساعت انتخاب کنید');
var cnt = parseInt(document.getElementById('photoCount').value);
if (!cnt || cnt < 1) err.push('تعداد عکس اجباری است');
if (err.length) { showResError(errElId, err); return; }
if (checkConflict(selectedTime, cnt)) { showConflictPopup(); return; }
var data = {
childName:   combineChildNames(getChildNameFaFromFields(), getChildNameEnFromFields()),
childNameFa: getChildNameFaFromFields(),
childNameEn: getChildNameEnFromFields(),
childFirstNameFa: document.getElementById('childFirstNameFa').value.trim(),
childLastNameFa:  document.getElementById('childLastNameFa').value.trim(),
childFirstNameEn: document.getElementById('childFirstNameEn').value.trim(),
childLastNameEn:  document.getElementById('childLastNameEn').value.trim(),
birthYear:   document.getElementById('birthYear').value,
birthMonth:  document.getElementById('birthMonth').value,
birthDay:    document.getElementById('birthDay').value,
gender:      (document.querySelector('input[name="gender"]:checked')||{}).value,
childrenExtra: JSON.stringify(collectExtraChildren()),
phone1:      document.getElementById('phone1').value.trim(),
phone2:      document.getElementById('phone2').value.trim(),
snap:        (document.querySelector('input[name="snap"]:checked')||{}).value,
notes:       document.getElementById('notes').value.trim(),
socialMedia: (document.querySelector('input[name="social"]:checked')||{}).value,
date:        selectedDate,
time:        selectedTime,
photoCount:  cnt,
vip:         false,
discountCode:    '',
discountApplied: false,
hasPaid:     false,
receiptText: '',
status:      'pending',
createdAt:   new Date().toISOString()
};
try {
var key = await waitForFb('_fbSaveRes')(data);
reservationsData[key] = data;
closeReservationPopups();
showToast('✅ نوبت رزرو شد');
var dp = (data.date || '').split('-');
var dateStr = (dp[0]||'')+'/'+(dp[1]||'')+'/'+(dp[2]||'');
var smsText = 'نوبت شما ساعت  ' + data.time + ' \nدر تاریخ ' + dateStr + '\nثبت شد .\nWww.fereshteganphoto.ir';
_openSmsPhoneChoice({
phone1: data.phone1 || '',
phone2: data.phone2 || '',
message: smsText,
title: '⏰ ارسال پیامک رزرو به مشتری'
});
} catch(e) {
showResError(errElId, ['خطا در ذخیره‌سازی: ' + e.message]);
}
}
function resGo6bFromSummary() {
showResError('res6-error', []);
var overlay = document.getElementById('deposit-explain-overlay');
if (overlay) overlay.style.display = 'flex';
}
function closeDepositExplainAndGo() {
var overlay = document.getElementById('deposit-explain-overlay');
if (overlay) overlay.style.display = 'none';
resGoPopup('res-popup-6b', 'res-popup-6');
}
async function confirmDepositPayment() {
await submitBookingCore(true);
}
async function submitBookingCore(hasPaid) {
if (!checkOnline()) return;
var errElId = hasPaid ? 'res6b-error' : 'res6-error';
var err = [];
if (!selectedDate) err.push('لطفاً تاریخ انتخاب کنید');
if (!selectedTime) err.push('لطفاً ساعت انتخاب کنید');
var cnt = parseInt(document.getElementById('photoCount').value);
if (!cnt || cnt < 1) err.push('تعداد عکس اجباری است');
if (err.length) { showResError(errElId, err); return; }
if (checkConflict(selectedTime, cnt)) { showConflictPopup(); return; }
var btn = hasPaid ? document.getElementById('submit-btn') : null;
if (btn) { btn.disabled = true; btn.textContent = '⏳ در حال ثبت...'; }
var data = {
childName:   combineChildNames(getChildNameFaFromFields(), getChildNameEnFromFields()),
childNameFa: getChildNameFaFromFields(),
childNameEn: getChildNameEnFromFields(),
childFirstNameFa: document.getElementById('childFirstNameFa').value.trim(),
childLastNameFa:  document.getElementById('childLastNameFa').value.trim(),
childFirstNameEn: document.getElementById('childFirstNameEn').value.trim(),
childLastNameEn:  document.getElementById('childLastNameEn').value.trim(),
birthYear:   document.getElementById('birthYear').value,
birthMonth:  document.getElementById('birthMonth').value,
birthDay:    document.getElementById('birthDay').value,
gender:      (document.querySelector('input[name="gender"]:checked')||{}).value,
childrenExtra: JSON.stringify(collectExtraChildren()),
phone1:      document.getElementById('phone1').value.trim(),
phone2:      document.getElementById('phone2').value.trim(),
snap:        (document.querySelector('input[name="snap"]:checked')||{}).value,
notes:       document.getElementById('notes').value.trim(),
socialMedia: (document.querySelector('input[name="social"]:checked')||{}).value,
date:        selectedDate,
time:        selectedTime,
photoCount:  cnt,
vip:         false,
discountCode:    '',
discountApplied: false,
hasPaid:     hasPaid,
receiptText: '',
status:      'pending',
createdAt:   new Date().toISOString()
};
try {
var key = await waitForFb('_fbSaveRes')(data);
reservationsData[key] = data;
var dp = data.date.split('-');
var depositAmount = cnt * PRICE_PER_PHOTO;
var titleEl = document.getElementById('res-success-title');
var subEl   = document.getElementById('res-success-subtitle');
var iconEl  = document.getElementById('res-success-icon');
if (hasPaid) {
if (iconEl) iconEl.textContent = '💳';
if (titleEl) titleEl.textContent = 'بیعانه ثبت شد — در انتظار تأیید مدیر';
if (titleEl) titleEl.style.color = '#0369a1';
if (subEl) subEl.textContent = 'پس از بررسی مدیر، نوبت شما قطعی می‌شود';
} else {
if (iconEl) iconEl.textContent = '⏳';
if (titleEl) titleEl.textContent = 'نوبت در انتظار تأیید ثبت شد';
if (titleEl) titleEl.style.color = '#d97706';
if (subEl) subEl.textContent = 'نوبت شما در وضعیت انتظار قرار گرفت';
}
document.getElementById('success-info').innerHTML =
'<p>👶 <strong>نام کودک:</strong> ' + data.childName + '</p>' +
'<p>📅 <strong>تاریخ:</strong> ' + dp[0]+'/'+dp[1]+'/'+dp[2] + '</p>' +
'<p>⏰ <strong>ساعت:</strong> ' + data.time + '</p>' +
'<p>📷 <strong>تعداد عکس:</strong> ' + toFarsiNum(data.photoCount) + ' عکس</p>' +
'<p>💰 <strong>وضعیت:</strong> ' + (data.status==='confirmed'?'✅ تأیید شده':'⏳ در انتظار تأیید') + '</p>';
var depositEntered = window._depositAmountEntered || depositAmount;
var smsText;
if (hasPaid) {
smsText = 'رزرو نوبت\nنام و فامیل کودک: '+data.childName+'\nتاریخ و ساعت: '+dp[0]+'/'+dp[1]+'/'+dp[2]+' - '+data.time+'\nمبلغ بیعانه: '+depositEntered.toLocaleString()+' تومان\nشماره تماس مشتری: '+data.phone1;
} else {
smsText = 'رزرو نوبت\nنام و فامیل کودک: '+data.childName+'\nتاریخ و ساعت: '+dp[0]+'/'+dp[1]+'/'+dp[2]+' - '+data.time+'\nبدون بیعانه\nشماره تماس مشتری: '+data.phone1;
}
if (smsText.length > 280) smsText = smsText.substring(0, 277) + '...';
var smsHref = 'sms:09103152393?body=' + encodeURIComponent(smsText);
if (hasPaid) {
var smsWrap = document.getElementById('res-success-sms-wrap');
if (smsWrap) {
smsWrap.innerHTML = '<div style="background:#f0fdf4;border:2px solid #bbf7d0;border-radius:13px;padding:13px;text-align:center;margin-bottom:8px"><p style="font-size:0.88rem;font-weight:700;color:#15803d;margin-bottom:9px">✅ اطلاع‌رسانی به مدیر اتوماتیک انجام شد</p></div>';
}
resShowPopup('res-popup-success');
setTimeout(function() { window.location.href = smsHref; }, 600);
} else {
var smsWrap = document.getElementById('res-success-sms-wrap');
if (smsWrap) {
smsWrap.innerHTML = '<div style="background:#fff0f8;border:2px solid var(--pink);border-radius:13px;padding:13px;text-align:center;margin-bottom:8px"><p style="font-size:0.82rem;font-weight:700;color:var(--text);margin-bottom:9px">📲 برای اطلاع‌رسانی به مدیر، پیامک بزنید:</p><a href="'+smsHref+'" style="display:inline-block;background:var(--pink);color:#fff;padding:11px 22px;border-radius:11px;font-family:Tahoma,Arial,sans-serif;font-size:0.95rem;font-weight:900;text-decoration:none">📨 ارسال پیامک به مدیر</a></div>';
}
resShowPopup('res-popup-success');
}
if (typeof window._updateReserveBadge === 'function') {
var _badgeEl = document.getElementById('reserve-pending-badge');
var _btnEl   = document.getElementById('reserve-btn');
if (_badgeEl) _badgeEl.style.display = 'block';
if (_btnEl)   _btnEl.classList.add('has-pending');
}
if (!hasPaid) setTimeout(function() { window.location.href = smsHref; }, 800);
} catch(e) {
showResError(errElId, ['خطا در ذخیره‌سازی: ' + e.message]);
if (btn) { btn.disabled = false; btn.textContent = '✅ واریز کردم'; }
}
}
function showDepositCard() {
var amountEl = document.getElementById('deposit-amount-input');
var errEl = document.getElementById('deposit-amount-error');
var amount = amountEl ? parseInt(amountEl.value) : 0;
if (!amount || amount < 1) {
if (errEl) errEl.innerHTML = '<div class="alert alert-error">⚠️ لطفاً مبلغ بیعانه را وارد کنید</div>';
return;
}
if (errEl) errEl.innerHTML = '';
window._depositAmountEntered = amount;
var amountStep = document.getElementById('deposit-amount-step');
var cardStep = document.getElementById('deposit-card-step');
var nextBtn = document.getElementById('deposit-next-btn');
var submitBtn = document.getElementById('submit-btn');
var dispEl = document.getElementById('deposit-amount-display');
if (amountStep) amountStep.style.display = 'none';
if (cardStep) cardStep.style.display = 'block';
if (nextBtn) nextBtn.style.display = 'none';
if (submitBtn) submitBtn.style.display = 'block';
if (dispEl) dispEl.textContent = amount.toLocaleString();
}
function resetDepositStep() {
var amountStep = document.getElementById('deposit-amount-step');
var cardStep = document.getElementById('deposit-card-step');
var nextBtn = document.getElementById('deposit-next-btn');
var submitBtn = document.getElementById('submit-btn');
var amountInput = document.getElementById('deposit-amount-input');
if (amountStep) amountStep.style.display = 'block';
if (cardStep) cardStep.style.display = 'none';
if (nextBtn) nextBtn.style.display = 'block';
if (submitBtn) submitBtn.style.display = 'none';
if (amountInput) amountInput.value = '';
window._depositAmountEntered = 0;
}
function showDepositNoticePopup(smsHref) {
var overlay = document.getElementById('deposit-notice-overlay');
var smsBtn  = document.getElementById('deposit-notice-sms-btn');
if (smsBtn) smsBtn.setAttribute('href', smsHref);
if (overlay) overlay.style.display = 'flex';
window._depositNoticeSmsHref = smsHref;
}
function closeDepositNoticePopup() {
var overlay = document.getElementById('deposit-notice-overlay');
if (overlay) overlay.style.display = 'none';
resShowPopup('res-popup-success');
var smsWrap = document.getElementById('res-success-sms-wrap');
if (smsWrap && window._depositNoticeSmsHref) {
var href = window._depositNoticeSmsHref;
smsWrap.innerHTML = '<div style="background:#fff0f8;border:2px solid var(--pink);border-radius:13px;padding:13px;text-align:center;margin-bottom:8px"><p style="font-size:0.82rem;font-weight:700;color:var(--text);margin-bottom:9px">📲 برای اطلاع‌رسانی به مدیر، پیامک بزنید:</p><a href="'+href+'" style="display:inline-block;background:var(--pink);color:#fff;padding:11px 22px;border-radius:11px;font-family:Tahoma,Arial,sans-serif;font-size:0.95rem;font-weight:900;text-decoration:none">📨 ارسال پیامک به مدیر</a></div>';
}
}
var _origSelectCalDate = null;
(function() {
var _orig = window.selectCalDate;
window.selectCalDate = function(dk) {
selectedDate = dk;
selectedTime = null;
renderCalendar();
var dispEl = document.getElementById('res3-date-selected');
if (dispEl) {
var parts = dk.split('-');
dispEl.textContent = '📅 تاریخ انتخابی: ' + parts[0]+'/'+parts[1]+'/'+parts[2];
dispEl.style.display = 'block';
}
document.getElementById('step3-error').innerHTML = '';
showResError('res3-error', []);
};
})();
(function() {
window.selectTimeSlot = function(t) {
selectedTime = t;
renderTimeSlots();
var dispEl = document.getElementById('res4-time-selected');
if (dispEl) {
dispEl.textContent = '⏰ ساعت انتخابی: ' + t;
dispEl.style.display = 'block';
}
showResError('res4-error', []);
};
})();
function checkRulesScroll() {
var box = document.getElementById('rules-box');
if (box.scrollTop + box.clientHeight >= box.scrollHeight - 25) {
scrolledRules = true;
var continueBtn = document.getElementById('rules-continue-btn');
if (continueBtn) {
continueBtn.disabled = false;
continueBtn.style.opacity = '1';
continueBtn.style.cursor = 'pointer';
continueBtn.textContent = '✅ قوانین را می‌پذیرم — ادامه می‌دهم ←';
}
}
}
function selectRadio(name, id) {
document.querySelectorAll('input[name="'+name+'"]').forEach(function(r) {
var lbl = r.closest('.radio-btn');
if (lbl) lbl.classList.remove('selected');
});
var el = document.getElementById(id);
if (el) el.closest('.radio-btn').classList.add('selected');
}
function loadReservationsForCalendar() {
function doLoad() {
if (typeof window._fbLoadRes === 'function') {
window._fbLoadRes().then(function(d) { reservationsData = d || {}; });
}
}
if (window._fbReady) { doLoad(); }
else { window.addEventListener('firebase-ready', doLoad); }
}
function initCalendar() {
var today = getTodayJalali();
calYear = today[0];
calMonth = today[1];
renderCalendar();
}
function changeCalMonth(dir) {
calMonth += dir;
if (calMonth > 12) { calMonth = 1; calYear++; }
if (calMonth < 1)  { calMonth = 12; calYear--; }
selectedDate = null;
selectedTime = null;
document.getElementById('time-section').classList.add('hidden');
renderCalendar();
}
function renderCalendar() {
document.getElementById('cal-title').textContent =
PERSIAN_MONTHS[calMonth-1] + ' ' + toFarsiNum(calYear);
var grid = document.getElementById('cal-grid');
var dayNames = grid.querySelectorAll('.cal-day-name');
grid.innerHTML = '';
dayNames.forEach(function(dn) { grid.appendChild(dn); });
var firstDow = getDayOfWeek(calYear, calMonth, 1);
var daysInM  = jalaliDaysInMonth(calYear, calMonth);
var today    = getTodayJalali();
for (var e = 0; e < firstDow; e++) {
var emp = document.createElement('div');
emp.className = 'cal-day empty';
grid.appendChild(emp);
}
for (var d = 1; d <= daysInM; d++) {
var cell = document.createElement('div');
cell.className = 'cal-day';
cell.textContent = toFarsiNum(d);
var isPast = (calYear < today[0]) ||
(calYear === today[0] && calMonth < today[1]) ||
(calYear === today[0] && calMonth === today[1] && d < today[2]);
var dow = getDayOfWeek(calYear, calMonth, d);
var isFriday = (dow === 6);
var dk = calYear + '-' + pad(calMonth) + '-' + pad(d);
cell.setAttribute('data-date', dk);
if (isPast || isFriday) {
cell.classList.add('disabled');
} else {
var hasConf = false, hasPend = false;
try {
Object.values(reservationsData || {}).forEach(function(r) {
if (r && r.date === dk) {
if (r.status === 'confirmed') hasConf = true;
else hasPend = true;
}
});
} catch (e) {
console.error('renderCalendar: خطا در بررسی رزروهای روز ' + dk + ':', e);
}
if (hasConf || hasPend) {
cell.classList.add('has-reserved');
var dot = document.createElement('div');
dot.className = 'dot ' + (hasConf ? 'dot-confirmed' : 'dot-pending');
cell.appendChild(dot);
}
if (selectedDate === dk) cell.classList.add('selected');
(function(dateKey) {
cell.onclick = function() { selectCalDate(dateKey); };
})(dk);
}
grid.appendChild(cell);
}
}
function selectCalDate(dk) {
selectedDate = dk;
selectedTime = null;
window._slotSelfHealRetried = false;
renderCalendar();
renderTimeSlots();
document.getElementById('time-section').classList.remove('hidden');
document.getElementById('step3-error').innerHTML = '';
}
function renderTimeSlots() {
// این خط تضمین می‌کنه که هر بار این تابع صدا زده می‌شه (چه از انتخاب تاریخ، چه از دکمه ادامه،
// چه از تلاش خودکار مجدد در پس‌زمینه)، تا وقتی selectedDate ست شده، جعبه‌ی ساعت‌ها مخفی نمونه.
// این جلوی یه مسابقه‌ی زمانی رو می‌گیره که قبلاً باعث می‌شد ساعات ساخته بشن ولی پشت کلاس «مخفی» بمونن.
if (selectedDate) {
var _ts = document.getElementById('time-section');
if (_ts) _ts.classList.remove('hidden');
}
var morning = ['10:00','10:30','11:00','11:30','12:00','12:30','13:00'];
var evening = ['17:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30','21:00'];
var firstAvail = null;
try {
firstAvail = findFirstAvailableSlot(morning.concat(evening));
} catch (e) {
console.error('renderTimeSlots: خطا در محاسبه اولین ساعت خالی — احتمالاً یک رزرو با تاریخ/ساعت نامعتبر در داده‌ها وجود دارد:', e, 'selectedDate=', selectedDate);
firstAvail = null;
}
try {
renderSlotGroup('morning-slots', morning, firstAvail);
} catch (e) {
console.error('renderTimeSlots: خطا در رندر ساعات صبح:', e, 'selectedDate=', selectedDate);
}
try {
renderSlotGroup('evening-slots', evening, firstAvail);
} catch (e) {
console.error('renderTimeSlots: خطا در رندر ساعات عصر:', e, 'selectedDate=', selectedDate);
}
// خودبازیابی: اگه به هر دلیلی (حتی بدون ارور) هیچ ساعتی رندر نشد، وضعیت رو لاگ کن
// و یه بار دیگه با دیتای تازه از سرور تلاش کن — بدون نیاز به رفرش دستی کاربر
var mBox = document.getElementById('morning-slots');
var eBox = document.getElementById('evening-slots');
var mCount = mBox ? mBox.children.length : -1;
var eCount = eBox ? eBox.children.length : -1;
if ((mCount === 0 && eCount === 0) && !window._slotSelfHealRetried) {
window._slotSelfHealRetried = true;
console.warn('renderTimeSlots: هیچ ساعتی رندر نشد! وضعیت فعلی:', {
selectedDate: selectedDate,
calYear: calYear,
calMonth: calMonth,
reservationsDataType: typeof reservationsData,
reservationsDataCount: reservationsData ? Object.keys(reservationsData).length : 'N/A',
holidayOverride: (window.siteSettings && window.siteSettings.holidayOverrides) ? window.siteSettings.holidayOverrides[selectedDate] : undefined
});
console.warn('renderTimeSlots: در حال تلاش مجدد با دریافت تازه اطلاعات رزرو از سرور...');
if (typeof window._fbLoadRes === 'function') {
window._fbLoadRes().then(function(d) {
reservationsData = d || {};
renderTimeSlots();
}).catch(function(e2) {
console.error('renderTimeSlots: تلاش مجدد هم ناموفق بود:', e2);
});
}
} else if (mCount > 0 || eCount > 0) {
window._slotSelfHealRetried = false;
}
}
function findFirstAvailableSlot(allSlots) {
var occupied = getOccupied(selectedDate);
for (var i = 0; i < allSlots.length; i++) {
var slot = allSlots[i];
if (ALWAYS_LOCKED_SLOTS.indexOf(slot) !== -1) continue;
if (occupied[slot]) continue;
if (isSlotExpired(slot, allSlots)) continue;
return slot;
}
return null;
}
var ALWAYS_LOCKED_SLOTS = ['13:00', '21:00'];
function isSlotExpired(slot, allSlots) {
if (!selectedDate) return false;
var today = getTodayJalali();
if (selectedDate !== (today[0] + '-' + pad(today[1]) + '-' + pad(today[2]))) return false;
var now = new Date();
var nowMins = now.getHours() * 60 + now.getMinutes();
var slotMins = timeToMins(slot);
var idx = allSlots.indexOf(slot);
var nextSlotMins;
if (idx >= 0 && idx < allSlots.length - 1) {
nextSlotMins = timeToMins(allSlots[idx + 1]);
} else {
nextSlotMins = slotMins + 30;
}
return nowMins >= nextSlotMins;
}
function renderSlotGroup(cid, slots, firstAvail) {
var container = document.getElementById(cid);
container.innerHTML = '';
var occupied = getOccupied(selectedDate);
slots.forEach(function(slot) {
var div = document.createElement('div');
div.className = 'time-slot welcome-btn';
div.setAttribute('data-slot', slot);
div.textContent = slot;
if (ALWAYS_LOCKED_SLOTS.indexOf(slot) !== -1) {
div.classList.add('occupied', 'locked');
div.textContent = slot + ' 🔒';
} else if (occupied[slot]) {
div.classList.add('occupied', occupied[slot], 'slot-fx-booked');
div.textContent = slot + ' ' + (occupied[slot]==='confirmed' ? '✅' : '⏳');
} else if (isSlotExpired(slot, slots)) {
div.classList.add('occupied', 'past');
div.textContent = slot + ' ⛔';
div.title = 'این ساعت گذشته است';
} else {
if (selectedTime === slot) div.classList.add('selected');
if (firstAvail && slot === firstAvail) div.classList.add('slot-fx-first');
var ghRule = (typeof findGoldenHourForSlot === 'function') ? findGoldenHourForSlot(selectedDate, slot) : null;
if (ghRule) {
div.classList.add('golden-slot');
var ghc = ghRule.color || '#ff3399';
div.style.background = ghHexToRgba(ghc, 0.18);
div.style.borderColor = ghc;
div.style.color = ghc;
div.style.fontWeight = '900';
div.innerHTML = '<div>' + slot + '</div><div style="font-size:0.62rem;margin-top:1px">' + esc(ghRule.label || '✨ طلایی') + '</div>';
}
(function(s) { div.onclick = function() { selectTimeSlot(s); }; })(slot);
}
(function(s) {
div.addEventListener('dblclick', function(e){
e.preventDefault();
openSlotAdminModal(selectedDate, s);
});
var _lastTapTime = 0;
div.addEventListener('touchend', function(e){
var now = Date.now();
if (now - _lastTapTime < 400) {
e.preventDefault();
_lastTapTime = 0;
openSlotAdminModal(selectedDate, s);
} else {
_lastTapTime = now;
}
}, {passive:false});
})(slot);
container.appendChild(div);
});
}
var _slotHoldTimer = null;
var _samState = { date: null, slot: null, action: null };
function openSlotAdminModal(dateKey, slot) {
_samState = { date: dateKey, slot: slot, action: null };
document.getElementById('sam-slot-line').textContent = 'ساعت ' + slot + ' — ' + dateKey;
document.getElementById('sam-step-pass').style.display = 'block';
document.getElementById('sam-step-action').style.display = 'none';
document.getElementById('sam-step-confirm').style.display = 'none';
document.getElementById('sam-pass-input').value = '';
document.getElementById('sam-name-input').value = '';
document.getElementById('sam-modal-msg').innerHTML = '';
document.getElementById('slot-admin-modal').style.display = 'flex';
setTimeout(function(){ document.getElementById('sam-pass-input').focus(); }, 100);
}
function samCloseModal() {
document.getElementById('slot-admin-modal').style.display = 'none';
}
async function samConfirmPass() {
var pass = document.getElementById('sam-pass-input').value;
var msgEl = document.getElementById('sam-modal-msg');
msgEl.innerHTML = '<span style="color:#64748b">⏳ در حال بررسی...</span>';
var ok = await _staffPassCheck(pass, msgEl);
if (!ok) return;
msgEl.innerHTML = '';
document.getElementById('sam-step-pass').style.display = 'none';
document.getElementById('sam-step-action').style.display = 'block';
}
function samChooseAction(action) {
_samState.action = action;
document.getElementById('sam-step-action').style.display = 'none';
document.getElementById('sam-step-confirm').style.display = 'block';
document.getElementById('sam-name-wrap').style.display = (action === 'reserve') ? 'block' : 'none';
document.getElementById('sam-final-btn').textContent = action === 'lock' ? '🔒 قفل کن' : '📌 رزرو کن';
}
function samFinalConfirm() {
var dk = _samState.date;
var slot = _samState.slot;
var action = _samState.action;
if (!dk || !slot || !action) return;
var name = (document.getElementById('sam-name-input').value || '').trim() || (action === 'lock' ? '🔒 قفل‌شده' : 'رزرو داخلی');
var msgEl = document.getElementById('sam-modal-msg');
var btn = document.getElementById('sam-final-btn');
btn.disabled = true;
btn.textContent = '⏳ در حال ذخیره...';
msgEl.innerHTML = '';
var data = {
childName:   name,
birthYear:   '', birthMonth: '', birthDay: '',
gender:      '',
phone1:      '', phone2: '',
snap:        '', notes: action === 'lock' ? 'قفل‌شده توسط مدیر' : 'رزرو داخلی',
socialMedia: '',
date:        dk,
time:        slot,
photoCount:  1,
vip:         false,
discountCode: '', discountApplied: false,
hasPaid:     action === 'reserve',
receiptText: '',
status:      'confirmed',
createdAt:   new Date().toISOString()
};
waitForFb('_fbSaveRes')(data).then(function(key) {
reservationsData[key] = data;
msgEl.innerHTML = '<span style="color:#16a34a;font-weight:700">✅ با موفقیت ' + (action==='lock'?'قفل شد':'رزرو شد') + '!</span>';
if (typeof renderTimeSlots === 'function') renderTimeSlots();
if (typeof renderTodaySchedule === 'function') renderTodaySchedule(reservationsData);
setTimeout(function(){ samCloseModal(); }, 1200);
}).catch(function(e) {
btn.disabled = false;
btn.textContent = action === 'lock' ? '🔒 قفل کن' : '📌 رزرو کن';
msgEl.innerHTML = '<span style="color:#ef4444;font-weight:700">❌ خطا: ' + e.message + '</span>';
});
}
function getOccupied(dk) {
var result = {};
var src;
try {
src = Object.values(reservationsData || {});
} catch (e) {
console.error('getOccupied: reservationsData معتبر نبود (نه یک آبجکت)، خالی در نظر گرفته شد:', reservationsData, e);
src = [];
}
src.forEach(function(r) {
try {
if (r && r.date === dk && r.time && /^\d{1,2}:\d{2}$/.test(r.time)) {
var sm = timeToMins(r.time);
var dur = (r.photoCount||1) * PHOTO_DURATION;
for (var m = sm; m < sm + dur; m += 30) {
result[minsToTime(m)] = r.status === 'confirmed' ? 'confirmed' : 'pending';
}
}
} catch (e) {
console.error('getOccupied: رکورد رزرو نامعتبر رد شد (تاریخ درخواستی: ' + dk + '):', r, e);
}
});
return result;
}
function checkConflict(startTime, photoCount) {
if (!startTime || !photoCount || photoCount < 1) return false;
var sm = timeToMins(startTime);
var em = sm + photoCount * PHOTO_DURATION;
var occupied = getOccupied(selectedDate);
for (var m = sm; m < em; m += 1) {
var t = minsToTime(m);
if (occupied[t]) return true;
}
return false;
}
function showConflictPopup() {
var overlay = document.getElementById('conflict-popup-overlay');
if (overlay) overlay.style.display = 'flex';
}
var _pendingTimeSlot = null;
function setPhotoCountQuick(n) {
var inp = document.getElementById('photo-count-input');
if (inp) inp.value = n;
highlightPhotoQuickBtn(n);
updatePhotoPopupCalc(n);
}
function highlightPhotoQuickBtn(n) {
document.querySelectorAll('.photo-q-btn').forEach(function(b) {
b.classList.remove('selected');
});
var btns = document.querySelectorAll('.photo-q-btn');
var vals = [1,2,3,4,5,6,8,10];
var idx = vals.indexOf(n);
if (idx > -1 && btns[idx]) btns[idx].classList.add('selected');
}
function changePhotoCount(delta) {
var inp = document.getElementById('photo-count-input');
if (!inp) return;
var v = (parseInt(inp.value) || 0) + delta;
if (v < 0) v = 0;
if (v > 20) v = 20;
inp.value = v;
highlightPhotoQuickBtn(v);
updatePhotoPopupCalc(v);
}
function onPhotoPopupInput() {
var inp = document.getElementById('photo-count-input');
var v = parseInt(inp.value) || 0;
if (v < 0) v = 0;
if (v > 20) v = 20;
inp.value = v;
highlightPhotoQuickBtn(v);
updatePhotoPopupCalc(v);
}
function updatePhotoPopupCalc(cnt) {
var calcEl    = document.getElementById('photo-popup-calc');
var conflictEl = document.getElementById('photo-popup-conflict');
var confirmBtn = document.getElementById('photo-popup-confirm-btn');
if (!_pendingTimeSlot || cnt < 1) { if(calcEl) calcEl.style.display='none'; return; }
var sm  = timeToMins(_pendingTimeSlot);
var em  = sm + cnt * PHOTO_DURATION;
var endStr = minsToTime(em);
var hasConflict = checkConflict(_pendingTimeSlot, cnt);
if (calcEl) {
calcEl.textContent = '⏱ شروع: ' + _pendingTimeSlot + ' | پایان: ' + endStr + ' | مدت: ' + (cnt * PHOTO_DURATION) + ' دقیقه';
calcEl.style.display = 'block';
}
if (conflictEl) conflictEl.style.display = hasConflict ? 'block' : 'none';
if (confirmBtn) {
confirmBtn.disabled = hasConflict;
confirmBtn.style.opacity = hasConflict ? '0.4' : '1';
}
}
function onPhotoCountChange() {
var cnt = parseInt(document.getElementById('photoCount').value) || 0;
var el  = document.getElementById('time-calc');
if (!el) { calcPrice(); return; }
if (!selectedTime || cnt < 1) { el.classList.add('hidden'); calcPrice(); return; }
var sm  = timeToMins(selectedTime);
var em  = sm + cnt * PHOTO_DURATION;
el.innerHTML = '📷 <strong>' + cnt + ' عکس</strong> | ⏱ شروع: ' + selectedTime + ' | پایان: ' + minsToTime(em) + ' | مدت: ' + (cnt*PHOTO_DURATION) + ' دقیقه';
el.classList.remove('hidden');
calcPrice();
}
function timeToMins(t) {
var p = t.split(':');
return parseInt(p[0])*60 + parseInt(p[1]);
}
function minsToTime(m) {
return pad(Math.floor(m/60)) + ':' + pad(m%60);
}
function buildLoyaltyMessageHtml() {
var current = loyaltyOrderNumber;
var nextNum = current + 1;
if (nextNum > 9) nextNum = 1;
var nextPct = LOYALTY_DISCOUNT_TABLE[nextNum] || 0;
var ordinalNames = {1:'اول',2:'دوم',3:'سوم',4:'چهارم',5:'پنجم',6:'ششم',7:'هفتم',8:'هشتم',9:'نهم'};
var currentOrdinal = ordinalNames[current] || toFarsiNum(current);
var msg;
if (current === 9) {
msg = 'این نهمین رزرو شما بود و شمارنده پاداش شما دوباره از ابتدا شروع می‌شود.';
} else if (nextPct > 0) {
msg = 'این ' + currentOrdinal + 'مین رزرو شما بود. رزرو بعدی شما ' + toFarsiNum(nextPct) + '٪ تخفیف خواهد داشت.';
} else {
msg = 'این ' + currentOrdinal + 'مین رزرو شما بود. با ادامه رزروهای بعدی، تخفیف‌های ویژه‌ای در انتظار شماست.';
}
return '<p>🎁 <strong>پاداش مشتری وفادار:</strong> ' + msg + '</p>';
}
function calcPrice() {
var cnt  = parseInt(document.getElementById('photoCount').value) || parseInt((document.getElementById('photo-count-input')||{}).value) || 0;
var vipEl = document.getElementById('vipToggle');
var vip  = vipEl ? vipEl.checked : false;
if (cnt < 1) {
var b6 = document.getElementById('price-box'); if(b6) b6.style.display='none';
var b5 = document.getElementById('price-box-p5'); if(b5) b5.style.display='none';
return;
}
var base = cnt * PRICE_PER_PHOTO;
var vipE = vip ? cnt * VIP_PRICE : 0;
var tot  = base + vipE;
var effectivePct = 0;
var effectiveIsLoyalty = false;
if (loyaltyDiscountPct > 0) { effectivePct = loyaltyDiscountPct; effectiveIsLoyalty = true; }
if (discountApplied && discountPct > effectivePct) { effectivePct = discountPct; effectiveIsLoyalty = false; }
var hasDiscount = effectivePct > 0;
var fin  = hasDiscount ? Math.round(tot * (1 - effectivePct/100)) : tot;
var origTxt = hasDiscount ? 'قیمت اصلی: ' + formatPrice(tot) + ' تومان' : '';
var finalTxt = formatPrice(fin) + ' تومان';
var noteTxt  = toFarsiNum(cnt) + ' عکس' + (vip ? ' + VIP' : '') + (hasDiscount ? ' | تخفیف ' + toFarsiNum(effectivePct) + '٪' + (effectiveIsLoyalty ? ' (پاداش مشتری وفادار)' : '') : '');
var box = document.getElementById('price-box');
if (box) {
document.getElementById('price-original').textContent = origTxt;
document.getElementById('price-final').textContent = finalTxt;
document.getElementById('price-note').textContent = noteTxt;
box.style.display = 'block';
}
var box5 = document.getElementById('price-box-p5');
if (box5) {
document.getElementById('price-original-p5').textContent = origTxt;
document.getElementById('price-final-p5').textContent = finalTxt;
document.getElementById('price-note-p5').textContent = noteTxt;
box5.style.display = 'block';
}
}
function copyCard() {
var el = document.getElementById('payment-account-number');
var raw = el ? el.textContent : '5022291517632590';
var clean = raw.replace(/[^0-9]/g, '');
function showCopied() {
var btn = document.querySelector('button[onclick="copyCard()"]');
if (btn) {
var orig = btn.textContent;
btn.textContent = '✅ کپی شد!';
btn.style.background = 'rgba(34,197,94,0.2)';
btn.style.borderColor = 'rgba(34,197,94,0.5)';
btn.style.color = '#15803d';
setTimeout(function() {
btn.textContent = orig;
btn.style.background = '';
btn.style.borderColor = '';
btn.style.color = '';
}, 2000);
}
}
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(clean).then(function() {
showCopied();
}).catch(function() {
fallbackCopy(clean);
showCopied();
});
} else {
fallbackCopy(clean);
showCopied();
}
}
function fallbackCopy(text) {
var ta = document.createElement('textarea');
ta.value = text;
ta.style.position = 'fixed';
ta.style.top = '0';
ta.style.left = '0';
ta.style.opacity = '0';
document.body.appendChild(ta);
ta.focus();
ta.select();
try { document.execCommand('copy'); } catch(e) {}
document.body.removeChild(ta);
}
var LOYAL_DISCOUNT_TABLE = [0, 0, 0, 0, 0, 0, 0, 0];
var _loyalData = [];
function loadLoyalDiscountSettings() {
try {
var saved = localStorage.getItem('loyal_discount_table');
if (saved) LOYAL_DISCOUNT_TABLE = JSON.parse(saved);
} catch(e) {}
renderLoyalDiscountSettings();
}
function renderLoyalDiscountSettings() {
var wrap = document.getElementById('loyal-discount-settings');
if (!wrap) return;
wrap.innerHTML = LOYAL_DISCOUNT_TABLE.map(function(pct, i) {
return '<div style="text-align:center">' +
'<div style="font-size:0.72rem;color:#92400e;font-weight:700;margin-bottom:3px">رزرو ' + toFarsiNum(i+1) + '</div>' +
'<div style="display:flex;align-items:center;gap:2px">' +
'<input type="number" id="ld-' + i + '" value="' + pct + '" min="0" max="100" style="width:100%;padding:5px 4px;border:1.5px solid rgba(245,158,11,0.4);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.85rem;font-weight:700;text-align:center;color:#92400e">' +
'<span style="font-size:0.72rem;color:#92400e">٪</span>' +
'</div></div>';
}).join('');
}
function saveLoyalDiscounts() {
var arr = [];
for (var i = 0; i < 8; i++) {
var el = document.getElementById('ld-' + i);
arr.push(el ? Math.max(0, Math.min(100, parseInt(el.value) || 0)) : 0);
}
LOYAL_DISCOUNT_TABLE = arr;
try { localStorage.setItem('loyal_discount_table', JSON.stringify(arr)); } catch(e) {}
alert('✅ تنظیمات تخفیف ذخیره شد');
}
function getLoyalDiscount(totalCount) {
if (!totalCount) return 0;
var posInCycle = ((totalCount - 1) % 8);
return LOYAL_DISCOUNT_TABLE[posInCycle] || 0;
}
function getNextLoyalMilestone(totalCount) {
for (var i = 1; i <= 8; i++) {
var pos = ((totalCount - 1 + i) % 8);
if (LOYAL_DISCOUNT_TABLE[pos] > (LOYAL_DISCOUNT_TABLE[((totalCount-1)%8)] || 0)) {
return { inCount: i, pct: LOYAL_DISCOUNT_TABLE[pos] };
}
}
return null;
}
function maskPhone(phone) {
if (!phone || phone.length < 8) return phone;
return phone.slice(0, 4) + '****' + phone.slice(8);
}
function buildLoyalMap(reservations) {
var map = {};
Object.values(reservations || {}).forEach(function(r) {
var ph = (r.phone1 || '').trim();
if (!ph) return;
if (!map[ph]) map[ph] = 0;
map[ph]++;
});
return Object.keys(map).map(function(ph) {
return { phone: ph, count: map[ph] };
}).sort(function(a, b) { return b.count - a.count; });
}
function renderLoyalRowCustomer(item, i, highlight) {
var medals = ['🥇','🥈','🥉'];
var medal = medals[i] !== undefined ? medals[i] : '⭐';
var masked = maskPhone(item.phone);
var barW = _loyalData.length ? Math.round((item.count / _loyalData[0].count) * 100) : 100;
var discPct = getLoyalDiscount(item.count);
var highlightStyle = highlight ? 'border-color:rgba(56,189,248,0.6);background:linear-gradient(135deg,rgba(56,189,248,0.12),rgba(245,158,11,0.07));' : '';
return '<div style="' + highlightStyle + 'border:1.5px solid rgba(245,158,11,0.25);border-radius:12px;padding:10px 12px">' +
'<div style="display:flex;align-items:center;gap:8px;margin-bottom:5px">' +
'<span style="font-size:1rem;min-width:22px">' + medal + '</span>' +
'<span style="flex:1;font-size:0.92rem;font-weight:900;color:#1e293b;letter-spacing:1px;font-family:monospace;direction:ltr;text-align:left">' + masked + '</span>' +
'<span style="background:#f59e0b;color:#fff;border-radius:20px;padding:2px 10px;font-size:0.8rem;font-weight:900;white-space:nowrap">' + toFarsiNum(item.count) + ' بار</span>' +
(discPct > 0 ? '<span style="background:#22c55e;color:#fff;border-radius:20px;padding:2px 9px;font-size:0.78rem;font-weight:900">🎁 ' + toFarsiNum(discPct) + '٪</span>' : '') +
'</div>' +
'<div style="background:#f1f5f9;border-radius:5px;height:5px;overflow:hidden">' +
'<div style="background:linear-gradient(90deg,#f59e0b,#fbbf24);height:100%;width:' + barW + '%;border-radius:5px"></div>' +
'</div></div>';
}
function renderLoyalRowAdmin(item, i) {
var medals = ['🥇','🥈','🥉'];
var medal = medals[i] !== undefined ? medals[i] : '⭐';
var barW = _loyalData.length ? Math.round((item.count / _loyalData[0].count) * 100) : 100;
var discPct = getLoyalDiscount(item.count);
var posInCycle = ((item.count - 1) % 8) + 1;
return '<div style="border:1.5px solid rgba(245,158,11,0.25);border-radius:12px;padding:10px 12px">' +
'<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px">' +
'<span style="font-size:1rem;min-width:22px">' + medal + '</span>' +
'<span style="flex:1;font-size:0.92rem;font-weight:900;color:#1e293b;letter-spacing:1px;font-family:monospace;direction:ltr;text-align:left">' + item.phone + '</span>' +
'<span style="background:#f59e0b;color:#fff;border-radius:20px;padding:2px 10px;font-size:0.8rem;font-weight:900;white-space:nowrap">' + toFarsiNum(item.count) + ' بار</span>' +
(discPct > 0 ? '<span style="background:#22c55e;color:#fff;border-radius:20px;padding:2px 9px;font-size:0.78rem;font-weight:900">🎁 ' + toFarsiNum(discPct) + '٪</span>' : '') +
'<span style="background:#f1f5f9;color:#64748b;border-radius:20px;padding:2px 8px;font-size:0.72rem">رزرو ' + toFarsiNum(posInCycle) + ' از ۸</span>' +
'<button onclick="deleteLoyalEntry(\'' + item.phone + '\')" style="padding:3px 8px;background:#fee2e2;border:1px solid #fca5a5;color:#dc2626;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.72rem;font-weight:700;cursor:pointer">🗑</button>' +
'</div>' +
'<div style="background:#f1f5f9;border-radius:5px;height:5px;overflow:hidden">' +
'<div style="background:linear-gradient(90deg,#f59e0b,#fbbf24);height:100%;width:' + barW + '%;border-radius:5px"></div>' +
'</div></div>';
}
function closeLoyalPage() {
showWelcomePage();
}
function openLoyalCustomers() {
hideAllPages();
_navPush('loyal-page');
loadLoyalDiscountSettings();
if (typeof window._trackMenuVisit === 'function') window._trackMenuVisit('loyal');
var page = document.getElementById('page-loyal');
page.style.display = 'block';
page.scrollTop = 0;
var wrap = document.getElementById('loyal-list-customer');
var searchEl = document.getElementById('loyal-search-customer');
var resultEl = document.getElementById('loyal-search-result');
if (searchEl) searchEl.value = '';
if (resultEl) resultEl.innerHTML = '';
if (wrap) wrap.innerHTML = '<div style="text-align:center;color:var(--gray);font-size:0.85rem;padding:20px">⏳ در حال بارگذاری...</div>';
function render(data) {
_loyalData = buildLoyalMap(data);
if (!_loyalData.length) {
if (wrap) wrap.innerHTML = '<div style="text-align:center;color:var(--gray);font-size:0.85rem;padding:20px">هنوز رزروی ثبت نشده</div>';
return;
}
if (wrap) wrap.innerHTML = _loyalData.map(function(item, i) { return renderLoyalRowCustomer(item, i, false); }).join('');
}
if (window.reservationsData && Object.keys(window.reservationsData).length) {
render(window.reservationsData);
} else if (typeof window._fbLoadRes === 'function') {
window._fbLoadRes().then(render).catch(function() {
if (wrap) wrap.innerHTML = '<div style="text-align:center;color:#ef4444;font-size:0.85rem;padding:20px">خطا در بارگذاری</div>';
});
}
}
function filterLoyalCustomer() {
var searchEl = document.getElementById('loyal-search-customer');
var resultEl = document.getElementById('loyal-search-result');
var wrap = document.getElementById('loyal-list-customer');
var q = (searchEl ? searchEl.value : '').trim().replace(/[^0-9]/g, '');
if (!q) {
if (resultEl) resultEl.innerHTML = '';
if (wrap) wrap.innerHTML = _loyalData.map(function(item, i) { return renderLoyalRowCustomer(item, i, false); }).join('');
return;
}
var found = null;
var foundIdx = -1;
for (var i = 0; i < _loyalData.length; i++) {
if (_loyalData[i].phone.replace(/[^0-9]/g,'') === q) {
found = _loyalData[i];
foundIdx = i;
break;
}
}
if (found) {
var discPct = getLoyalDiscount(found.count);
var posInCycle = ((found.count - 1) % 8) + 1;
var nextMilestone = getNextLoyalMilestone(found.count);
var html = '<div style="background:linear-gradient(135deg,rgba(56,189,248,0.1),rgba(245,158,11,0.08));border:2px solid rgba(56,189,248,0.4);border-radius:13px;padding:12px;margin-bottom:4px">' +
'<div style="font-size:0.82rem;font-weight:800;color:#0369a1;margin-bottom:6px">✅ شماره شما یافت شد</div>' +
'<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">' +
'<span style="font-family:monospace;font-weight:900;direction:ltr;color:#1e293b">' + maskPhone(found.phone) + '</span>' +
'<span style="background:#f59e0b;color:#fff;border-radius:20px;padding:3px 12px;font-size:0.85rem;font-weight:900">' + toFarsiNum(found.count) + ' رزرو</span>' +
'</div>' +
(discPct > 0
? '<div style="margin-top:8px;background:#f0fdf4;border:1.5px solid #bbf7d0;border-radius:9px;padding:8px;text-align:center"><span style="font-size:0.95rem;font-weight:900;color:#15803d">🎁 تخفیف این رزرو شما: ' + toFarsiNum(discPct) + '٪</span></div>'
: '<div style="margin-top:8px;font-size:0.78rem;color:#64748b">رزرو ' + toFarsiNum(posInCycle) + ' از ۸ در چرخه جاری</div>') +
(nextMilestone ? '<div style="margin-top:6px;font-size:0.78rem;color:#0369a1">🔮 تا ' + toFarsiNum(nextMilestone.inCount) + ' رزرو دیگر: تخفیف ' + toFarsiNum(nextMilestone.pct) + '٪</div>' : '') +
'</div>';
if (resultEl) resultEl.innerHTML = html;
if (wrap) wrap.innerHTML = _loyalData.map(function(item, i) { return renderLoyalRowCustomer(item, i, item.phone === found.phone); }).join('');
setTimeout(function() {
var rows = wrap ? wrap.children : [];
if (rows[foundIdx]) rows[foundIdx].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}, 100);
} else {
if (resultEl) resultEl.innerHTML = '<div style="background:#fff7ed;border:1.5px solid #fed7aa;border-radius:9px;padding:9px;text-align:center;font-size:0.82rem;color:#92400e">شماره ' + maskPhone(q.length === 11 ? q : '0' + q) + ' در لیست یافت نشد</div>';
if (wrap) wrap.innerHTML = _loyalData.map(function(item, i) { return renderLoyalRowCustomer(item, i, false); }).join('');
}
}
var _loyalAdminData = [];
function loadLoyalCustomersAdmin() {
loadLoyalDiscountSettings();
var wrap = document.getElementById('loyal-list-admin');
if (wrap) wrap.innerHTML = '<div style="text-align:center;color:var(--gray);font-size:0.85rem;padding:16px">⏳ در حال بارگذاری...</div>';
function render(data) {
_loyalAdminData = buildLoyalMap(data);
renderLoyalAdminList(_loyalAdminData);
}
if (typeof window._fbLoadRes === 'function') {
window._fbLoadRes().then(render).catch(function() {
if (wrap) wrap.innerHTML = '<div style="text-align:center;color:#ef4444;font-size:0.85rem;padding:16px">خطا در بارگذاری</div>';
});
} else if (window.reservationsData) {
render(window.reservationsData);
}
}
function renderLoyalAdminList(list) {
var wrap = document.getElementById('loyal-list-admin');
if (!wrap) return;
if (!list || !list.length) {
wrap.innerHTML = '<div style="text-align:center;color:var(--gray);font-size:0.85rem;padding:16px">هنوز رزروی ثبت نشده</div>';
return;
}
wrap.innerHTML = list.map(function(item, i) { return renderLoyalRowAdmin(item, i); }).join('');
}
function filterLoyalAdmin() {
var searchEl = document.getElementById('loyal-search-admin');
var q = (searchEl ? searchEl.value : '').trim().replace(/[^0-9]/g, '');
if (!q) {
renderLoyalAdminList(_loyalAdminData);
return;
}
var filtered = _loyalAdminData.filter(function(item) {
return item.phone.replace(/[^0-9]/g,'').indexOf(q) !== -1;
});
renderLoyalAdminList(filtered);
}
async function deleteLoyalEntry(phone) {
if (!confirm('تمام رزروهای شماره ' + phone + ' حذف شود؟\n(این عملیات برگشت‌پذیر نیست)')) return;
if (!window.reservationsData) return;
var toDelete = Object.keys(window.reservationsData).filter(function(id) {
return (window.reservationsData[id].phone1 || '').trim() === phone;
});
if (!toDelete.length) { alert('رزروی یافت نشد'); return; }
try {
for (var i = 0; i < toDelete.length; i++) {
await waitForFb('_fbDeleteRes')(toDelete[i]);
delete window.reservationsData[toDelete[i]];
}
renderAdminTable(window.reservationsData);
loadLoyalCustomersAdmin();
alert('✅ ' + toDelete.length + ' رزرو حذف شد');
} catch(e) {
alert('خطا: ' + e.message);
}
}
var ADMIN_WEBAUTHN_KEY = 'atelier_admin_webauthn_id';
function isWebAuthnSupported() {
return !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create);
}
function b64encode(buf) {
return btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
}
function b64decode(str) {
var bin = atob(str);
var bytes = new Uint8Array(bin.length);
for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
return bytes;
}
function randomBytes(len) {
var arr = new Uint8Array(len);
crypto.getRandomValues(arr);
return arr;
}
function adminBiometricIsEnrolled() {
return !!localStorage.getItem(ADMIN_WEBAUTHN_KEY);
}
function setupAdminBiometricUI() {
var loginWrap = document.getElementById('admin-biometric-wrap');
var setupWrap = document.getElementById('admin-biometric-setup-wrap');
if (!isWebAuthnSupported()) {
loginWrap.style.display = 'none';
setupWrap.style.display = 'none';
return;
}
if (adminBiometricIsEnrolled()) {
loginWrap.style.display = 'block';
setupWrap.style.display = 'none';
setTimeout(function(){ adminBiometricLogin(true); }, 250);
} else {
loginWrap.style.display = 'none';
setupWrap.style.display = 'block';
}
}
async function adminBiometricEnroll() {
var errEl = document.getElementById('admin-login-error');
var pass = document.getElementById('admin-pass-input').value;
if (!pass) {
errEl.innerHTML = '<div class="alert alert-warning">⚠️ اول رمز ادمین را وارد و تأیید کنید، سپس اثر انگشت را فعال کنید</div>';
return;
}
try {
try {
await window._sbSignIn(ADMIN_EMAIL, pass);
window._sbStoreBiometricRefresh();
} catch(authErr) {
errEl.innerHTML = '<div class="alert alert-error">❌ رمز اشتباه است؛ ابتدا با رمز صحیح وارد شوید</div>';
return;
}
if (!isWebAuthnSupported()) {
errEl.innerHTML = '<div class="alert alert-error">❌ این دستگاه/مرورگر از اثر انگشت پشتیبانی نمی‌کند</div>';
return;
}
errEl.innerHTML = '<div class="alert alert-warning">⏳ لطفاً اثر انگشت یا قفل صورت خود را روی دستگاه تأیید کنید...</div>';
var userId = randomBytes(16);
var cred = await navigator.credentials.create({
publicKey: {
challenge: randomBytes(32),
rp: { name: 'آتلیه فرشتگان - پنل ادمین' },
user: { id: userId, name: 'admin', displayName: 'مدیر آتلیه فرشتگان' },
pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
timeout: 60000,
attestation: 'none'
}
});
if (!cred) throw new Error('فعال‌سازی لغو شد');
localStorage.setItem(ADMIN_WEBAUTHN_KEY, b64encode(cred.rawId));
errEl.innerHTML = '<div class="alert alert-success">✅ اثر انگشت با موفقیت فعال شد! از این پس می‌توانید با اثر انگشت وارد شوید</div>';
setupAdminBiometricUI();
} catch (e) {
errEl.innerHTML = '<div class="alert alert-error">❌ فعال‌سازی ناموفق بود: ' + (e.message || e) + '</div>';
}
}
var _securityLockCache = null;
function fmtLockRemaining(ms) {
if (ms <= 0) return '';
var totalSec = Math.ceil(ms / 1000);
var h = Math.floor(totalSec / 3600);
var m = Math.floor((totalSec % 3600) / 60);
var s = totalSec % 60;
if (h > 0) return h + ' ساعت و ' + m + ' دقیقه';
if (m > 0) return m + ' دقیقه و ' + s + ' ثانیه';
return s + ' ثانیه';
}
async function checkAdminLoginLocked(errEl) {
try {
var lock = await waitForFb('_fbGetSecurityLock')();
_securityLockCache = lock;
var now = Date.now();
if (lock.lockedUntil && lock.lockedUntil > now) {
if (errEl) {
errEl.innerHTML = '<div class="alert alert-error">🔒 به دلیل تلاش‌های ناموفق متعدد، ورود به پنل مدیریت مسدود شده است.<br>زمان باقی‌مانده: ' + fmtLockRemaining(lock.lockedUntil - now) + '</div>';
}
return true;
}
return false;
} catch(e) {
return false;
}
}
async function registerAdminLoginFailure() {
var lock;
try {
lock = await waitForFb('_fbGetSecurityLock')();
} catch(e) {
return { locked: false, message: '' };
}
var now = Date.now();
if (lock.lockedUntil && lock.lockedUntil > now) {
_securityLockCache = lock;
return { locked: true, message: '🔒 ورود مسدود شده است. زمان باقی‌مانده: ' + fmtLockRemaining(lock.lockedUntil - now) };
}
lock.failCount = (lock.failCount || 0) + 1;
if (lock.failCount >= 3) {
var durationMs, label;
if (!lock.lockLevel || lock.lockLevel < 1) { durationMs = 60 * 1000; label = '۱ دقیقه'; lock.lockLevel = 1; }
else if (lock.lockLevel === 1) { durationMs = 60 * 60 * 1000; label = '۱ ساعت'; lock.lockLevel = 2; }
else { durationMs = 24 * 60 * 60 * 1000; label = '۲۴ ساعت'; lock.lockLevel = 3; }
lock.lockedUntil = now + durationMs;
lock.failCount = 0;
lock.alertActive = true;
try { await waitForFb('_fbSetSecurityLock')(lock); } catch(e) {}
_securityLockCache = lock;
updateSecurityAlertBadge();
return { locked: true, message: '🔒 رمز/الگو/اثرانگشت ۳ بار اشتباه وارد شد. ورود به پنل مدیریت به مدت ' + label + ' مسدود شد.' };
} else {
try { await waitForFb('_fbSetSecurityLock')(lock); } catch(e) {}
_securityLockCache = lock;
return { locked: false, message: '' };
}
}
async function registerAdminLoginSuccess() {
try {
var lock = await waitForFb('_fbGetSecurityLock')();
if (lock.failCount || lock.lockLevel) {
lock.failCount = 0;
lock.lockLevel = 0;
await waitForFb('_fbSetSecurityLock')(lock);
_securityLockCache = lock;
}
} catch(e) {}
}
async function updateSecurityAlertBadge() {
var badge = document.getElementById('security-warning-badge');
if (!badge) return;
var adminPanelEl = document.getElementById('admin-panel');
var adminLoginEl = document.getElementById('admin-login');
var inAdminPanel = adminPanelEl && adminPanelEl.style.display !== 'none';
var inAdminLogin = adminLoginEl && adminLoginEl.style.display !== 'none';
if (inAdminPanel || inAdminLogin) { badge.style.display = 'none'; return; }
try {
var lock = await waitForFb('_fbGetSecurityLock')();
_securityLockCache = lock;
badge.style.display = lock.alertActive ? 'flex' : 'none';
} catch(e) {
}
}
async function acknowledgeSecurityAlert() {
var box = document.getElementById('admin-security-alert-box');
try {
var lock = await waitForFb('_fbGetSecurityLock')();
lock.alertActive = false;
await waitForFb('_fbSetSecurityLock')(lock);
_securityLockCache = lock;
} catch(e) {
alert('خطا در ارتباط با سرور؛ دوباره تلاش کنید.');
return;
}
if (box) box.style.display = 'none';
updateSecurityAlertBadge();
}
function pollSecurityAlertStatus() {
updateSecurityAlertBadge();
var box = document.getElementById('admin-security-alert-box');
var adminPanelEl = document.getElementById('admin-panel');
if (box && adminPanelEl && adminPanelEl.style.display !== 'none') {
waitForFb('_fbGetSecurityLock')().then(function(lock){
box.style.display = lock.alertActive ? 'block' : 'none';
}).catch(function(){});
}
}
if (window._fbReady) {
pollSecurityAlertStatus();
} else {
window.addEventListener('firebase-ready', pollSecurityAlertStatus);
}
setInterval(pollSecurityAlertStatus, 10000);
async function adminBiometricLogin(silent) {
if (await checkAdminLoginLocked(silent ? null : document.getElementById('admin-login-error'))) return;
var errEl = document.getElementById('admin-login-error');
var credId = localStorage.getItem(ADMIN_WEBAUTHN_KEY);
if (!credId || !isWebAuthnSupported()) {
if (!silent) errEl.innerHTML = '<div class="alert alert-error">❌ اثر انگشت روی این دستگاه فعال نشده است</div>';
return;
}
if (!silent) errEl.innerHTML = '<div class="alert alert-warning">⏳ در حال بررسی اثر انگشت...</div>';
try {
var assertion = await navigator.credentials.get({
publicKey: {
challenge: randomBytes(32),
allowCredentials: [{ id: b64decode(credId), type: 'public-key' }],
userVerification: 'required',
timeout: 60000
}
});
if (!assertion) throw new Error('تأیید نشد');
try {
await window._sbSilentRestore();
} catch (restoreErr) {
errEl.innerHTML = '<div class="alert alert-warning">⚠️ اثر انگشت تأیید شد، اما نشست ورود منقضی شده؛ لطفاً یک‌بار با رمز وارد شوید</div>';
return;
}
adminLoggedIn = true;
errEl.innerHTML = '';
await registerAdminLoginSuccess();
document.getElementById('admin-login').style.display = 'none';
loadAdminPanel();
} catch (e) {
if (!silent) {
var failResult = await registerAdminLoginFailure();
if (failResult.locked) {
errEl.innerHTML = '<div class="alert alert-error">' + failResult.message + '</div>';
} else {
errEl.innerHTML = '<div class="alert alert-error">❌ تأیید اثر انگشت ناموفق بود؛ می‌توانید با رمز وارد شوید</div>';
}
} else {
errEl.innerHTML = '';
}
}
}
var ADMIN_PATTERN_KEY = 'atelier_admin_pattern_hash';
var PATTERN_DOT_COORDS = [
{x:30,y:30},{x:120,y:30},{x:210,y:30},
{x:30,y:120},{x:120,y:120},{x:210,y:120},
{x:30,y:210},{x:120,y:210},{x:210,y:210}
];
function adminPatternIsEnrolled() {
return !!localStorage.getItem(ADMIN_PATTERN_KEY);
}
async function hashPatternString(str) {
try {
var enc = new TextEncoder().encode('fereshtegan_pattern_salt_' + str);
var buf = await crypto.subtle.digest('SHA-256', enc);
return Array.prototype.map.call(new Uint8Array(buf), function(b){ return b.toString(16).padStart(2,'0'); }).join('');
} catch(e) {
var h = 0;
for (var i = 0; i < str.length; i++) { h = ((h << 5) - h + str.charCodeAt(i)) | 0; }
return 'fb' + h;
}
}
function setupAdminPatternUI() {
var loginWrap = document.getElementById('admin-pattern-wrap');
var setupWrap = document.getElementById('admin-pattern-setup-wrap');
if (!loginWrap || !setupWrap) return;
if (adminPatternIsEnrolled()) {
loginWrap.style.display = 'block';
setupWrap.style.display = 'none';
} else {
loginWrap.style.display = 'none';
setupWrap.style.display = 'block';
}
}
var _patternMode = null;
var _patternFirstSeq = null;
var _patternSelected = [];
var _patternDragging = false;
var _patternGridRect = null;
var _patternRafPending = false;
var _patternLastPoint = null;
var _patternDotEls = null;
var _patternLineEl = null;
function renderPatternGrid() {
var grid = document.getElementById('pattern-grid');
if (!grid) return;
if (!_patternDotEls) {
grid.innerHTML = '';
_patternDotEls = [];
PATTERN_DOT_COORDS.forEach(function(c, i){
var dot = document.createElement('div');
dot.className = 'pattern-dot';
dot.style.left = c.x + 'px';
dot.style.top = c.y + 'px';
grid.appendChild(dot);
_patternDotEls.push(dot);
});
} else {
_patternDotEls.forEach(function(d){ d.classList.remove('active','error'); });
}
var svg = document.getElementById('pattern-svg-lines');
if (svg && !_patternLineEl) {
svg.innerHTML = '<polyline id="pattern-live-line" fill="none" stroke="#6366f1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" points=""></polyline>';
_patternLineEl = document.getElementById('pattern-live-line');
} else if (_patternLineEl) {
_patternLineEl.setAttribute('points', '');
}
_patternSelected = [];
_patternDragging = false;
_patternLastPoint = null;
}
function patternPointFromEvent(e) {
var clientX = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
var clientY = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
return { x: clientX - _patternGridRect.left, y: clientY - _patternGridRect.top };
}
function patternNearestDotIndex(x, y) {
var best = -1, bestDist = 30;
for (var i = 0; i < PATTERN_DOT_COORDS.length; i++) {
var c = PATTERN_DOT_COORDS[i];
var dx = c.x - x, dy = c.y - y;
var d = dx*dx + dy*dy;
var rr = bestDist*bestDist;
if (d < rr) { bestDist = Math.sqrt(d); best = i; }
}
return best;
}
function patternAddDot(i) {
if (i < 0 || _patternSelected.indexOf(i) !== -1) return;
_patternSelected.push(i);
var dot = _patternDotEls && _patternDotEls[i];
if (dot) dot.classList.add('active');
}
function schedulePatternRedraw() {
}
function patternMarkError() {
_patternSelected.forEach(function(i){
var dot = _patternDotEls && _patternDotEls[i];
if (dot) dot.classList.add('error');
});
setTimeout(renderPatternGrid, 450);
}
function attachPatternGridEvents() {
var grid = document.getElementById('pattern-grid');
if (!grid || grid._patternBound) return;
grid._patternBound = true;
function start(e) {
e.preventDefault();
renderPatternGrid();
_patternGridRect = grid.getBoundingClientRect();
_patternDragging = true;
move(e);
}
function move(e) {
if (!_patternDragging || !_patternGridRect) return;
e.preventDefault();
var p = patternPointFromEvent(e);
_patternLastPoint = p;
var idx = patternNearestDotIndex(p.x, p.y);
if (idx !== -1) patternAddDot(idx);
schedulePatternRedraw();
}
function end(e) {
if (!_patternDragging) return;
_patternDragging = false;
_patternLastPoint = null;
schedulePatternRedraw();
onPatternComplete();
}
grid.addEventListener('mousedown', start);
grid.addEventListener('mousemove', move);
window.addEventListener('mouseup', end);
grid.addEventListener('touchstart', start, { passive: false });
grid.addEventListener('touchmove', move, { passive: false });
grid.addEventListener('touchend', end, { passive: false });
}
function onPatternComplete() {
var msg = document.getElementById('pattern-modal-msg');
if (_patternSelected.length < 4) {
if (msg) { msg.style.color = '#dc2626'; msg.textContent = '⚠️ حداقل ۴ نقطه را به هم وصل کنید'; }
patternMarkError();
return;
}
var seq = _patternSelected.join('-');
if (_patternMode === 'login') {
hashPatternString(seq).then(function(hash){
var saved = localStorage.getItem(ADMIN_PATTERN_KEY);
if (hash === saved) {
window._sbSilentRestore().then(function(){
closePatternModal();
adminLoggedIn = true;
registerAdminLoginSuccess();
document.getElementById('admin-login-error').innerHTML = '';
document.getElementById('admin-login').style.display = 'none';
loadAdminPanel();
}).catch(function(){
if (msg) { msg.style.color = '#dc2626'; msg.textContent = '⚠️ الگو درست بود، اما نشست منقضی شده؛ یک‌بار با رمز وارد شوید'; }
patternMarkError();
});
} else {
registerAdminLoginFailure().then(function(failResult){
if (failResult.locked) {
closePatternModal();
var errEl = document.getElementById('admin-login-error');
if (errEl) errEl.innerHTML = '<div class="alert alert-error">' + failResult.message + '</div>';
} else {
if (msg) { msg.style.color = '#dc2626'; msg.textContent = '❌ الگو اشتباه است'; }
patternMarkError();
}
});
}
});
} else if (_patternMode === 'enroll-step1') {
_patternFirstSeq = seq;
_patternMode = 'enroll-step2';
var title = document.getElementById('pattern-modal-title');
var sub = document.getElementById('pattern-modal-subtitle');
if (title) title.textContent = '🔁 تکرار الگو';
if (sub) sub.textContent = 'برای تایید، همان الگو را دوباره بکشید';
if (msg) { msg.style.color = '#0ea5e9'; msg.textContent = ''; }
setTimeout(renderPatternGrid, 350);
} else if (_patternMode === 'enroll-step2') {
if (seq !== _patternFirstSeq) {
if (msg) { msg.style.color = '#dc2626'; msg.textContent = '❌ الگو با بار قبل یکسان نبود؛ دوباره تلاش کنید'; }
patternMarkError();
_patternMode = 'enroll-step1';
_patternFirstSeq = null;
setTimeout(function(){
var title = document.getElementById('pattern-modal-title');
var sub = document.getElementById('pattern-modal-subtitle');
if (title) title.textContent = '🔢 تعیین الگوی جدید';
if (sub) sub.textContent = 'یک الگو روی نقاط بکشید (حداقل ۴ نقطه)';
}, 460);
return;
}
hashPatternString(seq).then(function(hash){
localStorage.setItem(ADMIN_PATTERN_KEY, hash);
closePatternModal();
setupAdminPatternUI();
var errEl = document.getElementById('admin-login-error');
if (errEl) errEl.innerHTML = '<div class="alert alert-success">✅ الگو با موفقیت فعال شد! از این پس می‌توانید با الگو وارد شوید</div>';
});
}
}
function openPatternModalCommon(mode, title, subtitle) {
_patternMode = mode;
_patternFirstSeq = null;
var overlay = document.getElementById('pattern-modal-overlay');
var titleEl = document.getElementById('pattern-modal-title');
var subEl = document.getElementById('pattern-modal-subtitle');
var msg = document.getElementById('pattern-modal-msg');
if (titleEl) titleEl.textContent = title;
if (subEl) subEl.textContent = subtitle;
if (msg) { msg.textContent = ''; }
overlay.classList.add('show');
renderPatternGrid();
attachPatternGridEvents();
}
async function openPatternLoginModal() {
if (!adminPatternIsEnrolled()) return;
var errEl = document.getElementById('admin-login-error');
if (await checkAdminLoginLocked(errEl)) return;
openPatternModalCommon('login', '🔢 ورود با الگو', 'الگوی خود را روی نقاط بکشید');
}
function openPatternEnrollModal() {
var pass = document.getElementById('admin-pass-input').value;
var errEl = document.getElementById('admin-login-error');
if (!pass) {
errEl.innerHTML = '<div class="alert alert-warning">⚠️ اول رمز ادمین را وارد و تأیید کنید، سپس الگو را فعال کنید</div>';
return;
}
window._sbSignIn(ADMIN_EMAIL, pass).then(function(){
window._sbStoreBiometricRefresh();
errEl.innerHTML = '';
openPatternModalCommon('enroll-step1', '🔢 تعیین الگوی جدید', 'یک الگو روی نقاط بکشید (حداقل ۴ نقطه)');
}).catch(function(){
errEl.innerHTML = '<div class="alert alert-error">❌ رمز اشتباه است؛ ابتدا با رمز صحیح وارد شوید</div>';
});
}
function closePatternModal() {
var overlay = document.getElementById('pattern-modal-overlay');
if (overlay) overlay.classList.remove('show');
_patternMode = null;
_patternFirstSeq = null;
}
document.addEventListener('DOMContentLoaded', function(){
var pmOverlay = document.getElementById('pattern-modal-overlay');
if (pmOverlay) {
pmOverlay.addEventListener('click', function(e){
if (e.target === this) closePatternModal();
});
}
});
async function adminLogin() {
var pass  = document.getElementById('admin-pass-input').value;
var errEl = document.getElementById('admin-login-error');
if (await checkAdminLoginLocked(errEl)) return;
errEl.innerHTML = '<div class="alert alert-warning">⏳ در حال بررسی...</div>';
try {
await window._sbSignIn(ADMIN_EMAIL, pass);
adminLoggedIn = true;
window._sbStoreBiometricRefresh();
errEl.innerHTML = '';
await registerAdminLoginSuccess();
document.getElementById('admin-login').style.display = 'none';
loadAdminPanel();
setTimeout(setupAdminBiometricUI, 0);
setTimeout(setupAdminPatternUI, 0);
} catch(e) {
var failResult = await registerAdminLoginFailure();
if (failResult.locked) {
errEl.innerHTML = '<div class="alert alert-error">' + failResult.message + '</div>';
} else {
errEl.innerHTML = '<div class="alert alert-error">❌ رمز اشتباه است</div>';
}
}
}
function adminLogout() {
adminLoggedIn = false;
window._sbSignOut().catch(function(){});
hideAllPages();
var wp = document.getElementById('welcome-page');
wp.classList.add('show');
wp.style.display = 'flex';
if (typeof window._updateReserveBadge === 'function') {
window._updateReserveBadge({});
}
if (window._adminFeedbackPollIv) { clearInterval(window._adminFeedbackPollIv); window._adminFeedbackPollIv = null; }
}
function loadSeenLists(cb) {
var p1 = (typeof window._fbGetSeenReservations === 'function') ? window._fbGetSeenReservations() : Promise.resolve([]);
var p2 = (typeof window._fbGetSeenFeedbacks === 'function')    ? window._fbGetSeenFeedbacks()    : Promise.resolve([]);
Promise.all([p1, p2]).then(function(r) {
_seenReservationIds = r[0] || [];
_seenFeedbackIds    = r[1] || [];
_seenListsLoaded = true;
if (typeof cb === 'function') cb();
}).catch(function() {
_seenReservationIds = [];
_seenFeedbackIds = [];
_seenListsLoaded = true;
if (typeof cb === 'function') cb();
});
}
function renderNewReservationsNotice(data) {
var box  = document.getElementById('admin-new-reservations-box');
var list = document.getElementById('admin-new-reservations-list');
if (!box || !list) return;
var allEntries = Object.entries(data || {});
var pendingList = allEntries.filter(function(e) {
return e[1].status === 'pending';
});
console.log('[نوبت‌های جدید] کل نوبت‌ها: ' + allEntries.length + ' | در انتظار تأیید: ' + pendingList.length,
allEntries.map(function(e){ return {id: e[0], status: e[1].status, hasPaid: e[1].hasPaid}; }));
if (!pendingList.length) {
box.style.display = 'none';
list.innerHTML = '';
if (typeof window._updateReserveBadge === 'function') window._updateReserveBadge(data || {});
return;
}
box.style.display = 'block';
list.innerHTML = pendingList.map(function(e) {
var id = e[0], r = e[1];
var nameTxt = r.childName || r.name || 'مشتری';
var dateTxt = r.date ? toFarsiNum(r.date) : '';
var timeTxt = r.time ? toFarsiNum(r.time) : '';
var paidTxt = r.hasPaid ? ' | 💳 بیعانه پرداخت شده' : ' | ⏳ بدون بیعانه';
return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;border:1.5px solid #fde68a;border-radius:10px;padding:9px 11px;margin-bottom:7px;flex-wrap:wrap">' +
'<div style="font-size:0.82rem;color:#92400e"><b>' + nameTxt + '</b> — ' + dateTxt + ' ساعت ' + timeTxt + paidTxt + '</div>' +
'<div style="display:flex;gap:5px;flex-wrap:wrap">' +
'<button onclick="openEditReservationModal(\'' + id + '\')" style="padding:5px 11px;background:#ede9fe;border:1.5px solid #7c3aed;color:#6d28d9;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.74rem;font-weight:700;cursor:pointer">✏️ ویرایش</button>' +
'<button onclick="adminConfirmFromNotice(\'' + id + '\')" style="padding:5px 11px;background:#fef3c7;border:1.5px solid #f59e0b;color:#92400e;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.74rem;font-weight:700;cursor:pointer">✅ تأیید</button>' +
'<button onclick="adminConfirmAndFormFromNotice(\'' + id + '\')" style="padding:5px 11px;background:#ede9fe;border:1.5px solid #8b5cf6;color:#6d28d9;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.74rem;font-weight:700;cursor:pointer">🧾 تأیید و فرم</button>' +
'<button onclick="adminRejectFromNotice(\'' + id + '\')" style="padding:5px 11px;background:#fee2e2;border:1.5px solid #ef4444;color:#dc2626;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.74rem;font-weight:700;cursor:pointer">✕ رد</button>' +
'</div>' +
'</div>';
}).join('');
if (typeof window._updateReserveBadge === 'function') window._updateReserveBadge(data || {});
}
function renderNewFeedbacksNotice(data) {
var box  = document.getElementById('admin-new-feedbacks-box');
var list = document.getElementById('admin-new-feedbacks-list');
if (!box || !list) return;
var unseen = Object.entries(data || {}).filter(function(e) {
return e[1].status === 'pending' && _seenFeedbackIds.indexOf(e[0]) === -1;
});
if (!unseen.length) {
box.style.display = 'none';
list.innerHTML = '';
return;
}
box.style.display = 'block';
list.innerHTML = unseen.map(function(e) {
var id = e[0], f = e[1];
var nameTxt = f.name || 'ناشناس';
var textTxt = (f.text || '').slice(0, 80);
return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;border:1.5px solid #bfdbfe;border-radius:10px;padding:9px 11px;margin-bottom:7px;flex-wrap:wrap">' +
'<div style="font-size:0.82rem;color:#1e40af"><b>' + nameTxt + ':</b> ' + textTxt + (f.text && f.text.length > 80 ? '…' : '') + '</div>' +
'<button onclick="adminMarkFeedbackSeen(\'' + id + '\')" style="padding:5px 11px;background:#dbeafe;border:1.5px solid #3b82f6;color:#1e40af;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.74rem;font-weight:700;cursor:pointer">✅ متوجه شدم</button>' +
'</div>';
}).join('');
}
async function adminRejectFromNotice(id) {
if (!confirm('این نوبت رد شود؟')) return;
try {
await waitForFb('_fbDeleteRes')(id);
if (typeof window._fbLoadRes === 'function') {
var d = await window._fbLoadRes();
reservationsData = d || {};
if (typeof window._updateReserveBadge === 'function') window._updateReserveBadge(reservationsData);
renderNewReservationsNotice(reservationsData);
renderAdminTable(reservationsData);
renderTodaySchedule(reservationsData);
}
} catch(e) {
alert('خطا: ' + e.message);
}
}
async function adminConfirmAllFromNotice() {
var pendingIds = Object.entries(reservationsData || {})
.filter(function(e){ return e[1].status === 'pending'; })
.map(function(e){ return e[0]; });
if (!pendingIds.length) return;
if (!confirm('همه (' + toFarsiNum(pendingIds.length) + ') نوبت در انتظار، تأیید شوند؟')) return;
try {
for (var i = 0; i < pendingIds.length; i++) {
await waitForFb('_fbConfirmRes')(pendingIds[i]);
}
if (typeof window._fbLoadRes === 'function') {
var d = await window._fbLoadRes();
reservationsData = d || {};
if (typeof window._updateReserveBadge === 'function') window._updateReserveBadge(reservationsData);
renderNewReservationsNotice(reservationsData);
renderAdminTable(reservationsData);
renderTodaySchedule(reservationsData);
}
} catch(e) {
alert('خطا: ' + e.message);
}
}
var _feedbacksDataCache = {};
function adminMarkFeedbackSeen(id) {
if (_seenFeedbackIds.indexOf(id) === -1) _seenFeedbackIds.push(id);
if (typeof window._fbSetSeenFeedbacks === 'function') window._fbSetSeenFeedbacks(_seenFeedbackIds);
renderNewFeedbacksNotice(_feedbacksDataCache || {});
}
function adminMarkAllFeedbacksSeen() {
var allPendingIds = Object.entries(_feedbacksDataCache || {})
.filter(function(e){ return e[1].status === 'pending'; })
.map(function(e){ return e[0]; });
allPendingIds.forEach(function(id) {
if (_seenFeedbackIds.indexOf(id) === -1) _seenFeedbackIds.push(id);
});
if (typeof window._fbSetSeenFeedbacks === 'function') window._fbSetSeenFeedbacks(_seenFeedbackIds);
renderNewFeedbacksNotice(_feedbacksDataCache || {});
}
var _journalSelectedFile = null;
var DEFAULT_JOURNAL_CATEGORIES = [
{ id: 'portrait',     label: 'پرتره' },
{ id: 'wedding',      label: 'عروسی و نامزدی' },
{ id: 'newborn',      label: 'نوزاد و کودک' },
{ id: 'family',       label: 'خانوادگی' },
{ id: 'religious',    label: 'مذهبی' },
{ id: 'sport',        label: 'ورزشی' },
{ id: 'fashion',      label: 'مدلینگ و فشن' },
{ id: 'event',        label: 'جشن و مراسم' },
{ id: 'nature',       label: 'طبیعت و لندسکیپ' },
{ id: 'animal',       label: 'حیوانات' },
{ id: 'street',       label: 'خیابانی' },
{ id: 'architecture', label: 'معماری' },
{ id: 'night',        label: 'شب و نور (لانگ اکسپوژر)' },
{ id: 'silhouette',   label: 'سیلوئت' },
{ id: 'chiaroscuro',  label: 'سایه‌روشن (کنتراست بالا)' },
{ id: 'macro',        label: 'ماکرو (نمای نزدیک)' },
{ id: 'bw',           label: 'سیاه و سفید' },
{ id: 'conceptual',   label: 'مفهومی و هنری' },
{ id: 'qajar',        label: 'عکاسی قاجاری' },
{ id: 'historical',   label: 'تاریخی و باستانی' },
{ id: 'traditional',  label: 'لباس سنتی و بومی' },
{ id: 'vintage',      label: 'رترو و وینتیج' },
{ id: 'classic',      label: 'کلاسیک' },
{ id: 'other',        label: 'سایر' }
];
var JOURNAL_CATEGORIES = DEFAULT_JOURNAL_CATEGORIES.slice();
function loadJournalCategories() {
return waitForFb('_jrnGetCategories')().then(function(rows) {
var custom = (Array.isArray(rows) ? rows : []).map(function(r){ return { id: 'custom_' + r.id, label: r.label, _dbId: r.id }; });
var otherIdx = DEFAULT_JOURNAL_CATEGORIES.findIndex(function(c){ return c.id === 'other'; });
var base = DEFAULT_JOURNAL_CATEGORIES.slice(0, otherIdx);
var other = DEFAULT_JOURNAL_CATEGORIES[otherIdx];
JOURNAL_CATEGORIES = base.concat(custom).concat([other]);
return JOURNAL_CATEGORIES;
}).catch(function(){ return JOURNAL_CATEGORIES; });
}
function journalCatLabel(id) {
var c = JOURNAL_CATEGORIES.find(function(x){ return x.id === id; });
return c ? c.label : DEFAULT_JOURNAL_CATEGORIES[DEFAULT_JOURNAL_CATEGORIES.length-1].label;
}
var JOURNAL_SUGGESTED_PRICE = 250000;
function openJournal() {
hideAllPages();
_navPush('journal-page');
var pg = document.getElementById('journal-page');
pg.style.display = 'flex';
hideJournalSubmitForm();
_journalActiveCat = 'all';
loadJournalCategories().then(function() {
var catSel = document.getElementById('journal-category');
if (catSel) {
catSel.innerHTML = '<option value="">— انتخاب کنید —</option>' + JOURNAL_CATEGORIES.map(function(c){
return '<option value="' + c.id + '">' + c.label + '</option>';
}).join('');
}
loadJournalGallery();
});
}
function toggleJournalPriceField() {
var yes = document.getElementById('journal-for-sale-yes').checked;
var wrap = document.getElementById('journal-price-wrap');
wrap.style.display = yes ? 'block' : 'none';
if (yes) {
var priceInp = document.getElementById('journal-price');
if (priceInp && !priceInp.value) priceInp.value = JOURNAL_SUGGESTED_PRICE;
}
}
function showJournalSubmitForm() {
document.getElementById('journal-submit-card').style.display = 'block';
document.getElementById('journal-submit-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function hideJournalSubmitForm() {
var card = document.getElementById('journal-submit-card');
if (card) card.style.display = 'none';
_journalSelectedFile = null;
['journal-photo-input','journal-photographer','journal-description','journal-customer-name','journal-customer-phone','journal-category','journal-price'].forEach(function(id){
var el = document.getElementById(id);
if (el) el.value = '';
});
var noRadio = document.getElementById('journal-for-sale-no');
if (noRadio) noRadio.checked = true;
var priceWrap = document.getElementById('journal-price-wrap');
if (priceWrap) priceWrap.style.display = 'none';
var prev = document.getElementById('journal-photo-preview');
if (prev) prev.style.display = 'none';
var msg = document.getElementById('journal-submit-msg');
if (msg) msg.innerHTML = '';
}
function previewJournalPhoto(e) {
var file = e.target.files && e.target.files[0];
if (!file) { _journalSelectedFile = null; return; }
if (!/^image\//.test(file.type)) {
alert('لطفاً یک فایل تصویری انتخاب کنید.');
e.target.value = '';
_journalSelectedFile = null;
return;
}
_journalSelectedFile = file;
var reader = new FileReader();
reader.onload = function(ev) {
var img = document.getElementById('journal-photo-preview-img');
img.src = ev.target.result;
document.getElementById('journal-photo-preview').style.display = 'block';
};
reader.readAsDataURL(file);
}
function submitJournalPhoto() {
var msg = document.getElementById('journal-submit-msg');
var category     = (document.getElementById('journal-category').value || '').trim();
var photographer = (document.getElementById('journal-photographer').value || '').trim();
var description  = (document.getElementById('journal-description').value || '').trim();
var custName     = (document.getElementById('journal-customer-name').value || '').trim();
var custPhone    = (document.getElementById('journal-customer-phone').value || '').trim();
var forSale      = document.getElementById('journal-for-sale-yes').checked;
var priceRaw     = (document.getElementById('journal-price').value || '').trim();
var price        = forSale ? (parseInt(priceRaw, 10) || 0) : null;
if (!_journalSelectedFile) {
msg.innerHTML = '<span style="color:#dc2626">📷 لطفاً یک عکس انتخاب کنید.</span>';
return;
}
if (!category) {
msg.innerHTML = '<span style="color:#dc2626">🏷️ لطفاً ژانر/دسته‌بندی عکس را انتخاب کنید.</span>';
return;
}
if (!photographer) {
msg.innerHTML = '<span style="color:#dc2626">📸 لطفاً نام عکاس را بنویسید.</span>';
return;
}
if (forSale && (!price || price <= 0)) {
msg.innerHTML = '<span style="color:#dc2626">💰 لطفاً قیمت پیشنهادی را وارد کنید.</span>';
return;
}
if (!custName || custName.length < 2) {
msg.innerHTML = '<span style="color:#dc2626">👤 لطفاً نام و نام خانوادگی را بنویسید.</span>';
return;
}
if (!custPhone || custPhone.length < 10) {
msg.innerHTML = '<span style="color:#dc2626">📱 لطفاً شماره تماس را به‌درستی بنویسید.</span>';
return;
}
var btn = document.getElementById('journal-submit-btn');
btn.disabled = true;
btn.textContent = '⏳ در حال ارسال...';
msg.innerHTML = '';
waitForFb('_sbUploadJournalPhoto')(_journalSelectedFile).then(function(url) {
return waitForFb('_jrnSavePhoto')({
photoUrl: url,
photographer: photographer,
description: description,
customerName: custName,
customerPhone: custPhone,
category: category,
forSale: forSale,
price: price
});
}).then(function() {
msg.innerHTML = '<span style="color:#16a34a;font-weight:700">✅ عکس شما ثبت شد و پس از تایید آتلیه نمایش داده می‌شود. متشکریم 🌷</span>';
btn.disabled = false;
btn.textContent = '📨 ارسال برای تایید';
setTimeout(function(){ hideJournalSubmitForm(); }, 2200);
}).catch(function(e) {
console.error('خطای ثبت عکس ژورنال:', e);
msg.innerHTML = '<span style="color:#dc2626">❌ خطا در ارسال عکس: ' + ((e && e.message) || e) + '</span>';
btn.disabled = false;
btn.textContent = '📨 ارسال برای تایید';
});
}
var _journalAllRows = [];
var _journalActiveCat = 'all';
function loadJournalGallery() {
var wrap = document.getElementById('journal-gallery-wrap');
var filterWrap = document.getElementById('journal-cat-filters');
if (!wrap) return;
wrap.innerHTML = '<div class="spinner"></div>';
if (filterWrap) filterWrap.innerHTML = '';
waitForFb('_jrnGetApproved')().then(function(rows) {
_journalAllRows = Array.isArray(rows) ? rows : [];
if (!_journalAllRows.length) {
wrap.innerHTML = '<p style="color:var(--gray);font-size:0.86rem;text-align:center;padding:16px">هنوز عکسی در ژورنال ثبت نشده است</p>';
return;
}
renderJournalCatFilters();
renderJournalGalleryGrouped();
}).catch(function() {
wrap.innerHTML = '<p style="color:#dc2626;font-size:0.85rem;text-align:center;padding:16px">خطا در بارگذاری ژورنال</p>';
});
}
function renderJournalCatFilters() {
var filterWrap = document.getElementById('journal-cat-filters');
if (!filterWrap) return;
var counts = {};
_journalAllRows.forEach(function(r){
var c = r.category || 'other';
counts[c] = (counts[c]||0) + 1;
});
var mk = function(id, label, active) {
return '<button onclick="filterJournalCategory(\'' + id + '\')" style="padding:6px 12px;border-radius:20px;font-size:0.75rem;font-weight:700;cursor:pointer;border:1.5px solid ' + (active ? '#ec4899' : 'rgba(236,72,153,0.25)') + ';background:' + (active ? '#ec4899' : '#fff') + ';color:' + (active ? '#fff' : '#831843') + '">' + label + '</button>';
};
var chips = [mk('all', 'همه (' + toFarsiNum(_journalAllRows.length) + ')', _journalActiveCat === 'all')];
JOURNAL_CATEGORIES.forEach(function(c){
if (!counts[c.id]) return;
chips.push(mk(c.id, c.label + ' (' + toFarsiNum(counts[c.id]) + ')', _journalActiveCat === c.id));
});
filterWrap.innerHTML = chips.join('');
}
function filterJournalCategory(catId) {
_journalActiveCat = catId;
renderJournalCatFilters();
renderJournalGalleryGrouped();
}
function _journalPhotoCardHtml(r) {
var priceBadge = (r.for_sale && r.price) ? ('<div style="position:absolute;top:6px;left:6px;background:rgba(22,163,74,0.92);color:#fff;font-size:0.65rem;font-weight:800;padding:2px 7px;border-radius:20px">💰 ' + toFarsiNum(r.price) + ' ت</div>') : '';
var descHtml = '';
if (r.description) {
var descId = 'jdesc-' + r.id;
descHtml = '<div style="margin-top:3px">' +
'<div id="' + descId + '" style="font-size:0.68rem;color:#6b7280;line-height:1.45;text-align:right;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(r.description) + '</div>' +
'<button onclick="event.stopPropagation();toggleJournalDesc(\'' + descId + '\',this)" style="background:none;border:none;padding:0;margin-top:2px;color:#ec4899;font-size:0.65rem;font-weight:700;cursor:pointer">بیشتر</button>' +
'</div>';
}
return '<div onclick="openJournalLightboxById(\'' + r.id + '\')" style="cursor:pointer;border-radius:12px;overflow:hidden;border:1.5px solid var(--pink-light);background:#fff;position:relative">' +
priceBadge +
'<img src="' + esc(r.photo_url) + '" loading="lazy" style="width:100%;height:140px;object-fit:cover;display:block">' +
(r.photographer || r.description ? '<div style="padding:6px 8px 7px">' +
(r.photographer ? '<div style="font-size:0.72rem;font-weight:700;color:#831843;text-align:center">📸 ' + esc(r.photographer) + '</div>' : '') +
descHtml +
'</div>' : '') +
'</div>';
}
function toggleJournalDesc(id, btn) {
var el = document.getElementById(id);
if (!el) return;
var expanded = el.dataset.expanded === '1';
if (expanded) {
el.style.webkitLineClamp = '2';
el.style.display = '-webkit-box';
el.dataset.expanded = '0';
btn.textContent = 'بیشتر';
} else {
el.style.webkitLineClamp = 'unset';
el.style.display = 'block';
el.dataset.expanded = '1';
btn.textContent = 'کمتر';
}
}
function renderJournalGalleryGrouped() {
var wrap = document.getElementById('journal-gallery-wrap');
if (!wrap) return;
var html = '';
if (_journalActiveCat !== 'all') {
var list = _journalAllRows.filter(function(r){ return (r.category || 'other') === _journalActiveCat; });
html += '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">' + list.map(_journalPhotoCardHtml).join('') + '</div>';
} else {
JOURNAL_CATEGORIES.forEach(function(c){
var list = _journalAllRows.filter(function(r){ return (r.category || 'other') === c.id; });
if (!list.length) return;
html += '<div style="margin-bottom:16px">';
html += '<div style="font-size:0.85rem;font-weight:800;color:#831843;margin-bottom:8px;display:flex;align-items:center;gap:6px">' + c.label + ' <span style="font-size:0.72rem;color:#9ca3af;font-weight:600">(' + toFarsiNum(list.length) + ' عکس)</span></div>';
html += '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">' + list.map(_journalPhotoCardHtml).join('') + '</div>';
html += '</div>';
});
}
wrap.innerHTML = html || '<p style="color:var(--gray);font-size:0.86rem;text-align:center;padding:16px">عکسی در این دسته یافت نشد</p>';
}
var _journalLightboxCurrent = null;
function openJournalLightboxById(id) {
var r = _journalAllRows.find(function(x){ return String(x.id) === String(id); });
if (!r) return;
_journalLightboxCurrent = r;
document.getElementById('journal-lightbox-img').src = r.photo_url;
var cap = '';
if (r.photographer) cap += '📸 ' + esc(r.photographer);
cap += (cap ? '<br>' : '') + '🏷️ ' + journalCatLabel(r.category);
if (r.description) cap += '<br>' + esc(r.description);
document.getElementById('journal-lightbox-caption').innerHTML = cap;
var buyBox = document.getElementById('journal-lightbox-buy-box');
if (r.for_sale && r.price) {
buyBox.style.display = 'block';
buyBox.innerHTML = '<button onclick="openJournalPurchaseModal(event)" style="padding:10px 20px;background:#16a34a;border:none;color:#fff;border-radius:11px;font-family:Tahoma,Arial,sans-serif;font-size:0.88rem;font-weight:800;cursor:pointer">🛒 خرید این عکس — ' + toFarsiNum(r.price) + ' تومان</button>';
} else {
buyBox.style.display = 'none';
buyBox.innerHTML = '';
}
document.getElementById('journal-lightbox').style.display = 'flex';
_pushModal('journal-lightbox', function(){
var lb = document.getElementById('journal-lightbox');
if (lb) lb.style.display = 'none';
});
}
function closeJournalLightbox(e) {
if (e) e.stopPropagation();
_requestCloseModal('journal-lightbox');
}
function openJournalPurchaseModal(e) {
if (e) e.stopPropagation();
if (!_journalLightboxCurrent) return;
var r = _journalLightboxCurrent;
document.getElementById('journal-purchase-price-line').innerHTML = '📷 قیمت این عکس: <strong style="color:#15803d">' + toFarsiNum(r.price) + ' تومان</strong>';
document.getElementById('journal-buyer-name').value = '';
document.getElementById('journal-buyer-phone').value = '';
document.getElementById('journal-purchase-msg').innerHTML = '';
document.getElementById('journal-purchase-modal').style.display = 'flex';
_pushModal('journal-purchase-modal', function(){
var m = document.getElementById('journal-purchase-modal');
if (m) m.style.display = 'none';
});
}
function closeJournalPurchaseModal() { _requestCloseModal('journal-purchase-modal'); }
function submitJournalPurchaseRequest() {
var r = _journalLightboxCurrent;
if (!r) return;
var msg = document.getElementById('journal-purchase-msg');
var name = (document.getElementById('journal-buyer-name').value || '').trim();
var phone = (document.getElementById('journal-buyer-phone').value || '').trim();
if (!name || name.length < 2) { msg.innerHTML = '<span style="color:#dc2626">👤 لطفاً نام و نام خانوادگی را بنویسید.</span>'; return; }
if (!phone || phone.length < 10) { msg.innerHTML = '<span style="color:#dc2626">📱 لطفاً شماره تماس را به‌درستی بنویسید.</span>'; return; }
var btn = document.getElementById('journal-purchase-submit-btn');
btn.disabled = true;
btn.textContent = '⏳ در حال ارسال...';
waitForFb('_jrnSubmitPurchaseRequest')({
photoId: r.id,
photoUrl: r.photo_url,
price: r.price,
buyerName: name,
buyerPhone: phone
}).then(function(){
msg.innerHTML = '<span style="color:#16a34a;font-weight:700">✅ درخواست شما ثبت شد. آتلیه به‌زودی برای هماهنگی خرید با شما تماس می‌گیرد.</span>';
btn.disabled = false;
btn.textContent = '📨 ارسال درخواست خرید';
setTimeout(function(){ closeJournalPurchaseModal(); }, 2200);
}).catch(function(e){
msg.innerHTML = '<span style="color:#dc2626">❌ خطا در ارسال درخواست: ' + ((e && e.message) || e) + '</span>';
btn.disabled = false;
btn.textContent = '📨 ارسال درخواست خرید';
});
}
var ADMIN_NOTIF_STATE = { items: [], open: false };
function _adminNotifFetchAll() {
var jobs = [];
jobs.push(
fetch(SUPA_URL + '/rest/v1/personnel_applications?status=eq.pending&select=id,full_name,created_at&order=created_at.desc', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.ok ? r.json() : []; }).then(function(rows){
return (rows||[]).map(function(r){
return { icon:'👤', label:'درخواست پرسنل جدید: ' + (r.full_name||'—'), time:r.created_at, target:'admin-personnel-list' };
});
}).catch(function(){ return []; })
);
jobs.push(
fetch(SUPA_URL + '/rest/v1/internship_applications?status=eq.pending&select=id,full_name,created_at&order=created_at.desc', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.ok ? r.json() : []; }).then(function(rows){
return (rows||[]).map(function(r){
return { icon:'🎓', label:'درخواست کارآموزی جدید: ' + (r.full_name||'—'), time:r.created_at, target:'admin-internships-list' };
});
}).catch(function(){ return []; })
);
jobs.push(
waitForFb('_fbGetOrders')().then(function(rows){
return (rows||[]).filter(function(r){ return r.status === 'pending'; }).map(function(r){
return { icon:'🛍️', label:'سفارش جدید فروشگاه: ' + (r.customerName||'—') + ' — ' + toFarsiNum(r.totalPrice||0) + ' تومان', time:r.createdAt, target:'admin-orders-wrap' };
});
}).catch(function(){ return []; })
);
jobs.push(
waitForFb('_jrnGetAll')().then(function(rows){
return (rows||[]).filter(function(r){ return r.status === 'pending'; }).map(function(r){
return { icon:'🖼️', label:'عکس جدید ژورنال: ' + (r.photographer||'—'), time:r.created_at, target:'admin-journal-wrap' };
});
}).catch(function(){ return []; })
);
jobs.push(
waitForFb('_jrnGetPurchaseRequests')().then(function(rows){
return (rows||[]).filter(function(r){ return r.status === 'pending'; }).map(function(r){
return { icon:'💰', label:'درخواست خرید عکس: ' + (r.buyer_name||'—'), time:r.created_at, target:'admin-journal-purchases-wrap' };
});
}).catch(function(){ return []; })
);
jobs.push(
waitForFb('_fbGetFeedbacks')().then(function(obj){
var out = [];
Object.keys(obj||{}).forEach(function(id){
var r = obj[id];
if (r.status === 'pending') out.push({ icon:'💬', label:'پیشنهاد/انتقاد جدید: ' + (r.name||'ناشناس'), time:r.createdAt, target:'admin-feedback-wrap' });
});
return out;
}).catch(function(){ return []; })
);
jobs.push(
fetch(SUPA_URL + '/rest/v1/personnel_ratings?status=eq.pending&select=id,customer_name,rating,created_at&order=created_at.desc', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.ok ? r.json() : []; }).then(function(rows){
return (rows||[]).map(function(r){
return { icon:'⭐', label:'نظر جدید برای پرسنل: ' + (r.customer_name||'ناشناس') + ' (' + toFarsiNum(r.rating||0) + '⭐)', time:r.created_at, target:'admin-pers-ratings-wrap' };
});
}).catch(function(){ return []; })
);
jobs.push(
waitForFb('_fbGetPartners')().then(function(rows){
return (rows||[]).filter(function(r){ return r.status === 'pending'; }).map(function(r){
return { icon:'🏫', label:'درخواست همکاری موسسه جدید: ' + (r.name||'—'), time:r.createdAt, target:'partners-admin-card' };
});
}).catch(function(){ return []; })
);
return Promise.all(jobs).then(function(results){
var all = [].concat.apply([], results);
all.sort(function(a,b){ return (b.time||'').localeCompare(a.time||''); });
return all;
});
}
function refreshAdminNotifications() {
if (typeof SUPA_URL === 'undefined') return;
_adminNotifFetchAll().then(function(items){
ADMIN_NOTIF_STATE.items = items;
renderAdminNotifBadge();
if (ADMIN_NOTIF_STATE.open) renderAdminNotifList();
});
}
function renderAdminNotifBadge() {
var badge = document.getElementById('admin-notif-badge');
if (!badge) return;
var n = ADMIN_NOTIF_STATE.items.length;
if (n > 0) {
badge.textContent = toFarsiNum(n > 99 ? 99 : n) + (n > 99 ? '+' : '');
badge.style.display = 'flex';
} else {
badge.style.display = 'none';
}
}
function toggleAdminNotifDropdown() {
ADMIN_NOTIF_STATE.open = !ADMIN_NOTIF_STATE.open;
var dd = document.getElementById('admin-notif-dropdown');
if (!dd) return;
if (ADMIN_NOTIF_STATE.open) {
renderAdminNotifList();
dd.style.display = 'block';
} else {
dd.style.display = 'none';
}
}
function renderAdminNotifList() {
var list = document.getElementById('admin-notif-list');
if (!list) return;
if (!ADMIN_NOTIF_STATE.items.length) {
list.innerHTML = '<div style="padding:16px;text-align:center;color:var(--gray);font-size:0.85rem">درخواست جدیدی وجود ندارد ✅</div>';
return;
}
list.innerHTML = ADMIN_NOTIF_STATE.items.map(function(item, idx){
return '<div onclick="goToAdminNotifItem(' + idx + ')" style="display:flex;gap:9px;align-items:center;padding:10px 12px;border-bottom:1px solid #f1f5f9;cursor:pointer">' +
'<span style="font-size:1.15rem">' + item.icon + '</span>' +
'<span style="flex:1;font-size:0.8rem;color:#1e293b;font-weight:600;text-align:right">' + esc(item.label) + '</span>' +
'</div>';
}).join('');
}
function goToAdminNotifItem(idx) {
var item = ADMIN_NOTIF_STATE.items[idx];
if (!item) return;
toggleAdminNotifDropdown();
if (document.getElementById('admin-panel').style.display === 'none') {
loadAdminPanel();
}
setTimeout(function(){
var el = document.getElementById(item.target);
if (!el) return;
var card = el.closest('.card') || el;
card.scrollIntoView({ behavior:'smooth', block:'start' });
var oldShadow = card.style.boxShadow;
card.style.transition = 'box-shadow 0.3s';
card.style.boxShadow = '0 0 0 3px #ec4899';
setTimeout(function(){ card.style.boxShadow = oldShadow; }, 1800);
}, 250);
}
function loadAdminPanel() {
hideAllPages();
document.getElementById('admin-panel').style.display = 'block';
pollSecurityAlertStatus();
refreshAdminNotifications();
if (window._adminNotifPollIv) clearInterval(window._adminNotifPollIv);
window._adminNotifPollIv = setInterval(function() {
if (document.getElementById('admin-panel') && document.getElementById('admin-panel').style.display !== 'none') {
refreshAdminNotifications();
}
}, 15000);
function loadAdminVisitorStats() {
adminRefreshVisitorStats();
adminRenderMenuVisits();
}
if (window._sbReady) loadAdminVisitorStats(); else setTimeout(loadAdminVisitorStats, 800);
if (window._sbReady) loadSmsUsageStats(); else setTimeout(loadSmsUsageStats, 800);
if (window._fbReady) adminLoadSiteSettings(); else window.addEventListener('firebase-ready', adminLoadSiteSettings);
if (window._fbReady) loadDynamicSections(); else window.addEventListener('firebase-ready', loadDynamicSections);
if (window._fbReady) loadLayoutOrder(); else window.addEventListener('firebase-ready', loadLayoutOrder);
if (window._fbReady) loadVcfMenuAdmin(); else window.addEventListener('firebase-ready', loadVcfMenuAdmin);
function loadFaqs() { loadAdminFaqs(); }
if (window._fbReady) loadFaqs(); else window.addEventListener('firebase-ready', loadFaqs);
function loadShopAdmin() { loadAdminProducts(); loadAdminOrders(); }
if (window._fbReady) loadShopAdmin(); else window.addEventListener('firebase-ready', loadShopAdmin);
function loadFeedbacks() {
waitForFb('_fbGetFeedbacks')().then(function(data) {
_feedbacksDataCache = data || {};
renderAdminFeedbacks(_feedbacksDataCache);
if (_seenListsLoaded) {
renderNewFeedbacksNotice(_feedbacksDataCache);
} else {
loadSeenLists(function() { renderNewFeedbacksNotice(_feedbacksDataCache); });
}
}).catch(function(){ renderAdminFeedbacks({}); });
}
if (window._fbReady) loadFeedbacks(); else window.addEventListener('firebase-ready', loadFeedbacks);
if (window._adminFeedbackPollIv) clearInterval(window._adminFeedbackPollIv);
window._adminFeedbackPollIv = setInterval(function() {
if (document.getElementById('admin-panel') && document.getElementById('admin-panel').style.display !== 'none') {
/* اگر ادمین در حال تایپ پاسخ/متن یا تغییر عدد لایک داخل همین بخش است، این چرخه رفرش را رد کن
تا وسط نوشتن یا ثبت، فرم زیر دستش پاک/بازنویسی نشود */
var wrap = document.getElementById('admin-feedback-wrap');
var active = document.activeElement;
var editingInsideWrap = wrap && active && wrap.contains(active) &&
(active.tagName === 'TEXTAREA' || active.tagName === 'INPUT');
if (editingInsideWrap) return;
loadFeedbacks();
}
}, 5000);
function loadJournalAdmin() {
waitForFb('_jrnGetAll')().then(function(rows) {
renderAdminJournal(Array.isArray(rows) ? rows : []);
}).catch(function(){ renderAdminJournal([]); });
}
if (window._fbReady) loadJournalAdmin(); else window.addEventListener('firebase-ready', loadJournalAdmin);
if (window._adminJournalPollIv) clearInterval(window._adminJournalPollIv);
window._adminJournalPollIv = setInterval(function() {
if (document.getElementById('admin-panel') && document.getElementById('admin-panel').style.display !== 'none') {
loadJournalAdmin();
}
}, 5000);
function loadJournalPurchasesAdmin() {
waitForFb('_jrnGetPurchaseRequests')().then(function(rows) {
renderAdminJournalPurchases(Array.isArray(rows) ? rows : []);
}).catch(function(){ renderAdminJournalPurchases([]); });
}
if (window._fbReady) loadJournalPurchasesAdmin(); else window.addEventListener('firebase-ready', loadJournalPurchasesAdmin);
if (window._adminJournalPurchasesPollIv) clearInterval(window._adminJournalPurchasesPollIv);
window._adminJournalPurchasesPollIv = setInterval(function() {
if (document.getElementById('admin-panel') && document.getElementById('admin-panel').style.display !== 'none') {
loadJournalPurchasesAdmin();
}
}, 8000);
if (typeof reloadAdminJournalCategories === 'function') reloadAdminJournalCategories();
function loadPL() {
if (typeof window._fbGetPricelist === 'function') {
window._fbGetPricelist().then(function(data) {
pricelistData = data || {};
renderAdminPricelist();
}).catch(function(){ renderAdminPricelist(); });
}
}
if (window._fbReady) loadPL(); else window.addEventListener('firebase-ready', loadPL);
function loadDiscountAdmin() {
waitForFb('_fbGetDiscount')().then(function(text) {
var el = document.getElementById('admin-discount-text');
if (el) el.value = text || '';
}).catch(function(){});
}
if (window._fbReady) loadDiscountAdmin(); else window.addEventListener('firebase-ready', loadDiscountAdmin);
function loadVipAdmin() {
waitForFb('_fbGetVip')().then(function(text) {
var el = document.getElementById('admin-vip-text');
if (el) el.value = text || '';
}).catch(function(){});
}
if (window._fbReady) loadVipAdmin(); else window.addEventListener('firebase-ready', loadVipAdmin);
function loadReadyCodesAdmin() {
waitForFb('_fbGetReadyCodes')().then(function(val) {
var el = document.getElementById('admin-ready-codes');
if (el) el.value = val || '';
}).catch(function(){});
}
if (window._fbReady) loadReadyCodesAdmin(); else window.addEventListener('firebase-ready', loadReadyCodesAdmin);
function loadReadyHistoryAdmin() { loadReadyHistoryTable(); }
if (window._fbReady) loadReadyHistoryAdmin(); else window.addEventListener('firebase-ready', loadReadyHistoryAdmin);
function startListen() {
window._fbListenRes(function(data) {
reservationsData = data || {};
renderAdminTable(data || {});
renderTodaySchedule(data || {});
initQuickLock();
var vals  = Object.values(data || {});
var total = vals.length;
var conf  = vals.filter(function(r) { return r.status === 'confirmed'; }).length;
document.getElementById('stat-total').textContent     = toFarsiNum(total);
document.getElementById('stat-confirmed').textContent = toFarsiNum(conf);
document.getElementById('stat-pending').textContent   = toFarsiNum(total - conf);
renderNewReservationsNotice(data || {});
if (typeof loadLoyalCustomersAdmin === 'function') loadLoyalCustomersAdmin();
if (typeof renderAgeGenderStats === 'function') renderAgeGenderStats();
if (typeof renderBirthdayAdminSection === 'function') renderBirthdayAdminSection();
if (typeof renderCustomerBirthdaySections === 'function') renderCustomerBirthdaySections();
});
}
if (typeof window._fbListenRes === 'function') { startListen(); }
else {
var tries = 0, iv = setInterval(function() {
if (typeof window._fbListenRes === 'function') { clearInterval(iv); startListen(); }
else if (++tries > 30) {
clearInterval(iv);
document.getElementById('res-tbody').innerHTML =
'<tr><td colspan="9" style="text-align:center;padding:20px;color:red">❌ خطا در اتصال به Firebase</td></tr>';
}
}, 200);
}
initAdminAccordion();
}
function initAdminAccordion() {
var wrap = document.querySelector('.admin-wrap');
if (!wrap) return;
var cards = Array.from(wrap.querySelectorAll('.card'));
cards.forEach(function(card) {
if (card.querySelector('#admin-pass-input')) return;
if (card.getAttribute('data-accordion-init')) return;
card.setAttribute('data-accordion-init', '1');
var titleEl = null;
for (var i = 0; i < card.children.length; i++) {
if (card.children[i].classList.contains('card-title')) { titleEl = card.children[i]; break; }
}
if (!titleEl) return;
var header = document.createElement('div');
header.className = 'admin-card-header';
var arrow = document.createElement('span');
arrow.className = 'admin-accordion-arrow';
arrow.innerHTML = '&#9660;';
header.appendChild(titleEl);
header.appendChild(arrow);
var body = document.createElement('div');
body.className = 'admin-accordion-body';
while (card.firstChild) { body.appendChild(card.firstChild); }
card.appendChild(header);
card.appendChild(body);
header.addEventListener('click', function(e) {
if (e.target.closest('button, input, select, a, label')) return;
body.classList.toggle('open');
arrow.classList.toggle('open');
});
});
var specialIds = ['visitor-stats-card','age-gender-stats-card','sms-reminder-card','quick-lock-card'];
specialIds.forEach(function(id) {
var card = document.getElementById(id);
if (!card || card.getAttribute('data-accordion-init')) return;
card.setAttribute('data-accordion-init', '1');
var headerRow = card.firstElementChild;
if (!headerRow) return;
headerRow.classList.add('admin-card-header');
var arrow = document.createElement('span');
arrow.className = 'admin-accordion-arrow';
arrow.innerHTML = '&#9660;';
arrow.style.marginRight = '4px';
headerRow.appendChild(arrow);
var body = document.createElement('div');
body.className = 'admin-accordion-body';
var siblings = [];
var cur = headerRow.nextSibling;
while (cur) { siblings.push(cur); cur = cur.nextSibling; }
siblings.forEach(function(s) { body.appendChild(s); });
card.appendChild(body);
headerRow.style.cursor = 'pointer';
headerRow.addEventListener('click', function(e) {
if (e.target.closest('button, input, select, a, label')) return;
body.classList.toggle('open');
arrow.classList.toggle('open');
});
});
}
function renderAdminJournal(rows) {
var wrap = document.getElementById('admin-journal-wrap');
if (!wrap) return;
if (!rows.length) {
wrap.innerHTML = '<p style="color:var(--gray);font-size:0.88rem;text-align:center;padding:14px">هنوز عکسی ارسال نشده است</p>';
return;
}
var pending  = rows.filter(function(r){ return r.status === 'pending'; });
var approved = rows.filter(function(r){ return r.status === 'approved'; });
var rejected = rows.filter(function(r){ return r.status === 'rejected'; });
function fmtDate(d) { return d ? new Date(d).toLocaleDateString('fa-IR') : '-'; }
function card(r, borderColor, bgColor, actionsHtml) {
return '<div style="border:2px solid ' + borderColor + ';border-radius:12px;padding:12px;margin-bottom:10px;background:' + bgColor + ';display:flex;gap:11px">' +
'<img src="' + esc(r.photo_url) + '" style="width:74px;height:74px;border-radius:10px;object-fit:cover;flex-shrink:0;border:1.5px solid rgba(0,0,0,0.08)">' +
'<div style="flex:1;min-width:0">' +
'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px">' +
'<strong style="font-size:0.85rem;color:var(--text)">📸 ' + esc(r.photographer||'-') + '</strong>' +
'<span style="font-size:0.7rem;color:var(--gray)">' + fmtDate(r.created_at) + '</span>' +
'</div>' +
(r.description ? '<p style="font-size:0.8rem;color:var(--text);margin-bottom:6px;line-height:1.6">' + esc(r.description) + '</p>' : '') +
'<div style="font-size:0.74rem;color:var(--gray);margin-bottom:4px">🏷️ ' + journalCatLabel(r.category) + (r.for_sale ? (' &nbsp;|&nbsp; <span style="color:#15803d;font-weight:700">💰 برای فروش — ' + toFarsiNum(r.price||0) + ' تومان</span>') : '') + '</div>' +
'<div style="font-size:0.74rem;color:var(--gray);margin-bottom:8px">👤 ' + esc(r.customer_name||'-') + ' &nbsp;|&nbsp; 📱 ' + esc(r.customer_phone||'-') + '</div>' +
actionsHtml +
'</div>' +
'</div>';
}
var html = '';
if (pending.length) {
html += '<p style="font-weight:800;color:var(--warning);margin-bottom:10px;font-size:0.88rem">⏳ در انتظار تایید (' + pending.length + ')</p>';
pending.sort(function(a,b){ return (b.created_at||'').localeCompare(a.created_at||''); });
html += pending.map(function(r) {
var actions = '<div style="display:flex;gap:7px">' +
'<button onclick="adminApproveJournal(' + r.id + ')" style="flex:1;padding:7px;background:#22c55e;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">✅ تایید</button>' +
'<button onclick="adminRejectJournal(' + r.id + ')" style="flex:1;padding:7px;background:#f59e0b;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">❌ رد</button>' +
'<button onclick="adminDeleteJournal(' + r.id + ')" style="flex:1;padding:7px;background:#ef4444;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">🗑️</button>' +
'</div>';
return card(r, '#fde68a', '#fffbeb', actions);
}).join('');
}
if (approved.length) {
html += '<p style="font-weight:800;color:var(--success);margin:14px 0 10px;font-size:0.88rem">✅ تایید شده (' + approved.length + ')</p>';
approved.sort(function(a,b){ return (b.created_at||'').localeCompare(a.created_at||''); });
html += approved.map(function(r) {
var actions = '<button onclick="adminDeleteJournal(' + r.id + ')" style="width:100%;padding:7px;background:#ef4444;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">🗑️ حذف از ژورنال</button>';
return card(r, '#bbf7d0', '#f0fdf4', actions);
}).join('');
}
if (rejected.length) {
html += '<p style="font-weight:800;color:#dc2626;margin:14px 0 10px;font-size:0.88rem">❌ رد شده (' + rejected.length + ')</p>';
rejected.sort(function(a,b){ return (b.created_at||'').localeCompare(a.created_at||''); });
html += rejected.map(function(r) {
var actions = '<div style="display:flex;gap:7px">' +
'<button onclick="adminApproveJournal(' + r.id + ')" style="flex:1;padding:7px;background:#22c55e;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">✅ تایید</button>' +
'<button onclick="adminDeleteJournal(' + r.id + ')" style="flex:1;padding:7px;background:#ef4444;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">🗑️ حذف</button>' +
'</div>';
return card(r, '#fecaca', '#fef2f2', actions);
}).join('');
}
wrap.innerHTML = html;
}
function reloadAdminJournal() {
var wrap = document.getElementById('admin-journal-wrap');
if (wrap) wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_jrnGetAll')().then(function(rows) {
renderAdminJournal(Array.isArray(rows) ? rows : []);
}).catch(function(){ renderAdminJournal([]); });
}
function adminApproveJournal(id) {
waitForFb('_jrnApprove')(id).then(function() {
reloadAdminJournal();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
function adminRejectJournal(id) {
waitForFb('_jrnReject')(id).then(function() {
reloadAdminJournal();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
function adminDeleteJournal(id) {
if (!confirm('آیا از حذف این عکس مطمئن هستید؟')) return;
waitForFb('_jrnDelete')(id).then(function() {
reloadAdminJournal();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
function renderAdminJournalPurchases(rows) {
var wrap = document.getElementById('admin-journal-purchases-wrap');
if (!wrap) return;
if (!rows.length) {
wrap.innerHTML = '<p style="color:var(--gray);font-size:0.88rem;text-align:center;padding:14px">هنوز درخواست خریدی ثبت نشده است</p>';
return;
}
rows.sort(function(a,b){ return (b.created_at||'').localeCompare(a.created_at||''); });
function fmtDate(d) { return d ? new Date(d).toLocaleDateString('fa-IR') : '-'; }
var statusMap = { pending: 'در انتظار تماس', contacted: 'تماس گرفته شد', done: 'خرید انجام شد' };
var statusColor = { pending: '#b45309', contacted: '#0369a1', done: '#15803d' };
var html = rows.map(function(r) {
var st = r.status || 'pending';
return '<div style="border:1.5px solid rgba(22,163,74,0.25);border-radius:12px;padding:12px;margin-bottom:10px;background:#f7fdf9;display:flex;gap:11px">' +
(r.photo_url ? '<img src="' + esc(r.photo_url) + '" style="width:64px;height:64px;border-radius:9px;object-fit:cover;flex-shrink:0;border:1.5px solid rgba(0,0,0,0.08)">' : '') +
'<div style="flex:1;min-width:0">' +
'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px">' +
'<strong style="font-size:0.85rem;color:#15803d">💰 ' + toFarsiNum(r.price||0) + ' تومان</strong>' +
'<span style="font-size:0.7rem;color:var(--gray)">' + fmtDate(r.created_at) + '</span>' +
'</div>' +
'<div style="font-size:0.78rem;color:var(--text);margin-bottom:6px">👤 ' + esc(r.buyer_name||'-') + ' &nbsp;|&nbsp; 📱 ' + esc(r.buyer_phone||'-') + '</div>' +
'<div style="font-size:0.72rem;font-weight:700;color:' + (statusColor[st]||'#b45309') + ';margin-bottom:8px">وضعیت: ' + (statusMap[st]||st) + '</div>' +
'<div style="display:flex;gap:7px;flex-wrap:wrap">' +
'<button onclick="adminJournalPurchaseSetStatus(\'' + r.id + '\',\'contacted\')" style="flex:1;padding:6px;background:rgba(14,165,233,0.12);border:1px solid rgba(14,165,233,0.35);color:#0369a1;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.74rem;font-weight:700;cursor:pointer">📞 تماس گرفته شد</button>' +
'<button onclick="adminJournalPurchaseSetStatus(\'' + r.id + '\',\'done\')" style="flex:1;padding:6px;background:rgba(34,197,94,0.12);border:1px solid rgba(34,197,94,0.35);color:#15803d;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.74rem;font-weight:700;cursor:pointer">✅ خرید انجام شد</button>' +
'<button onclick="adminDeleteJournalPurchase(\'' + r.id + '\')" style="flex:1;padding:6px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);color:#dc2626;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.74rem;font-weight:700;cursor:pointer">🗑️ حذف</button>' +
'</div>' +
'</div>' +
'</div>';
}).join('');
wrap.innerHTML = html;
}
function reloadAdminJournalPurchases() {
var wrap = document.getElementById('admin-journal-purchases-wrap');
if (wrap) wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_jrnGetPurchaseRequests')().then(function(rows) {
renderAdminJournalPurchases(Array.isArray(rows) ? rows : []);
}).catch(function(){ renderAdminJournalPurchases([]); });
}
function adminJournalPurchaseSetStatus(id, status) {
waitForFb('_jrnMarkPurchaseStatus')(id, status).then(function() {
reloadAdminJournalPurchases();
}).catch(function(e){ alert('خطا: ' + e.message + '\n\nاحتمالاً جدول journal_purchase_requests هنوز در Supabase ساخته نشده است.'); });
}
function adminDeleteJournalPurchase(id) {
if (!confirm('آیا از حذف این درخواست خرید مطمئن هستید؟')) return;
waitForFb('_jrnDeletePurchaseRequest')(id).then(function() {
reloadAdminJournalPurchases();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
function reloadAdminJournalCategories() {
loadJournalCategories().then(function() {
renderAdminJournalCategories();
});
}
function renderAdminJournalCategories() {
var wrap = document.getElementById('admin-journal-cats-wrap');
if (!wrap) return;
var html = '<div style="display:flex;flex-wrap:wrap;gap:7px">';
JOURNAL_CATEGORIES.forEach(function(c) {
var isCustom = c.id.indexOf('custom_') === 0;
html += '<span style="display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:20px;font-size:0.76rem;font-weight:700;background:' + (isCustom ? 'rgba(219,39,119,0.1)' : 'rgba(100,116,139,0.1)') + ';color:' + (isCustom ? '#be185d' : '#475569') + '">' +
c.label +
(isCustom ? ' <button onclick="adminDeleteJournalCategory(\'' + c._dbId + '\')" style="border:none;background:none;color:#dc2626;cursor:pointer;font-size:0.8rem;padding:0;line-height:1">✕</button>' : '') +
'</span>';
});
html += '</div>';
wrap.innerHTML = html;
}
function adminAddJournalCategory() {
var inp = document.getElementById('admin-new-journal-cat');
var msg = document.getElementById('admin-journal-cat-msg');
var label = (inp.value || '').trim();
if (!label || label.length < 2) {
msg.innerHTML = '<span style="color:#dc2626">لطفاً نام ژانر را بنویسید.</span>';
return;
}
var already = JOURNAL_CATEGORIES.some(function(c){ return c.label === label; });
if (already) {
msg.innerHTML = '<span style="color:#dc2626">این ژانر از قبل وجود دارد.</span>';
return;
}
msg.innerHTML = '<span style="color:#b45309">⏳ در حال افزودن...</span>';
waitForFb('_jrnAddCategory')(label).then(function() {
inp.value = '';
msg.innerHTML = '<span style="color:#16a34a;font-weight:700">✅ ژانر «' + label + '» اضافه شد</span>';
reloadAdminJournalCategories();
setTimeout(function(){ msg.innerHTML = ''; }, 2200);
}).catch(function(e) {
msg.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + e.message + '\n\nاحتمالاً جدول journal_categories هنوز در Supabase ساخته نشده است.</span>';
});
}
function adminDeleteJournalCategory(dbId) {
if (!confirm('آیا از حذف این ژانر مطمئن هستید؟')) return;
waitForFb('_jrnDeleteCategory')(dbId).then(function() {
reloadAdminJournalCategories();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
function renderAdminFeedbacks(data) {
var wrap = document.getElementById('admin-feedback-wrap');
var entries = Object.entries(data);
var pending  = entries.filter(function(e){ return e[1].status === 'pending'; });
var approved = entries.filter(function(e){ return e[1].status === 'approved'; });
if (!entries.length) {
wrap.innerHTML = '<p style="color:var(--gray);font-size:0.88rem;text-align:center;padding:14px">هنوز نظری ثبت نشده است</p>';
return;
}
var html = '';
if (pending.length) {
html += '<p style="font-weight:800;color:var(--warning);margin-bottom:10px;font-size:0.88rem">⏳ در انتظار تایید (' + pending.length + ')</p>';
pending.sort(function(a,b){ return (b[1].createdAt||'').localeCompare(a[1].createdAt||''); });
html += pending.map(function(entry) {
var id = entry[0], f = entry[1];
var d = f.createdAt ? new Date(f.createdAt).toLocaleDateString('fa-IR') : '-';
return '<div style="border:2px solid #fde68a;border-radius:12px;padding:13px;margin-bottom:10px;background:#fffbeb">' +
'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
'<strong style="color:var(--text);font-size:0.88rem">👤 ' + esc(f.name||'ناشناس') + '</strong>' +
'<span style="font-size:0.72rem;color:var(--gray)">' + d + '</span>' +
'</div>' +
'<textarea id="fb-text-' + id + '" style="width:100%;min-height:64px;padding:8px;border:1.5px solid #fde68a;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.85rem;line-height:1.8;color:var(--text);margin-bottom:6px;resize:vertical">' + esc(f.text) + '</textarea>' +
'<button onclick="adminSaveFeedbackText(\'' + id + '\')" style="width:100%;padding:7px;background:#f59e0b;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer;margin-bottom:9px">💾 ذخیره متن</button>' +
'<textarea id="fb-reply-' + id + '" placeholder="پاسخ مدیر به این نظر..." style="width:100%;min-height:50px;padding:8px;border:1.5px solid #c7d2fe;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.82rem;line-height:1.7;color:var(--text);margin-bottom:6px;resize:vertical">' + esc(f.adminReply||'') + '</textarea>' +
'<button onclick="adminSaveFeedbackReply(\'' + id + '\')" style="width:100%;padding:7px;background:#6366f1;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer;margin-bottom:9px">💬 ذخیره پاسخ</button>' +
'<div style="display:flex;gap:8px">' +
'<button onclick="adminApproveFeedback(\'' + id + '\')" ' +
'style="flex:1;padding:9px;background:#22c55e;color:#fff;border:none;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.85rem;font-weight:700;cursor:pointer">' +
'✅ تایید و انتشار' +
'</button>' +
'<button onclick="adminDeleteFeedback(\'' + id + '\')" ' +
'style="flex:1;padding:9px;background:#ef4444;color:#fff;border:none;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.85rem;font-weight:700;cursor:pointer">' +
'🗑️ حذف' +
'</button>' +
'</div>' +
'</div>';
}).join('');
}
if (approved.length) {
html += '<p style="font-weight:800;color:var(--success);margin:14px 0 10px;font-size:0.88rem">✅ تایید شده (' + approved.length + ')</p>';
approved.sort(function(a,b){ return (b[1].createdAt||'').localeCompare(a[1].createdAt||''); });
html += approved.map(function(entry) {
var id = entry[0], f = entry[1];
var d = f.createdAt ? new Date(f.createdAt).toLocaleDateString('fa-IR') : '-';
return '<div style="border:2px solid #bbf7d0;border-radius:12px;padding:13px;margin-bottom:10px;background:#f0fdf4">' +
'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
'<strong style="color:var(--text);font-size:0.88rem">👤 ' + esc(f.name||'ناشناس') + '</strong>' +
'<span style="font-size:0.72rem;color:var(--gray)">' + d + '</span>' +
'</div>' +
'<textarea id="fb-text-' + id + '" style="width:100%;min-height:64px;padding:8px;border:1.5px solid #bbf7d0;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.85rem;line-height:1.8;color:var(--text);margin-bottom:6px;resize:vertical">' + esc(f.text) + '</textarea>' +
'<button onclick="adminSaveFeedbackText(\'' + id + '\')" style="width:100%;padding:7px;background:#16a34a;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer;margin-bottom:9px">💾 ذخیره متن</button>' +
'<textarea id="fb-reply-' + id + '" placeholder="پاسخ مدیر به این نظر..." style="width:100%;min-height:50px;padding:8px;border:1.5px solid #c7d2fe;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.82rem;line-height:1.7;color:var(--text);margin-bottom:6px;resize:vertical">' + esc(f.adminReply||'') + '</textarea>' +
'<button onclick="adminSaveFeedbackReply(\'' + id + '\')" style="width:100%;padding:7px;background:#6366f1;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer;margin-bottom:9px">💬 ذخیره پاسخ</button>' +
'<div style="display:flex;gap:8px;align-items:center;font-size:0.8rem;color:var(--gray);margin-bottom:8px;flex-wrap:wrap">' +
'<span>👍</span><input type="number" min="0" value="' + (f.likes||0) + '" id="fb-lk-' + id + '" style="width:56px;padding:4px 6px;border:1.5px solid #bbf7d0;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.8rem;text-align:center">' +
'<span>👎</span><input type="number" min="0" value="' + (f.dislikes||0) + '" id="fb-dk-' + id + '" style="width:56px;padding:4px 6px;border:1.5px solid #fecaca;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.8rem;text-align:center">' +
'<button onclick="adminUpdateFeedbackVotes(\'' + id + '\')" ' +
'style="padding:5px 12px;background:#3b82f6;color:#fff;border:none;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">💾 ذخیره تعداد</button>' +
'</div>' +
'<button onclick="adminDeleteFeedback(\'' + id + '\')" ' +
'style="width:100%;padding:8px;background:#ef4444;color:#fff;border:none;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.82rem;font-weight:700;cursor:pointer">' +
'🗑️ حذف' +
'</button>' +
'</div>';
}).join('');
}
wrap.innerHTML = html;
}
function adminApproveFeedback(id) {
waitForFb('_fbApproveFeedback')(id).then(function() {
reloadAdminFeedbacks();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
function adminDeleteFeedback(id) {
if (!confirm('آیا از حذف این نظر مطمئن هستید؟')) return;
waitForFb('_fbDeleteFeedback')(id).then(function() {
reloadAdminFeedbacks();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
function adminUpdateFeedbackVotes(id) {
var lkEl = document.getElementById('fb-lk-' + id);
var dkEl = document.getElementById('fb-dk-' + id);
var likes = Math.max(0, parseInt(lkEl.value, 10) || 0);
var dislikes = Math.max(0, parseInt(dkEl.value, 10) || 0);
Promise.all([
waitForFb('_fbVoteFeedback')(id, 'likes', likes),
waitForFb('_fbVoteFeedback')(id, 'dislikes', dislikes)
]).then(function() {
reloadAdminFeedbacks();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
function adminSaveFeedbackText(id) {
var el = document.getElementById('fb-text-' + id);
var text = (el.value || '').trim();
if (!text) { alert('متن نمی‌تواند خالی باشد'); return; }
waitForFb('_fbUpdateFeedbackText')(id, text).then(function() {
showToast('✅ متن نظر ذخیره شد');
reloadAdminFeedbacks();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
function adminSaveFeedbackReply(id) {
var el = document.getElementById('fb-reply-' + id);
var reply = (el.value || '').trim();
waitForFb('_fbReplyFeedback')(id, reply).then(function() {
showToast('✅ پاسخ مدیر ذخیره شد');
reloadAdminFeedbacks();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
function reloadAdminFeedbacks() {
var wrap = document.getElementById('admin-feedback-wrap');
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetFeedbacks')().then(function(data) {
renderAdminFeedbacks(data || {});
}).catch(function(){ renderAdminFeedbacks({}); });
}
function openFaq() {
hideAllPages();
_navPush('faq-page');
var pg = document.getElementById('faq-page');
pg.classList.add('show'); pg.style.display = 'flex';
loadPublicFaqs();
}
function loadPublicFaqs() {
var wrap = document.getElementById('faq-list-wrap');
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetFaqs')().then(function(data) {
renderPublicFaqs(data || {});
}).catch(function(){
wrap.innerHTML = '<p style="text-align:center;color:var(--gray);padding:14px;font-size:0.88rem">خطا در بارگذاری</p>';
});
}
function renderPublicFaqs(data) {
var wrap = document.getElementById('faq-list-wrap');
var entries = Object.entries(data);
if (!entries.length) {
wrap.innerHTML = '<p style="text-align:center;color:var(--gray);padding:18px;font-size:0.88rem">هنوز سوالی ثبت نشده است</p>';
return;
}
entries.sort(function(a,b){ return (a[1].order||0) - (b[1].order||0); });
wrap.innerHTML = entries.map(function(entry, i) {
var id = entry[0], f = entry[1];
return '<div class="faq-item">' +
'<div class="faq-q" id="fq-' + i + '" onclick="toggleFaq(' + i + ')">' +
'<span>' + esc(f.q) + '</span>' +
'<span class="faq-arrow">▼</span>' +
'</div>' +
'<div class="faq-a" id="fa-' + i + '">' + esc(f.a) + '</div>' +
'</div>';
}).join('');
}
function toggleFaq(i) {
var q = document.getElementById('fq-' + i);
var a = document.getElementById('fa-' + i);
q.classList.toggle('open');
a.classList.toggle('show');
}
function loadAdminFaqs() {
var wrap = document.getElementById('admin-faq-wrap');
if (!wrap) return;
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetFaqs')().then(function(data) {
renderAdminFaqs(data || {});
}).catch(function(){ renderAdminFaqs({}); });
}
function renderAdminFaqs(data) {
var wrap = document.getElementById('admin-faq-wrap');
var entries = Object.entries(data);
if (!entries.length) {
wrap.innerHTML = '<p style="color:var(--gray);text-align:center;font-size:0.85rem;padding:10px">هنوز سوالی اضافه نشده</p>';
return;
}
entries.sort(function(a,b){ return (a[1].order||0) - (b[1].order||0); });
wrap.innerHTML = entries.map(function(entry) {
var id = entry[0], f = entry[1];
return '<div style="border:1.5px solid var(--pink-light);border-radius:11px;padding:12px;margin-bottom:9px;background:#fff8fc">' +
'<div style="font-weight:700;font-size:0.88rem;margin-bottom:5px;color:var(--blue)">❓ ' + esc(f.q) + '</div>' +
'<div style="font-size:0.82rem;color:#555;margin-bottom:9px;line-height:1.7">💬 ' + esc(f.a) + '</div>' +
'<button onclick="adminDeleteFaq(\'' + id + '\')" style="padding:6px 14px;background:#ef4444;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.8rem;font-weight:700;cursor:pointer">🗑️ حذف</button>' +
'</div>';
}).join('');
}
function adminAddFaq() {
var q = document.getElementById('faq-new-q').value.trim();
var a = document.getElementById('faq-new-a').value.trim();
var msg = document.getElementById('faq-admin-msg');
if (!q || !a) {
msg.innerHTML = '<div class="alert alert-error">⚠️ سوال و جواب هر دو الزامی است</div>';
return;
}
msg.innerHTML = '<p style="font-size:0.82rem;color:var(--gray)">⏳ در حال ذخیره...</p>';
waitForFb('_fbSaveFaq')({ q: q, a: a, order: Date.now() }).then(function() {
document.getElementById('faq-new-q').value = '';
document.getElementById('faq-new-a').value = '';
msg.innerHTML = '<div class="alert alert-success">✅ سوال اضافه شد</div>';
loadAdminFaqs();
}).catch(function(e){
msg.innerHTML = '<div class="alert alert-error">❌ خطا: ' + e.message + '</div>';
});
}
function adminDeleteFaq(id) {
if (!confirm('حذف این سوال؟')) return;
waitForFb('_fbDeleteFaq')(id).then(function() { loadAdminFaqs(); })
.catch(function(e){ alert('خطا: ' + e.message); });
}
var _shopAdminProducts = [];
var _shopProdUploadedUrl = '';
var _shopProdUploadedFile = null;
function onShopProductImageSelected(input) {
var file = input.files && input.files[0];
if (!file) return;
_shopProdUploadedFile = file;
var reader = new FileReader();
reader.onload = function(e) {
var img = document.getElementById('shop-prod-img-preview');
img.src = e.target.result;
img.style.display = 'block';
document.getElementById('shop-prod-img-placeholder').style.display = 'none';
};
reader.readAsDataURL(file);
}
function onAdminLogoSelected(input) {
var file = input.files && input.files[0];
if (!file) return;
var msg = document.getElementById('admin-logo-msg');
var preview = document.getElementById('admin-logo-current-preview');
var reader = new FileReader();
reader.onload = function(e) {
if (preview) preview.src = e.target.result;
};
reader.readAsDataURL(file);
if (msg) msg.innerHTML = '<span style="color:var(--gray)">⏳ در حال آپلود و ذخیره لوگو...</span>';
waitForFb('_sbUploadAtelierLogo')(file).then(function(url) {
siteSettings.logoImage = url;
return waitForFb('_fbSetSiteSettings')(siteSettings);
}).then(function() {
if (msg) msg.innerHTML = '<span style="color:#16a34a;font-weight:700">✅ لوگو با موفقیت به‌روزرسانی شد</span>';
setTimeout(function(){ if (msg) msg.innerHTML = ''; }, 2500);
applySiteSettings();
}).catch(function(e) {
if (msg) msg.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + esc(e.message) + '</span>';
});
}
function loadAdminProducts() {
var wrap = document.getElementById('admin-products-wrap');
if (!wrap) return;
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetProducts')().then(function(list) {
_shopAdminProducts = list || [];
renderAdminProducts();
}).catch(function(){ wrap.innerHTML = '<p style="color:var(--gray);text-align:center;font-size:0.85rem;padding:10px">خطا در بارگذاری</p>'; });
}
function renderAdminProducts() {
var wrap = document.getElementById('admin-products-wrap');
if (!_shopAdminProducts.length) {
wrap.innerHTML = '<p style="color:var(--gray);text-align:center;font-size:0.85rem;padding:10px">هنوز محصولی اضافه نشده</p>';
return;
}
wrap.innerHTML = _shopAdminProducts.map(function(p) {
var img = p.imageUrl ? '<img src="' + esc(p.imageUrl) + '" style="width:50px;height:50px;border-radius:9px;object-fit:cover;flex-shrink:0">'
: '<div style="width:50px;height:50px;border-radius:9px;background:#f1f5f9;flex-shrink:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-size:0.7rem">بدون عکس</div>';
var stockLabel;
if (p.stock === null || p.stock === undefined) {
stockLabel = '';
} else if (p.stock <= 0) {
stockLabel = ' · <span style="color:#dc2626;font-weight:700">ناموجود</span>';
} else {
stockLabel = ' · <span style="color:#15803d;font-weight:700">' + toFarsiNum(p.stock) + ' عدد موجود</span>';
}
return '<div style="display:flex;gap:10px;align-items:center;border:1.5px solid var(--pink-light);border-radius:11px;padding:10px;margin-bottom:9px;background:#fff8fc">' +
img +
'<div style="flex:1;min-width:0">' +
'<div style="font-weight:700;font-size:0.85rem;color:var(--text)">' + esc(p.name) + (p.active ? '' : ' <span style="color:#ef4444;font-size:0.7rem">(غیرفعال)</span>') + '</div>' +
'<div style="font-size:0.74rem;color:var(--gray)">' + (p.category ? esc(p.category) + ' · ' : '') + formatPrice(p.price) + ' تومان' + stockLabel + '</div>' +
'</div>' +
'<button onclick="editShopProduct(\'' + p.id + '\')" style="padding:6px 10px;background:#0ea5e9;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer;flex-shrink:0">✏️</button>' +
'<button onclick="adminDeleteProduct(\'' + p.id + '\')" style="padding:6px 10px;background:#ef4444;color:#fff;border:none;border-radius:8px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer;flex-shrink:0">🗑️</button>' +
'</div>';
}).join('');
}
function editShopProduct(id) {
var p = _shopAdminProducts.find(function(x){ return x.id === id; });
if (!p) return;
document.getElementById('shop-prod-edit-id').value = p.id;
document.getElementById('shop-prod-name').value = p.name || '';
document.getElementById('shop-prod-category').value = p.category || '';
document.getElementById('shop-prod-price').value = p.price || '';
document.getElementById('shop-prod-stock').value = (p.stock === null || p.stock === undefined) ? '' : p.stock;
document.getElementById('shop-prod-desc').value = p.description || '';
document.getElementById('shop-prod-active').checked = p.active !== false;
_shopProdUploadedUrl = p.imageUrl || '';
_shopProdUploadedFile = null;
var img = document.getElementById('shop-prod-img-preview');
if (p.imageUrl) {
img.src = p.imageUrl; img.style.display = 'block';
document.getElementById('shop-prod-img-placeholder').style.display = 'none';
} else {
img.style.display = 'none';
document.getElementById('shop-prod-img-placeholder').style.display = 'block';
}
document.getElementById('shop-product-form-title').textContent = '✏️ ویرایش محصول';
document.getElementById('shop-prod-save-btn').textContent = '💾 ذخیره تغییرات';
document.getElementById('shop-prod-cancel-btn').style.display = 'inline-block';
document.getElementById('shop-admin-products-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function resetShopProductForm() {
document.getElementById('shop-prod-edit-id').value = '';
document.getElementById('shop-prod-name').value = '';
document.getElementById('shop-prod-category').value = '';
document.getElementById('shop-prod-price').value = '';
document.getElementById('shop-prod-stock').value = '';
document.getElementById('shop-prod-desc').value = '';
document.getElementById('shop-prod-active').checked = true;
document.getElementById('shop-prod-img-input').value = '';
document.getElementById('shop-prod-img-preview').style.display = 'none';
document.getElementById('shop-prod-img-placeholder').style.display = 'block';
_shopProdUploadedUrl = '';
_shopProdUploadedFile = null;
document.getElementById('shop-product-form-title').textContent = '➕ افزودن محصول جدید';
document.getElementById('shop-prod-save-btn').textContent = '➕ افزودن محصول';
document.getElementById('shop-prod-cancel-btn').style.display = 'none';
document.getElementById('shop-prod-msg').innerHTML = '';
}
function adminSaveProduct() {
var id = document.getElementById('shop-prod-edit-id').value.trim();
var name = document.getElementById('shop-prod-name').value.trim();
var category = document.getElementById('shop-prod-category').value.trim();
var price = parseInt(document.getElementById('shop-prod-price').value, 10) || 0;
var stockRaw = document.getElementById('shop-prod-stock').value.trim();
var stock = stockRaw === '' ? null : Math.max(0, parseInt(stockRaw, 10) || 0);
var desc = document.getElementById('shop-prod-desc').value.trim();
var active = document.getElementById('shop-prod-active').checked;
var msg = document.getElementById('shop-prod-msg');
if (!name || !price) {
msg.innerHTML = '<div class="alert alert-error">⚠️ نام و قیمت محصول الزامی است</div>';
return;
}
msg.innerHTML = '<p style="font-size:0.82rem;color:var(--gray)">⏳ در حال ذخیره...</p>';
function saveWithUrl(imageUrl) {
var data = { name: name, category: category, price: price, stock: stock, description: desc, active: active, imageUrl: imageUrl };
if (id) data.id = id;
waitForFb('_fbSaveProduct')(data).then(function() {
msg.innerHTML = '<div class="alert alert-success">✅ محصول ذخیره شد</div>';
resetShopProductForm();
loadAdminProducts();
}).catch(function(e) {
msg.innerHTML = '<div class="alert alert-error">❌ خطا: ' + esc(e.message) + '</div>';
});
}
if (_shopProdUploadedFile) {
msg.innerHTML = '<p style="font-size:0.82rem;color:var(--gray)">⏳ در حال آپلود عکس...</p>';
waitForFb('_sbUploadProductImage')(_shopProdUploadedFile).then(function(url) {
saveWithUrl(url);
}).catch(function(e) {
msg.innerHTML = '<div class="alert alert-error">❌ خطا در آپلود عکس: ' + esc(e.message) + '</div>';
});
} else {
saveWithUrl(_shopProdUploadedUrl);
}
}
function adminDeleteProduct(id) {
if (!confirm('حذف این محصول؟')) return;
waitForFb('_fbDeleteProduct')(id).then(function() { loadAdminProducts(); })
.catch(function(e){ alert('خطا: ' + e.message); });
}
/* ===== پنل ادمین: مدیریت مدارس و مهدکودک‌های همکار ===== */
var _adminPartners = [];
var _partnerUploadedFile = null;
var _partnerUploadedUrl = '';
var _partnerDragSrc = null;
function loadAdminPartners() {
var wrap = document.getElementById('partners-admin-wrap');
if (!wrap) return;
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetPartners')().then(function(list) {
_adminPartners = list || [];
renderAdminPartners();
}).catch(function(){ wrap.innerHTML = '<p style="color:var(--gray);text-align:center;font-size:0.85rem;padding:10px">خطا در بارگذاری</p>'; });
waitForFb('_fbGetPartnersEnabled')().then(function(v) {
var cb = document.getElementById('partners-enabled-toggle');
if (cb) cb.checked = (v === '1' || v === 'true');
}).catch(function(){});
}
function onPartnersEnabledToggle(cb) {
waitForFb('_fbSetPartnersEnabled')(cb.checked).catch(function(e){ alert('خطا: ' + e.message); });
}
/* ===== تنظیم افکت نور دور لبه‌های صفحه (Screen Border Glow) ===== */
var SGLOW_PRESET_HUES = [
{ hue: 330, hex: '#ec4899' }, { hue: 200, hex: '#38bdf8' }, { hue: 270, hex: '#a855f7' },
{ hue: 25,  hex: '#f97316' }, { hue: 140, hex: '#22c55e' }, { hue: 0,   hex: '#ef4444' },
{ hue: 45,  hex: '#eab308' }
];
var _sglowState = { colorMode: 'random', fixedHue: 200, opacity: 100, speed: 4200, width: 75, wave: 95, startDelay: 10000, repeatInterval: 60000 };
function renderScreenGlowSwatches() {
var wrap = document.getElementById('sglow-color-swatches');
if (!wrap) return;
wrap.style.opacity = (_sglowState.colorMode === 'fixed') ? '1' : '0.35';
wrap.style.pointerEvents = (_sglowState.colorMode === 'fixed') ? 'auto' : 'none';
wrap.innerHTML = SGLOW_PRESET_HUES.map(function(p) {
var isActive = _sglowState.fixedHue === p.hue;
return '<button type="button" onclick="setScreenGlowFixedHue(' + p.hue + ')" style="width:34px;height:34px;border-radius:50%;background:' + p.hex + ';border:3px solid ' + (isActive ? '#1e293b' : 'transparent') + ';box-shadow:0 2px 6px rgba(0,0,0,0.2);cursor:pointer;position:relative">' +
(isActive ? '<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:0.85rem;text-shadow:0 1px 2px rgba(0,0,0,0.5)">✓</span>' : '') +
'</button>';
}).join('');
var rBtn = document.getElementById('sglow-mode-random-btn');
var fBtn = document.getElementById('sglow-mode-fixed-btn');
if (rBtn) { rBtn.style.background = _sglowState.colorMode === 'random' ? '#0ea5e9' : '#fff'; rBtn.style.color = _sglowState.colorMode === 'random' ? '#fff' : '#334155'; }
if (fBtn) { fBtn.style.background = _sglowState.colorMode === 'fixed' ? '#0ea5e9' : '#fff'; fBtn.style.color = _sglowState.colorMode === 'fixed' ? '#fff' : '#334155'; }
}
function setScreenGlowColorMode(mode) { _sglowState.colorMode = mode; renderScreenGlowSwatches(); }
function setScreenGlowFixedHue(hue) { _sglowState.fixedHue = hue; renderScreenGlowSwatches(); }
function sglowSpeedLabelUpdate(val) {
val = parseInt(val, 10);
var label = document.getElementById('sglow-speed-value');
if (label) label.textContent = val <= 2600 ? 'سریع' : (val >= 6000 ? 'کند' : 'متوسط');
}
function sglowDelayLabelUpdate(val) {
var label = document.getElementById('sglow-delay-value');
if (label) label.textContent = toFarsiNum(val);
}
function sglowRepeatLabelUpdate(val) {
val = parseInt(val, 10);
var label = document.getElementById('sglow-repeat-value');
if (label) label.textContent = val < 60 ? (toFarsiNum(val) + ' ثانیه') : (toFarsiNum(Math.round(val / 60)) + ' دقیقه');
}
function onScreenGlowToggle(cb) {
var msg = document.getElementById('screen-glow-msg');
waitForFb('_fbSetScreenGlowEnabled')(cb.checked).then(function(){
if (msg) { msg.innerHTML = '<span style="color:#16a34a">✅ ذخیره شد</span>'; setTimeout(function(){ msg.innerHTML=''; }, 1800); }
}).catch(function(e){ if (msg) msg.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + esc(e.message) + '</span>'; });
}
function loadScreenGlowSettings() {
waitForFb('_fbGetScreenGlowEnabled')().then(function(v) {
var cb = document.getElementById('screen-glow-toggle');
if (cb) cb.checked = !(v === '0' || v === 'false');
}).catch(function(){});
waitForFb('_fbGetScreenGlowConfig')().then(function(cfg) {
if (cfg) {
_sglowState.colorMode = cfg.colorMode || _sglowState.colorMode;
_sglowState.fixedHue = (cfg.fixedHue !== undefined) ? cfg.fixedHue : _sglowState.fixedHue;
_sglowState.opacity = (cfg.opacity !== undefined) ? cfg.opacity : _sglowState.opacity;
_sglowState.speed = cfg.speed || _sglowState.speed;
_sglowState.width = cfg.width || _sglowState.width;
_sglowState.wave = cfg.wave || _sglowState.wave;
_sglowState.startDelay = (cfg.startDelay !== undefined) ? cfg.startDelay : _sglowState.startDelay;
_sglowState.repeatInterval = cfg.repeatInterval || _sglowState.repeatInterval;
}
var opRange = document.getElementById('sglow-opacity-range'), opVal = document.getElementById('sglow-opacity-value');
if (opRange) opRange.value = _sglowState.opacity;
if (opVal) opVal.textContent = _sglowState.opacity;
var spRange = document.getElementById('sglow-speed-range');
if (spRange) spRange.value = _sglowState.speed;
sglowSpeedLabelUpdate(_sglowState.speed);
var wdRange = document.getElementById('sglow-width-range'), wdVal = document.getElementById('sglow-width-value');
if (wdRange) wdRange.value = _sglowState.width;
if (wdVal) wdVal.textContent = _sglowState.width;
var wvRange = document.getElementById('sglow-wave-range'), wvVal = document.getElementById('sglow-wave-value');
if (wvRange) wvRange.value = _sglowState.wave;
if (wvVal) wvVal.textContent = _sglowState.wave;
var dlRange = document.getElementById('sglow-delay-range');
if (dlRange) dlRange.value = Math.round(_sglowState.startDelay / 1000);
sglowDelayLabelUpdate(Math.round(_sglowState.startDelay / 1000));
var rpRange = document.getElementById('sglow-repeat-range');
if (rpRange) rpRange.value = Math.round(_sglowState.repeatInterval / 1000);
sglowRepeatLabelUpdate(Math.round(_sglowState.repeatInterval / 1000));
renderScreenGlowSwatches();
}).catch(function(){ renderScreenGlowSwatches(); });
}
if (window._fbReady) loadScreenGlowSettings(); else window.addEventListener('firebase-ready', loadScreenGlowSettings);
function saveScreenGlowSettings() {
var msg = document.getElementById('screen-glow-msg');
_sglowState.opacity = parseInt(document.getElementById('sglow-opacity-range').value, 10);
_sglowState.speed = parseInt(document.getElementById('sglow-speed-range').value, 10);
_sglowState.width = parseInt(document.getElementById('sglow-width-range').value, 10);
_sglowState.wave = parseInt(document.getElementById('sglow-wave-range').value, 10);
_sglowState.startDelay = parseInt(document.getElementById('sglow-delay-range').value, 10) * 1000;
_sglowState.repeatInterval = parseInt(document.getElementById('sglow-repeat-range').value, 10) * 1000;
if (msg) msg.innerHTML = '<span style="color:var(--gray)">⏳ در حال ذخیره...</span>';
waitForFb('_fbSetScreenGlowConfig')(_sglowState).then(function() {
if (msg) { msg.innerHTML = '<span style="color:#16a34a">✅ ذخیره شد</span>'; setTimeout(function(){ msg.innerHTML=''; }, 1800); }
}).catch(function(e) {
if (msg) msg.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + esc(e.message) + '</span>';
});
}
function _partnerAdminRowHtml(p, isPending) {
var img = p.logoUrl ? '<img src="' + esc(p.logoUrl) + '" style="width:44px;height:44px;border-radius:50%;object-fit:cover;flex-shrink:0">'
: '<div style="width:44px;height:44px;border-radius:50%;background:#f1f5f9;flex-shrink:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-size:0.65rem">بدون لوگو</div>';
return '<div style="display:flex;gap:10px;align-items:center;border:1.5px solid ' + (isPending?'#fde68a':'var(--pink-light)') + ';border-radius:11px;padding:10px;margin-bottom:9px;background:' + (isPending?'#fffbeb':'#fff8fc') + '">' +
img +
'<div style="flex:1;min-width:0">' +
'<div style="font-weight:700;font-size:0.85rem;color:var(--text)">' + esc(p.name) + '</div>' +
'<div style="font-size:0.72rem;color:var(--gray)">' + (p.managerName ? esc(p.managerName) + ' · ' : '') + (p.phone ? esc(p.phone) + ' · ' : '') + '⏱ ' + toFarsiNum(p.displaySeconds || 8) + ' ثانیه' + '</div>' +
'<div style="font-size:0.7rem;color:#0ea5e9;font-weight:700;margin-top:2px">👁 ' + toFarsiNum(p.viewCount || 0) + ' نمایش &nbsp;·&nbsp; 👆 ' + toFarsiNum(p.clickCount || 0) + ' کلیک</div>' +
'</div>' +
(isPending ? '<button onclick="adminApprovePartner(\'' + p.id + '\')" style="padding:6px 10px;background:#22c55e;color:#fff;border:none;border-radius:8px;font-size:0.74rem;font-weight:800;cursor:pointer;flex-shrink:0">✅ تایید</button>' : '') +
'<button onclick="editAdminPartner(\'' + p.id + '\')" style="padding:6px 10px;background:#0ea5e9;color:#fff;border:none;border-radius:8px;font-size:0.76rem;font-weight:700;cursor:pointer;flex-shrink:0">✏️</button>' +
'<button onclick="adminDeletePartner(\'' + p.id + '\')" style="padding:6px 10px;background:#ef4444;color:#fff;border:none;border-radius:8px;font-size:0.76rem;font-weight:700;cursor:pointer;flex-shrink:0">🗑️</button>' +
'</div>';
}
function renderAdminPartners() {
var wrap = document.getElementById('partners-admin-wrap');
var approved = _adminPartners.filter(function(p){ return p.status !== 'pending'; }).sort(function(a,b){ return (a.order||0)-(b.order||0); });
var pending  = _adminPartners.filter(function(p){ return p.status === 'pending'; });
var hint = document.getElementById('partners-pending-hint');
if (hint) {
if (pending.length) { hint.style.display = 'block'; hint.innerHTML = '⏳ ' + toFarsiNum(pending.length) + ' درخواست همکاری جدید در انتظار تایید شماست.'; }
else { hint.style.display = 'none'; hint.innerHTML = ''; }
}
if (!approved.length && !pending.length) {
wrap.innerHTML = '<p style="color:var(--gray);text-align:center;font-size:0.85rem;padding:10px">هنوز موسسه‌ای اضافه نشده</p>';
return;
}
var html = '';
if (pending.length) {
html += '<div style="margin-bottom:14px"><div style="font-weight:800;font-size:0.85rem;color:#b45309;margin-bottom:8px">⏳ درخواست‌های در انتظار تایید</div>';
html += pending.map(function(p){ return _partnerAdminRowHtml(p, true); }).join('');
html += '</div>';
}
html += '<div style="font-weight:800;font-size:0.85rem;color:var(--blue);margin-bottom:8px">✅ موسسات فعال (با کشیدن، ترتیب را تغییر دهید)</div>';
html += '<div id="partners-sortable"></div>';
wrap.innerHTML = html;
renderPartnersSortable(approved);
}
function renderPartnersSortable(list) {
var wrap = document.getElementById('partners-sortable');
if (!wrap) return;
if (!list.length) { wrap.innerHTML = '<p style="color:var(--gray);text-align:center;font-size:0.82rem;padding:8px">موسسه فعالی وجود ندارد</p>'; return; }
wrap.innerHTML = '';
list.forEach(function(p) {
var el = document.createElement('div');
el.setAttribute('draggable', 'true');
el.dataset.id = p.id;
el.style.cssText = 'cursor:grab';
el.innerHTML = _partnerAdminRowHtml(p, false);
function reorderFromDom() {
var newOrder = Array.from(wrap.querySelectorAll('[data-id]')).map(function(d){ return d.dataset.id; });
waitForFb('_fbReorderPartners')(newOrder).then(function(){ loadAdminPartners(); });
}
el.addEventListener('dragstart', function(e) { _partnerDragSrc = el; e.dataTransfer.effectAllowed = 'move'; el.style.opacity = '0.4'; });
el.addEventListener('dragend', function() { el.style.opacity = '1'; });
el.addEventListener('dragover', function(e) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; });
el.addEventListener('drop', function(e) {
e.preventDefault();
if (_partnerDragSrc && _partnerDragSrc !== el) {
var allItems = Array.from(wrap.querySelectorAll('[data-id]'));
var fromIdx = allItems.indexOf(_partnerDragSrc);
var toIdx = allItems.indexOf(el);
if (fromIdx !== -1 && toIdx !== -1) {
wrap.insertBefore(_partnerDragSrc, toIdx > fromIdx ? el.nextSibling : el);
reorderFromDom();
}
}
});
el.addEventListener('touchstart', function(){ _partnerDragSrc = el; el.style.opacity='0.5'; }, {passive:true});
el.addEventListener('touchend', function(e) {
el.style.opacity = '1';
var touch = e.changedTouches[0];
var target = document.elementFromPoint(touch.clientX, touch.clientY);
var dropEl = target && target.closest('[data-id]');
if (dropEl && dropEl !== _partnerDragSrc) {
var allItems = Array.from(wrap.querySelectorAll('[data-id]'));
var fromIdx = allItems.indexOf(_partnerDragSrc);
var toIdx = allItems.indexOf(dropEl);
if (fromIdx !== -1 && toIdx !== -1) {
wrap.insertBefore(_partnerDragSrc, toIdx > fromIdx ? dropEl.nextSibling : dropEl);
reorderFromDom();
}
}
});
wrap.appendChild(el);
});
}
function onPartnerLogoSelected(input) {
var file = input.files && input.files[0];
if (!file) return;
_partnerUploadedFile = file;
var reader = new FileReader();
reader.onload = function(e) {
var img = document.getElementById('partner-logo-preview');
img.src = e.target.result; img.style.display = 'block';
document.getElementById('partner-logo-placeholder').style.display = 'none';
};
reader.readAsDataURL(file);
}
function editAdminPartner(id) {
var p = _adminPartners.find(function(x){ return x.id === id; });
if (!p) return;
document.getElementById('partner-edit-id').value = p.id;
document.getElementById('partner-name').value = p.name || '';
document.getElementById('partner-founded').value = p.foundedYear || '';
document.getElementById('partner-manager').value = p.managerName || '';
document.getElementById('partner-bio').value = p.bio || '';
document.getElementById('partner-phone').value = p.phone || '';
document.getElementById('partner-website').value = p.website || '';
document.getElementById('partner-duration').value = p.displaySeconds || 8;
_partnerUploadedUrl = p.logoUrl || '';
_partnerUploadedFile = null;
var img = document.getElementById('partner-logo-preview');
if (p.logoUrl) { img.src = p.logoUrl; img.style.display = 'block'; document.getElementById('partner-logo-placeholder').style.display = 'none'; }
else { img.style.display = 'none'; document.getElementById('partner-logo-placeholder').style.display = 'block'; }
document.getElementById('partner-form-title').textContent = '✏️ ویرایش موسسه';
document.getElementById('partner-save-btn').textContent = '💾 ذخیره تغییرات';
document.getElementById('partner-cancel-btn').style.display = 'inline-block';
document.getElementById('partners-admin-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function resetPartnerForm() {
document.getElementById('partner-edit-id').value = '';
document.getElementById('partner-name').value = '';
document.getElementById('partner-founded').value = '';
document.getElementById('partner-manager').value = '';
document.getElementById('partner-bio').value = '';
document.getElementById('partner-phone').value = '';
document.getElementById('partner-website').value = '';
document.getElementById('partner-duration').value = 8;
document.getElementById('partner-logo-input').value = '';
document.getElementById('partner-logo-preview').style.display = 'none';
document.getElementById('partner-logo-placeholder').style.display = 'block';
_partnerUploadedUrl = '';
_partnerUploadedFile = null;
document.getElementById('partner-form-title').textContent = '➕ افزودن موسسه جدید';
document.getElementById('partner-save-btn').textContent = '➕ افزودن موسسه';
document.getElementById('partner-cancel-btn').style.display = 'none';
document.getElementById('partner-msg').innerHTML = '';
}
function adminSavePartner() {
var id = document.getElementById('partner-edit-id').value.trim();
var name = document.getElementById('partner-name').value.trim();
var founded = document.getElementById('partner-founded').value.trim();
var manager = document.getElementById('partner-manager').value.trim();
var bio = document.getElementById('partner-bio').value.trim();
var phone = document.getElementById('partner-phone').value.trim();
var website = document.getElementById('partner-website').value.trim();
var duration = parseInt(document.getElementById('partner-duration').value, 10) || 8;
var msg = document.getElementById('partner-msg');
if (!name) { msg.innerHTML = '<div class="alert alert-error">⚠️ نام موسسه الزامی است</div>'; return; }
msg.innerHTML = '<p style="font-size:0.82rem;color:var(--gray)">⏳ در حال ذخیره...</p>';
function saveWithUrl(logoUrl) {
var data = { name: name, foundedYear: founded, managerName: manager, bio: bio, phone: phone, website: website, logoUrl: logoUrl, displaySeconds: duration, status: 'approved' };
if (id) data.id = id;
waitForFb('_fbSavePartner')(data).then(function() {
msg.innerHTML = '<div class="alert alert-success">✅ موسسه ذخیره شد</div>';
resetPartnerForm();
loadAdminPartners();
}).catch(function(e) {
msg.innerHTML = '<div class="alert alert-error">❌ خطا: ' + esc(e.message) + '</div>';
});
}
if (_partnerUploadedFile) {
msg.innerHTML = '<p style="font-size:0.82rem;color:var(--gray)">⏳ در حال آپلود لوگو...</p>';
waitForFb('_sbUploadPartnerLogo')(_partnerUploadedFile).then(function(url) { saveWithUrl(url); })
.catch(function(e) { msg.innerHTML = '<div class="alert alert-error">❌ خطا در آپلود لوگو: ' + esc(e.message) + '</div>'; });
} else {
saveWithUrl(_partnerUploadedUrl);
}
}
function adminDeletePartner(id) {
if (!confirm('حذف این موسسه؟')) return;
waitForFb('_fbDeletePartner')(id).then(function() { loadAdminPartners(); })
.catch(function(e){ alert('خطا: ' + e.message); });
}
function adminApprovePartner(id) {
var p = _adminPartners.find(function(x){ return x.id === id; });
if (!p) return;
waitForFb('_fbSavePartner')({ id: id, name: p.name, foundedYear: p.foundedYear, managerName: p.managerName, bio: p.bio, phone: p.phone, website: p.website, logoUrl: p.logoUrl, displaySeconds: p.displaySeconds, status: 'approved', order: Date.now() }).then(function() {
loadAdminPartners();
if (typeof renderPartnersSection === 'function') renderPartnersSection();
}).catch(function(e){ alert('خطا: ' + e.message); });
}
if (window._fbReady) loadAdminPartners(); else window.addEventListener('firebase-ready', loadAdminPartners);
var SHOP_ORDER_STATUS_LABELS = {
pending:   { text: '⏳ در انتظار بررسی', color: '#f59e0b' },
confirmed: { text: '✅ تایید شده',        color: '#22c55e' },
done:      { text: '📦 تکمیل شده',        color: '#0ea5e9' },
cancelled: { text: '❌ لغو شده',          color: '#ef4444' }
};
function loadAdminOrders() {
var wrap = document.getElementById('admin-orders-wrap');
if (!wrap) return;
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetOrders')().then(function(list) {
renderAdminOrders(list || []);
}).catch(function(){ wrap.innerHTML = '<p style="color:var(--gray);text-align:center;font-size:0.85rem;padding:10px">خطا در بارگذاری سفارش‌ها</p>'; });
}
function renderAdminOrders(list) {
var wrap = document.getElementById('admin-orders-wrap');
if (!list.length) {
wrap.innerHTML = '<p style="color:var(--gray);text-align:center;font-size:0.85rem;padding:10px">هنوز سفارشی ثبت نشده</p>';
return;
}
wrap.innerHTML = list.map(function(o) {
var st = SHOP_ORDER_STATUS_LABELS[o.status] || SHOP_ORDER_STATUS_LABELS.pending;
var itemsHtml = (o.items || []).map(function(it) {
return '<div style="display:flex;justify-content:space-between;font-size:0.78rem;padding:3px 0">' +
'<span>' + esc(it.name) + ' × ' + toFarsiNum(it.qty) + '</span>' +
'<span style="color:var(--gray)">' + formatPrice(it.price * it.qty) + '</span>' +
'</div>';
}).join('');
var d = o.createdAt ? new Date(o.createdAt).toLocaleDateString('fa-IR') : '';
return '<div style="border:1.5px solid var(--pink-light);border-radius:11px;padding:12px;margin-bottom:10px;background:#fff8fc">' +
'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px">' +
'<strong style="font-size:0.86rem;color:var(--text)">👤 ' + esc(o.customerName) + '</strong>' +
'<span style="font-size:0.72rem;color:var(--gray)">' + d + '</span>' +
'</div>' +
'<div style="font-size:0.78rem;color:var(--gray);margin-bottom:8px;direction:ltr;text-align:right">📞 ' + esc(o.customerPhone) + '</div>' +
'<div style="border-top:1px dashed var(--pink-light);border-bottom:1px dashed var(--pink-light);padding:6px 0;margin-bottom:8px">' + itemsHtml + '</div>' +
(o.notes ? '<div style="font-size:0.78rem;color:#555;margin-bottom:8px">📝 ' + esc(o.notes) + '</div>' : '') +
'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:9px">' +
'<span style="font-weight:800;font-size:0.88rem;color:#15803d">جمع: ' + formatPrice(o.totalPrice) + ' تومان</span>' +
'<span style="font-size:0.74rem;font-weight:700;color:' + st.color + '">' + st.text + '</span>' +
'</div>' +
'<div style="display:flex;gap:6px;flex-wrap:wrap">' +
'<select onchange="adminUpdateOrderStatus(\'' + o.id + '\',this.value)" style="flex:1;min-width:120px;padding:7px;border:2px solid var(--pink-light);border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem">' +
Object.keys(SHOP_ORDER_STATUS_LABELS).map(function(k){
return '<option value="' + k + '"' + (o.status===k?' selected':'') + '>' + SHOP_ORDER_STATUS_LABELS[k].text + '</option>';
}).join('') +
'</select>' +
'<button onclick="adminDeleteOrder(\'' + o.id + '\')" style="padding:7px 12px;background:#ef4444;color:#fff;border:none;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">🗑️</button>' +
'</div>' +
'</div>';
}).join('');
}
function adminUpdateOrderStatus(id, status) {
waitForFb('_fbUpdateOrderStatus')(id, status).then(function(){ loadAdminOrders(); })
.catch(function(e){ alert('خطا: ' + e.message); });
}
function adminDeleteOrder(id) {
if (!confirm('حذف این سفارش؟')) return;
waitForFb('_fbDeleteOrder')(id).then(function(){ loadAdminOrders(); })
.catch(function(e){ alert('خطا: ' + e.message); });
}
function renderTodaySchedule(data) {
var wrap = document.getElementById('today-slots-wrap');
var label = document.getElementById('today-date-label');
if (!wrap) return;
var today = getTodayJalali();
var todayKey = today[0] + '-' + pad(today[1]) + '-' + pad(today[2]);
if (label) label.textContent = toFarsiNum(today[0]) + '/' + toFarsiNum(pad(today[1])) + '/' + toFarsiNum(pad(today[2]));
var todayRes = Object.values(data || {}).filter(function(r) {
return r.date === todayKey;
});
if (!todayRes.length) {
wrap.innerHTML = '<span style="color:#aaa;font-size:0.85rem">امروز هیچ رزروی ثبت نشده است</span>';
return;
}
todayRes.sort(function(a, b) { return (a.time||'').localeCompare(b.time||''); });
wrap.innerHTML = todayRes.map(function(r) {
var isConf = r.status === 'confirmed';
var bg = isConf ? '#dcfce7' : '#fef9c3';
var border = isConf ? '#16a34a' : '#ca8a04';
var color = isConf ? '#15803d' : '#92400e';
var icon = isConf ? '✅' : '⏳';
return '<div style="display:inline-flex;flex-direction:column;align-items:center;background:' + bg + ';border:2px solid ' + border + ';border-radius:10px;padding:7px 12px;min-width:80px;text-align:center">' +
'<span style="font-size:1rem;font-weight:700;color:' + color + '">' + (r.time||'-') + '</span>' +
'<span style="font-size:0.7rem;color:' + color + ';margin-top:2px">' + (r.childName||'-') + '</span>' +
'<span style="font-size:0.68rem;margin-top:3px">' + icon + ' ' + (isConf ? 'تأیید شده' : 'در انتظار') + '</span>' +
'</div>';
}).join('');
}
var _qlSelectedSlot = null;
function qlGetDateKey() {
var sel = document.getElementById('ql-date-sel');
var offset = (sel && sel.value === 'tomorrow') ? 1 : 0;
return getJalaliDateKey(offset);
}
function qlUpdateSlots() {
_qlSelectedSlot = null;
var btn = document.getElementById('ql-confirm-btn');
if (btn) btn.disabled = true;
qlRenderSlots();
}
function qlRenderSlots() {
var wrap = document.getElementById('ql-slots-wrap');
if (!wrap) return;
var dk = qlGetDateKey();
var allSlots = ['10:00','10:30','11:00','11:30','12:00','12:30','13:00','17:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30','21:00'];
var occupied = getOccupied(dk);
wrap.innerHTML = '';
allSlots.forEach(function(slot) {
var btn = document.createElement('button');
var isOcc = !!occupied[slot] || ALWAYS_LOCKED_SLOTS.indexOf(slot) !== -1;
var isSelected = _qlSelectedSlot === slot;
btn.style.cssText = [
'padding:7px 11px',
'border-radius:9px',
'font-family:Tahoma,Arial,sans-serif',
'font-size:0.82rem',
'font-weight:700',
'cursor:' + (isOcc ? 'not-allowed' : 'pointer'),
'border:2px solid ' + (isOcc ? (occupied[slot]==='confirmed'?'#16a34a':'#ca8a04') : (isSelected ? 'var(--pink)' : '#ddd')),
'background:' + (isOcc ? (occupied[slot]==='confirmed'?'#dcfce7':'#fef9c3') : (isSelected ? 'var(--pink)' : '#fff')),
'color:' + (isOcc ? (occupied[slot]==='confirmed'?'#15803d':'#92400e') : (isSelected ? '#fff' : '#333')),
'transition:all 0.15s',
'opacity:' + (isOcc ? '0.7' : '1')
].join(';');
btn.textContent = slot + (isOcc ? (ALWAYS_LOCKED_SLOTS.indexOf(slot)!==-1 ? ' 🔒' : (occupied[slot]==='confirmed'?'✅':'⏳')) : '');
if (!isOcc) {
(function(s){ btn.onclick = function() { qlSelectSlot(s); }; })(slot);
}
wrap.appendChild(btn);
});
}
function qlSelectSlot(slot) {
_qlSelectedSlot = slot;
var confirmBtn = document.getElementById('ql-confirm-btn');
if (confirmBtn) confirmBtn.disabled = false;
var actionSel = document.getElementById('ql-action-sel');
var nameWrap = document.getElementById('ql-name-wrap');
if (nameWrap) nameWrap.style.display = (actionSel && actionSel.value === 'reserve') ? 'block' : 'none';
qlRenderSlots();
}
document.addEventListener('change', function(e) {
if (e.target && e.target.id === 'ql-action-sel') {
var nameWrap = document.getElementById('ql-name-wrap');
if (nameWrap && _qlSelectedSlot) {
nameWrap.style.display = e.target.value === 'reserve' ? 'block' : 'none';
}
}
});
function qlConfirm() {
if (!_qlSelectedSlot) return;
var dk = qlGetDateKey();
var action = document.getElementById('ql-action-sel').value;
var name = (document.getElementById('ql-name-input').value || '').trim() || (action === 'lock' ? '🔒 قفل‌شده' : 'رزرو داخلی');
var msgEl = document.getElementById('ql-msg');
var confirmBtn = document.getElementById('ql-confirm-btn');
confirmBtn.disabled = true;
confirmBtn.textContent = '⏳ در حال ذخیره...';
msgEl.innerHTML = '';
var data = {
childName:   name,
birthYear:   '', birthMonth: '', birthDay: '',
gender:      '',
phone1:      '', phone2: '',
snap:        '', notes: action === 'lock' ? 'قفل‌شده توسط مدیر' : 'رزرو داخلی',
socialMedia: '',
date:        dk,
time:        _qlSelectedSlot,
photoCount:  1,
vip:         false,
discountCode: '', discountApplied: false,
hasPaid:     action === 'reserve',
receiptText: '',
status:      'confirmed',
createdAt:   new Date().toISOString()
};
waitForFb('_fbSaveRes')(data).then(function(key) {
reservationsData[key] = data;
_qlSelectedSlot = null;
var nameInput = document.getElementById('ql-name-input');
if (nameInput) nameInput.value = '';
var nameWrap = document.getElementById('ql-name-wrap');
if (nameWrap) nameWrap.style.display = 'none';
confirmBtn.textContent = '✅ تأیید و اعمال';
confirmBtn.disabled = true;
msgEl.innerHTML = '<span style="color:#16a34a;font-weight:700">✅ با موفقیت ' + (action==='lock'?'قفل شد':'رزرو شد') + '!</span>';
qlRenderSlots();
renderTodaySchedule(reservationsData);
setTimeout(function(){ msgEl.innerHTML = ''; }, 3000);
}).catch(function(e) {
confirmBtn.textContent = '✅ تأیید و اعمال';
confirmBtn.disabled = false;
msgEl.innerHTML = '<span style="color:#ef4444;font-weight:700">❌ خطا: ' + e.message + '</span>';
});
}
function initQuickLock() {
qlRenderSlots();
}
var _schedCurrentTab = 'today';
var _schedPublicData = {};
function getJalaliDateKey(offsetDays) {
var n = new Date();
n.setDate(n.getDate() + (offsetDays || 0));
var j = toJalali(n.getFullYear(), n.getMonth()+1, n.getDate());
return j[0] + '-' + pad(j[1]) + '-' + pad(j[2]);
}
function getJalaliLabel(offsetDays) {
var n = new Date();
n.setDate(n.getDate() + (offsetDays || 0));
var j = toJalali(n.getFullYear(), n.getMonth()+1, n.getDate());
return j[0] + '/' + pad(j[1]) + '/' + pad(j[2]);
}
function switchSchedTab(tab) {
_schedCurrentTab = tab;
var tabToday = document.getElementById('sched-tab-today');
var tabTmrw  = document.getElementById('sched-tab-tomorrow');
var tabMonth = document.getElementById('sched-tab-month');
var dayView  = document.getElementById('sched-day-view');
var monthView= document.getElementById('sched-month-view');
if (tabToday && tabTmrw && tabMonth) {
tabToday.classList.toggle('active', tab === 'today');
tabTmrw.classList.toggle('active', tab === 'tomorrow');
tabMonth.classList.toggle('active', tab === 'month');
}
if (tab === 'month') {
if (dayView)   dayView.style.display   = 'none';
if (monthView) monthView.style.display = 'block';
renderMonthSchedule(_schedPublicData);
} else {
if (dayView)   dayView.style.display   = 'block';
if (monthView) monthView.style.display = 'none';
renderPublicSchedule(_schedPublicData);
}
}
/* ===== ساعات طلایی رزرو ===== */
function ghToDate(dateKey) {
var p = dateKey.split('-').map(function(x){ return parseInt(x, 10); });
var g = jalaliToGregorian(p[0], p[1], p[2]);
return new Date(g[0], g[1] - 1, g[2]);
}
function ghDaysBetween(dateKeyA, dateKeyB) {
return Math.round((ghToDate(dateKeyB) - ghToDate(dateKeyA)) / 86400000);
}
function ghHashStr(s) {
var h = 0;
for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
return Math.abs(h);
}
function ghHexToRgba(hex, alpha) {
hex = (hex || '#ff3399').replace('#', '');
if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
var r = parseInt(hex.substr(0,2),16) || 244;
var g = parseInt(hex.substr(2,2),16) || 114;
var b = parseInt(hex.substr(4,2),16) || 182;
return 'rgba('+r+','+g+','+b+','+alpha+')';
}
function ghRuleMatchesDate(rule, dateKey) {
if (rule.active === false) return false;
if (!rule.repeat || rule.repeat === 'once') return dateKey === rule.startDate;
var diff = ghDaysBetween(rule.startDate, dateKey);
if (diff < 0) return false;
var durDays = rule.duration === 'year' ? 365 : rule.duration === 'month' ? 30 : 7;
if (diff >= durDays) return false;
if (rule.repeat === 'daily') return true;
if (rule.repeat === 'everyOtherDay') return diff % 2 === 0;
if (rule.repeat === 'random') return ghRandomDayOn(rule, diff);
return false;
}
/* تصمیم‌گیری رندمِ بدون تکرار متوالی: هیچ‌وقت دو روز پشت سر هم "روشن" نمی‌شن —
اگر روز قبل روشن بوده، این روز اجباراً خاموشه؛ در غیر این صورت طبق درصد رندمِ ثبت‌شده تصمیم می‌گیره. */
function ghRandomDayOn(rule, diff) {
var prevOn = false;
for (var i = 0; i <= diff; i++) {
var onThisDay;
if (prevOn) {
onThisDay = false;
} else {
var h = ghHashStr(rule.id + '|r|' + i);
onThisDay = (h % 100) < (rule.randomPct || 50);
}
prevOn = onThisDay;
}
return prevOn;
}
function findGoldenHourForSlot(dateKey, time) {
var list = (window.siteSettings && window.siteSettings.goldenHours) || [];
for (var i = 0; i < list.length; i++) {
var r = list[i];
if (r.times && r.times.indexOf(time) !== -1 && ghRuleMatchesDate(r, dateKey)) return r;
}
return null;
}
function renderMonthSchedule(data) {
_schedPublicData = data || {};
var grid  = document.getElementById('sched-month-grid');
var title = document.getElementById('sched-date-title');
if (!grid) return;
var today = getTodayJalali();
var jy = today[0], jm = today[1], jd = today[2];
if (title) title.textContent = PERSIAN_MONTHS[jm - 1] + ' ' + toFarsiNum(jy);
var daysInM  = jalaliDaysInMonth(jy, jm);
var firstDow = getDayOfWeek(jy, jm, 1);
var dayCounts = {};
Object.values(_schedPublicData || {}).forEach(function(r) {
if (!r.date) return;
var parts = r.date.split('-');
if (parts.length !== 3) return;
var ry = parseInt(parts[0]), rm = parseInt(parts[1]);
if (ry === jy && rm === jm) {
var rd = parseInt(parts[2]);
dayCounts[rd] = (dayCounts[rd] || 0) + 1;
}
});
var TOTAL_SLOTS = 16;
var html = '';
var weekDayLabels = ['ش','ی','د','س','چ','پ','ج'];
weekDayLabels.forEach(function(w) {
html += '<div style="text-align:center;font-size:0.7rem;font-weight:700;color:var(--gray)">' + w + '</div>';
});
for (var i = 0; i < firstDow; i++) {
html += '<div></div>';
}
var monthOverrides = (window.siteSettings && window.siteSettings.holidayOverrides) || {};
for (var d = 1; d <= daysInM; d++) {
var isPast = (d < jd);
var isToday = (d === jd);
var count = dayCounts[d] || 0;
var dKey = jy + '-' + (jm < 10 ? '0' : '') + jm + '-' + (d < 10 ? '0' : '') + d;
var dow = getDayOfWeek(jy, jm, d);
var isFriday = (dow === 6);
var ov = monthOverrides[dKey];
var isClosed = (ov && ov.type === 'closed');
var isOpenOverride = (ov && ov.type === 'open');
var isHoliday = (isFriday && !isOpenOverride) || isClosed;
var bg, border, color, label = '';
if (isPast) {
bg = '#f9fafb'; border = '#e5e7eb'; color = '#c0c0c0';
} else if (isHoliday) {
bg = '#fee2e2'; border = '#fca5a5'; color = '#dc2626'; label = 'تعطیل';
} else if (count >= TOTAL_SLOTS) {
bg = '#dcfce7'; border = '#16a34a'; color = '#15803d';
} else if (count > 0) {
bg = '#fef9c3'; border = '#ca8a04'; color = '#92400e';
} else {
bg = '#f0f8ff'; border = 'var(--blue)'; color = 'var(--blue)';
}
var ring = isToday ? ';box-shadow:0 0 0 2px var(--pink) inset' : '';
html += '<div style="background:' + bg + ';border:2px solid ' + border + ';border-radius:9px;padding:6px 2px;text-align:center;font-size:0.78rem' + ring + '">' +
'<div style="font-weight:800;color:' + color + ';font-size:0.85rem">' + toFarsiNum(d) + '</div>' +
(isHoliday && !isPast ? '<div style="color:' + color + ';font-size:0.58rem;margin-top:1px">' + label + '</div>' :
count > 0 && !isPast ? '<div style="color:' + color + ';font-size:0.62rem;margin-top:1px">' + toFarsiNum(count) + ' نوبت</div>' : '') +
'</div>';
}
grid.innerHTML = html;
}
function renderPublicSchedule(data) {
_schedPublicData = data || {};
var hasData = data && Object.keys(data).length > 0;
if (!hasData) {
var morning = document.getElementById('sched-morning');
var evening = document.getElementById('sched-evening');
var loading = document.getElementById('sched-loading');
if (loading) loading.style.display = 'none';
function buildEmptySlots(container, slots) {
if (!container) return;
container.innerHTML = '';
slots.forEach(function(sl) {
var div = document.createElement('div');
div.className = 'sched-slot welcome-btn status-empty clickable';
div.innerHTML = '<div style="font-weight:800;font-size:0.85rem">'+sl+'</div><div style="font-size:0.7rem;margin-top:2px">🟢 خالی</div>';
div.title = 'کلیک برای رزرو این ساعت';
div.style.cursor = 'pointer';
div.onclick = function() { startReservation(); };
container.appendChild(div);
});
}
buildEmptySlots(morning, ['10:00','10:30','11:00','11:30','12:00','12:30','13:00']);
buildEmptySlots(evening, ['17:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30','21:00']);
return;
}
var loading = document.getElementById('sched-loading');
var morning  = document.getElementById('sched-morning');
var evening  = document.getElementById('sched-evening');
var title    = document.getElementById('sched-date-title');
if (!morning || !evening) return;
var offset = _schedCurrentTab === 'tomorrow' ? 1 : 0;
var dk     = getJalaliDateKey(offset);
var lbl    = getJalaliLabel(offset);
if (title) title.textContent = (_schedCurrentTab === 'today' ? 'امروز ' : 'فردا ') + lbl;
if (loading) loading.style.display = 'none';
var overridesForSched = (window.siteSettings && window.siteSettings.holidayOverrides) || {};
var dkOverride = overridesForSched[dk];
var dkParts = dk.split('-');
var dkDow = getDayOfWeek(parseInt(dkParts[0]), parseInt(dkParts[1]), parseInt(dkParts[2]));
var isDkFriday = (dkDow === 6);
var isDkClosed = (dkOverride && dkOverride.type === 'closed');
var isDkOpen   = (dkOverride && dkOverride.type === 'open');
if ((isDkFriday && !isDkOpen) || isDkClosed) {
var morning2 = document.getElementById('sched-morning');
var evening2 = document.getElementById('sched-evening');
var closedMsg = '<div style="grid-column:1/-1;text-align:center;padding:18px 10px;color:#dc2626;font-weight:800;font-size:0.9rem">🔴 این روز آتلیه تعطیل است' + (isDkClosed && dkOverride.note ? '<br><span style="font-size:0.78rem;font-weight:500;color:#64748b">' + dkOverride.note + '</span>' : '') + '</div>';
if (morning2) morning2.innerHTML = closedMsg;
if (evening2) evening2.innerHTML = '';
return;
}
var morningSlots = ['10:00','10:30','11:00','11:30','12:00','12:30','13:00'];
var eveningSlots = ['17:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30','21:00'];
if (isDkOpen && dkOverride.slots && dkOverride.slots.length) {
morningSlots = morningSlots.filter(function(s){ return dkOverride.slots.indexOf(s) !== -1; });
eveningSlots = eveningSlots.filter(function(s){ return dkOverride.slots.indexOf(s) !== -1; });
}
var occupied = {};
var lockedSlots = {};
Object.values(_schedPublicData).forEach(function(r) {
if (r.date === dk && r.time) {
var isLocked = (r.notes === 'قفل‌شده توسط مدیر') ||
(r.childName && r.childName.indexOf('🔒') !== -1);
var sm  = timeToMins(r.time);
var dur = (r.photoCount || 1) * (PHOTO_DURATION || 15);
for (var m = sm; m < sm + dur; m += 30) {
var t = minsToTime(m);
if (isLocked) {
lockedSlots[t] = true;
}
occupied[t] = r.status === 'confirmed' ? 'confirmed' : 'pending';
}
}
});
var isToday = (_schedCurrentTab === 'today');
var nowMinsForSched = (function() {
var n = new Date();
return n.getHours() * 60 + n.getMinutes();
})();
function isSchedSlotPast(sl, allSlots) {
if (!isToday) return false;
var idx = allSlots.indexOf(sl);
var nextMins;
if (idx >= 0 && idx < allSlots.length - 1) {
nextMins = timeToMins(allSlots[idx + 1]);
} else {
nextMins = timeToMins(sl) + 30;
}
return nowMinsForSched >= nextMins;
}
var allSchedSlots = morningSlots.concat(eveningSlots);
var firstAvailSched = null;
for (var _fi = 0; _fi < allSchedSlots.length; _fi++) {
var _fs = allSchedSlots[_fi];
var _isM = morningSlots.indexOf(_fs) !== -1;
if (!occupied[_fs] && !lockedSlots[_fs] && !isSchedSlotPast(_fs, _isM ? morningSlots : eveningSlots)) {
firstAvailSched = _fs;
break;
}
}
function buildSlots(container, slots) {
container.innerHTML = '';
slots.forEach(function(sl) {
var status = occupied[sl];
var isLocked = lockedSlots[sl];
var isPast = isSchedSlotPast(sl, slots);
var isFirstAvail = (sl === firstAvailSched);
var statusClass, label;
if (isPast && !status && !isLocked) {
statusClass = 'status-past'; label = '⛔ گذشته';
} else if (isLocked) {
statusClass = 'status-locked'; label = '🔒 قفل';
} else if (status === 'confirmed') {
statusClass = 'status-confirmed'; label = '✅ رزرو';
} else if (status === 'pending') {
statusClass = 'status-pending'; label = '⏳ انتظار';
} else {
statusClass = 'status-empty'; label = '🟢 خالی';
}
var goldenRule = (!status && !isPast && !isLocked) ? findGoldenHourForSlot(dk, sl) : null;
if (goldenRule) { label = goldenRule.label || '✨ ساعت طلایی'; }
var div = document.createElement('div');
div.className = 'sched-slot welcome-btn ' + statusClass;
var extraStyle = '';
if (goldenRule) {
var ghc = goldenRule.color || '#ff3399';
extraStyle += ';background:' + ghHexToRgba(ghc, 0.16) + ';border-color:' + ghc + ';color:' + ghc + ';font-weight:900';
}
if (isFirstAvail) {
var sfxType  = (siteSettings && siteSettings.schedFxType)  || 'pulse';
var sfxSpeed = parseFloat((siteSettings && siteSettings.schedFxSpeed) || 1.4);
var sfxColor = (siteSettings && siteSettings.schedFxColor) || '#38bdf8';
if (sfxType !== 'none') {
var r = parseInt(sfxColor.slice(1,3)||'38',16);
var g = parseInt(sfxColor.slice(3,5)||'bd',16);
var b = parseInt(sfxColor.slice(5,7)||'f8',16);
var animName, animKeyframes;
if (sfxType === 'glow') {
animName = 'schedSlotGlow_'+r+'_'+g+'_'+b;
animKeyframes = '@keyframes '+animName+'{0%{box-shadow:0 0 4px 1px rgba('+r+','+g+','+b+',0.5);}50%{box-shadow:0 0 12px 4px rgba('+r+','+g+','+b+',0.25);}100%{box-shadow:0 0 4px 1px rgba('+r+','+g+','+b+',0.5);}}';
} else if (sfxType === 'bounce') {
animName = 'schedSlotBounce';
animKeyframes = '@keyframes schedSlotBounce{0%,100%{transform:translateY(0);}50%{transform:translateY(-4px);}}';
} else if (sfxType === 'rainbow') {
animName = 'schedSlotRainbow';
animKeyframes = '@keyframes schedSlotRainbow{' +
'0%{transform:scale(1);box-shadow:0 0 0 0 rgba(244,114,182,0.55);border-color:#f472b6;}' +
'12.5%{transform:scale(1.06);box-shadow:0 0 0 6px rgba(244,114,182,0.18);border-color:#f472b6;}' +
'25%{transform:scale(1);box-shadow:0 0 0 0 rgba(56,189,248,0.55);border-color:#38bdf8;}' +
'37.5%{transform:scale(1.06);box-shadow:0 0 0 6px rgba(56,189,248,0.18);border-color:#38bdf8;}' +
'50%{transform:scale(1);box-shadow:0 0 0 0 rgba(245,158,11,0.55);border-color:#f59e0b;}' +
'62.5%{transform:scale(1.06);box-shadow:0 0 0 6px rgba(245,158,11,0.18);border-color:#f59e0b;}' +
'75%{transform:scale(1);box-shadow:0 0 0 0 rgba(34,197,94,0.55);border-color:#22c55e;}' +
'87.5%{transform:scale(1.06);box-shadow:0 0 0 6px rgba(34,197,94,0.18);border-color:#22c55e;}' +
'100%{transform:scale(1);box-shadow:0 0 0 0 rgba(244,114,182,0.55);border-color:#f472b6;}' +
'}';
} else {
animName = 'schedSlotPulse_'+r+'_'+g+'_'+b;
animKeyframes = '@keyframes '+animName+'{0%{transform:scale(1);box-shadow:0 0 0 0 rgba('+r+','+g+','+b+',0.55);}50%{transform:scale(1.06);box-shadow:0 0 0 6px rgba('+r+','+g+','+b+',0.18);}100%{transform:scale(1);box-shadow:0 0 0 0 rgba('+r+','+g+','+b+',0.55);}}';
}
var styleId = 'sched-fx-style';
var styleEl = document.getElementById(styleId);
if (!styleEl) { styleEl = document.createElement('style'); styleEl.id = styleId; document.head.appendChild(styleEl); }
styleEl.textContent = animKeyframes;
extraStyle += ';animation:'+animName+' '+sfxSpeed+'s ease-in-out infinite;position:relative;z-index:1';
}
}
if (extraStyle) div.style.cssText += extraStyle.replace(/^;/, '');
div.innerHTML = '<div style="font-weight:800;font-size:0.85rem">'+sl+'</div>' +
'<div style="font-size:0.7rem;margin-top:2px">'+label+'</div>';
if (!status && !isPast && !isLocked) {
div.classList.add('clickable');
div.title = 'کلیک برای رزرو این ساعت';
div.style.cursor = 'pointer';
div.onclick = function() { startReservation(); };
} else {
div.style.cursor = 'default';
}
container.appendChild(div);
});
}
buildSlots(morning, morningSlots);
buildSlots(evening, eveningSlots);
}
function loadPublicSchedule() {
function doLoad() {
if (typeof window._fbLoadRes === 'function') {
window._fbLoadRes().then(function(d) {
_schedPublicData = d || {};
if (_schedCurrentTab === 'month') {
renderMonthSchedule(_schedPublicData);
} else {
renderPublicSchedule(_schedPublicData);
}
}).catch(function() {
var loading = document.getElementById('sched-loading');
if (loading) { loading.textContent = '⚠️ خطا در بارگذاری'; }
});
}
}
if (window._fbReady) doLoad();
else window.addEventListener('firebase-ready', doLoad);
}
(function() {
var origShowWP = null;
function tryHookWelcome() {
if (typeof showWelcomePage === 'function' && !origShowWP) {
origShowWP = showWelcomePage;
window.showWelcomePage = function() {
origShowWP();
loadPublicSchedule();
};
}
}
setTimeout(tryHookWelcome, 300);
if (window._fbReady) loadPublicSchedule();
else window.addEventListener('firebase-ready', loadPublicSchedule);
})();
window.addEventListener('load', function() {
showWelcomePage();
});
function _buildBdayData(birthYear, birthMonth, birthDay) {
var bdayLine = '', bdayICS = '';
var jy = parseInt(birthYear), jm = parseInt(birthMonth), jd = parseInt(birthDay);
if (jy && jm && jd && jy >= 1300 && jm >= 1 && jm <= 12 && jd >= 1 && jd <= 31) {
try {
var greg = jalaliToGregorian(jy, jm, jd);
var gy = greg[0], gm = greg[1], gd = greg[2];
var gyStr = String(gy);
var gmStr = gm < 10 ? '0' + gm : String(gm);
var gdStr = gd < 10 ? '0' + gd : String(gd);
bdayLine = '\r\nBDAY:' + gyStr + '-' + gmStr + '-' + gdStr;
bdayICS  = gyStr + gmStr + gdStr;
} catch(e) {}
}
return { bdayLine: bdayLine, bdayICS: bdayICS };
}
function phoneContactCell(phone, name, birthYear, birthMonth, birthDay, phone2, isSecond, customerCode, resDate) {
if (!phone || phone === '-') return '<span style="color:#ccc">—</span>';
var p = esc(phone);
return '<a href="tel:' + p + '" style="color:var(--blue);font-weight:700;font-size:0.68rem;text-decoration:none;direction:ltr;white-space:nowrap">' + p + '</a>';
}
function buildContactExtras(r, id) {
if (!r.phone1) return '';
var phone = r.phone1, phone2 = r.phone2 || '';
var displayName = (r.childNameEn || r.childNameFa || r.childName || 'Customer').trim();
var codePart = r.customerCode || '';
var datePart = r.date ? r.date.replace(/-/g, '.') : '';
var phone2Part = phone2 ? ' _ ' + phone2 : '';
var contactName = '#' + (codePart ? ' ' + codePart : '') + ' _ ' + displayName + ' _ ' + phone + phone2Part + (datePart ? ' _ ' + datePart : '');
var n = esc(contactName);
var bd = _buildBdayData(r.birthYear, r.birthMonth, r.birthDay);
var telLines = '\r\nTEL;TYPE=CELL,PREF:' + phone;
if (phone2) telLines += '\r\nTEL;TYPE=CELL:' + phone2;
var vcard = 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:' + contactName + telLines + bd.bdayLine + '\r\nEND:VCARD';
var vcardBlob = 'data:text/vcard;charset=utf-8,' + encodeURIComponent(vcard);
var html = '<a href="' + vcardBlob + '" download="' + n + '.vcf" title="ذخیره مخاطب" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;background:#dcfce7;color:#15803d;border-radius:5px;font-size:0.68rem;text-decoration:none;flex:none">👤</a>';
if (bd.bdayICS) {
var safeName = displayName.replace(/[\\/:*?"<>|]/g, '');
var icsContent = [
'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Atelier Fereshteagan//Birthday Reminder//FA',
'BEGIN:VEVENT','UID:bday-' + phone + '-' + bd.bdayICS + '@atelier-fereshteagan',
'DTSTART;VALUE=DATE:' + bd.bdayICS,'DTEND;VALUE=DATE:' + bd.bdayICS,'RRULE:FREQ=YEARLY',
'SUMMARY:🎂 تولد ' + displayName,
'DESCRIPTION:یادآوری سالانه تولد ' + displayName + ' - آتلیه فرشتگان',
'BEGIN:VALARM','TRIGGER:-PT0S','ACTION:DISPLAY',
'DESCRIPTION:🎂 امروز تولد ' + displayName + ' است!','END:VALARM','END:VEVENT','END:VCALENDAR'
].join('\r\n');
var icsBlob = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(icsContent);
html += '<a href="' + icsBlob + '" download="birthday-' + esc(safeName) + '.ics" title="یادآوری سالانه تولد" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;background:#fef3c7;color:#b45309;border-radius:5px;font-size:0.68rem;text-decoration:none;flex:none">🎂</a>';
}
return html;
}
var _adminAllRows = [];
function renderAdminTable(data) {
_adminAllRows = Object.entries(data || {});
/* اگر ادمین همین الان داخل کادر جستجو در حال تایپ/بررسی نتیجه‌ست، جدول رو
   دستکاری نکن (فقط داده‌ی زمینه به‌روز می‌مونه) تا وسط سرچ کردن، جدول
   رفرش نشه و از زیر دستش در نره؛ با ترک‌کردن کادر جستجو (blur) بلافاصله
   با آخرین داده به‌روز میشه */
var _searchEl = document.getElementById('admin-search');
var _activelySearching = _searchEl && document.activeElement === _searchEl && _searchEl.value.trim() !== '';
if (_activelySearching) {
renderDailyStats(data);
renderSmsReminders(data);
return;
}
filterAdminTable();
renderDailyStats(data);
renderSmsReminders(data);
}
function renderSmsReminders(data) {
var wrap = document.getElementById('sms-reminder-list');
if (!wrap) return;
var now = new Date();
var upcoming = [];
Object.entries(data || {}).forEach(function(entry) {
var key = entry[0], r = entry[1];
if (!r.date || !r.time) return;
var parts = r.date.split('-');
if (parts.length < 3) return;
var jy = parseInt(parts[0]), jm = parseInt(parts[1]), jd = parseInt(parts[2]);
var gDate = jalaliToGregorian(jy, jm, jd);
var timeParts = r.time.split(':');
if (timeParts.length < 2) return;
var resDate = new Date(gDate[0], gDate[1]-1, gDate[2], parseInt(timeParts[0]), parseInt(timeParts[1]), 0);
var diffHours = (resDate - now) / 3600000;
if (diffHours > 0 && diffHours <= 10) {
upcoming.push({ key: key, r: r, resDate: resDate, diffHours: diffHours });
}
});
upcoming.sort(function(a, b) { return a.resDate - b.resDate; });
if (upcoming.length === 0) {
wrap.innerHTML = '<div style="text-align:center;padding:12px;color:#aaa;font-size:0.85rem">✅ هیچ نوبتی در ۱۰ ساعت آینده وجود ندارد</div>';
return;
}
var html = '';
upcoming.forEach(function(item) {
var r = item.r;
var name  = r.childName  || r.name  || 'نامشخص';
var phone1 = r.phone1    || r.phone || '';
var phone2 = r.phone2    || '';
var time   = r.time      || '';
var date   = r.date      || '';
var diff   = Math.round(item.diffHours * 10) / 10;
var diffStr = diff < 1 ? Math.round(diff * 60) + ' دقیقه دیگر' : diff.toFixed(1) + ' ساعت دیگر';
var status  = r.status === 'confirmed' ? '✅ تأیید شده' : '⏳ در انتظار';
var smsTemplate = (window.siteSettings && window.siteSettings.smsReminderTemplate) ||
'آتلیه فرشتگان\nوقت عکاسی شما ساعت {ساعت} می‌باشد.\nخواهشمند است ۱۵ دقیقه قبل از ساعت رزرو در آتلیه حضور داشته باشید.\nدر صورت لغو کلمه «لغو» را ارسال فرمایید.';
var smsText = smsTemplate.replace(/{ساعت}/g, time).replace(/{نام}/g, name).replace(/{تاریخ}/g, date);
var smsEncoded = encodeURIComponent(smsText);
var phonesBtns = '';
if (phone1) {
phonesBtns += '<a href="sms:' + phone1 + '?body=' + smsEncoded + '" style="display:inline-flex;align-items:center;gap:4px;padding:6px 10px;background:rgba(56,189,248,0.15);color:#0369a1;border:1.5px solid rgba(56,189,248,0.35);border-radius:8px;font-size:0.78rem;font-weight:700;text-decoration:none;white-space:nowrap">📱 پیامک به ' + phone1 + '</a> ';
}
if (phone2) {
phonesBtns += '<a href="sms:' + phone2 + '?body=' + smsEncoded + '" style="display:inline-flex;align-items:center;gap:4px;padding:6px 10px;background:rgba(244,114,182,0.12);color:#be185d;border:1.5px solid rgba(244,114,182,0.35);border-radius:8px;font-size:0.78rem;font-weight:700;text-decoration:none;white-space:nowrap">📱 پیامک به ' + phone2 + '</a>';
}
html += '<div style="border:1.5px solid rgba(14,165,233,0.18);border-radius:12px;padding:12px 14px;margin-bottom:10px;background:rgba(240,248,255,0.7)">' +
'<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px">' +
'<div style="font-size:0.95rem;font-weight:800;color:var(--text)">👶 ' + name + '</div>' +
'<div style="font-size:0.75rem;font-weight:700;color:var(--blue);background:rgba(56,189,248,0.12);padding:3px 8px;border-radius:20px">⏱ ' + diffStr + '</div>' +
'</div>' +
'<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:0.8rem;color:var(--gray);margin-bottom:10px">' +
'<span>📅 ' + date + '</span>' +
'<span>🕐 ' + time + '</span>' +
'<span>' + status + '</span>' +
(phone1 ? '<span>📞 ' + phone1 + '</span>' : '') +
(phone2 ? '<span>📞 ' + phone2 + '</span>' : '') +
'</div>' +
'<div style="display:flex;gap:7px;flex-wrap:wrap">' + (phonesBtns || '<span style="font-size:0.78rem;color:#aaa">شماره تلفن ثبت نشده</span>') + '</div>' +
'</div>';
});
wrap.innerHTML = html;
}
var _dailyStatsView = 'upcoming';
function switchDailyStatsView(view) {
_dailyStatsView = view;
['upcoming','all','past'].forEach(function(v) {
var btn = document.getElementById('dsv-' + v);
if (!btn) return;
btn.style.background = (v === view) ? 'var(--blue)' : '#fff';
btn.style.color      = (v === view) ? '#fff'        : 'var(--blue)';
});
renderDailyStats(reservationsData);
}
function renderDailyStats(data) {
var wrap = document.getElementById('daily-stats-wrap');
if (!wrap) return;
var today = getTodayJalali();
var todayKey = today[0] + '-' + pad(today[1]) + '-' + pad(today[2]);
var byDate = {};
Object.values(data || {}).forEach(function(r) {
var dk = r.date || 'نامشخص';
if (!byDate[dk]) byDate[dk] = [];
byDate[dk].push(r);
});
var dates = Object.keys(byDate).sort();
if (_dailyStatsView === 'upcoming') {
dates = dates.filter(function(d) { return d >= todayKey; });
} else if (_dailyStatsView === 'past') {
dates = dates.filter(function(d) { return d < todayKey; }).reverse();
}
if (!dates.length) {
wrap.innerHTML = '<div style="text-align:center;padding:20px;color:#aaa;font-size:0.88rem">رزروی برای نمایش وجود ندارد</div>';
return;
}
var rows = dates.map(function(dk) {
var list = byDate[dk];
var conf    = list.filter(function(r){ return r.status === 'confirmed'; }).length;
var pending = list.filter(function(r){ return r.status !== 'confirmed'; }).length;
var paid    = list.filter(function(r){ return r.hasPaid; }).length;
var vip     = list.filter(function(r){ return r.vip; }).length;
var total   = list.length;
var tomorrowD = new Date(); tomorrowD.setDate(tomorrowD.getDate()+1);
var tj = toJalali(tomorrowD.getFullYear(), tomorrowD.getMonth()+1, tomorrowD.getDate());
var tomorrowKey = tj[0] + '-' + pad(tj[1]) + '-' + pad(tj[2]);
var rowStyle = '';
var dateLabel = dk.replace(/-/g, '/');
if (dk === todayKey) {
rowStyle = 'background:#fffbeb;font-weight:700';
dateLabel = '📍 امروز ' + dateLabel;
} else if (dk === tomorrowKey) {
rowStyle = 'background:#f0f8ff';
dateLabel = '🔜 فردا ' + dateLabel;
} else if (dk < todayKey) {
rowStyle = 'color:#aaa';
}
var times = list.map(function(r){ return r.time || ''; }).filter(Boolean).sort();
var timesStr = times.length ? times.join(' · ') : '—';
return '<tr style="' + rowStyle + '">' +
'<td style="font-weight:700;font-size:0.85rem;white-space:nowrap">' + dateLabel + '</td>' +
'<td style="text-align:center;font-weight:800;font-size:0.95rem;color:var(--blue)">' + toFarsiNum(total) + '</td>' +
'<td style="text-align:center"><span style="background:#dcfce7;color:#15803d;border-radius:6px;padding:2px 8px;font-size:0.78rem;font-weight:700">✅ ' + toFarsiNum(conf) + '</span></td>' +
'<td style="text-align:center"><span style="background:#fef9c3;color:#92400e;border-radius:6px;padding:2px 8px;font-size:0.78rem;font-weight:700">⏳ ' + toFarsiNum(pending) + '</span></td>' +
'<td style="text-align:center"><span style="background:#f0fdf4;color:#166534;border-radius:6px;padding:2px 8px;font-size:0.78rem;font-weight:700">💰 ' + toFarsiNum(paid) + '</span></td>' +
'<td style="text-align:center">' + (vip ? '<span style="background:#fef3c7;color:#b45309;border-radius:6px;padding:2px 8px;font-size:0.78rem;font-weight:700">⭐ ' + toFarsiNum(vip) + '</span>' : '—') + '</td>' +
'<td style="font-size:0.75rem;color:var(--gray);direction:ltr;text-align:left">' + timesStr + '</td>' +
'</tr>';
});
wrap.innerHTML =
'<table style="width:100%;border-collapse:collapse;font-family:Tahoma,Arial,sans-serif;font-size:0.82rem">' +
'<thead>' +
'<tr style="background:var(--pink);color:#fff">' +
'<th style="padding:8px 10px;text-align:right;min-width:130px">📅 تاریخ</th>' +
'<th style="padding:8px 6px;text-align:center;min-width:50px">کل</th>' +
'<th style="padding:8px 6px;text-align:center;min-width:70px">تأیید شده</th>' +
'<th style="padding:8px 6px;text-align:center;min-width:70px">در انتظار</th>' +
'<th style="padding:8px 6px;text-align:center;min-width:80px">بیعانه</th>' +
'<th style="padding:8px 6px;text-align:center;min-width:50px">VIP</th>' +
'<th style="padding:8px 10px;text-align:left;min-width:150px">ساعت‌ها</th>' +
'</tr>' +
'</thead>' +
'<tbody>' +
rows.join('') +
'</tbody>' +
'</table>';
}
function filterAdminTable() {
var search   = (document.getElementById('admin-search') || {}).value || '';
var status   = (document.getElementById('admin-filter-status') || {}).value || '';
var sortBy   = (document.getElementById('admin-sort-by') || {}).value || 'date-desc';
var tbody    = document.getElementById('res-tbody');
var countEl  = document.getElementById('admin-table-count');
var summaryEl= document.getElementById('admin-table-summary');
if (!tbody) return;
function _normDigits(str) {
return String(str == null ? '' : str)
.replace(/[۰-۹]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 1728); })
.replace(/[٠-٩]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 1632); });
}
var searchNorm = _normDigits(search).trim().toLowerCase();
var rows = _adminAllRows.filter(function(entry) {
var r = entry[1];
var matchSearch = !searchNorm ||
(r.childName||'').toLowerCase().includes(searchNorm) ||
(r.childNameFa||'').toLowerCase().includes(searchNorm) ||
(r.childNameEn||'').toLowerCase().includes(searchNorm) ||
_normDigits(r.phone1).includes(searchNorm) ||
_normDigits(r.phone2).includes(searchNorm) ||
_normDigits(r.customerCode).includes(searchNorm);
var matchStatus = !status || r.status === status;
return matchSearch && matchStatus;
});
rows.sort(function(a, b) {
var ra = a[1], rb = b[1];
if (sortBy === 'date-asc') {
var da = (ra.date||'') + ' ' + (ra.time||'');
var db = (rb.date||'') + ' ' + (rb.time||'');
return da.localeCompare(db);
} else if (sortBy === 'date-desc') {
var da = (ra.date||'') + ' ' + (ra.time||'');
var db = (rb.date||'') + ' ' + (rb.time||'');
return db.localeCompare(da);
} else if (sortBy === 'created-desc') {
return (rb.createdAt||'').localeCompare(ra.createdAt||'');
} else {
return (ra.createdAt||'').localeCompare(rb.createdAt||'');
}
});
if (!rows.length) {
tbody.innerHTML = '<tr><td colspan="13" style="text-align:center;padding:20px;color:#999">رزروی یافت نشد</td></tr>';
if (countEl) countEl.textContent = '';
if (summaryEl) summaryEl.innerHTML = '';
return;
}
if (summaryEl) {
var today = getTodayJalali();
var todayKey = today[0] + '-' + pad(today[1]) + '-' + pad(today[2]);
var tomorrowD = new Date(); tomorrowD.setDate(tomorrowD.getDate()+1);
var tj = toJalali(tomorrowD.getFullYear(), tomorrowD.getMonth()+1, tomorrowD.getDate());
var tomorrowKey = tj[0] + '-' + pad(tj[1]) + '-' + pad(tj[2]);
var todayCount   = rows.filter(function(e){ return e[1].date === todayKey; }).length;
var tomorrowCount= rows.filter(function(e){ return e[1].date === tomorrowKey; }).length;
var confCount    = rows.filter(function(e){ return e[1].status === 'confirmed'; }).length;
var pendingCount = rows.filter(function(e){ return e[1].status !== 'confirmed'; }).length;
var paidCount    = rows.filter(function(e){ return e[1].hasPaid; }).length;
summaryEl.innerHTML = [
['📅 امروز', todayCount, '#dbeafe', '#1d4ed8'],
['📅 فردا', tomorrowCount, '#fce7f3', '#be185d'],
['✅ تأیید شده', confCount, '#dcfce7', '#15803d'],
['⏳ در انتظار', pendingCount, '#fef9c3', '#92400e'],
['💰 بیعانه پرداخت', paidCount, '#f0fdf4', '#166534']
].map(function(item) {
return '<span style="display:inline-flex;align-items:center;gap:5px;background:'+item[2]+';border:1.5px solid '+item[3]+'20;border-radius:8px;padding:4px 10px;color:'+item[3]+';font-weight:700">' +
item[0] + ': ' + toFarsiNum(item[1]) +
'</span>';
}).join('');
}
tbody.innerHTML = rows.map(function(entry, i) {
var id = entry[0], r = entry[1];
var badge = r.status === 'confirmed'
? '<span class="badge badge-confirmed" style="background:#dcfce7;color:#15803d;border:1px solid #16a34a;border-radius:5px;padding:2px 5px;font-size:0.62rem;font-weight:700;white-space:nowrap">✅ تأیید</span>'
: '<span class="badge badge-pending" style="background:#fef9c3;color:#92400e;border:1px solid #ca8a04;border-radius:5px;padding:2px 5px;font-size:0.62rem;font-weight:700;white-space:nowrap">⏳ انتظار</span>';
var gcBtn = '';
if (r.date && r.time) {
try {
var _dp = r.date.split('-');
var _jY = parseInt(_dp[0]), _jM = parseInt(_dp[1]), _jD = parseInt(_dp[2]);
var _baseG = new Date(2021,2,21);
var _baseJ = {y:1400,m:1,d:1};
function _djm(y,m){return m<=6?31:m<=11?30:((y%4===3)?30:29);}
var _tot=0;
for(var _yy=_baseJ.y;_yy<_jY;_yy++)for(var _mm=1;_mm<=12;_mm++)_tot+=_djm(_yy,_mm);
for(var _mm=_baseJ.m;_mm<_jM;_mm++)_tot+=_djm(_jY,_mm);
_tot+=_jD-_baseJ.d;
var _gd=new Date(_baseG); _gd.setDate(_gd.getDate()+_tot);
var _tp=r.time.replace(/[۰-۹]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-1728);}).split(':');
var _sh=parseInt(_tp[0])||9,_sm=parseInt(_tp[1])||0,_eh=_sh+1;
function _p2(n){return n<10?'0'+n:String(n);}
var _ds=_gd.getFullYear()+_p2(_gd.getMonth()+1)+_p2(_gd.getDate());
var _gcUrl='https://calendar.google.com/calendar/render?action=TEMPLATE'
+'&text='+encodeURIComponent('📸 نوبت آتلیه فرشتگان - '+(r.childName||''))
+'&dates='+_ds+'T'+_p2(_sh)+_p2(_sm)+'00/'+_ds+'T'+_p2(_eh)+_p2(_sm)+'00'
+'&details='+encodeURIComponent('نام کودک: '+(r.childName||'')+'\nتاریخ: '+r.date+'\nساعت: '+r.time+'\nتعداد عکس: '+(r.photoCount||'-'));
gcBtn = '<a href="'+_gcUrl+'" target="_blank" title="افزودن به گوگل کلندر" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;background:#0ea5e9;color:#fff;border-radius:5px;font-size:0.72rem;text-decoration:none;flex:none">📅</a>';
} catch(e){}
}
var smsBtn = '<button onclick="openSmsSendModal(\''+id+'\')" title="ارسال پیامک" style="width:22px;height:22px;background:#0ea5e9;color:#fff;border:none;border-radius:5px;font-size:0.72rem;cursor:pointer;flex:none;padding:0">📩</button>';
var editBtn = '<button onclick="openEditReservationModal(\''+id+'\')" title="ویرایش اطلاعات" style="width:22px;height:22px;background:#7c3aed;color:#fff;border:none;border-radius:5px;font-size:0.72rem;cursor:pointer;flex:none;padding:0">✏️</button>';
var extrasBtn = buildContactExtras(r, id);
var codeBtn = r.customerCode
? '<button onclick="changeCustomerCode(\''+id+'\')" title="تغییر کد مشتری" style="width:22px;height:22px;background:#0d9488;color:#fff;border:none;border-radius:5px;font-size:0.72rem;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0">🔢</button>'
: '';
var formBtn = r.customerCode
? '<button onclick="reprintReceiptForm(\''+id+'\')" title="چاپ مجدد فرم" style="width:22px;height:22px;background:#8b5cf6;color:#fff;border:none;border-radius:5px;font-size:0.72rem;cursor:pointer;flex:none;padding:0">🖨</button>'
: '<button onclick="adminConfirmAndFormFromNotice(\''+id+'\')" title="تأیید و صدور کد + تولید فرم" style="width:22px;height:22px;background:#8b5cf6;color:#fff;border:none;border-radius:5px;font-size:0.72rem;cursor:pointer;flex:none;padding:0">🧾</button>';
var act = r.status !== 'confirmed'
? '<button onclick="confirmReservation(\''+id+'\')" title="تأیید (بدون کد و فرم)" style="width:22px;height:22px;background:var(--success,#16a34a);color:#fff;border:none;border-radius:5px;font-size:0.72rem;cursor:pointer;flex:none;padding:0">✔</button>'
+ formBtn
+ codeBtn
+ '<button onclick="rejectReservation(\''+id+'\')" title="رد کردن" style="width:22px;height:22px;background:#f59e0b;color:#fff;border:none;border-radius:5px;font-size:0.72rem;cursor:pointer;flex:none;padding:0">✕</button>'
+ editBtn
+ smsBtn
+ extrasBtn
+ gcBtn
+ '<button onclick="deleteReservation(\''+id+'\')" title="حذف" style="width:22px;height:22px;background:#ef4444;color:#fff;border:none;border-radius:5px;font-size:0.72rem;cursor:pointer;flex:none;padding:0">🗑</button>'
: '<button onclick="rejectReservation(\''+id+'\')" title="رد کردن" style="width:22px;height:22px;background:#f59e0b;color:#fff;border:none;border-radius:5px;font-size:0.72rem;cursor:pointer;flex:none;padding:0">✕</button>'
+ formBtn
+ codeBtn
+ editBtn
+ smsBtn
+ extrasBtn
+ gcBtn
+ '<button onclick="deleteReservation(\''+id+'\')" title="حذف" style="width:22px;height:22px;background:#ef4444;color:#fff;border:none;border-radius:5px;font-size:0.72rem;cursor:pointer;flex:none;padding:0">🗑</button>';
var today = getTodayJalali();
var todayKey = today[0] + '-' + pad(today[1]) + '-' + pad(today[2]);
var tomorrowD2 = new Date(); tomorrowD2.setDate(tomorrowD2.getDate()+1);
var tj2 = toJalali(tomorrowD2.getFullYear(), tomorrowD2.getMonth()+1, tomorrowD2.getDate());
var tomorrowKey2 = tj2[0] + '-' + pad(tj2[1]) + '-' + pad(tj2[2]);
var rowBg = '';
if (r.date === todayKey)     rowBg = 'style="background:#fffbeb"';
else if (r.date === tomorrowKey2) rowBg = 'style="background:#f0f8ff"';
var birthStr = r.birthYear ? (r.birthYear+'/'+pad(r.birthMonth||1)+'/'+pad(r.birthDay||1)) : '-';
var genderIcon = (r.gender === 'boy' || r.gender === 'پسر') ? 'B' : (r.gender === 'girl' || r.gender === 'دختر') ? 'G' : '-';
var extraKidsCount = _getAllChildrenOf(r).length - 1;
var multiKidsBadge = extraKidsCount > 0 ? ' <span title="' + toFarsiNum(extraKidsCount) + ' فرزند دیگر هم ثبت شده" style="display:inline-block;font-size:0.55rem;font-weight:800;color:#7c3aed;background:rgba(124,58,237,0.12);border-radius:5px;padding:0 3px;vertical-align:middle">+' + toFarsiNum(extraKidsCount) + '</span>' : '';
var socialYes = (r.socialMedia === 'yes' || r.socialMedia === 'بله');
var socialNo  = (r.socialMedia === 'no'  || r.socialMedia === 'خیر');
var dateStr = (r.date || '-').replace(/-/g, '/');
return '<tr ' + rowBg + '>' +
'<td style="font-size:0.68rem">' + toFarsiNum(i+1) + '</td>' +
'<td style="font-weight:900;font-size:0.7rem;color:#6d28d9;text-align:center">' + (r.customerCode ? toFarsiNum(r.customerCode) : '—') + '</td>' +
'<td style="font-weight:700;font-size:0.7rem;white-space:nowrap">' + esc(r.childName||'-') + multiKidsBadge + '</td>' +
'<td style="text-align:center;font-size:0.72rem;font-weight:800;color:' + (genderIcon==='G'?'#ec4899':genderIcon==='B'?'#2563eb':'#999') + '">' + genderIcon + '</td>' +
'<td style="font-size:0.65rem;direction:ltr;white-space:nowrap">' + birthStr + '</td>' +
'<td style="font-weight:700;color:var(--blue);font-size:0.68rem;white-space:nowrap">' + dateStr + '</td>' +
'<td style="font-weight:700;font-size:0.72rem;color:var(--pink);white-space:nowrap">' + (r.time||'-') + '</td>' +
'<td style="text-align:center;font-size:0.68rem">' + toFarsiNum(r.photoCount||1) + '</td>' +
'<td style="direction:ltr;font-size:0.68rem">' + phoneContactCell(r.phone1, r.childName, r.birthYear, r.birthMonth, r.birthDay, r.phone2, false, r.customerCode, r.date) + '</td>' +
'<td style="direction:ltr;font-size:0.68rem">' + phoneContactCell(r.phone2, r.childName, r.birthYear, r.birthMonth, r.birthDay, r.phone1, true, r.customerCode, r.date) + '</td>' +
'<td style="font-size:0.7rem;text-align:center">' + (socialYes ? '✅' : socialNo ? '❌' : '-') + '</td>' +
'<td style="font-size:0.62rem;white-space:nowrap">' + badge + '</td>' +
'<td><div style="display:flex;flex-direction:row;flex-wrap:nowrap;gap:3px">' + act + '</div></td>' +
'</tr>';
}).join('');
if (countEl) countEl.textContent = 'نمایش ' + toFarsiNum(rows.length) + ' از ' + toFarsiNum(_adminAllRows.length) + ' رزرو';
try { _adminSyncTopScroll(); } catch (e) {}
}
function _mergeReadyRecords(recNew, recOld, newCode) {
/* ادغام: اطلاعات کد قبلی اولویت دارد؛ تاریخ‌های عکسبرداری با هم یکی می‌شوند */
var out = Object.assign({}, recNew || {});
Object.keys(recOld || {}).forEach(function(k){
if (k === 'code') return;
var v = recOld[k];
if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return;
if (k === 'shootDates' || k === 'shootDate') return;
out[k] = v;
});
var dates = [];
getShootDatesArray(recNew).concat(getShootDatesArray(recOld)).forEach(function(d){ if (d && dates.indexOf(d) === -1) dates.push(d); });
if (dates.length) { out.shootDates = dates; delete out.shootDate; }
out.code = newCode;
return out;
}
async function changeCustomerCode(id) {
var r = reservationsData[id];
if (!r) { alert('رزرو یافت نشد'); return; }
if (!r.customerCode) { alert('برای این رزرو هنوز کدی صادر نشده است'); return; }
var cur = parseInt(r.customerCode, 10);
var inp = prompt('کد جدید مشتری را وارد کنید (فقط عدد)\nکد فعلی: ' + cur, String(cur));
if (inp === null) return;
var norm = String(inp).replace(/[۰-۹]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 1728); })
.replace(/[٠-٩]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 1632); }).trim();
var val = parseInt(norm, 10);
if (!/^\d+$/.test(norm) || isNaN(val) || val <= 0) { alert('❌ کد باید یک عدد صحیح بزرگ‌تر از صفر باشد'); return; }
if (val === cur) return;

var ph1 = (r.phone1 || '').trim(), ph2 = (r.phone2 || '').trim();
var allIds = Object.keys(reservationsData || {});
var othersNew = allIds.filter(function(k){ return k !== id && parseInt(reservationsData[k].customerCode, 10) === val; });
var othersOld = allIds.filter(function(k){ return k !== id && parseInt(reservationsData[k].customerCode, 10) === cur; });
var oldStillUsed = othersOld.length > 0;

/* سابقهٔ دو کد را دقیق و جداگانه می‌گیریم؛ اگر خطا بود، چیزی تغییر نمی‌دهیم */
var recs;
showGlobalLoader('در حال بررسی سابقهٔ کد...');
try {
recs = await waitForFb('_fbGetReadyRecords')([cur, val]);
} catch (e) {
hideGlobalLoader();
alert('❌ خواندن سابقهٔ کدها ممکن نشد؛ چیزی تغییر نکرد.\n' + (e && e.message ? e.message : e));
return;
}
hideGlobalLoader();
var recOld = recs[cur] || null;
var recNew = recs[val] || null;

var msg = 'کد این رزرو از ' + cur + ' به ' + val + ' تغییر کند؟\n';
if (othersNew.length) {
var otherSamePerson = othersNew.every(function(k){
var o = reservationsData[k];
return (ph1 && ((o.phone1 || '').trim() === ph1 || (o.phone2 || '').trim() === ph1)) || (ph2 && ((o.phone1 || '').trim() === ph2 || (o.phone2 || '').trim() === ph2));
});
var names = othersNew.slice(0, 3).map(function(k){ return reservationsData[k].childName || '-'; }).join('، ');
msg += '\n⚠️ کد ' + val + ' برای ' + othersNew.length + ' رزرو دیگر (' + names + ') هم ثبت شده' + (otherSamePerson ? ' (با همین شماره تماس).' : ' و شماره تماسشان با این رزرو فرق دارد!');
}
if (recOld) {
msg += '\n📋 سابقهٔ کد ' + cur + ' (تاریخ عکسبرداری، طراحی، آماده و تحویل) ' + (oldStillUsed ? 'روی کد جدید کپی می‌شود (کد قبلی چون هنوز برای رزرو دیگری است می‌ماند).' : 'به کد جدید منتقل می‌شود.');
} else {
msg += '\n📋 برای کد ' + cur + ' سابقه‌ای در لیست کدهای آماده نیست؛ ' + (r.date ? 'برای کد جدید یک ردیف با تاریخ عکسبرداری ' + r.date.replace(/-/g, '/') + ' ساخته می‌شود.' : 'تاریخی هم روی این رزرو نیست و ردیفی ساخته نمی‌شود.');
}
if (recNew) msg += '\n⚠️ کد ' + val + ' از قبل در لیست کدهای آماده هست؛ اطلاعات دو کد ادغام می‌شود (اطلاعات کد قبلی اولویت دارد).';
if (!confirm(msg)) return;

var curCounter = parseInt(siteSettings && siteSettings.receiptNextCode, 10) || 1;
var wantCounter = confirm('شمارندهٔ «کد بعدی» الان ' + curCounter + ' است.\n\nآیا این تغییر روی شمارنده هم اثر بگذارد؟\n\nOK = شمارنده روی ' + (val + 1) + ' قرار بگیرد\nCancel = شمارنده همان ' + curCounter + ' بماند');

showGlobalLoader('در حال تغییر کد و انتقال سابقه...');
try {
await waitForFb('_fbUpdateReservationFields')(id, { customer_code: val });
reservationsData[id].customerCode = val;
var newRec = null;
if (recOld) newRec = _mergeReadyRecords(recNew, recOld, val);
else if (r.date && !recNew) newRec = { code: val, shootDates: [r.date] };
else if (r.date && recNew) newRec = _mergeReadyRecords(recNew, { shootDates: [r.date] }, val);
if (newRec) await waitForFb('_fbWriteReadyRecord')(newRec);
if (recOld && !oldStillUsed) await waitForFb('_fbDeleteReadyRecord')(cur);
var counterFailed = false;
if (wantCounter) {
var okCounter = await saveSiteSettingsObjectQuietly({ receiptNextCode: val + 1 });
if (okCounter) {
siteSettings.receiptNextCode = val + 1;
var cEl = document.getElementById('admin-receipt-next-code');
if (cEl) cEl.value = siteSettings.receiptNextCode;
} else { counterFailed = true; }
}
if (typeof renderAdminTable === 'function') renderAdminTable(reservationsData);
if (typeof loadReadyHistoryTable === 'function') loadReadyHistoryTable();
if (typeof loadCustomerReadyHistory === 'function') loadCustomerReadyHistory();
hideGlobalLoader();
if (counterFailed) alert('⚠️ کد و سابقه تغییر کرد ولی شمارنده تغییر نکرد (تنظیمات سایت خوانده نشد). شمارنده را از پنل مدیریت دستی تنظیم کنید.');
} catch (e) {
hideGlobalLoader();
alert('❌ خطا در تغییر کد: ' + (e && e.message ? e.message : e) + '\nممکن است کد رزرو عوض شده ولی انتقال سابقه کامل نشده باشد؛ جدول «تاریخچه کدهای آماده‌سازی» را بررسی کنید.');
}
}
function _adminSyncTopScroll() {
var tbl = document.getElementById('admin-res-table');
if (!tbl) return;
var wrap = tbl.closest ? tbl.closest('.table-wrap') : null;
if (!wrap || !wrap.parentNode) return;
var top = document.getElementById('admin-res-topscroll');
if (!top) {
if (!document.getElementById('admin-res-topscroll-style')) {
var st = document.createElement('style');
st.id = 'admin-res-topscroll-style';
st.textContent = '#admin-res-topscroll{overflow-x:auto;overflow-y:hidden;height:14px;margin-bottom:3px}#admin-res-topscroll::-webkit-scrollbar{height:12px}#admin-res-topscroll::-webkit-scrollbar-track{background:#f1f5f9;border-radius:8px}#admin-res-topscroll::-webkit-scrollbar-thumb{background:#94a3b8;border-radius:8px}';
document.head.appendChild(st);
}
top = document.createElement('div');
top.id = 'admin-res-topscroll';
var inner = document.createElement('div');
inner.style.height = '1px';
top.appendChild(inner);
wrap.parentNode.insertBefore(top, wrap);
top.addEventListener('scroll', function(){ if (wrap.scrollLeft !== top.scrollLeft) wrap.scrollLeft = top.scrollLeft; });
wrap.addEventListener('scroll', function(){ if (top.scrollLeft !== wrap.scrollLeft) top.scrollLeft = wrap.scrollLeft; });
window.addEventListener('resize', _adminSyncTopScroll);
}
top.firstChild.style.width = tbl.scrollWidth + 'px';
top.style.display = (tbl.scrollWidth > wrap.clientWidth + 2) ? 'block' : 'none';
}
setInterval(_adminSyncTopScroll, 1500);
async function reprintReceiptForm(id) {
var r = reservationsData[id];
if (!r) { alert('رزرو یافت نشد'); return; }
if (!r.customerCode) { alert('برای این رزرو هنوز کدی صادر نشده است'); return; }
var visitCount = 1;
try {
var ph = (r.phone1 || '').trim();
if (ph) {
visitCount = Object.values(reservationsData || {}).filter(function(x){
return (x.phone1 || '').trim() === ph;
}).length || 1;
}
} catch(e) {}
openReceiptForm(r, r.customerCode, visitCount);
}
async function deleteReservation(id) {
if (!confirm('آیا از حذف این رزرو مطمئن هستید؟ این عملیات قابل بازگشت نیست.')) return;
try {
await waitForFb('_fbDeleteRes')(id);
delete reservationsData[id];
renderAdminTable(reservationsData);
renderTodaySchedule(reservationsData);
} catch(e) {
alert('خطا در حذف: ' + e.message);
}
}
var _editResId = null;
var _editResOnSaveCallback = null;
function openEditReservationModal(id, onSaveCallback) {
var r = reservationsData[id];
if (!r) { alert('رزرو یافت نشد'); return; }
_editResId = id;
_editResOnSaveCallback = onSaveCallback || null;
var hasExactParts = (r.childFirstNameFa || r.childLastNameFa || r.childFirstNameEn || r.childLastNameEn);
var editFaParts, editEnParts;
if (hasExactParts) {
editFaParts = { first: r.childFirstNameFa || '', last: r.childLastNameFa || '' };
editEnParts = { first: r.childFirstNameEn || '', last: r.childLastNameEn || '' };
} else {
var editPrevFa = (r.childNameFa != null && r.childNameFa !== '') ? r.childNameFa : (r.childName || '');
editFaParts = splitFullName(editPrevFa);
editEnParts = splitFullName(r.childNameEn || '');
}
document.getElementById('edit-res-firstname-fa').value = editFaParts.first;
document.getElementById('edit-res-lastname-fa').value  = editFaParts.last;
document.getElementById('edit-res-firstname-en').value = editEnParts.first;
document.getElementById('edit-res-lastname-en').value  = editEnParts.last;
document.getElementById('edit-res-byear').value      = r.birthYear || '';
document.getElementById('edit-res-bmonth').value     = r.birthMonth || '';
document.getElementById('edit-res-bday').value       = r.birthDay || '';
document.getElementById('edit-res-phone1').value     = r.phone1 || '';
document.getElementById('edit-res-phone2').value     = r.phone2 || '';
document.getElementById('edit-res-photocount').value = r.photoCount || 1;
document.getElementById('edit-res-notes').value      = r.notes || '';
document.getElementById('edit-res-msg').innerHTML    = '';
var subtitleEl = document.getElementById('edit-res-subtitle');
var saveBtnEl = document.getElementById('edit-res-save-btn');
if (subtitleEl) subtitleEl.textContent = onSaveCallback ? 'قبل از تولید فرم، اطلاعات را بررسی/اصلاح کنید' : '';
if (saveBtnEl) saveBtnEl.textContent = onSaveCallback ? '💾 ذخیره و ادامه به تولید فرم' : '💾 ذخیره تغییرات';
document.querySelectorAll('input[name="edit-res-gender"]').forEach(function(radio) {
radio.checked = (radio.value === r.gender);
var lbl = radio.closest('.radio-btn');
if (lbl) lbl.classList.toggle('selected', radio.checked);
});
document.getElementById('edit-res-overlay').style.display = 'flex';
}
function closeEditReservationModal() {
document.getElementById('edit-res-overlay').style.display = 'none';
_editResId = null;
_editResOnSaveCallback = null;
}
function saveEditReservation() {
if (!_editResId) return;
var msgEl = document.getElementById('edit-res-msg');
var firstFa = document.getElementById('edit-res-firstname-fa').value.trim();
var lastFa  = document.getElementById('edit-res-lastname-fa').value.trim();
var firstEn = document.getElementById('edit-res-firstname-en').value.trim();
var lastEn  = document.getElementById('edit-res-lastname-en').value.trim();
var nameFa = joinNameParts(firstFa, lastFa);
var nameEn = joinNameParts(firstEn, lastEn);
var name   = combineChildNames(nameFa, nameEn);
var byear  = document.getElementById('edit-res-byear').value.trim();
var bmonth = document.getElementById('edit-res-bmonth').value.trim();
var bday   = document.getElementById('edit-res-bday').value.trim();
var gend   = (document.querySelector('input[name="edit-res-gender"]:checked') || {}).value || '';
var phone1 = document.getElementById('edit-res-phone1').value.trim();
var phone2 = document.getElementById('edit-res-phone2').value.trim();
var pcount = parseInt(document.getElementById('edit-res-photocount').value, 10) || 1;
var notes  = document.getElementById('edit-res-notes').value.trim();
if (!nameFa && !nameEn) { msgEl.innerHTML = '<span style="color:#dc2626">❌ نام (فارسی یا لاتین) نمی‌تواند خالی باشد</span>'; return; }
if (!phone1) { msgEl.innerHTML = '<span style="color:#dc2626">❌ شماره تماس اول نمی‌تواند خالی باشد</span>'; return; }
var patch = {
child_name:    name,
child_name_fa: nameFa,
child_name_en: nameEn,
child_first_name_fa: firstFa,
child_last_name_fa:  lastFa,
child_first_name_en: firstEn,
child_last_name_en:  lastEn,
birth_year:  byear,
birth_month: bmonth,
birth_day:   bday,
gender:      gend,
phone1:      phone1,
phone2:      phone2,
photo_count: pcount,
notes:       notes
};
msgEl.innerHTML = '<span style="color:#b45309">⏳ در حال ذخیره...</span>';
showGlobalLoader('در حال ذخیره تغییرات...');
var idToSave = _editResId;
var callbackToRun = _editResOnSaveCallback;
waitForFb('_fbUpdateReservationFields')(idToSave, patch).then(function() {
if (reservationsData[idToSave]) {
reservationsData[idToSave].childName   = name;
reservationsData[idToSave].childNameFa = nameFa;
reservationsData[idToSave].childNameEn = nameEn;
reservationsData[idToSave].childFirstNameFa = firstFa;
reservationsData[idToSave].childLastNameFa  = lastFa;
reservationsData[idToSave].childFirstNameEn = firstEn;
reservationsData[idToSave].childLastNameEn  = lastEn;
reservationsData[idToSave].birthYear   = byear;
reservationsData[idToSave].birthMonth  = bmonth;
reservationsData[idToSave].birthDay    = bday;
reservationsData[idToSave].gender      = gend;
reservationsData[idToSave].phone1      = phone1;
reservationsData[idToSave].phone2      = phone2;
reservationsData[idToSave].photoCount  = pcount;
reservationsData[idToSave].notes       = notes;
}
msgEl.innerHTML = '<span style="color:#16a34a">✅ تغییرات ذخیره شد</span>';
if (typeof renderAdminTable === 'function') renderAdminTable(reservationsData);
if (typeof renderNewReservationsNotice === 'function') renderNewReservationsNotice(reservationsData);
if (typeof renderTodaySchedule === 'function') renderTodaySchedule(reservationsData);
_editResId = null;
_editResOnSaveCallback = null;
setTimeout(function(){
document.getElementById('edit-res-overlay').style.display = 'none';
hideGlobalLoader();
if (typeof callbackToRun === 'function') callbackToRun(idToSave);
}, callbackToRun ? 500 : 900);
}).catch(function(e) {
hideGlobalLoader();
msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + (e.message || e) + '</span>';
});
}
async function confirmReservation(id) {
if (!confirm('آیا این نوبت تأیید شود؟')) return;
var btn = document.querySelector('button[onclick="confirmReservation(\''+id+'\')"]');
if (btn) { btn.disabled = true; btn.textContent = '...'; }
try {
await waitForFb('_fbConfirmRes')(id);
if (btn) { btn.textContent = '✅ تأیید شد'; btn.style.background = 'var(--success)'; }
if (typeof window._fbLoadRes === 'function' && typeof window._updateReserveBadge === 'function') {
window._fbLoadRes().then(function(d) {
reservationsData = d || {};
window._updateReserveBadge(reservationsData);
renderNewReservationsNotice(reservationsData);
}).catch(function(){});
}
} catch(e) {
alert('خطا: ' + e.message);
if (btn) { btn.disabled = false; btn.textContent = 'تأیید'; }
}
}
async function rejectReservation(id) {
if (!confirm('آیا این نوبت رد شود؟ نوبت حذف خواهد شد.')) return;
try {
await waitForFb('_fbDeleteRes')(id);
delete reservationsData[id];
if (typeof window._updateReserveBadge === 'function') window._updateReserveBadge(reservationsData);
renderAdminTable(reservationsData);
renderTodaySchedule(reservationsData);
renderNewReservationsNotice(reservationsData);
} catch(e) {
alert('خطا در رد کردن: ' + e.message);
}
}
async function adminConfirmFromNotice(id) {
var btn = document.querySelector('#admin-new-reservations-list button[onclick="adminConfirmFromNotice(\''+id+'\')"]');
if (btn) { btn.disabled = true; btn.textContent = '...'; }
try {
await waitForFb('_fbConfirmRes')(id);
if (typeof window._fbLoadRes === 'function') {
var d = await window._fbLoadRes();
reservationsData = d || {};
if (typeof window._updateReserveBadge === 'function') window._updateReserveBadge(reservationsData);
renderNewReservationsNotice(reservationsData);
renderAdminTable(reservationsData);
renderTodaySchedule(reservationsData);
}
} catch(e) {
alert('خطا: ' + e.message);
if (btn) { btn.disabled = false; btn.textContent = '✅ تأیید نوبت'; }
}
}
var _pendingReceiptResId = null;
var _pendingReceiptOpenArgs = null;
function adminConfirmAndFormFromNotice(id) {
openEditReservationModal(id, function(savedId) {
_pendingReceiptResId = savedId;
/* اگر همین چند لحظه پیش (مثلاً در مرحله «ثبت توسط مدیر») با موفقیت وارد شده باشیم، نشست هنوز معتبره؛
دیگه لازم نیست دوباره رمز بپرسیم - همون یک بار کافیه. */
if (typeof _sbHasValidSession === 'function' && _sbHasValidSession()) {
var choiceOverlayReady = document.getElementById('receipt-code-choice-overlay');
if (choiceOverlayReady) { choiceOverlayReady.style.display = 'flex'; return; }
}
var overlay = document.getElementById('receipt-pass-overlay');
var input   = document.getElementById('receipt-pass-input');
var err     = document.getElementById('receipt-pass-error');
if (input) input.value = '';
if (err)   err.innerHTML = '';
if (overlay) overlay.style.display = 'flex';
setTimeout(function(){ if (input) input.focus(); }, 50);
});
}
function closeReceiptPassPopup() {
var overlay = document.getElementById('receipt-pass-overlay');
if (overlay) overlay.style.display = 'none';
_pendingReceiptResId = null;
}
async function submitReceiptPass() {
var input = document.getElementById('receipt-pass-input');
var err   = document.getElementById('receipt-pass-error');
var entered = input ? input.value : '';
/* Bug fix: this used to compare against the old separate plaintext siteSettings.receiptPass
(set in the admin panel's "تأیید و فرم" field), a leftover from before Supabase Auth existed —
so staff had to enter TWO different passwords (Supabase Auth for admin-submitted bookings, plus
this static one for confirm+form). Unified onto the same Supabase Auth (_staffPassCheck) used
everywhere else, so there's only ever one password. */
err.innerHTML = '<span style="color:#64748b">⏳ در حال بررسی...</span>';
showGlobalLoader('در حال بررسی رمز...');
var ok = await _staffPassCheck(entered, err, '<div class="alert alert-error">❌ رمز اشتباه است</div>');
hideGlobalLoader();
if (!ok) return;
var passOverlay = document.getElementById('receipt-pass-overlay');
if (passOverlay) passOverlay.style.display = 'none';
var choiceOverlay = document.getElementById('receipt-code-choice-overlay');
if (choiceOverlay) choiceOverlay.style.display = 'flex';
}
function chooseReceiptCodeMode(mode) {
var choiceOverlay = document.getElementById('receipt-code-choice-overlay');
if (choiceOverlay) choiceOverlay.style.display = 'none';
if (mode === 'new') {
proceedReceiptWithCode(null);
} else {
var existOverlay = document.getElementById('receipt-existing-code-overlay');
var inp = document.getElementById('receipt-existing-code-input');
var err = document.getElementById('receipt-existing-code-error');
if (inp) inp.value = '';
if (err) err.innerHTML = '';
if (existOverlay) existOverlay.style.display = 'flex';
setTimeout(function(){ if (inp) inp.focus(); }, 50);
}
}
function closeExistingCodePopup() {
var overlay = document.getElementById('receipt-existing-code-overlay');
if (overlay) overlay.style.display = 'none';
_pendingReceiptResId = null;
}
function submitExistingCode() {
var inp = document.getElementById('receipt-existing-code-input');
var err = document.getElementById('receipt-existing-code-error');
var val = parseInt(inp ? inp.value : '', 10);
if (isNaN(val) || val <= 0) {
if (err) err.innerHTML = '<div class="alert alert-error">❌ لطفاً یک کد معتبر وارد کنید</div>';
return;
}
var overlay = document.getElementById('receipt-existing-code-overlay');
if (overlay) overlay.style.display = 'none';
proceedReceiptWithCode(val);
}
async function proceedReceiptWithCode(usedCodeOverride) {
var id = _pendingReceiptResId;
if (!id) return;
/* این تابع چند مرحله‌ی پشت‌سرهم با Supabase انجام می‌دهد (تأیید نوبت، ذخیره‌ی کد، بارگذاری مجدد لیست
رزروها و...) که مجموعاً چند ثانیه طول می‌کشد؛ تا رسیدن به مرحله‌ی «پیام به مشتری» لودر نمایش داده می‌شود */
showGlobalLoader('در حال ثبت کد و آماده‌سازی فرم...');
try {
await waitForFb('_fbConfirmRes')(id);
var usedCode;
if (usedCodeOverride === null || usedCodeOverride === undefined) {
var nextCode = parseInt(siteSettings.receiptNextCode) || 1;
usedCode = nextCode;
siteSettings.receiptNextCode = nextCode + 1;
await saveSiteSettingsObjectQuietly(siteSettings);
if (document.getElementById('admin-receipt-next-code')) {
document.getElementById('admin-receipt-next-code').value = siteSettings.receiptNextCode;
}
} else {
usedCode = usedCodeOverride;
}
try {
if (typeof window._fbSetReservationCode === 'function') {
await window._fbSetReservationCode(id, usedCode);
}
} catch(e) { console.error('خطا در ذخیره کد روی رزرو:', e); }
if (typeof window._fbLoadRes === 'function') {
var d = await window._fbLoadRes();
reservationsData = d || {};
if (typeof window._updateReserveBadge === 'function') window._updateReserveBadge(reservationsData);
renderNewReservationsNotice(reservationsData);
renderAdminTable(reservationsData);
renderTodaySchedule(reservationsData);
}
var r = reservationsData[id] || {};
try {
var _tj = getTodayJalali();
var _todayDash = _tj[0] + '-' + (_tj[1]<10?'0':'') + _tj[1] + '-' + (_tj[2]<10?'0':'') + _tj[2];
await addShootDateToReadyHistory(usedCode, _todayDash);
} catch(e) { console.error('خطا در ثبت تاریخ عکس‌برداری:', e); }
var visitCount = 1;
try {
var ph = (r.phone1 || '').trim();
if (ph) {
visitCount = Object.values(reservationsData || {}).filter(function(x){
return (x.phone1 || '').trim() === ph;
}).length || 1;
}
} catch(e) {}
_pendingReceiptResId = null;
_pendingReceiptOpenArgs = { r: r, code: usedCode, visitCount: visitCount };
hideGlobalLoader();
var smsChoiceOverlay = document.getElementById('receipt-sms-choice-overlay');
if (smsChoiceOverlay) {
smsChoiceOverlay.style.display = 'flex';
} else {
openReceiptForm(r, usedCode, visitCount);
}
} catch(e) {
hideGlobalLoader();
alert('خطا: ' + e.message);
}
}
async function saveSiteSettingsObjectQuietly(settingsObj) {
/* فقط شمارندهٔ کد بعدی را روی آخرین نسخهٔ site_settings دیتابیس می‌نویسد.
   قبلاً کل شیء حافظه ذخیره می‌شد و اگر هنوز کامل بارگذاری نشده بود، لوگو و تنظیمات پاک می‌شد. */
try {
var fresh = await waitForFb('_fbGetSiteSettings')();
if (!fresh || typeof fresh !== 'object' || !Object.keys(fresh).length) {
console.error('site_settings خالی یا ناخوانا است؛ برای جلوگیری از پاک‌شدن تنظیمات، شمارنده ذخیره نشد');
return false;
}
fresh.receiptNextCode = settingsObj ? settingsObj.receiptNextCode : fresh.receiptNextCode;
await waitForFb('_fbSetSiteSettings')(fresh);
return true;
} catch(e) { console.error('خطا در ذخیره خودکار کد رسید:', e); return false; }
}
function closeReceiptSmsChoicePopup() {
var overlay = document.getElementById('receipt-sms-choice-overlay');
if (overlay) overlay.style.display = 'none';
}
function chooseReceiptSmsMode(mode) {
closeReceiptSmsChoicePopup();
var args = _pendingReceiptOpenArgs;
_pendingReceiptOpenArgs = null;
if (!args) return;
if (mode === 'send') {
sendReceiptCodeSms(args.r, args.code, function() {
openReceiptForm(args.r, args.code, args.visitCount);
});
} else {
openReceiptForm(args.r, args.code, args.visitCount);
}
}
function sendReceiptCodeSms(r, code, onDone) {
var phone1 = (r && r.phone1 ? r.phone1 : '').trim();
var phone2 = (r && r.phone2 ? r.phone2 : '').trim();
if (!phone1 && !phone2) {
alert('شماره تماس مشتری ثبت نشده؛ پیامک ارسال نشد.');
if (typeof onDone === 'function') onDone();
return;
}
_openSmsPhoneChoice({
phone1: phone1,
phone2: phone2,
message: buildTrackingCodeSms(code),
title: '📲 ارسال کد پیگیری به مشتری',
onDone: onDone
});
}
function resendReceiptTrackingSms() {
var meta = window._currentReceiptMeta || {};
var phone1 = (meta.phone1 || '').trim();
var phone2 = (meta.phone2 || '').trim();
if (!phone1 && !phone2) {
showToast('⚠️ شماره تماسی برای این مشتری ثبت نشده است');
return;
}
_openSmsPhoneChoice({
phone1: phone1,
phone2: phone2,
message: buildTrackingCodeSms(meta.code || ''),
title: '🔁 ارسال مجدد پیامک به ' + (meta.name || 'مشتری'),
onDone: function() {}
});
}
function esc2(s) { return (s == null ? '' : String(s)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
var _faToEnMap = {'ا':'a','آ':'a','ب':'b','پ':'p','ت':'t','ث':'s','ج':'j','چ':'ch','ح':'h','خ':'kh','د':'d','ذ':'z','ر':'r','ز':'z','ژ':'zh','س':'s','ش':'sh','ص':'s','ض':'z','ط':'t','ظ':'z','ع':'a','غ':'gh','ف':'f','ق':'gh','ک':'k','گ':'g','ل':'l','م':'m','ن':'n','و':'v','ه':'h','ی':'y',' ':' '};
function transliterateFa(str) {
if (!str) return '';
var out = '';
for (var i=0;i<str.length;i++) {
var ch = str[i];
out += (_faToEnMap[ch] !== undefined) ? _faToEnMap[ch] : ch;
}
return out.replace(/\b\w/g, function(c){ return c.toUpperCase(); });
}
function isPersianText(str) {
return /[\u0600-\u06FF]/.test(str || '');
}
function calcChildAgeText(by, bm, bd) {
if (!by) return '-';
try {
var jy = parseInt(by), jm = parseInt(bm) || 1, jd = parseInt(bd) || 1;
var dateLine = toFarsiNum(jy) + '/' + toFarsiNum(pad(jm)) + '/' + toFarsiNum(pad(jd));
var g = jalaliToGregorian(jy, jm, jd);
var birth = new Date(g[0], g[1]-1, g[2]);
var now = new Date();
var years = now.getFullYear() - birth.getFullYear();
var months = now.getMonth() - birth.getMonth();
var days = now.getDate() - birth.getDate();
if (days < 0) {
months--;
var prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
days += prevMonth.getDate();
}
if (months < 0) {
years--;
months += 12;
}
if (years < 0) { years = 0; months = 0; days = 0; }
var ageParts = [];
if (years > 0) ageParts.push(toFarsiNum(years) + ' سال');
if (months > 0) ageParts.push(toFarsiNum(months) + ' ماه');
if (days > 0 || ageParts.length === 0) ageParts.push(toFarsiNum(days) + ' روز');
var ageLine = ageParts.join(' و ');
return dateLine + '<br>' + ageLine;
} catch(e) { return '-'; }
}
function getReceiptLogoSrc() {
var el = document.querySelector('.welcome-logo-img') || document.querySelector('.logo-img') || document.querySelector('.splash-logo-img');
return el ? el.src : '';
}
var DEFAULT_RECEIPT_RULES = [
'پس از ثبت سفارش، تغییر طراحی یا لغو چاپ امکان‌پذیر نیست؛ توضیحات خارج از این فاکتور (تلفنی، پیامی و...) معتبر نمی‌باشد.',
'در صورت مفقود شدن این رسید، تمامی مفاد فاکتور (چاپی یا دست‌نویس) معتبر و مورد تأیید مشتری است.',
'تغییرات غیراصولی (سایز، رنگ چشم/صورت و...) فقط با درخواست مشتری انجام می‌شود؛ در غیراین‌صورت عکس طبیعی چاپ می‌گردد.',
'پس از رؤیت و تحویل خدمات/اجناس، هرگونه ایراد یا مخدوش‌شدن بعد از آن قابل پیگیری نیست. آتلیه مسئولیتی در قبال مفقودی وسایل شخصی ندارد.',
'اطلاع‌رسانی‌های آتلیه فقط از طریق سایت رسمی صورت می‌گیرد؛ عدم رؤیت پیام‌ها (که همگی بایگانی می‌شوند) به عهده مشتری است.',
'انتقال عکس‌های کودک به فضای مجازی آتلیه طبق انتخاب مشتری اعمال می‌شود — (رضایت یا عدم رضایت طبق کادر بند ۶ مشخص است).',
'لغو تخفیف از سوی آتلیه ممکن است؛ دریافت فایل خام فقط با توافق و پرداخت هزینه جداگانه امکان‌پذیر است.',
'وجود دوربین مداربسته در محل عکس‌برداری به اطلاع مشتری رسیده و مورد پذیرش است.',
'در صورت نوسان قیمت، تسویه نهایی طبق نرخ روز محاسبه می‌شود؛ عدم تسویه به‌موقع شامل افزایش نرخ بر مانده حساب خواهد بود.',
'خسارت به وسایل آتلیه بر عهده مشتری است. عکاسی بیرون از آتلیه (مجالس، باغ و...) حداکثر یک ساعت طبق نرخ اتحادیه است؛ اضافه‌وقت جداگانه محاسبه می‌شود.',
'هزینه هر شات بدون ادیت طبق نرخنامه، و با ادیت طبق رزولوشن مشخص‌شده محاسبه می‌گردد.',
'انصراف ۲ روز قبل: ۲۰۰هزار تومان کسر می‌شود؛ یک روز قبل: ۴۰۰هزار تومان؛ روز عکس‌برداری: ۵۰۰هزار تومان. انصراف بعد از عکس‌برداری مستلزم پرداخت کامل حق عکس‌برداری است؛ انصراف بعد از طراحی، تمام بیعانه مسترد می‌شود.',
'کلیه خدمات آتلیه ۳ ماه اعتبار دارند؛ عدم پیگیری در این مدت مسئولیتی برای آتلیه ایجاد نمی‌کند و حق حذف خدمات بدون امکان شکایت برای آتلیه محفوظ است.',
'مشتری با اطلاع کامل از کیفیت و زمان تحویل (حدود ۹۰ روز کاری برای سفارش‌های بالای ۳ ماه) سفارش را ثبت می‌کند؛ قطع اینترنت می‌تواند روند خدمات را به تعلیق درآورد.',
'این فاکتور صرفاً جهت استفاده داخلی آتلیه است و فاقد ارزش قانونی برای مشتری می‌باشد؛ فاکتور رسمی فقط با درخواست مشتری صادر می‌شود.',
'خط‌خوردگی یا اصلاح نوشتاری در فاکتور به‌دلیل تغییر سفارش/نرخ ممکن است اعمال شود. با توجه به مالیات بر ارزش‌افزوده، عودت وجه شامل کسر ۱۰٪ می‌باشد.',
'کلیه خدمات آتلیه با هوش مصنوعی و به‌صورت آنلاین انجام می‌شود؛ در صورت اختلال اینترنت، پردازش سفارش‌ها موقتاً متوقف خواهد شد.',
'⚠️ بسیار مهم: بعد از طراحی، ۲ ماه برای تأیید نهایی فرصت دارید؛ در صورت عدم پیگیری، حتی اگر تسویه کامل انجام شده باشد، مجدد افزایش نرخ به شما تعلق می‌گیرد. کد خود را در سایت جستجو کنید و از وضعیت خدمات خود اطلاع پیدا کنید.',
'اینجانب ................................ متعهد می‌شوم کلیه مراحل پیگیری سفارش خود را صرفاً از طریق سایت Www.fereshteganphoto.ir انجام دهم. اذعان دارم که هیچ تماس یا پیامی از سوی آتلیه دریافت نخواهم کرد و هرگونه قصور در پیگیری، ساقط‌کننده حق اعتراض و ادعای خسارت است.',
'امضاکننده این فاکتور تأیید می‌کند تمامی متن چاپی و دست‌نویس فوق را به‌طور کامل مطالعه کرده و تمامی موارد را می‌پذیرد.'
].map(function(t,i){ return toFarsiNum(i+1) + ') ' + t; }).join('\n');
var DEFAULT_RECEIPT_IMPORTANT_NOTE = '⚠️ بسیار مهم: بعد از طراحی، ۲ ماه برای تأیید نهایی فرصت دارید؛ در صورت عدم پیگیری، حتی اگر تسویه کامل انجام شده باشد، مجدد افزایش نرخ به شما تعلق می‌گیرد. کد خود را در سایت جستجو کنید و از وضعیت خدمات خود اطلاع پیدا کنید و یا پیامک‌های خود را از شماره 09103152393 بررسی کنید؛ برای شما پیامک ارسال می‌شود.';
function buildReceiptFormHTML(r, code, visitCount) {
var studioName = 'آتلیه فرشتگان';
var dp = (r.date || '').split('-');
var dateStr = dp.length === 3 ? (toFarsiNum(dp[0]) + '/' + toFarsiNum(dp[1]) + '/' + toFarsiNum(dp[2])) : '-';
var nameRaw = r.childNameFa || r.childName || '-';
var nameEn = r.childNameEn || '';
var nameFull = esc2(nameRaw) + (nameEn ? ' / ' + esc2(nameEn) : '');
var ageHtml = calcChildAgeText(r.birthYear, r.birthMonth, r.birthDay);
var phone1 = r.phone1 || '-';
var phone2 = r.phone2 || '';
var codeStr = toFarsiNum(code);
var totalVisitsAll = 0;
totalVisitsAll = parseInt(visitCount, 10) || 0; // کل مراجعات همین مشتری (بر اساس شماره موبایل ۱)
var visitStr = String(visitCount) + '/9'
+ (totalVisitsAll ? ' <span style="white-space:nowrap;font-weight:800">&gt; ' + String(totalVisitsAll) + '</span>' : '');
function getStudioRuleLines() {
if (typeof window.RECEIPT_FORM_RULES_TEXT === 'string' && window.RECEIPT_FORM_RULES_TEXT.trim()) {
return window.RECEIPT_FORM_RULES_TEXT.split('\n');
}
var items = document.querySelectorAll('#rules-box ol li');
if (items.length) {
return Array.prototype.map.call(items, function (li) { return li.textContent.trim(); });
}
return DEFAULT_RECEIPT_RULES;
}
var socialHtml;
var socialAnswerPlain;
if (r.socialMedia === 'بله') {
socialHtml = '<b style="font-size:13px">✅ بله، موافقم</b>';
socialAnswerPlain = '✅ بله، موافقم';
} else if (r.socialMedia === 'خیر') {
socialHtml = '<b style="font-size:13px">❌ خیر، مخالفم</b>';
socialAnswerPlain = '❌ خیر، مخالفم';
} else {
socialHtml = '<b style="font-size:13px">— نامشخص —</b>';
socialAnswerPlain = '— نامشخص —';
}
var phonesHtml = esc2(phone1) + (phone2 ? '<br>' + esc2(phone2) : '');
var infoTable = '<table class="rf-info-table"><tr>'
+ '<td style="width:13%"><b>تعداد مراجعه</b>' + visitStr + '</td>'
+ '<td style="width:11%"><b>تاریخ عکس‌برداری</b>' + dateStr + '</td>'
+ '<td class="rf-code-cell" style="width:11%"><b>کد</b>' + codeStr + '</td>'
+ '<td style="width:16%"><b>تاریخ تولد</b>' + ageHtml + '</td>'
+ '<td class="rf-phone-cell" style="width:16%" dir="ltr"><b>شماره تماس</b>' + phonesHtml + '</td>'
+ '<td class="rf-name-cell" style="width:33%"><b>نام و نام‌خانوادگی</b>' + nameFull + '</td>'
+ '</tr></table>';
var extraChildrenForForm = _getAllChildrenOf(r).slice(1);
var extraChildrenHtml = '';
if (extraChildrenForForm.length) {
var extraItemsHtml = extraChildrenForForm.map(function(c, i) {
var cAge = calcChildAgeText(c.birthYear, c.birthMonth, c.birthDay);
var cName = c.name ? esc2(c.name) : ('فرزند ' + (i + 2));
var cGenderIcon = c.gender === 'دختر' ? '👧' : '👦';
return cGenderIcon + ' ' + cName + ' (' + cAge + ')';
}).join(' | ');
extraChildrenHtml = '<div style="border:1.3px solid #000;border-radius:4px;padding:3px 7px;margin-bottom:6px;font-size:9px;font-weight:700;line-height:1.5">👶 فرزند دیگر: ' + extraItemsHtml + '</div>';
}
var _topNotes = (r.notes || '').trim();
if (_topNotes === 'قفل‌شده توسط مدیر') _topNotes = '';
var notesTopHtml = _topNotes ? '<div style="border:1.3px solid #000;border-radius:4px;padding:3px 7px;margin-bottom:6px;font-size:9px;font-weight:700;line-height:1.5;white-space:pre-line">📝 توضیحات: ' + esc2(_topNotes) + '</div>' : '';
var mainHead = '<tr>'
+ '<th class="rf-col-bg">بکگراند</th>'
+ '<th class="rf-col-spec">توضیحات</th>'
+ '<th class="rf-col-price">قیمت</th>'
+ '<th class="rf-col-ghab">قاب</th>'
+ '<th class="rf-col-shasi">شاسی</th>'
+ '<th class="rf-col-fprice">قیمت قاب/شاسی</th>'
+ '<th class="rf-col-paper">جنس کاغذ</th>'
+ '<th class="rf-col-size">سایز عکس</th>'
+ '<th class="rf-col-desc">مشخصات عکس</th>'
+ '</tr>';
var mainRows = '';
var mainRowCount = (parseInt(r.photoCount, 10) || 0) + 3;
if (mainRowCount < 4) mainRowCount = 8;
for (var i = 0; i < mainRowCount; i++) {
mainRows += '<tr>'
+ '<td contenteditable="true"></td>'
+ '<td contenteditable="true" style="text-align:right"></td>'
+ '<td contenteditable="true"></td>'
+ '<td contenteditable="true" class="rf-tick"></td>'
+ '<td contenteditable="true" class="rf-tick"></td>'
+ '<td contenteditable="true"></td>'
+ '<td contenteditable="true"></td>'
+ '<td contenteditable="true"></td>'
+ '<td contenteditable="true"></td>'
+ '</tr>';
}
var mainTable = '<table class="rf-main-table"><thead>' + mainHead + '</thead><tbody>' + mainRows + '</tbody></table>';
var moneyTable = '<table class="rf-money-table"><tr>'
+ '<td class="rf-money-total"><b>قیمت کل</b><span contenteditable="true">&nbsp;</span></td>'
+ '<td class="rf-money-deposit"><b>بیعانه</b><span contenteditable="true">&nbsp;</span></td>'
+ '<td class="rf-money-remain"><b>باقیمانده</b><span contenteditable="true">&nbsp;</span></td>'
+ '<td class="rf-money-discount"><b>تخفیف</b><span contenteditable="true">&nbsp;</span></td>'
+ '</tr></table>';
var signBox = '<div class="rf-sign-box-wrap"><div class="rf-sign-box"><div class="rf-sign-line"></div>امضای مشتری</div></div>';
var receiptImportantText = ((typeof dynamicSectionsData !== 'undefined' && dynamicSectionsData && dynamicSectionsData.receipt_important_note) || '').trim() || DEFAULT_RECEIPT_IMPORTANT_NOTE;
var receiptBottom = '<div class="rf-receipt-bottom">'
+ '<div class="rf-rb-row rf-rb-row-main">'
+ '<span><b>نام و نام‌خانوادگی:</b> ' + nameFull + '</span>'
+ '<span><b>کد:</b> ' + codeStr + '</span>'
+ '<span><b>تاریخ:</b> ' + dateStr + '</span>'
+ '<span><b>بیعانه:</b> <span class="rf-bottom-deposit" contenteditable="true" style="display:inline-block;min-width:90px;border-bottom:1.2px dotted #000">&nbsp;</span> تومان</span>'
+ '</div>'
+ '<div class="rf-rb-row"><b>توضیحات:</b> <span class="rf-bottom-desc" contenteditable="true" style="display:inline-block;min-width:70%">' + '&nbsp;' + '</span></div>'
+ '<div class="rf-rb-row" style="font-size:10px;line-height:1.5;font-weight:800;text-align:justify;text-align-last:justify;-webkit-text-align-last:justify;width:100%;display:block;max-height:30px;overflow:hidden">' + esc2(receiptImportantText) + '</div>'
+ '<div class="rf-rb-footer">' + esc2(studioName) + ' &nbsp;|&nbsp; ' + esc2('09103152393') + ' &nbsp;|&nbsp; Www.fereshteganphoto.ir</div>'
+ '</div>';
var socialBlock = '';
var rawRuleLines = getStudioRuleLines();
var socialGroupPos = -1;
for (var si = 0; si < rawRuleLines.length; si++) {
if (rawRuleLines[si].indexOf('فضای مجازی') !== -1) { socialGroupPos = si; break; }
}
var mergedLines = rawRuleLines.slice();
if (socialGroupPos !== -1) {
mergedLines[socialGroupPos] = mergedLines[socialGroupPos] + ' — پاسخ مشتری: ' + socialAnswerPlain;
}
var rulesHtml;
if (socialGroupPos !== -1) {
var beforeLines = mergedLines.slice(0, socialGroupPos);
var afterLines = mergedLines.slice(socialGroupPos + 1);
var beforeText = beforeLines.map(function (t, i) { return toFarsiNum(i + 1) + ') ' + t; }).join('\n');
var socialNum = toFarsiNum(socialGroupPos + 1);
var afterText = afterLines.map(function (t, i) { return toFarsiNum(i + socialGroupPos + 2) + ') ' + t; }).join('\n');
var socialBoxHtml = '<div style="border:1.3px solid #000;border-radius:4px;padding:4px 7px;margin:3px 0;font-size:9px;line-height:1.5;white-space:pre-line;text-align:justify">' + esc2(socialNum + ') ' + mergedLines[socialGroupPos]) + '</div>';
rulesHtml = '<div class="rf-rules" contenteditable="true">' + esc2(beforeText) + '</div>'
+ socialBoxHtml
+ '<div class="rf-rules" contenteditable="true">' + esc2(afterText) + '</div>';
} else {
var rulesText = mergedLines.map(function (t, i) { return toFarsiNum(i + 1) + ') ' + t; }).join('\n');
rulesHtml = '<div class="rf-rules" contenteditable="true">' + esc2(rulesText) + '</div>';
}
var fullPage =
'<div class="receipt-form-page">'
+ '<div class="rf-top-title" contenteditable="true">' + esc2(studioName) + ' _ 0466633118</div>'
+ infoTable
+ extraChildrenHtml
+ notesTopHtml
+ mainTable
+ moneyTable
+ '<div class="rf-section-title" contenteditable="true">قوانین و مقررات آتلیه</div>'
+ rulesHtml
+ signBox
+ receiptBottom
+ '</div>';
return fullPage;
}
function _rfToNum(t) {
var en = String(t || '').replace(/[۰-۹]/g, function(d){ return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }).replace(/[٠-٩]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[^\d]/g, '');
return en ? parseInt(en, 10) : 0;
}
function _rfFmt(n) {
return toFarsiNum(String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
}
function _rfPct(t) {
var en = String(t || '').replace(/[۰-۹]/g, function(d){ return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }).replace(/[٠-٩]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/٫/g, '.');
var m = en.match(/\d+(?:\.\d+)?/);
return m ? parseFloat(m[0]) : 0;
}
function _rfSetupEditing(content) {
if (!document.getElementById('rf-edit-style')) {
var st = document.createElement('style');
st.id = 'rf-edit-style';
st.textContent = '@media screen{#receipt-form-content .receipt-form-page [contenteditable="true"]{cursor:text;outline:none}#receipt-form-content .receipt-form-page .rf-tick{cursor:pointer}#receipt-form-content .receipt-form-page [contenteditable="true"]:hover{background:#f0f9ff !important}#receipt-form-content .receipt-form-page [contenteditable="true"]:focus{background:#fef9c3 !important;box-shadow:inset 0 0 0 1.5px #0ea5e9}}';
document.head.appendChild(st);
}
var tot = content.querySelector('.rf-money-total span');
var dep = content.querySelector('.rf-money-deposit span');
var rem = content.querySelector('.rf-money-remain span');
var dis = content.querySelector('.rf-money-discount span');
var bdep = content.querySelector('.rf-bottom-deposit');
var bdesc = content.querySelector('.rf-bottom-desc');
var rows = content.querySelectorAll('.rf-main-table tbody tr');
if (!tot || !dep || !rem || !dis) return;
var NBSP = '\u00a0';
// ستون‌ها از راست: 0 بکگراند، 1 توضیحات، 2 قیمت، 3 قاب، 4 شاسی، 5 قیمت قاب/شاسی، 6 جنس کاغذ، 7 سایز، 8 مشخصات
var C_SPEC = 1, C_PRICE = 2, C_GHAB = 3, C_SHASI = 4, C_FPRICE = 5, C_PAPER = 6, C_SIZE = 7, C_DESC = 8;
var totManual = false, remManual = false, bdepManual = false, bdescManual = false;

function isNumericText(t) { return /\d|[۰-۹٠-٩]/.test(t) && /^[\d۰-۹٠-٩,،٬\s]+$/.test(t); }
function fmtLive(el) {
var t = el.textContent;
if (!isNumericText(t)) return;
var nt = _rfFmt(_rfToNum(t));
if (nt === t) return;
el.textContent = nt;
try {
var rg = document.createRange(); rg.selectNodeContents(el); rg.collapse(false);
var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg);
} catch (e) {}
}
function setNum(el, n, keepEmpty) { el.textContent = (n || keepEmpty) ? _rfFmt(n) : NBSP; }
function hasPercent(t) { return /[%٪]/.test(t); }

// مبلغ تخفیف: عدد معمولی، یا درصدی از «قیمت کل منهای بیعانه»
function discountAmount() {
var base = Math.max(_rfToNum(tot.textContent) - _rfToNum(dep.textContent), 0);
var t = dis.textContent;
if (hasPercent(t)) return Math.round(base * _rfPct(t) / 100);
if (dis.dataset.pct) {
var amt = Math.round(base * parseFloat(dis.dataset.pct) / 100);
dis.textContent = amt ? _rfFmt(amt) : NBSP;
return amt;
}
return _rfToNum(t);
}
function recalcRemain() {
var x = discountAmount();
if (remManual) return;
var t = _rfToNum(tot.textContent), d = _rfToNum(dep.textContent);
rem.textContent = (t || d) ? _rfFmt(Math.max(t - d - x, 0)) : NBSP;
}
function recalcTotal() {
if (totManual) return;
var sum = 0;
Array.prototype.forEach.call(rows, function (tr) {
sum += _rfToNum(tr.children[C_PRICE] ? tr.children[C_PRICE].textContent : '');
sum += _rfToNum(tr.children[C_FPRICE] ? tr.children[C_FPRICE].textContent : '');
});
setNum(tot, sum);
}
function cellText(c, i) { return c[i] ? c[i].textContent.replace(/\u00a0/g, ' ').trim() : ''; }
function syncDesc() {
if (!bdesc || bdescManual) return;
var out = [];
Array.prototype.forEach.call(rows, function (tr) {
var c = tr.children, parts = [];
[C_SIZE, C_DESC, C_PAPER, C_GHAB, C_SHASI, C_SPEC].forEach(function (i) {
var v = cellText(c, i);
if (v === '✔') v = (i === C_GHAB) ? 'قاب' : (i === C_SHASI) ? 'شاسی' : v;
if (v) parts.push(v);
});
if (parts.length) out.push(parts.join(' - '));
});
bdesc.textContent = out.length ? out.join(' | ') : NBSP;
}

Array.prototype.forEach.call(rows, function (tr) {
tr.addEventListener('input', function (e) {
var td = e.target.closest ? e.target.closest('td') : null;
if (!td) return;
var idx = Array.prototype.indexOf.call(tr.children, td);
if (idx === C_PRICE || idx === C_FPRICE) { fmtLive(td); recalcTotal(); recalcRemain(); }
if ([C_SPEC, C_GHAB, C_SHASI, C_PAPER, C_SIZE, C_DESC].indexOf(idx) !== -1) syncDesc();
});
// تیک ✔ قاب و شاسی: یک کلیک روی خانهٔ خالی = ✔ ، کلیک روی ✔ = پاک
tr.addEventListener('click', function (e) {
var td = e.target.closest ? e.target.closest('td') : null;
if (!td) return;
var idx = Array.prototype.indexOf.call(tr.children, td);
if (idx !== C_GHAB && idx !== C_SHASI) return;
var t = td.textContent.replace(/\u00a0/g, '').trim();
if (t === '') { td.textContent = '✔'; syncDesc(); }
else if (t === '✔') { td.textContent = ''; syncDesc(); }
});
});
tot.addEventListener('input', function () { totManual = true; fmtLive(tot); recalcRemain(); });
dep.addEventListener('input', function () {
fmtLive(dep);
if (bdep && !bdepManual) setNum(bdep, _rfToNum(dep.textContent));
recalcRemain();
});
dis.addEventListener('input', function () {
if (!hasPercent(dis.textContent)) delete dis.dataset.pct;
fmtLive(dis);
recalcRemain();
});
// وقتی خانهٔ تخفیف را با درصد پر کردید (مثلاً 10%) و از آن بیرون رفتید، به مبلغ تبدیل می‌شود
dis.addEventListener('blur', function () {
if (hasPercent(dis.textContent)) {
var p = _rfPct(dis.textContent);
var base = Math.max(_rfToNum(tot.textContent) - _rfToNum(dep.textContent), 0);
var amt = Math.round(base * p / 100);
dis.dataset.pct = String(p);
dis.textContent = amt ? _rfFmt(amt) : NBSP;
recalcRemain();
}
});
rem.addEventListener('input', function () { remManual = true; fmtLive(rem); });
if (bdep) bdep.addEventListener('input', function () { bdepManual = true; fmtLive(bdep); });
if (bdesc) bdesc.addEventListener('input', function () { bdescManual = true; });
}
function openReceiptForm(r, code, visitCount) {
var content = document.getElementById('receipt-form-content');
var overlay = document.getElementById('receipt-form-overlay');
if (!content || !overlay) return;
content.innerHTML = buildReceiptFormHTML(r, code, visitCount);
try { _rfSetupEditing(content); } catch(e) { console.error(e); }
overlay.style.display = 'block';
window._currentReceiptMeta = {
name: r.childNameFa || r.childName || 'مشتری',
nameEn: r.childNameEn || '',
code: code,
phone1: r.phone1 || '',
phone2: r.phone2 || '',
date: r.date || '',
birthYear: r.birthYear || '',
birthMonth: r.birthMonth || '',
birthDay: r.birthDay || ''
};
}
function closeReceiptFormPopup() {
var overlay = document.getElementById('receipt-form-overlay');
if (overlay) overlay.style.display = 'none';
}
function printReceiptForm() {
window.print();
}
function buildReceiptFileName(ext) {
var meta = window._currentReceiptMeta || {};
var nameRaw = meta.name || 'مشتری';
var nameEn = (meta.nameEn || (isPersianText(nameRaw) ? transliterateFa(nameRaw) : nameRaw)).replace(/\s+/g,' ').trim();
var phone1 = meta.phone1 || '';
var phone2 = meta.phone2 || phone1;
var dp = (meta.date || '').split('-');
var dateStr = dp.length === 3 ? (dp[0] + '.' + dp[1] + '.' + dp[2]) : '';
var parts = [String(meta.code || ''), nameEn, phone1, phone2];
if (dateStr) parts.push(dateStr);
return parts.join(' _ ') + (ext ? '.' + ext : '');
}
function copyReceiptFolderName(btn) {
var folderName = buildReceiptFileName();
var doToast = function(ok) {
showCopyToast(ok ? '✅ نام پوشه کپی شد' : '❌ کپی انجام نشد');
};
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(folderName).then(function(){ doToast(true); }).catch(function(){
var ta = document.createElement('textarea');
ta.value = folderName; ta.style.position = 'fixed'; ta.style.opacity = '0';
document.body.appendChild(ta); ta.focus(); ta.select();
try { document.execCommand('copy'); doToast(true); } catch(e) { doToast(false); }
document.body.removeChild(ta);
});
} else {
var ta2 = document.createElement('textarea');
ta2.value = folderName; ta2.style.position = 'fixed'; ta2.style.opacity = '0';
document.body.appendChild(ta2); ta2.focus(); ta2.select();
try { document.execCommand('copy'); doToast(true); } catch(e) { doToast(false); }
document.body.removeChild(ta2);
}
}
function downloadReceiptForm() {
var content = document.getElementById('receipt-form-content');
if (!content) return;
var standaloneCss = ''
+ '*{box-sizing:border-box;margin:0;padding:0;}'
+ 'table{border-collapse:collapse;}'
+ 'body{margin:0;padding:16px;background:#fff;font-family:Vazirmatn,Tahoma,Arial,sans-serif;}'
+ '.receipt-form-page{width:100%;max-width:760px;margin:0 auto;background:#fff;color:#000;padding:12px 16px;box-sizing:border-box;direction:rtl;}'
+ '.receipt-form-page *{color:#000 !important;background:transparent !important;}'
+ '.rf-top-title{text-align:center;font-weight:900;font-size:1.4rem;border:2px solid #000;border-radius:8px;padding:7px;margin-bottom:8px;letter-spacing:0.5px;}'
+ '.rf-info-table{width:100%;border-collapse:collapse;margin-bottom:6px;table-layout:fixed;}'
+ '.rf-info-table td{border:1.3px solid #000;padding:4px 6px;font-size:0.85rem;text-align:center;vertical-align:middle;min-height:36px;}'
+ '.rf-info-table td b{display:block;font-size:0.72rem;font-weight:700;margin-bottom:2px;}'
+ '.rf-info-table td.rf-name-cell{font-size:0.92rem;font-weight:800;}'
+ '.rf-info-table td.rf-code-cell{font-size:1.5rem;font-weight:900;}'
+ '.rf-info-table td.rf-phone-cell{font-size:0.78rem;font-weight:700;line-height:1.35;}'
+ '.rf-main-table{width:100%;border-collapse:collapse;margin-bottom:7px;}'
+ '.rf-main-table th,.rf-main-table td{border:1.2px solid #000;font-size:0.82rem;text-align:center;padding:3px 4px;}'
+ '.rf-main-table th{font-weight:900;font-size:0.8rem;padding:8px 2px;}'
+ '.rf-main-table tbody tr{height:38px;}'
+ '.rf-main-table .rf-col-desc{width:13%;}'
+ '.rf-main-table .rf-col-fprice{width:9%;}'
+ '.rf-main-table .rf-col-bg{width:9%;}'
+ '.rf-main-table .rf-col-shasi,.rf-main-table .rf-col-ghab{width:4%;}'
+ '.rf-main-table .rf-col-size,.rf-main-table .rf-col-paper{width:11%;}'
+ '.rf-main-table .rf-col-price{width:10%;}'
+ '.rf-main-table .rf-col-spec{width:29%;}'
+ '.rf-money-table{width:100%;border-collapse:collapse;margin-bottom:8px;}'
+ '.rf-money-table td{border:1.3px solid #000;text-align:center;padding:7px 4px;font-size:0.85rem;vertical-align:middle;}'
+ '.rf-money-table td b{display:block;font-size:0.76rem;margin-bottom:3px;}'
+ '.rf-money-table .rf-money-deposit{width:50%;}'
+ '.rf-money-table .rf-money-total,.rf-money-table .rf-money-remain,.rf-money-table .rf-money-discount{width:16.67%;}'
+ '.rf-section-title{font-weight:900;font-size:0.9rem;margin:6px 0 4px;}'
+ '.rf-rules{font-size:9px;line-height:1.5;white-space:pre-line;text-align:justify;}'
+ '.rf-sign-box-wrap{display:flex;justify-content:flex-end;margin-top:4px;margin-bottom:3mm;}'
+ '.rf-sign-box{width:4cm;text-align:center;font-size:0.78rem;font-weight:700;}'
+ '.rf-sign-box .rf-sign-line{width:100%;height:1.6cm;border-bottom:1.3px solid #000;margin-bottom:4px;}'
+ '.rf-receipt-bottom{border:1.5px solid #000;border-radius:8px;padding:10px 14px;font-size:0.95rem;box-sizing:border-box;margin-top:0;}'
+ '.rf-receipt-bottom .rf-rb-row{font-size:1rem;margin-bottom:7px;}'
+ '.rf-receipt-bottom .rf-rb-row-main{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;}'
+ '.rf-receipt-bottom .rf-rb-row b{font-weight:800;}'
+ '.rf-receipt-bottom .rf-rb-footer{margin-top:7px;padding-top:7px;border-top:1px dashed #555;font-size:0.85rem;font-weight:700;text-align:center;}'
+ 'body{margin:0;}'
+ '@media print{.receipt-form-page{max-width:none !important;width:100% !important;padding:0 !important;page-break-after:avoid;page-break-inside:avoid;}@page{size:A4;margin:5mm;}}';
var fullHtml = '<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8">'
+ '<title>فرم رسید</title><style>' + standaloneCss + '</style></head><body>'
+ content.innerHTML + '</body></html>';
var blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
var url = URL.createObjectURL(blob);
var a = document.createElement('a');
a.href = url;
a.download = buildReceiptFileName('html');
document.body.appendChild(a);
a.click();
document.body.removeChild(a);
setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
}
function saveReceiptContact() {
var meta = window._currentReceiptMeta || {};
var phone1 = meta.phone1 || '';
var phone2 = meta.phone2 || '';
if (!phone1 && !phone2) { alert('شماره تماسی برای ذخیره ثبت نشده است.'); return; }
var displayName = (meta.nameEn || meta.name || 'Customer').trim();
var codePart = meta.code ? String(meta.code) : '';
var datePart = meta.date ? String(meta.date).replace(/-/g, '.') : '';
var phone2Part = (phone2 && phone2 !== phone1) ? ' _ ' + phone2 : '';
var contactName = '#' + (codePart ? ' ' + codePart : '') + ' _ ' + displayName + ' _ ' + (phone1 || phone2) + phone2Part + (datePart ? ' _ ' + datePart : '');
var bd = _buildBdayData(meta.birthYear, meta.birthMonth, meta.birthDay);
var telLines = '';
if (phone1) telLines += '\r\nTEL;TYPE=CELL,PREF:' + phone1;
if (phone2 && phone2 !== phone1) telLines += '\r\nTEL;TYPE=CELL:' + phone2;
var vcard = 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:' + contactName + telLines + bd.bdayLine + '\r\nEND:VCARD';
var filename = contactName.replace(/[\\/:*?"<>|]/g, '') + '.vcf';
try {
var blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' });
var url  = URL.createObjectURL(blob);
var a    = document.createElement('a');
a.href     = url;
a.download = filename;
document.body.appendChild(a);
a.click();
setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 1000);
} catch(e) {
var dataUri = 'data:text/vcard;charset=utf-8,' + encodeURIComponent(vcard);
var a2 = document.createElement('a');
a2.href = dataUri;
a2.download = filename;
document.body.appendChild(a2);
a2.click();
a2.remove();
}
}
function shareReceiptForm() {
var content = document.getElementById('receipt-form-content');
if (!content) return;
if (navigator.share) {
navigator.share({
title: buildReceiptFileName(''),
text: content.innerText.slice(0, 500)
}).catch(function(){});
} else {
alert('قابلیت اشتراک‌گذاری مستقیم در این مرورگر موجود نیست. می‌توانید از دکمه «دانلود» یا «چاپ» استفاده کنید.');
}
}
function togglePassVis(inputId, btnId) {
var inp = document.getElementById(inputId);
var btn = document.getElementById(btnId);
if (!inp) return;
if (inp.type === 'password') {
inp.type = 'text';
if (btn) btn.textContent = '🙈';
} else {
inp.type = 'password';
if (btn) btn.textContent = '👁';
}
}
async function changeAdminPass() {
var p     = document.getElementById('new-pass').value.trim();
var p2    = document.getElementById('new-pass-confirm').value.trim();
var msgEl = document.getElementById('pass-msg');
if (!p || p.length < 6) {
msgEl.innerHTML = '<div class="alert alert-error">⚠️ رمز باید حداقل ۶ کاراکتر باشد</div>';
return;
}
if (p !== p2) {
msgEl.innerHTML = '<div class="alert alert-error">⚠️ رمز جدید و تکرار آن یکسان نیستند</div>';
return;
}
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ذخیره...</div>';
try {
var _s = _sbGetSession();
if (!_s || !_s.access_token) throw new Error('نشست ورود معتبر نیست؛ دوباره وارد شوید');
var _r = await fetch(SUPA_URL + '/auth/v1/user', {
method: 'PUT',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + _s.access_token },
body: JSON.stringify({ password: p })
});
if (!_r.ok) { var _t = await _r.text(); throw new Error(_t || 'خطای سرور'); }
window._sbStoreBiometricRefresh();
msgEl.innerHTML = '<div class="alert alert-success">✅ رمز با موفقیت تغییر کرد</div>';
document.getElementById('new-pass').value = '';
document.getElementById('new-pass-confirm').value = '';
setTimeout(function() { msgEl.innerHTML = ''; }, 3000);
} catch(e) {
msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + e.message + '</div>';
}
}
function waitForFb(fnName) {
return function() {
var args = arguments;
if (typeof window[fnName] === 'function') {
return window[fnName].apply(null, args);
}
return new Promise(function(resolve, reject) {
var tries = 0;
var iv = setInterval(function() {
if (typeof window[fnName] === 'function') {
clearInterval(iv);
window[fnName].apply(null, args).then(resolve).catch(reject);
} else if (++tries > 40) {
clearInterval(iv);
reject(new Error('Firebase آماده نیست. لطفاً صفحه را رفرش کنید.'));
}
}, 200);
});
};
}
var DEFAULT_RESERVATION_RULES_TEXT = [
'از آنجا که انتخاب نهایی طرح با شماست، هرگونه ایراد به طراحی پس از چاپ قابل پذیرش نخواهد بود و پس از ثبت سفارش و صدور این فاکتور، امکان تغییر یا لغو چاپ عکس‌ها وجود ندارد.',
'فقط موارد قیدشده در فاکتور معتبر است؛ هرگونه توافق شفاهی (تلفنی، پیامکی و...) خارج از متن این فاکتور معتبر نیست.',
'در صورت مفقود شدن رسید تحویل‌شده، تمام مفاد این فاکتور مورد تأیید شماست و ممکن است برای هرگونه تغییر، سفارشات قبلی به‌صورت خط‌خوردگی اعمال شود.',
'تغییرات غیراصولی (مانند سایز، رنگ چشم یا صورت) صرفاً با درخواست شما انجام می‌شود.',
'هرگونه ایراد یا ادعای مخدوش شدن خدمات پس از تحویل قابل قبول نیست؛ آتلیه فرشتگان هیچ‌گونه مسئولیتی در قبال مفقود یا خرابی وسایل شخصی شما ندارد و هزینه خسارت به وسایل آتلیه به عهده شماست.',
'کلیه اطلاع‌رسانی‌های آتلیه از طریق پیامک به شماره 09103152393 و سایت رسمی آتلیه انجام می‌شود.',
'عکس‌های کودک شما به فضای مجازی آتلیه منتقل می‌شود (فقط در صورت تأیید شما).',
'آتلیه حق دارد هر زمان تخفیف‌های اعمال‌شده را لغو کند.',
'دریافت فایل خام منوط به توافق با آتلیه و پرداخت هزینه جداگانه است.',
'از وجود دوربین مداربسته در محل عکاسی مطلع هستم.',
'عکاسی در مجالس، باغ و... مشمول شرایط جداگانه است؛ هزینه هر شات عکاسی بدون ادیت طبق نرخ‌نامه و با ادیت طبق رزولوشن مشخص محاسبه می‌شود.',
'جریمه لغو رزرو: یک روز قبل ۳۰۰,۰۰۰ تومان — روز عکاسی ۶۰۰,۰۰۰ تومان؛ مالیات بر ارزش افزوده: عودت وجه شامل کسر ۱۲٪ خواهد بود.',
'کلیه خدمات آتلیه به مدت ۳ ماه اعتبار دارد و آتلیه می‌تواند پس از ۳ ماه خدمات شما را حذف کند.',
'با آگاهی کامل از شرایط اقدام به ثبت سفارش کرده‌ام. مدت زمان تحویل سفارشات: ۳ ماه.',
'این فاکتور برای آتلیه تنظیم شده است و کلیه سفارشات طبق همین فاکتور انجام می‌شود.',
'در صورت قطع یا اختلال در اینترنت، کلیه خدمات به حالت تعلیق درخواهد آمد.',
'اینجانب __________________________________ متعهد می‌شوم کلیه مراحل پیگیری سفارش خود را صرفاً از طریق سایت www.fereshteganphoto.ir انجام دهم. اذعان دارم که هیچ تماس یا پیامی از سوی آتلیه دریافت نخواهم کرد و هرگونه قصور در پیگیری، ساقط‌کننده حق اعتراض و ادعای خسارت است.',
'⚠️ بسیار مهم: بعد از طراحی، ۲ ماه برای تأیید نهایی فرصت دارید؛ در صورت عدم پیگیری، حتی اگر تسویه کامل انجام شده باشد، مجدد افزایش نرخ به شما تعلق می‌گیرد. کد خود را در سایت جستجو کنید و از وضعیت خدمات خود اطلاع پیدا کنید و یا پیامک‌های خود را از شماره 09103152393 بررسی کنید؛ برای شما پیامک ارسال می‌شود.',
'تمامی متن چاپی و دست‌نویس این فاکتور و قرارداد را به‌طور کامل رؤیت کردم و تمامی موارد فوق را می‌پذیرم.'
].join('\n');
/* متن پیش‌فرض پیامک تشکر — بعد از ثبت «تحویل داده شد» (دکمه گرد D)، قابل تغییر از پنل مدیریت */
var DEFAULT_DELIVERY_THANKS_SMS = 'از اینکه آتلیه فرشتگان رو انتخاب کردید سپاسگزاریم 🌹\nWww.fereshteganphoto.ir';
function buildDeliveryThanksSms() {
var d = dynamicSectionsData || {};
return (d.delivery_thanks_sms && d.delivery_thanks_sms.trim()) ? d.delivery_thanks_sms : DEFAULT_DELIVERY_THANKS_SMS;
}
function renderRulesBoxList(rulesText) {
var box = document.getElementById('rules-box');
if (!box) return;
var ol = box.querySelector('ol');
if (!ol) return;
var lines = String(rulesText || '').split('\n').map(function(t){ return t.trim(); }).filter(Boolean);
if (!lines.length) return;
ol.innerHTML = lines.map(function(t){ return '<li>' + esc(t) + '</li>'; }).join('');
}
var APP_SECTIONS = [
{ key: 'splash_title',    label: 'عنوان صفحه اسپلش (خوش‌آمدگویی)', icon: '🎬', type: 'text',     placeholder: 'به آتلیه فرشتگان' },
{ key: 'splash_phone',    label: 'شماره تلفن روی اسپلش', icon: '📱', type: 'text',     placeholder: '09103152393' },
{ key: 'header_title',    label: 'عنوان اصلی هدر', icon: '📸', type: 'text',     placeholder: 'آتلیه فرشتگان' },
{ key: 'header_subtitle', label: 'زیرعنوان هدر', icon: '📝', type: 'text',     placeholder: 'رزرو آنلاین نوبت عکاسی' },
{ key: 'header_phone',    label: 'شماره تلفن هدر', icon: '📞', type: 'text',     placeholder: '09103152393' },
{ key: 'header_instagram',label: 'آیدی اینستاگرام هدر', icon: '📷', type: 'text',     placeholder: '@fereshteganphoto' },
{ key: 'welcome_title',   label: 'عنوان صفحه خوش‌آمد', icon: '🏠', type: 'text',     placeholder: 'آتلیه فرشتگان' },
{ key: 'welcome_subtitle',label: 'زیرعنوان صفحه خوش‌آمد', icon: '💬', type: 'text',     placeholder: 'خوش آمدید' },
{ key: 'welcome_slogan',  label: 'شعار صفحه خوش‌آمد', icon: '✨', type: 'text',     placeholder: 'دنیای کودکانتان را با ما به تصویر بکشید' },
{ key: 'reservation_rules', label: 'کل قوانین فرم رزرو و رسید (هر بند در یک خط جدید)', icon: '📋', type: 'textarea', placeholder: 'قوانین را اینجا بنویسید — هر بند در یک خط جدید' },
{ key: 'receipt_important_note', label: 'متن «بسیار مهم» پایین فرم رسید (زیر نام و مشخصات)', icon: '⚠️', type: 'textarea', placeholder: 'خالی = متن پیش‌فرض' },
{ key: 'payment_account', label: 'شماره حساب / کارت پرداخت', icon: '💳', type: 'text',     placeholder: '6219861034678430' },
{ key: 'payment_name',    label: 'نام صاحب حساب', icon: '👤', type: 'text',     placeholder: 'محسن مهدیان آرا' },
{ key: 'photo_duration',  label: 'مدت زمان هر نوبت عکاسی (دقیقه)', icon: '⏱️', type: 'text',     placeholder: '15' },
{ key: 'price_per_photo', label: 'قیمت پایه هر عکس (تومان)', icon: '💰', type: 'text',     placeholder: '150000' },
{ key: 'vip_price',       label: 'قیمت اضافه VIP (تومان)', icon: '⭐', type: 'text',     placeholder: '20000' },
{ key: 'sendfile_intro',  label: 'متن راهنمای ارسال فایل به آتلیه', icon: '📤', type: 'textarea', placeholder: 'از طریق یکی از پیام‌رسان‌های زیر می‌توانید فایل‌های خود را ارسال کنید' },
{ key: 'filerequest_intro', label: 'متن راهنمای دریافت فایل عکس', icon: '📸', type: 'textarea', placeholder: 'برای دریافت فایل عکس‌های خود ابتدا...' },
{ key: 'custom_notice',   label: 'اطلاعیه ویژه (نمایش در صفحه اصلی)', icon: '📢', type: 'textarea', placeholder: 'متن اطلاعیه را اینجا بنویسید (خالی = نمایش نده)' },
{ key: 'app_version',     label: 'ورژن برنامه (دستی — خالی = خودکار)', icon: '🏷️', type: 'text', placeholder: 'مثال: Ver.1.0.5' },
{ key: 'studio_founded',  label: 'تاریخ شروع و راه‌اندازی آتلیه (شمسی — مثال: 1398-06-01)', icon: '🏛️', type: 'text', placeholder: '1398-06-01' },
{ key: 'support_chat_link', label: 'لینک چت مستقیم پشتیبانی (ایتا / تلگرام / واتساپ...)', icon: '💬', type: 'text', placeholder: 'https://eitaa.com/ERFANMAHDIANARA' },
{ key: 'delivery_thanks_sms', label: 'متن پیامک تشکر بعد از ثبت «تحویل داده شد» (دکمه گرد D)', icon: '🌹', type: 'textarea', placeholder: 'از اینکه آتلیه فرشتگان رو انتخاب کردید سپاسگزاریم 🌹\nWww.fereshteganphoto.ir' }
];
var dynamicSectionsData = {};
function loadDynamicSections() {
waitForFb('_fbGetSiteSettings')().then(function(s) {
dynamicSectionsData = s || {};
renderAdminDynamicSections();
applyDynamicSections();
}).catch(function(){
renderAdminDynamicSections();
});
}
function renderAdminDynamicSections() {
var wrap = document.getElementById('admin-dynamic-sections-wrap');
if (!wrap) return;
wrap.innerHTML = APP_SECTIONS.map(function(sec) {
var rawVal = dynamicSectionsData[sec.key] || (sec.key === 'reservation_rules' ? DEFAULT_RESERVATION_RULES_TEXT : (sec.key === 'delivery_thanks_sms' ? DEFAULT_DELIVERY_THANKS_SMS : (sec.key === 'receipt_important_note' ? DEFAULT_RECEIPT_IMPORTANT_NOTE : '')));
var val = rawVal.replace(/"/g, '&quot;');
var inputHtml;
if (sec.type === 'textarea') {
var taHeight = sec.key === 'reservation_rules' ? '260px' : '80px';
inputHtml = '<textarea class="form-control" id="dyn-' + sec.key + '" placeholder="' + sec.placeholder + '" style="min-height:' + taHeight + ';font-size:0.85rem">' + rawVal + '</textarea>';
} else {
inputHtml = '<input type="text" class="form-control" id="dyn-' + sec.key + '" placeholder="' + sec.placeholder + '" value="' + val + '" style="font-size:0.85rem">';
}
return '<div style="border:1.5px solid var(--pink-light);border-radius:11px;padding:12px;margin-bottom:10px">' +
'<div style="font-weight:700;font-size:0.85rem;color:var(--blue);margin-bottom:6px">' + sec.icon + ' ' + sec.label + '</div>' +
inputHtml +
'</div>';
}).join('');
}
function adminSaveDynamicSections() {
var msgEl = document.getElementById('admin-dynamic-msg');
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ذخیره...</div>';
APP_SECTIONS.forEach(function(sec) {
var el = document.getElementById('dyn-' + sec.key);
if (el) dynamicSectionsData[sec.key] = el.value.trim();
});
var merged = Object.assign({}, siteSettings, dynamicSectionsData);
waitForFb('_fbSetSiteSettings')(merged).then(function() {
siteSettings = merged;
msgEl.innerHTML = '<div class="alert alert-success">✅ تمام بخش‌های پویا ذخیره شدند</div>';
setTimeout(function(){ msgEl.innerHTML = ''; }, 3000);
applyDynamicSections();
}).catch(function(e) {
msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + e.message + '</div>';
});
}
function applyDynamicSections() {
var d = dynamicSectionsData;
var el = function(id) { return document.getElementById(id); };
var effectiveRulesText = (d.reservation_rules && d.reservation_rules.trim()) ? d.reservation_rules : DEFAULT_RESERVATION_RULES_TEXT;
window.RECEIPT_FORM_RULES_TEXT = effectiveRulesText;
renderRulesBoxList(effectiveRulesText);
var splashTitle = el('splash-title-text');
if (splashTitle && d.splash_title) splashTitle.textContent = d.splash_title;
var splashPhone = el('splash-phone-text');
if (splashPhone && d.splash_phone) {
splashPhone.textContent = d.splash_phone;
var splashPhoneLink = el('splash-phone-link');
if (splashPhoneLink) splashPhoneLink.href = 'tel:' + d.splash_phone;
}
var hTitle = el('header-title-text');
if (hTitle && d.header_title) hTitle.textContent = d.header_title;
var hSub = el('header-subtitle-text');
if (hSub && d.header_subtitle) hSub.textContent = d.header_subtitle;
var hPhone = el('header-phone-link');
if (hPhone && d.header_phone) { hPhone.href = 'tel:' + d.header_phone; hPhone.textContent = '📞 ' + d.header_phone; }
var hIg = el('header-instagram-link');
if (hIg && d.header_instagram) { hIg.textContent = '📷 ' + d.header_instagram; }
var wTitle = el('welcome-title-text');
if (wTitle && d.welcome_title) wTitle.textContent = d.welcome_title;
var wSub = el('welcome-subtitle-text');
if (wSub && d.welcome_subtitle) wSub.textContent = d.welcome_subtitle;
var wSlogan = el('welcome-slogan-text');
if (wSlogan && d.welcome_slogan) wSlogan.textContent = d.welcome_slogan;
var noticeWrap = el('custom-notice-wrap');
if (noticeWrap) {
if (d.custom_notice) {
noticeWrap.style.display = 'block';
noticeWrap.innerHTML = '<div style="background:#fff0f8;border:2px solid var(--pink);border-radius:13px;padding:14px;margin-bottom:12px;text-align:right;font-size:0.92rem;font-weight:700;color:var(--text);line-height:1.8">📢 ' + esc(d.custom_notice) + '</div>';
} else {
noticeWrap.style.display = 'none';
}
}
var accEl = el('payment-account-number');
if (accEl && d.payment_account) accEl.textContent = d.payment_account;
var accName = el('payment-account-name');
if (accName && d.payment_name) accName.textContent = 'بنام: ' + d.payment_name;
if (d.price_per_photo) {
var ppp = parseInt(d.price_per_photo);
if (!isNaN(ppp)) PRICE_PER_PHOTO = ppp;
}
if (d.vip_price) {
var vp = parseInt(d.vip_price);
if (!isNaN(vp)) VIP_PRICE = vp;
}
if (d.photo_duration) {
var pd = parseInt(d.photo_duration);
if (!isNaN(pd)) PHOTO_DURATION = pd;
}
if (d.app_version && d.app_version.trim()) {
var manualVer = d.app_version.trim();
window.APP_VERSION = manualVer;
var vEl2 = document.getElementById('app-version-display');
if (vEl2) vEl2.textContent = manualVer;
var dvEl2 = document.getElementById('dashboard-version');
if (dvEl2) dvEl2.textContent = manualVer;
}
if (d.studio_founded && d.studio_founded.trim()) {
updateStudioAgeBadge(d.studio_founded.trim());
updateStudioAgeBadge(d.studio_founded.trim());
}
if (d.support_chat_link && d.support_chat_link.trim()) {
var scl = document.getElementById('support-chat-link');
if (scl) scl.href = d.support_chat_link.trim();
}
}
function updateStudioAgeBadge(startStr) {
var badge = document.getElementById('studio-age-badge');
var valueEl = document.getElementById('studio-age-value');
if (!badge || !valueEl) return;
try {
var dist = calcDateDistanceBetween(startStr, null);
if (!dist) { badge.style.display = 'none'; return; }
valueEl.textContent = dist.detailText;
badge.style.display = 'inline-flex';
clearInterval(window._studioAgeTimer);
window._studioAgeTimer = setInterval(function() {
var d2 = calcDateDistanceBetween(startStr, null);
if (d2 && valueEl) valueEl.textContent = d2.detailText;
}, 3600000);
} catch(e) { badge.style.display = 'none'; }
}
function loadCustomerSettings() {
waitForFb('_fbGetSiteSettings')().then(function(s) {
if (!s) return;
if (s.app_version && s.app_version.trim()) {
var ver = s.app_version.trim();
window.APP_VERSION = ver;
var dvEl = document.getElementById('dashboard-version');
if (dvEl) dvEl.textContent = ver;
var avEl = document.getElementById('app-version-display');
if (avEl) avEl.textContent = ver;
}
if (s.studio_founded && s.studio_founded.trim()) {
updateStudioAgeBadge(s.studio_founded.trim());
}
}).catch(function() {});
}
window.APP_VERSION = window.APP_VERSION || 'Ver';
(function() {
function doLoad() {
loadDynamicSections();
loadCustomerSettings();
}
if (window._fbReady) doLoad(); else window.addEventListener('firebase-ready', doLoad);
})();
function showValidationPopup(errors) {
var overlay = document.getElementById('validation-popup-overlay');
var list = document.getElementById('validation-popup-list');
list.innerHTML = errors.map(function(e) { return '• ' + e; }).join('<br>');
overlay.style.display = 'flex';
var fieldMap = {
'نام کودک': 'childName',
'سال تولد': 'birthYear',
'ماه تولد': 'birthMonth',
'روز تولد': 'birthDay',
'شماره تماس اول': 'phone1',
'شماره تماس دوم': 'phone2',
'تعداد عکس': 'photoCount'
};
for (var key in fieldMap) {
if (errors.some(function(e) { return e.indexOf(key) !== -1; })) {
var el = document.getElementById(fieldMap[key]);
if (el) {
el.style.borderColor = '#ef4444';
el.style.boxShadow = '0 0 0 3px rgba(239,68,68,0.18)';
setTimeout(function(elem) { return function() {
elem.style.borderColor = '';
elem.style.boxShadow = '';
}; }(el), 3000);
}
break;
}
}
}
function closeValidationPopup(e) {
if (e.target === document.getElementById('validation-popup-overlay')) {
document.getElementById('validation-popup-overlay').style.display = 'none';
}
}
function pad(n) { return n < 10 ? '0' + n : '' + n; }
function toFarsiNum(n) {
return '' + n;
}
function formatPrice(n) {
return n.toLocaleString('en-US');
}
if (window._fbReady) { loadReadyCodes(); loadCustomerReadyHistory(); loadCustomerVipList(); }
else { window.addEventListener('firebase-ready', function(){ loadReadyCodes(); loadCustomerReadyHistory(); loadCustomerVipList(); }); }
function checkCustomerCode() {
var inp = document.getElementById('customer-code-search');
if (!inp) return;
var toEn = function(s){ return String(s).replace(/[\u06F0-\u06F9]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/[\u0660-\u0669]/g,function(c){return c.charCodeAt(0)-1632;}); };
var code = parseInt(toEn(inp.value.trim()), 10);
if (isNaN(code) || code <= 0) {
inp.style.borderColor = '#ef4444';
setTimeout(function(){ inp.style.borderColor = ''; }, 2000);
return;
}
Promise.all([
waitForFb('_fbGetReadyHistory')(),
waitForFb('_fbGetReadyCodes')()
]).then(function(results) {
var history = results[0] || [];
var readyCodesRaw = results[1];
var record = history.find(function(r){ return parseInt(r.code,10) === code; });
var phone = '09103152393';
if (window.siteSettings && window.siteSettings.contactPhone) phone = window.siteSettings.contactPhone;
var readyUpTo = parseInt(readyCodesRaw, 10);
var hasReadyUpTo = !isNaN(readyUpTo);
if (record && (record.date || record.readyDate || record.deliveredDate)) {
var matchedRes = findReservationByCustomerCode(code);
var shootDatesForPopup = getShootDatesArray(record);
if (!shootDatesForPopup.length && matchedRes && matchedRes.date) shootDatesForPopup = [matchedRes.date];
_showReadyPopup(record.date, phone, shootDatesForPopup, record.readyDate || null, record.deliveredDate || null);
} else if (hasReadyUpTo && code <= readyUpTo) {
_showGapPopup(code, phone);
} else if (hasReadyUpTo && code > readyUpTo) {
var diff = code - readyUpTo;
var workDays = countWorkingDaysExcludingFridays(diff);
var matchedResQ = findReservationByCustomerCode(code);
var shootDateQ = null;
if (record) {
var sdQ = getShootDatesArray(record);
if (sdQ.length) shootDateQ = sdQ[sdQ.length - 1];
}
if (!shootDateQ && matchedResQ && matchedResQ.date) shootDateQ = matchedResQ.date;
var daysSinceShootQ = null;
if (shootDateQ) {
var todayArrQ = getTodayJalali();
var todayDashQ = todayArrQ[0] + '-' + pad(todayArrQ[1]) + '-' + pad(todayArrQ[2]);
daysSinceShootQ = workingDaysBetweenJalali(String(shootDateQ).replace(/\//g,'-'), todayDashQ);
}
_showQueuePopup(diff, workDays, shootDateQ ? String(shootDateQ).replace(/-/g,'/') : null, daysSinceShootQ);
} else {
alert('اطلاعات کدهای آماده هنوز در پنل مدیریت تنظیم نشده، لطفاً با آتلیه تماس بگیرید');
}
}).catch(function(e){
console.log('checkCustomerCode error:', e);
alert('خطا در بارگذاری اطلاعات، لطفاً دوباره امتحان کنید');
});
}
function countWorkingDaysExcludingFridays(workDaysNeeded) {
var count = 0;
var calendarDays = 0;
var d = new Date();
while (count < workDaysNeeded) {
d.setDate(d.getDate() + 1);
calendarDays++;
if (d.getDay() !== 5) {
count++;
}
}
return calendarDays;
}
function calendarDaysBetweenJalali(startDash, endDash) {
if (!startDash || !endDash) return null;
try {
var sp = startDash.split('-').map(Number);
var ep = endDash.split('-').map(Number);
if (sp.length !== 3 || ep.length !== 3) return null;
var sg = jalaliToGregorian(sp[0], sp[1], sp[2]);
var eg = jalaliToGregorian(ep[0], ep[1], ep[2]);
var startDate = new Date(sg[0], sg[1]-1, sg[2]);
var endDate = new Date(eg[0], eg[1]-1, eg[2]);
return Math.round((endDate - startDate) / 86400000);
} catch(e) { return null; }
}
function workingDaysBetweenJalali(startDash, endDash) {
if (!startDash || !endDash) return null;
try {
var sp = startDash.split('-').map(Number);
var ep = endDash.split('-').map(Number);
if (sp.length !== 3 || ep.length !== 3) return null;
var sg = jalaliToGregorian(sp[0], sp[1], sp[2]);
var eg = jalaliToGregorian(ep[0], ep[1], ep[2]);
var startDate = new Date(sg[0], sg[1]-1, sg[2]);
var endDate = new Date(eg[0], eg[1]-1, eg[2]);
if (endDate <= startDate) return 0;
var overrides = (window.siteSettings && window.siteSettings.holidayOverrides) || {};
var count = 0;
var d = new Date(startDate);
while (d < endDate) {
d.setDate(d.getDate() + 1);
var jd = toJalali(d.getFullYear(), d.getMonth()+1, d.getDate());
var dKey = jd[0] + '-' + pad(jd[1]) + '-' + pad(jd[2]);
var isHoliday = overrides[dKey] && overrides[dKey].type === 'closed';
if (d.getDay() !== 5 && !isHoliday) count++;
}
return count;
} catch(e) { return null; }
}
function buildDatesBlockHtml(shootDates, designDate, printDate, deliveredDate) {
if (!Array.isArray(shootDates)) shootDates = shootDates ? [shootDates] : [];
var lastShoot = shootDates.length ? shootDates[shootDates.length - 1] : null;
var shootDash    = lastShoot     ? String(lastShoot).replace(/\//g,'-')     : null;
var designDash   = designDate    ? String(designDate).replace(/\//g,'-')    : null;
var printDash    = printDate     ? String(printDate).replace(/\//g,'-')     : null;
var deliveredDash= deliveredDate ? String(deliveredDate).replace(/\//g,'-') : null;
var shootDisp = shootDates.length ? shootDates.map(function(d){ return String(d).replace(/-/g,'/'); }).join('  -  ') : '-';
function diffLine(fromDash, toDash) {
var d = workingDaysBetweenJalali(fromDash, toDash);
if (d === null) return '';
return '<div style="font-size:0.74rem;color:#0369a1;font-weight:700;padding-right:10px;margin:2px 0 4px">↳ ' + toFarsiNum(d) + ' روز کاری زمان برد</div>';
}
var html = '';
html += '<div>تاریخ عکسبرداری : <strong>' + shootDisp + '</strong></div>';
html += diffLine(shootDash, designDash);
html += '<div>تاریخ طراحی : <strong>' + (designDate || '-') + '</strong></div>';
html += diffLine(designDash, printDash);
html += '<div>تاریخ چاپ : <strong>' + (printDate || '-') + '</strong></div>';
html += diffLine(printDash, deliveredDash);
html += '<div>تاریخ تحویل : <strong>' + (deliveredDate || '-') + '</strong></div>';
return html;
}
function findReservationByCustomerCode(code) {
try {
var all = window.reservationsData || reservationsData || {};
var found = Object.values(all).find(function(r){ return parseInt(r.customerCode, 10) === code; });
return found || null;
} catch(e) { return null; }
}
function findReservationsByPhone(phone) {
try {
var all = window.reservationsData || reservationsData || {};
var norm = String(phone).trim();
var matches = Object.values(all).filter(function(r){
return r.customerCode && ((r.phone1 && String(r.phone1).trim() === norm) || (r.phone2 && String(r.phone2).trim() === norm));
});
var seen = {};
var out = [];
matches.forEach(function(r){
var c = parseInt(r.customerCode, 10);
if (!seen[c]) { seen[c] = true; out.push(r); }
});
return out;
} catch(e) { return []; }
}
var _forgotCodePhone1 = '';
var _forgotCodePhone2 = '';
function openForgotCodeModal() {
_forgotCodePhone1 = '';
_forgotCodePhone2 = '';
renderForgotCodeStep(1);
document.getElementById('forgot-code-modal').style.display = 'flex';
_pushModal('forgot-code-modal', function(){
var m = document.getElementById('forgot-code-modal');
if (m) m.style.display = 'none';
});
}
function closeForgotCodeModal() { _requestCloseModal('forgot-code-modal'); }
function renderForgotCodeStep(stepNum) {
var body = document.getElementById('forgot-code-body');
var isSecond = stepNum === 2;
body.innerHTML =
'<div style="font-weight:900;font-size:1rem;color:#be185d;margin-bottom:10px">فراموشی کد</div>' +
(isSecond
? '<div style="background:#fff7ed;border:2px solid #fb923c;border-radius:12px;padding:10px 12px;margin-bottom:12px;display:flex;align-items:center;gap:8px">' +
'<span style="background:#f97316;color:#fff;font-size:0.72rem;font-weight:900;border-radius:20px;padding:3px 10px;white-space:nowrap">شماره دوم</span>' +
'<span style="font-size:0.8rem;color:#9a3412;font-weight:700">با شماره اول کدی پیدا نشد؛ یک شماره تلفن دیگر وارد کنید</span>' +
'</div>'
: '<p style="font-size:0.82rem;color:var(--gray);margin-bottom:12px">شماره تلفنی که هنگام رزرو نوبت وارد کرده‌اید را وارد کنید تا کد شما را پیدا کنیم.</p>') +
'<input type="tel" id="forgot-code-input" class="form-control" placeholder="' + (isSecond ? 'شماره دوم را وارد کنید' : '09xxxxxxxxx') + '" dir="ltr" style="text-align:center;margin-bottom:10px' + (isSecond ? ';border-color:#fb923c;border-width:2px;background:#fffbf5' : '') + '" maxlength="11" onkeydown="if(event.key===\'Enter\')submitForgotCodeSearch()">' +
'<div id="forgot-code-msg" style="font-size:0.8rem;margin-bottom:8px;min-height:18px"></div>' +
'<button class="btn btn-block" style="background:#ec4899;border:none;color:#fff" onclick="submitForgotCodeSearch()">جستجو</button>' +
'<button class="btn btn-block mt-1" style="background:#f1f5f9;color:#475569" onclick="closeForgotCodeModal()">انصراف</button>';
var inp = document.getElementById('forgot-code-input');
if (inp) setTimeout(function(){ inp.focus(); }, 50);
}
function submitForgotCodeSearch() {
var input = document.getElementById('forgot-code-input');
var msgEl = document.getElementById('forgot-code-msg');
var phone = (input.value || '').trim();
if (!phone || phone.length < 10) {
msgEl.textContent = 'لطفاً شماره تلفن را به‌درستی وارد کنید.';
msgEl.style.color = '#dc2626';
return;
}
msgEl.textContent = 'در حال جستجو...';
msgEl.style.color = 'var(--gray)';
var results = findReservationsByPhone(phone);
if (!_forgotCodePhone1) {
_forgotCodePhone1 = phone;
if (results.length) { renderForgotCodeFound(results); return; }
renderForgotCodeStep(2);
return;
}
_forgotCodePhone2 = phone;
if (results.length) { renderForgotCodeFound(results); return; }
renderForgotCodeNotFound();
}
function renderForgotCodeFound(results) {
var body = document.getElementById('forgot-code-body');
body.innerHTML =
'<div style="font-weight:900;font-size:1rem;color:#15803d;margin-bottom:10px">' +
(results.length > 1 ? toFarsiNum(results.length) + ' کد به این شماره پیدا شد' : 'کد شما پیدا شد') +
'</div>' +
'<div style="text-align:center;padding:14px"><div class="spinner"></div></div>';
Promise.all([
waitForFb('_fbGetReadyHistory')(),
waitForFb('_fbGetReadyCodes')()
]).then(function(res) {
var history = res[0] || [];
var readyCodesRaw = res[1];
var readyUpTo = parseInt(readyCodesRaw, 10);
var hasReadyUpTo = !isNaN(readyUpTo);
var codesHtml = results.map(function(r){
var code = parseInt(r.customerCode, 10);
return buildCodeStatusHtml(code, history, readyUpTo, hasReadyUpTo, r);
}).join('');
body.innerHTML =
'<div style="font-weight:900;font-size:1rem;color:#15803d;margin-bottom:10px">' +
(results.length > 1 ? toFarsiNum(results.length) + ' کد به این شماره پیدا شد' : 'کد شما پیدا شد') +
'</div>' +
codesHtml +
'<button class="btn btn-block mt-1" style="background:#f1f5f9;color:#475569" onclick="closeForgotCodeModal()">بستن</button>';
}).catch(function(){
body.innerHTML =
'<div style="font-weight:900;font-size:1rem;color:#dc2626;margin-bottom:10px">خطا در دریافت اطلاعات</div>' +
'<p style="font-size:0.82rem;color:var(--gray);margin-bottom:12px">لطفاً دوباره تلاش کنید.</p>' +
'<button class="btn btn-block" style="background:#f1f5f9;color:#475569" onclick="closeForgotCodeModal()">بستن</button>';
});
}
function buildCodeStatusHtml(code, history, readyUpTo, hasReadyUpTo, matchedRes) {
var record = history.find(function(r){ return parseInt(r.code,10) === code; });
if (!matchedRes) matchedRes = findReservationByCustomerCode(code);
var html = '<div style="border:1.5px solid #f9a8d4;border-radius:12px;padding:12px;margin-bottom:10px;background:#fff8fc">';
html += '<div style="font-weight:900;font-size:1.25rem;color:#be185d;text-align:center;direction:ltr;margin-bottom:8px">' + toFarsiNum(code) + '</div>';
if (record) {
var shootDatesArr = getShootDatesArray(record);
if (!shootDatesArr.length && matchedRes && matchedRes.date) shootDatesArr = [matchedRes.date];
var stageMsg2, stageColor2;
if (record.deliveredDate) {
stageMsg2 = 'این کد منقضی شده و خدمات شما تحویل داده شده است.'; stageColor2 = '#dc2626';
} else if (record.readyDate) {
stageMsg2 = 'عکس‌های شما چاپ شده است؛ لطفاً جهت تحویل به آتلیه مراجعه نمایید.'; stageColor2 = '#0369a1';
} else if (record.date) {
stageMsg2 = 'عکس‌های شما طراحی شده؛ برای بازدید و انتخاب به آتلیه مراجعه کنید.'; stageColor2 = '#c2410c';
} else if (shootDatesArr.length) {
var lastShoot2 = shootDatesArr[shootDatesArr.length - 1];
var dist2 = calcDateDistanceFromToday(lastShoot2);
stageMsg2 = dist2 ? ('تاریخ عکسبرداری شما ' + String(lastShoot2).replace(/-/g,'/') + ' بوده و ' + dist2.detailText + ' از آن گذشته است.') : 'تاریخ عکسبرداری شما ثبت شده است.';
stageColor2 = '#7c3aed';
} else {
stageMsg2 = ''; stageColor2 = '#374151';
}
if (stageMsg2) html += '<div style="font-size:0.82rem;font-weight:700;color:' + stageColor2 + ';text-align:center;margin-bottom:8px">' + stageMsg2 + '</div>';
html += '<div style="font-size:0.82rem;line-height:2.1;color:#374151">' + buildDatesBlockHtml(shootDatesArr, record.date, record.readyDate, record.deliveredDate) + '</div>';
} else if (hasReadyUpTo && code <= readyUpTo) {
html += '<div style="font-size:0.82rem;color:#b45309;text-align:center">این کد باید تا الان آماده شده باشد؛ لطفاً با آتلیه هماهنگ کنید.</div>';
} else if (hasReadyUpTo && code > readyUpTo) {
var diff = code - readyUpTo;
var workDays = countWorkingDaysExcludingFridays(diff);
html += '<div style="font-size:0.82rem;color:#0369a1;text-align:center">در صف انتظار — حدود <strong>' + toFarsiNum(workDays) + ' روز کاری</strong> دیگر آماده می‌شود.</div>';
} else {
html += '<div style="font-size:0.82rem;color:var(--gray);text-align:center">اطلاعات وضعیت این کد هنوز در پنل مدیریت تنظیم نشده است.</div>';
}
html += '</div>';
return html;
}
function renderForgotCodeNotFound() {
var body = document.getElementById('forgot-code-body');
var adminPhone = '09103152393';
if (window.siteSettings && window.siteSettings.contactPhone) adminPhone = window.siteSettings.contactPhone;
var msgText = 'درخواست دریافت کد فراموش‌شده\nشماره ۱: ' + _forgotCodePhone1 + '\nشماره ۲: ' + (_forgotCodePhone2 || '-');
var smsHref = 'sms:' + adminPhone + '?body=' + encodeURIComponent(msgText);
body.innerHTML =
'<div style="font-weight:900;font-size:1rem;color:#dc2626;margin-bottom:10px">کدی پیدا نشد</div>' +
'<p style="font-size:0.82rem;color:var(--gray);margin-bottom:12px">با شماره‌های وارد شده کدی پیدا نکردیم. با دکمه زیر یک پیامک درخواست برای آتلیه ارسال کنید تا کد شما را پیدا کرده و برایتان بفرستند.</p>' +
'<a href="' + smsHref + '" style="display:block;width:100%;padding:12px;background:#22c55e;color:#fff;border-radius:12px;font-family:Tahoma,Arial,sans-serif;font-size:0.95rem;font-weight:900;text-align:center;text-decoration:none;margin-bottom:9px">ارسال درخواست به آتلیه</a>' +
'<button class="btn btn-block" style="background:#f1f5f9;color:#475569" onclick="closeForgotCodeModal()">بستن</button>';
}
function calcDateDistanceFromToday(jalaliDateStr) {
if (!jalaliDateStr) return null;
try {
var parts = jalaliDateStr.split('-');
if (parts.length !== 3) return null;
var jy = parseInt(parts[0]), jm = parseInt(parts[1]), jd = parseInt(parts[2]);
var g = jalaliToGregorian(jy, jm, jd);
var shootDate = new Date(g[0], g[1]-1, g[2]);
var now = new Date();
var todayOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
var shootOnly = new Date(shootDate.getFullYear(), shootDate.getMonth(), shootDate.getDate());
var totalDays = Math.round((todayOnly - shootOnly) / (1000*60*60*24));
var years = todayOnly.getFullYear() - shootOnly.getFullYear();
var months = todayOnly.getMonth() - shootOnly.getMonth();
var days = todayOnly.getDate() - shootOnly.getDate();
if (days < 0) {
months--;
var prevMonth = new Date(todayOnly.getFullYear(), todayOnly.getMonth(), 0);
days += prevMonth.getDate();
}
if (months < 0) { years--; months += 12; }
var detailParts = [];
if (years > 0) detailParts.push(toFarsiNum(years) + ' سال');
if (months > 0) detailParts.push(toFarsiNum(months) + ' ماه');
if (days > 0 || detailParts.length === 0) detailParts.push(toFarsiNum(days) + ' روز');
return { totalDays: totalDays, detailText: detailParts.join(' و ') };
} catch(e) { return null; }
}
function calcDateDistanceBetween(startStr, endStr, adjustDays) {
if (!startStr) return null;
try {
var parseParts = function(s) {
var parts = s.split('-');
if (parts.length !== 3) return null;
return [parseInt(parts[0],10), parseInt(parts[1],10), parseInt(parts[2],10)];
};
var sp = parseParts(startStr);
if (!sp) return null;
var gs = jalaliToGregorian(sp[0], sp[1], sp[2]);
var startDate = new Date(gs[0], gs[1]-1, gs[2]);
if (adjustDays) { startDate = new Date(startDate.getTime() - (adjustDays * 86400000)); }
var endDate;
if (endStr) {
var ep = parseParts(endStr);
if (!ep) return null;
var ge = jalaliToGregorian(ep[0], ep[1], ep[2]);
endDate = new Date(ge[0], ge[1]-1, ge[2]);
} else {
var now = new Date();
endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
}
var totalDays = Math.round((endDate - startDate) / (1000*60*60*24));
var years = endDate.getFullYear() - startDate.getFullYear();
var months = endDate.getMonth() - startDate.getMonth();
var days = endDate.getDate() - startDate.getDate();
if (days < 0) {
months--;
var prevMonth = new Date(endDate.getFullYear(), endDate.getMonth(), 0);
days += prevMonth.getDate();
}
if (months < 0) { years--; months += 12; }
var detailParts = [];
if (years > 0) detailParts.push(toFarsiNum(years) + ' سال');
if (months > 0) detailParts.push(toFarsiNum(months) + ' ماه');
if (days > 0 || detailParts.length === 0) detailParts.push(toFarsiNum(days) + ' روز');
var pad2 = function(n){ return (n < 10 ? '0' : '') + n; };
var adjJalali = toJalali(startDate.getFullYear(), startDate.getMonth()+1, startDate.getDate());
var adjustedStartJalali = adjJalali[0] + '-' + pad2(adjJalali[1]) + '-' + pad2(adjJalali[2]);
return { totalDays: totalDays, detailText: detailParts.join(' و '), adjustedStartJalali: adjustedStartJalali };
} catch(e) { return null; }
}
function formatManualDuration(y, m, d) {
y = parseInt(y, 10) || 0;
m = parseInt(m, 10) || 0;
d = parseInt(d, 10) || 0;
var parts = [];
if (y > 0) parts.push(toFarsiNum(y) + ' سال');
if (m > 0) parts.push(toFarsiNum(m) + ' ماه');
if (d > 0 || parts.length === 0) parts.push(toFarsiNum(d) + ' روز');
return parts.join(' و ');
}
function manualDurationToDays(y, m, d) {
y = parseInt(y, 10) || 0;
m = parseInt(m, 10) || 0;
d = parseInt(d, 10) || 0;
return (y * 365) + (m * 30) + d;
}
function getCurrentJalaliYearNum() {
try {
var t = todayJalali();
var y = parseInt(String(t).split(/[\/\-]/)[0], 10);
return isNaN(y) ? null : y;
} catch(e) { return null; }
}
function calcYearsFromJoinYear(joinYear, endYear) {
var jy = parseInt(joinYear, 10);
if (isNaN(jy)) return null;
var ey = endYear || getCurrentJalaliYearNum();
if (!ey) return null;
var years = ey - jy;
if (years < 0) years = 0;
return years;
}
function calcAgeFromJalali(jalaliDateStr) {
if (!jalaliDateStr) return null;
try {
var toEnDigits = function(s){ return String(s).replace(/[۰-۹]/g, function(c){ return c.charCodeAt(0)-1776; }).replace(/[٠-٩]/g, function(c){ return c.charCodeAt(0)-1632; }); };
var parts = toEnDigits(jalaliDateStr).split(/[-\/]/);
if (parts.length !== 3) return null;
var jy = parseInt(parts[0],10), jm = parseInt(parts[1],10), jd = parseInt(parts[2],10);
if (!jy || !jm || !jd) return null;
var g = jalaliToGregorian(jy, jm, jd);
var birth = new Date(g[0], g[1]-1, g[2]);
var now = new Date();
var age = now.getFullYear() - birth.getFullYear();
var monthDiff = now.getMonth() - birth.getMonth();
if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age--;
return age >= 0 ? age : null;
} catch(e) { return null; }
}
function _showReadyPopup(date, phone, shootDates, readyDate, deliveredDate) {
if (!Array.isArray(shootDates)) shootDates = shootDates ? [shootDates] : [];
var icon, title, titleColor, stageMsg;
if (deliveredDate) {
icon = '📦';
title = 'این کد منقضی شده است';
titleColor = '#dc2626';
stageMsg = 'این کد منقضی شده و خدمات شما تحویل داده شده است.';
} else if (readyDate) {
icon = '🖨️';
title = 'عکس‌های شما چاپ شده است';
titleColor = '#0369a1';
stageMsg = 'عکس‌های شما چاپ شده است؛ لطفاً جهت تحویل به آتلیه مراجعه نمایید.';
} else if (date) {
icon = '🎨';
title = 'عکس‌های شما طراحی شده است';
titleColor = '#c2410c';
stageMsg = 'عکس‌های شما طراحی شده؛ برای بازدید و انتخاب به آتلیه مراجعه کنید.';
} else if (shootDates.length) {
icon = '📸';
title = 'عکسبرداری شما ثبت شده است';
titleColor = '#7c3aed';
var lastShootForMsg = shootDates[shootDates.length - 1];
var distForMsg = calcDateDistanceFromToday(lastShootForMsg);
stageMsg = distForMsg
? ('تاریخ عکسبرداری شما ' + String(lastShootForMsg).replace(/-/g,'/') + ' بوده و ' + distForMsg.detailText + ' از آن گذشته است.')
: ('تاریخ عکسبرداری شما ثبت شده است.');
} else {
icon = 'ℹ️';
title = 'وضعیت کد شما';
titleColor = '#334155';
stageMsg = 'این کد در سیستم ثبت شده است.';
}
var iconEl = document.getElementById('code-ready-icon');
if (iconEl) iconEl.textContent = icon;
var titleEl = document.getElementById('code-ready-title');
if (titleEl) { titleEl.textContent = title; titleEl.style.color = titleColor; }
var stageMsgEl = document.getElementById('code-ready-stage-msg');
if (stageMsgEl) stageMsgEl.textContent = stageMsg;
var datesBlockEl = document.getElementById('code-dates-block');
if (datesBlockEl) datesBlockEl.innerHTML = buildDatesBlockHtml(shootDates, date, readyDate, deliveredDate);
var elapsedBox = document.getElementById('code-ready-elapsed-box');
if (elapsedBox) {
var lastShoot = shootDates.length ? shootDates[shootDates.length - 1] : null;
var dist = lastShoot ? calcDateDistanceFromToday(lastShoot) : null;
if (dist) {
elapsedBox.innerHTML =
'از روز عکس‌برداری شما تا الان <strong>' + toFarsiNum(dist.totalDays) + ' روز</strong> گذشته است.<br>' +
'<span style="font-size:0.8rem;color:#3730a3">(دقیق‌تر: ' + dist.detailText + ' گذشته است)</span>';
elapsedBox.style.display = 'block';
} else {
elapsedBox.style.display = 'none';
}
}
var smsEl = document.getElementById('code-sms-link');
if (smsEl) smsEl.href = 'sms:' + phone;
document.getElementById('code-ready-popup').style.display = 'flex';
}
function _showGapPopup(code, phone) {
var msgEl = document.getElementById('notready-gap-msg');
if (msgEl) msgEl.innerHTML =
'به دلایل نامشخصی کد <strong>' + code + '</strong> شما آماده نشده است.<br><br>' +
'لطفاً با آتلیه تماس بگیرید. 🙏';
var callEl = document.getElementById('notready-gap-call');
var msgLinkEl = document.getElementById('notready-gap-sms');
if (callEl) { callEl.href = 'tel:' + phone; callEl.textContent = '📞 تماس: ' + phone; }
if (msgLinkEl) { msgLinkEl.href = 'sms:' + phone; msgLinkEl.textContent = '💬 ارسال پیام به: ' + phone; }
document.getElementById('code-gap-popup').style.display = 'flex';
}
function _showQueuePopup(diff, workDays, shootDate, daysSinceShoot) {
var queueEl = document.getElementById('notready-queue-line');
var shootLine = '';
if (shootDate) {
shootLine = '📸 تاریخ عکس‌برداری شما: <strong style="direction:ltr;display:inline-block">' + shootDate + '</strong><br>';
if (daysSinceShoot !== null && daysSinceShoot !== undefined && daysSinceShoot >= 0) {
shootLine += 'از آن روز تا امروز <strong>' + toFarsiNum(daysSinceShoot) + '</strong> روز کاری گذشته است<br><br>';
} else {
shootLine += '<br>';
}
}
if (queueEl) queueEl.innerHTML =
shootLine +
'⏱ حدود <strong>' + workDays + '</strong> روز تا طراحی<br>لطفاً منتظر بمانید 🙏';
document.getElementById('code-notready-popup').style.display = 'flex';
}
function loadCustomerReadyHistory() {
var body = document.getElementById('customer-history-body');
if (!body) return;
Promise.all([
waitForFb('_fbGetReadyHistory')(),
waitForFb('_fbGetReadyCodes')()
]).then(function(results){
var history = results[0];
var readyUpTo = parseInt(results[1], 10);
var hasReadyUpTo = !isNaN(readyUpTo);
if (!history || !history.length) {
body.textContent = 'هنوز کدی ثبت نشده';
return;
}
var sorted = history.slice().sort(function(a,b){ return b.code - a.code; });
var countTotal = sorted.length;
var countShoot = 0, countDesign = 0, countReady = 0, countDelivered = 0;
function gapChip(fromDate, toDate) {
if (!fromDate || !toDate) return '';
var d = workingDaysBetweenJalali(String(fromDate).replace(/\//g,'-'), String(toDate).replace(/\//g,'-'));
if (d === null || d < 0) return '';
return '<div style="color:#94a3b8;font-size:0.48rem;white-space:nowrap">' + toFarsiNum(d) + ' Day <span style="font-size:1.15rem;line-height:0.6;vertical-align:middle;font-weight:700">&lsaquo;</span></div>';
}
var todayArrX = getTodayJalali();
var todayDashX = todayArrX[0] + '-' + pad(todayArrX[1]) + '-' + pad(todayArrX[2]);
var rows = sorted.map(function(r){
var shootDatesArr = getShootDatesArray(r);
var lastShoot = shootDatesArr.length ? String(shootDatesArr[shootDatesArr.length-1]).replace(/-/g,'/') : null;
if (shootDatesArr.length) countShoot++;
if (r.date) countDesign++;
if (r.readyDate) countReady++;
if (r.deliveredDate) countDelivered++;
var shootCounterHtml = '';
if (lastShoot) {
var shootDashX = lastShoot.replace(/\//g,'-');
var endDashX = r.deliveredDate ? String(r.deliveredDate).replace(/\//g,'-') : todayDashX;
var shootDayCount = calendarDaysBetweenJalali(shootDashX, endDashX);
if (shootDayCount !== null && shootDayCount >= 0) {
var isFrozen = !!r.deliveredDate;
shootCounterHtml = '<div style="font-size:0.48rem;font-weight:800;color:' + (isFrozen ? '#16a34a' : '#f97316') + ';white-space:nowrap">' + (isFrozen ? '🔒' : '⏱') + ' ' + toFarsiNum(shootDayCount) + ' Days ago' + '</div>';
}
}
var shootCell = lastShoot
? '<td style="padding:4px 1px;text-align:center;color:var(--blue);font-size:0.58rem;font-weight:700;direction:ltr;white-space:nowrap">' + shootCounterHtml + '📸 ' + lastShoot + (shootDatesArr.length > 1 ? ' <span style="color:#a855f7">+' + toFarsiNum(shootDatesArr.length-1) + '</span>' : '') + '</td>'
: '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
var isQueued = !r.date && !r.readyDate && !r.deliveredDate && hasReadyUpTo && parseInt(r.code,10) > readyUpTo;
var designCell, readyCell, deliveredCell;
if (isQueued) {
var diff = parseInt(r.code,10) - readyUpTo;
var workDays = countWorkingDaysExcludingFridays(diff);
designCell =
'<td style="padding:4px 2px;text-align:center;color:#7c3aed;font-size:0.56rem;font-weight:700;background:rgba(168,85,247,0.06);border-radius:6px;line-height:1.5">' +
'⏳ ' + toFarsiNum(workDays) + ' روز تا طراحی' +
'</td>';
readyCell = '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
deliveredCell = '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
} else {
designCell = r.date
? '<td style="padding:4px 1px;text-align:center;color:#f97316;font-weight:700;direction:ltr;font-size:0.6rem;white-space:nowrap">' + gapChip(lastShoot, r.date) + r.date + '</td>'
: '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
readyCell = r.readyDate
? '<td style="padding:4px 1px;text-align:center;color:#16a34a;font-size:0.58rem;font-weight:700;direction:ltr;white-space:nowrap">' + gapChip(r.date, r.readyDate) + '✅ ' + r.readyDate + '</td>'
: '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
deliveredCell = r.deliveredDate
? '<td style="padding:4px 1px;text-align:center;color:#dc2626;font-size:0.58rem;font-weight:700;direction:ltr;white-space:nowrap">' + gapChip(r.readyDate, r.deliveredDate) + '✔️ ' + r.deliveredDate + '</td>'
: '<td style="padding:4px 1px;text-align:center;color:#cbd5e1;font-size:0.6rem">—</td>';
}
var vipMark = '';
if (r.vipTarget && !r.deliveredDate) {
var vd2 = _vipDaysRemaining(r.vipTarget);
var vLabel2 = (vd2 === null || vd2 === undefined) ? '' : (vd2 > 0 ? ('+' + toFarsiNum(vd2)) : (vd2 === 0 ? 'امروز' : toFarsiNum(vd2)));
vipMark = '<br><span title="این کد الان VIP است" style="display:inline-flex;align-items:center;gap:3px;margin-top:2px;white-space:nowrap;background:rgba(234,179,8,0.16);border:1px solid rgba(234,179,8,0.6);border-radius:8px;padding:1px 5px"><span style="font-size:0.5rem;font-weight:900;color:#a16207;letter-spacing:0.3px">VIP</span>' + (vLabel2 ? '<span style="font-size:0.42rem;font-weight:800;color:#a16207">' + vLabel2 + '</span>' : '') + '</span>';
} else if (r.wasVip) {
var cwvd = r.vipCompletedDaysLeft;
var cwvLabel = (cwvd === null || cwvd === undefined) ? '' : (cwvd >= 0 ? ('+' + toFarsiNum(cwvd)) : toFarsiNum(cwvd));
vipMark = '<br><span title="این کد VIP بود" style="display:inline-flex;align-items:center;gap:3px;margin-top:2px;white-space:nowrap;background:rgba(234,179,8,0.16);border:1px solid rgba(234,179,8,0.6);border-radius:8px;padding:1px 5px"><span style="font-size:0.5rem;font-weight:900;color:#a16207;letter-spacing:0.3px">VIP</span>' + (cwvLabel ? '<span style="font-size:0.42rem;font-weight:800;color:#a16207">' + cwvLabel + '</span>' : '') + '</span>';
}
return '<tr>' +
'<td style="padding:4px 1px;text-align:center;font-weight:800;color:var(--blue);font-size:0.68rem">' + r.code + vipMark + '</td>' +
shootCell +
designCell +
readyCell +
deliveredCell +
'</tr>';
}).join('');
body.innerHTML =
'<div style="max-height:270px;overflow-y:auto;-webkit-overflow-scrolling:touch">' +
'<table style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:0.6rem">' +
'<colgroup>' +
'<col style="width:12%">' +
'<col style="width:22%">' +
'<col style="width:22%">' +
'<col style="width:22%">' +
'<col style="width:22%">' +
'</colgroup>' +
'<thead><tr style="border-bottom:1px solid rgba(14,165,233,0.25)">' +
'<th style="position:sticky;top:0;z-index:1;padding:4px 1px;text-align:center;color:var(--blue);font-weight:800;background:rgba(255,255,255,0.97);font-size:0.58rem;white-space:nowrap">کد (' + toFarsiNum(countTotal) + ')</th>' +
'<th style="position:sticky;top:0;z-index:1;padding:4px 1px;text-align:center;color:var(--blue);font-weight:800;background:rgba(255,255,255,0.97);font-size:0.53rem;white-space:nowrap">عکسبرداری (' + toFarsiNum(countShoot) + ')</th>' +
'<th style="position:sticky;top:0;z-index:1;padding:4px 1px;text-align:center;color:#f97316;font-weight:800;background:rgba(255,255,255,0.97);font-size:0.53rem;white-space:nowrap">طراحی شده (' + toFarsiNum(countDesign) + '/' + toFarsiNum(countShoot) + ')</th>' +
'<th style="position:sticky;top:0;z-index:1;padding:4px 1px;text-align:center;color:#16a34a;font-weight:800;background:rgba(255,255,255,0.97);font-size:0.5rem;white-space:nowrap">آماده/چاپ (' + toFarsiNum(countReady) + '/' + toFarsiNum(countDesign) + ')</th>' +
'<th style="position:sticky;top:0;z-index:1;padding:4px 1px;text-align:center;color:#dc2626;font-weight:800;background:rgba(255,255,255,0.97);font-size:0.5rem;white-space:nowrap">تحویل داده شد (' + toFarsiNum(countDelivered) + '/' + toFarsiNum(countReady) + ')</th>' +
'</tr></thead>' +
'<tbody>' + rows + '</tbody>' +
'</table>' +
'</div>';
}).catch(function(){ body.textContent = 'خطا در بارگذاری'; });
}
var LAYOUT_BUTTONS = [
{ id: 'btn_samples',   icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path></svg>', label: 'نمونه کار',            action: "openSamplesPage()" },
{ id: 'btn_reserve',   icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>', label: 'رزرو نوبت',            action: "startReservation()" },
{ id: 'btn_address',   icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 1 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>', label: 'آدرس و مسیریاب',        action: "openModal('modal-address')" },
{ id: 'btn_price',     icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="8" y1="13" x2="16" y2="13"></line><line x1="8" y1="17" x2="13" y2="17"></line></svg>', label: 'نرخنامه',               action: "openPricelist()" },
{ id: 'btn_filereq',   icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>', label: 'دریافت فایل عکس',     action: "openFileRequest()" },
{ id: 'btn_sendfile',  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>', label: 'ارسال فایل به آتلیه', action: "openSendFile()" },
{ id: 'btn_about',     icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>', label: 'درباره آتلیه',         action: "openModal('modal-about')" },
{ id: 'btn_contact',   icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>', label: 'تماس با ما',            action: "openModal('modal-contact')" },
{ id: 'btn_feedback',  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>', label: 'انتقادات و پیشنهادات', action: "openFeedback()" },
{ id: 'btn_discounts', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41 13.42 20.6a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>', label: 'تخفیف فعال',           action: "openActiveDiscounts()" },
{ id: 'btn_vip',       icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>', label: 'طرح‌های VIP',           action: "openVipPlans()" },
{ id: 'btn_loyal',     icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>', label: 'همراهان دائمی',      action: "openLoyalCustomers()" },
{ id: 'btn_faq',       icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 1 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>', label: 'سوالات متداول',         action: "openFaq()" },
{ id: 'btn_internship',icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#7c3aed" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>', label: 'درخواست کارآموزی',     action: "openInternship()" },
{ id: 'btn_personnel', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>', label: 'پرسنل‌های اتلیه',      action: "openPersonnel()" },
{ id: 'btn_shop',      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"></path><path d="M3 6h18"></path><path d="M16 10a4 4 0 0 1-8 0"></path></svg>', label: 'فروشگاه',               action: "openShopPage()" },
{ id: 'btn_journal',   icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#ec4899" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>', label: 'ژورنال عکس',           action: "openJournal()" },
{ id: 'btn_management',icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#b45309" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"></circle><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"></path><circle cx="19" cy="7" r="2.5"></circle><circle cx="5" cy="7" r="2.5"></circle></svg>', label: 'مدیریت',                 action: "openManagement()" }
];
var _layoutOrder = null;
var _layoutDragSrc = null;
function getDefaultLayoutOrder() {
return LAYOUT_BUTTONS.map(function(b){ return b.id; });
}
function renderLayoutSortable(order) {
var wrap = document.getElementById('layout-sortable');
if (!wrap) return;
wrap.innerHTML = '';
order.forEach(function(btnId, idx) {
var btn = LAYOUT_BUTTONS.find(function(b){ return b.id === btnId; });
if (!btn) return;
var el = document.createElement('div');
el.setAttribute('draggable', 'true');
el.dataset.id = btn.id;
el.style.cssText = 'background:rgba(255,255,255,0.85);border:1px solid rgba(14,165,233,0.12);border-radius:12px;padding:11px 7px;text-align:center;cursor:grab;user-select:none;transition:all 0.18s;position:relative;';
el.innerHTML = '<div style="font-size:1.6rem;margin-bottom:4px">' + btn.icon + '</div>' +
'<div style="font-size:0.72rem;font-weight:700;color:var(--text);line-height:1.3">' + btn.label + '</div>' +
'<div style="position:absolute;top:4px;right:5px;font-size:0.65rem;background:#f0f0f0;border-radius:4px;padding:1px 4px;color:#888;font-weight:700">' + (idx+1) + '</div>';
el.addEventListener('dragstart', function(e) {
_layoutDragSrc = el;
e.dataTransfer.effectAllowed = 'move';
el.style.opacity = '0.4';
});
el.addEventListener('dragend', function() {
el.style.opacity = '1';
document.querySelectorAll('#layout-sortable > div').forEach(function(d){ d.style.border = '2px solid var(--pink-light)'; });
});
el.addEventListener('dragover', function(e) {
e.preventDefault();
e.dataTransfer.dropEffect = 'move';
el.style.border = '2px solid var(--blue)';
});
el.addEventListener('dragleave', function() {
el.style.border = '2px solid var(--pink-light)';
});
el.addEventListener('drop', function(e) {
e.preventDefault();
el.style.border = '2px solid var(--pink-light)';
if (_layoutDragSrc && _layoutDragSrc !== el) {
var allItems = Array.from(wrap.querySelectorAll('[data-id]'));
var fromIdx = allItems.indexOf(_layoutDragSrc);
var toIdx = allItems.indexOf(el);
if (fromIdx !== -1 && toIdx !== -1) {
var newOrder = allItems.map(function(d){ return d.dataset.id; });
newOrder.splice(fromIdx, 1);
newOrder.splice(toIdx, 0, _layoutDragSrc.dataset.id);
_layoutOrder = newOrder;
renderLayoutSortable(_layoutOrder);
applyLayoutToWelcomeGrid(_layoutOrder);
}
}
});
var touchStartY, touchStartX;
el.addEventListener('touchstart', function(e) {
touchStartY = e.touches[0].clientY;
touchStartX = e.touches[0].clientX;
_layoutDragSrc = el;
el.style.opacity = '0.5';
el.style.transform = 'scale(1.05)';
}, {passive:true});
el.addEventListener('touchmove', function(e) {
var touch = e.touches[0];
var target = document.elementFromPoint(touch.clientX, touch.clientY);
if (target) {
var dropEl = target.closest('[data-id]');
if (dropEl && dropEl !== _layoutDragSrc) {
document.querySelectorAll('#layout-sortable > div').forEach(function(d){ d.style.border = '2px solid var(--pink-light)'; });
dropEl.style.border = '2px solid var(--blue)';
}
}
}, {passive:true});
el.addEventListener('touchend', function(e) {
el.style.opacity = '1';
el.style.transform = '';
var touch = e.changedTouches[0];
var target = document.elementFromPoint(touch.clientX, touch.clientY);
if (target) {
var dropEl = target.closest('[data-id]');
if (dropEl && dropEl !== _layoutDragSrc) {
var allItems = Array.from(wrap.querySelectorAll('[data-id]'));
var fromIdx = allItems.indexOf(_layoutDragSrc);
var toIdx = allItems.indexOf(dropEl);
if (fromIdx !== -1 && toIdx !== -1) {
var newOrder = allItems.map(function(d){ return d.dataset.id; });
newOrder.splice(fromIdx, 1);
newOrder.splice(toIdx, 0, _layoutDragSrc.dataset.id);
_layoutOrder = newOrder;
renderLayoutSortable(_layoutOrder);
applyLayoutToWelcomeGrid(_layoutOrder);
}
}
}
document.querySelectorAll('#layout-sortable > div').forEach(function(d){ d.style.border = '2px solid var(--pink-light)'; });
});
wrap.appendChild(el);
});
}
function applyLayoutToWelcomeGrid(order) {
var grid = document.querySelector('.welcome-grid');
if (!grid) return;
var btnMap = {};
LAYOUT_BUTTONS.forEach(function(b){ btnMap[b.id] = b; });
grid.innerHTML = order.map(function(id) {
var b = btnMap[id];
if (!b) return '';
if (id === 'btn_reserve') {
return '<button id="reserve-btn" class="welcome-btn" onclick="' + b.action.replace(/'/g, "&#39;") + '">' +
'<span class="wi">' + b.icon + '</span>' + b.label +
'<span id="reserve-pending-badge" style="display:none;position:absolute;top:6px;right:6px;width:11px;height:11px;background:#22c55e;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 0 rgba(34,197,94,0.7);animation:reserve-pulse 1.6s infinite"></span>' +
'</button>';
}
if (id === 'btn_internship') {
return '<button class="welcome-btn purple" onclick="' + b.action.replace(/'/g, "&#39;") + '">' +
'<span class="wi">' + b.icon + '</span>' + b.label +
'</button>';
}
if (id === 'btn_shop') {
return '<button class="welcome-btn green" onclick="' + b.action.replace(/'/g, "&#39;") + '">' +
'<span class="wi">' + b.icon + '</span>' + b.label +
'<span id="shop-cart-badge" style="display:none;position:absolute;top:6px;right:6px;min-width:18px;height:18px;background:#ef4444;color:#fff;border-radius:50%;font-size:0.65rem;font-weight:800;align-items:center;justify-content:center;border:2px solid #fff"></span>' +
'</button>';
}
return '<button class="welcome-btn" onclick="' + b.action.replace(/'/g, "&#39;") + '">' +
'<span class="wi">' + b.icon + '</span>' + b.label +
'</button>';
}).join('');
if (typeof window._fbLoadRes === 'function' && typeof window._updateReserveBadge === 'function') {
window._fbLoadRes().then(function(d) { window._updateReserveBadge(d || {}); }).catch(function(){});
}
}
function loadLayoutOrder() {
waitForFb('_fbGetSiteSettings')().then(function(s) {
var saved = s && s.welcomeLayoutOrder;
if (saved && Array.isArray(saved) && saved.length > 0) {
var missing = LAYOUT_BUTTONS.map(function(b){ return b.id; }).filter(function(id){ return saved.indexOf(id) === -1; });
_layoutOrder = saved.concat(missing);
} else {
_layoutOrder = getDefaultLayoutOrder();
}
renderLayoutSortable(_layoutOrder);
applyLayoutToWelcomeGrid(_layoutOrder);
}).catch(function() {
_layoutOrder = getDefaultLayoutOrder();
renderLayoutSortable(_layoutOrder);
});
}
function saveLayoutOrder() {
var msgEl = document.getElementById('layout-msg');
if (!msgEl) return;
msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ذخیره...</div>';
var merged = Object.assign({}, siteSettings, dynamicSectionsData, { welcomeLayoutOrder: _layoutOrder });
waitForFb('_fbSetSiteSettings')(merged).then(function() {
siteSettings = merged;
msgEl.innerHTML = '<div class="alert alert-success">✅ چیدمان ذخیره شد</div>';
setTimeout(function(){ msgEl.innerHTML = ''; }, 2500);
}).catch(function(e) {
msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + e.message + '</div>';
});
}
function resetLayoutOrder() {
if (!confirm('چیدمان به حالت پیش‌فرض بازنشانی شود؟')) return;
_layoutOrder = getDefaultLayoutOrder();
renderLayoutSortable(_layoutOrder);
applyLayoutToWelcomeGrid(_layoutOrder);
}
var HTML_LAYOUT_ORDER = [
'btn_samples', 'btn_reserve', 'btn_address', 'btn_price',
'btn_filereq', 'btn_sendfile', 'btn_discounts', 'btn_vip',
'btn_loyal', 'btn_shop', 'btn_journal', 'btn_feedback',
'btn_management', 'btn_personnel', 'btn_internship', 'btn_faq',
'btn_about', 'btn_contact'
];
function applyHtmlLayoutOrder() {
if (!confirm('چیدمان منوها به ترتیب تعریف‌شده در فایل HTML بازنشانی و ذخیره شود؟')) return;
_layoutOrder = HTML_LAYOUT_ORDER.slice();
renderLayoutSortable(_layoutOrder);
applyLayoutToWelcomeGrid(_layoutOrder);
var msgEl = document.getElementById('layout-msg');
if (msgEl) msgEl.innerHTML = '<div class="alert alert-warning">⏳ در حال ذخیره...</div>';
var merged = Object.assign({}, siteSettings, dynamicSectionsData, { welcomeLayoutOrder: _layoutOrder });
waitForFb('_fbSetSiteSettings')(merged).then(function() {
siteSettings = merged;
if (msgEl) msgEl.innerHTML = '<div class="alert alert-success">✅ چیدمان HTML ذخیره شد</div>';
setTimeout(function(){ if (msgEl) msgEl.innerHTML = ''; }, 2500);
}).catch(function(e) {
if (msgEl) msgEl.innerHTML = '<div class="alert alert-error">❌ خطا: ' + (e.message || '') + '</div>';
});
}
function checkFcForm() {
var name  = (document.getElementById('fc-name')  || {}).value || '';
var phone = (document.getElementById('fc-phone') || {}).value || '';
var btn   = document.getElementById('fc-submit-btn');
if (!btn) return;
var nameEl  = document.getElementById('fc-name');
var phoneEl = document.getElementById('fc-phone');
var nameFilled  = name.trim().length > 1;
var phoneFilled = phone.trim().length >= 10;
if (nameEl._touched)  nameEl.style.borderColor  = nameFilled  ? 'var(--success)' : '#ef4444';
if (phoneEl._touched) phoneEl.style.borderColor = phoneFilled ? 'var(--success)' : '#ef4444';
var ok = nameFilled && phoneFilled;
btn.disabled = !ok;
btn.style.background = ok ? '#0ea5e9' : '#94a3b8';
btn.style.boxShadow   = ok ? '0 4px 14px rgba(14,165,233,0.4)' : 'none';
btn.style.cursor  = ok ? 'pointer' : 'not-allowed';
}
(function() {
function initFcTouched() {
['fc-name','fc-phone'].forEach(function(id) {
var el = document.getElementById(id);
if (!el) return;
el.addEventListener('blur', function() {
el._touched = true;
checkFcForm();
});
});
}
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', initFcTouched);
} else {
initFcTouched();
}
})();
function submitFcForm() {
var name  = ((document.getElementById('fc-name')  || {}).value || '').trim();
var code  = ((document.getElementById('fc-code')  || {}).value || '').trim();
var phone = ((document.getElementById('fc-phone') || {}).value || '').trim();
if (!name || name.length < 2) {
var n = document.getElementById('fc-name');
if (n) { n._touched = true; n.style.borderColor = '#ef4444'; n.focus(); }
checkFcForm();
return;
}
if (!phone || phone.length < 10) {
var p = document.getElementById('fc-phone');
if (p) { p._touched = true; p.style.borderColor = '#ef4444'; p.focus(); }
checkFcForm();
return;
}
var lines = [
'📸 درخواست دریافت فایل عکس',
'━━━━━━━━━━━━━━━━━━━━',
'👤 نام و نام خانوادگی: ' + name,
'📱 شماره تماس: ' + phone
];
if (code) lines.push('🔢 کد رزرو: ' + code);
lines.push('━━━━━━━━━━━━━━━━━━━━');
lines.push('🙏 لطفاً فایل عکس را ارسال فرمایید.');
var msg = lines.join('\n');
var popup = document.getElementById('eitaa-copy-popup');
var msgBox = document.getElementById('eitaa-copy-msg-box');
if (popup && msgBox) {
msgBox.textContent = msg;
popup.style.display = 'flex';
popup.setAttribute('data-msg', msg);
}
}
function copyToClipboard(text) {
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(text).then(function() {
showCopyToast('✅ لینک کپی شد!');
}).catch(function() {
fallbackCopy(text);
});
} else {
fallbackCopy(text);
}
}
function fallbackCopy(text) {
var ta = document.createElement('textarea');
ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
document.body.appendChild(ta); ta.focus(); ta.select();
try { document.execCommand('copy'); showCopyToast('✅ لینک کپی شد!'); }
catch(e) { showCopyToast('❌ کپی انجام نشد'); }
document.body.removeChild(ta);
}
function showCopyToast(msg) {
var t = document.getElementById('copy-toast');
if (!t) {
t = document.createElement('div');
t.id = 'copy-toast';
t.style.cssText = 'position:fixed;bottom:70px;right:50%;transform:translateX(50%);background:rgba(30,41,59,0.88);color:#fff;padding:10px 22px;border-radius:12px;font-family:Tahoma,Arial,sans-serif;font-size:0.92rem;font-weight:700;z-index:9999;pointer-events:none;transition:opacity 0.3s;backdrop-filter:blur(8px)';
document.body.appendChild(t);
}
t.textContent = msg; t.style.opacity = '1';
clearTimeout(t._timer);
t._timer = setTimeout(function(){ t.style.opacity='0'; }, 2000);
}
function openAppLink(appUrl, webUrl) {
var isMobile = /Android|iPhone|iPad|iPod|HarmonyOS/i.test(navigator.userAgent);
if (!isMobile) {
window.open(webUrl, '_blank');
return;
}
if (!appUrl || appUrl === webUrl || appUrl.indexOf('http') === 0) {
window.open(webUrl, '_blank');
return;
}
var fallbackTimer = setTimeout(function() {
window.open(webUrl, '_blank');
}, 1800);
var onVis = function() {
if (document.hidden) {
clearTimeout(fallbackTimer);
document.removeEventListener('visibilitychange', onVis);
}
};
document.addEventListener('visibilitychange', onVis);
var iframe = document.createElement('iframe');
iframe.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;top:-100px;left:-100px;border:none;';
iframe.src = appUrl;
document.body.appendChild(iframe);
setTimeout(function() {
if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
}, 3000);
}
function eitaaCopyAndOpen() {
var popup = document.getElementById('eitaa-copy-popup');
var msg = popup ? popup.getAttribute('data-msg') : '';
try {
var ta = document.createElement('textarea');
ta.value = msg;
ta.style.position = 'fixed';
ta.style.top = '-9999px';
ta.style.left = '-9999px';
document.body.appendChild(ta);
ta.focus();
ta.select();
document.execCommand('copy');
document.body.removeChild(ta);
} catch(e){}
var copyBtn = document.getElementById('eitaa-copy-btn');
if (copyBtn) {
copyBtn.textContent = '✅ کپی شد! در حال باز کردن ایتا...';
copyBtn.style.background = '#22c55e';
}
setTimeout(function() {
if (popup) popup.style.display = 'none';
if (copyBtn) {
copyBtn.textContent = '📋 کپی و باز کردن ایتا';
copyBtn.style.background = '#e55300';
}
window.open('https://eitaa.com/ERFANMAHDIANARA', '_blank');
}, 900);
}
var _adminHoldTimer = null;
var _adminBtnVisible = false;
function startAdminHold(e) {
if (e.type === 'touchstart') e.preventDefault();
_adminHoldTimer = setTimeout(function() {
_adminBtnVisible = !_adminBtnVisible;
var wrap = document.getElementById('secret-admin-btn-wrap');
if (wrap) {
wrap.style.display = _adminBtnVisible ? 'block' : 'none';
if (_adminBtnVisible) {
if (navigator.vibrate) navigator.vibrate(60);
}
}
}, 2000);
}
function cancelAdminHold() {
if (_adminHoldTimer) { clearTimeout(_adminHoldTimer); _adminHoldTimer = null; }
}
;
(function() {
var dot = null;
var tooltip = null;
var tooltipTimer = null;
var lastStatus = 'checking';
var checkIv = null;
var LABELS = {
checking:     '⏳ در حال بررسی اتصال...',
connected:    '🟢 اتصال به سرور برقرار است',
weak:         '🟠 اتصال ضعیف یا کند',
disconnected: '🔴 اتصال به سرور قطع است'
};
function getDot() {
if (!dot) dot = document.getElementById('db-status-dot');
return dot;
}
function getTooltip() {
if (!tooltip) tooltip = document.getElementById('db-status-tooltip');
return tooltip;
}
var STATUS_COLORS = {
checking:     { bg: '#94a3b8', shadow: '0 0 0 3px rgba(148,163,184,0.25)' },
connected:    { bg: '#22c55e', shadow: '0 0 0 3px rgba(34,197,94,0.28), 0 0 8px rgba(34,197,94,0.4)' },
weak:         { bg: '#f97316', shadow: '0 0 0 3px rgba(249,115,22,0.28), 0 0 8px rgba(249,115,22,0.35)' },
disconnected: { bg: '#ef4444', shadow: '0 0 0 3px rgba(239,68,68,0.28), 0 0 8px rgba(239,68,68,0.4)' }
};
var STATUS_LABELS_SHORT = {
checking:     '...',
connected:    'Online',
weak:         'Weak',
disconnected: 'Offline'
};
var STATUS_LABEL_COLORS = {
checking:     '#94a3b8',
connected:    '#22c55e',
weak:         '#f97316',
disconnected: '#ef4444'
};
function setStatus(status) {
lastStatus = status;
var el = getDot();
if (!el) return;
var c = STATUS_COLORS[status] || STATUS_COLORS.checking;
el.style.background = c.bg;
el.style.boxShadow = c.shadow;
el.className = 'db-' + status;
el.setAttribute('title', LABELS[status] || '');
var tt = document.getElementById('db-tooltip-text');
if (tt) tt.textContent = LABELS[status] || '';
var lbl = document.getElementById('db-status-label');
if (lbl) {
lbl.textContent = STATUS_LABELS_SHORT[status] || '...';
lbl.style.color = STATUS_LABEL_COLORS[status] || '#94a3b8';
}
}
window.showDbStatusTooltip = function() {
var tt = getTooltip();
if (!tt) return;
tt.style.display = 'block';
if (tooltipTimer) clearTimeout(tooltipTimer);
tooltipTimer = setTimeout(function() {
if (tt) tt.style.display = 'none';
}, 2500);
};
function checkDbConnection() {
if (!window.SUPA_URL || !window.SUPA_KEY) {
setStatus('disconnected');
return;
}
var start = Date.now();
var done = false;
var timer = setTimeout(function() {
if (!done) { done = true; setStatus('weak'); }
}, 4000);
fetch(window.SUPA_URL + '/rest/v1/visits?select=id&limit=1', {
method: 'GET',
headers: {
'apikey': window.SUPA_KEY,
'Authorization': 'Bearer ' + window.SUPA_KEY,
'Content-Type': 'application/json'
}
}).then(function(res) {
if (done) return;
done = true;
clearTimeout(timer);
var ms = Date.now() - start;
if (res.status < 500) {
setStatus(ms > 2500 ? 'weak' : 'connected');
} else {
setStatus('disconnected');
}
}).catch(function() {
if (done) return;
done = true;
clearTimeout(timer);
setStatus('disconnected');
});
}
var _presenceSessionId = 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
function updateOnlineCount() {
if (typeof window._fbHeartbeatPresence !== 'function') return;
window._fbHeartbeatPresence(_presenceSessionId).then(function(count) {
var el = document.getElementById('db-online-count');
if (!el) return;
if (count && count > 0) {
el.textContent = count;
el.style.display = 'block';
} else {
el.style.display = 'none';
}
}).catch(function() {});
}
document.addEventListener('DOMContentLoaded', function() {
setStatus('checking');
setTimeout(checkDbConnection, 800);
checkIv = setInterval(checkDbConnection, 20000);
setTimeout(updateOnlineCount, 1200);
setInterval(updateOnlineCount, 20000);
if (typeof loadSmsUsageStats === 'function') {
setTimeout(loadSmsUsageStats, 1500);
setInterval(loadSmsUsageStats, 60000);
}
});
window.addEventListener('online', function() {
setStatus('checking');
setTimeout(checkDbConnection, 600);
});
window.addEventListener('offline', function() {
setStatus('disconnected');
});
})();
;
(function() {
var popup = null;
var hideTimer = null;
var wasOffline = false;
function getPopup() {
if (!popup) popup = document.getElementById('offline-popup');
return popup;
}
function showPopup(icon, title, msg, autohide, type) {
var el = getPopup();
if (!el) return;
document.getElementById('offline-icon').textContent = icon;
document.getElementById('offline-title').textContent = title;
document.getElementById('offline-msg').textContent = msg;
el.style.display = 'block';
var card = document.getElementById('offline-popup-card');
card.setAttribute('data-type', type || 'error');
card.style.animation = 'none';
card.offsetHeight;
card.style.animation = 'slideDown 0.35s cubic-bezier(0.34,1.56,0.64,1)';
if (hideTimer) clearTimeout(hideTimer);
if (autohide) {
hideTimer = setTimeout(function() { el.style.display = 'none'; }, autohide);
}
}
function pingServer(cb) {
var start = Date.now();
var img = new Image();
var done = false;
var timer = setTimeout(function() {
if (!done) { done = true; cb(false, 9999); }
}, 5000);
img.onload = function() {
if (!done) { done = true; clearTimeout(timer); cb(true, Date.now() - start); }
};
img.onerror = function() {
if (!done) { done = true; clearTimeout(timer); cb(true, Date.now() - start); }
};
img.src = 'https://www.google.com/favicon.ico?_=' + Date.now();
}
function checkConnection() {
if (!navigator.onLine) {
wasOffline = true;
showPopup('📵', 'اتصال اینترنت قطع شد', 'لطفاً وای‌فای یا اینترنت خود را بررسی کنید', null, 'error');
return;
}
pingServer(function(online, ms) {
if (!online || ms > 4000) {
wasOffline = true;
showPopup('📶', 'اینترنت ضعیف یا ناپایدار', 'ارتباط با سرور کند است — صبر کنید یا صفحه را رفرش کنید', null, 'warn');
} else if (wasOffline) {
wasOffline = false;
showPopup('✅', 'اتصال برقرار شد', 'اینترنت شما دوباره وصل شد', 3500, 'success');
}
});
}
window.addEventListener('offline', function() {
wasOffline = true;
showPopup('📵', 'اتصال اینترنت قطع شد', 'لطفاً وای‌فای یا اینترنت خود را بررسی کنید', null, 'error');
});
window.addEventListener('online', function() {
pingServer(function(online, ms) {
if (online && ms < 4000) {
wasOffline = false;
showPopup('✅', 'اتصال برقرار شد', 'اینترنت شما دوباره وصل شد', 3500, 'success');
}
});
});
document.addEventListener('DOMContentLoaded', function() {
setInterval(checkConnection, 15000);
});
})();
;
function isColorDark(color) {
var c = color.trim();
var r, g, b;
if (c.startsWith('#')) {
var hex = c.slice(1);
if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
r = parseInt(hex.slice(0,2),16);
g = parseInt(hex.slice(2,4),16);
b = parseInt(hex.slice(4,6),16);
} else if (c.startsWith('rgb')) {
var m = c.match(/\d+/g);
if (!m || m.length < 3) return false;
r = +m[0]; g = +m[1]; b = +m[2];
} else { return false; }
var lum = 0.299*r + 0.587*g + 0.114*b;
return lum < 128;
}
function previewHeaderColor(val) {
var txt = document.getElementById('admin-header-color-text');
var prev = document.getElementById('admin-header-color-preview');
if (txt) txt.value = val;
if (prev) prev.style.background = val;
var wh = document.querySelector('.welcome-header');
if (wh) {
wh.style.background = val;
wh.style.backdropFilter = 'none';
wh.style.webkitBackdropFilter = 'none';
var isDark = isColorDark(val);
wh.style.color = isDark ? '#ffffff' : '';
var h2 = wh.querySelector('h2');
var ps = wh.querySelectorAll('p');
if (h2) h2.style.color = isDark ? '#ffffff' : '';
ps.forEach(function(p){ p.style.color = isDark ? 'rgba(255,255,255,0.8)' : ''; });
}
}
function syncColorPicker(val) {
var picker = document.getElementById('admin-header-color');
var prev   = document.getElementById('admin-header-color-preview');
if (/^#([0-9a-fA-F]{3}){1,2}$/.test(val.trim())) {
if (picker) picker.value = val.trim();
}
if (prev) { try { prev.style.background = val; } catch(e){} }
previewHeaderColor(val);
}
function setHeaderColorQuick(val) {
var picker = document.getElementById('admin-header-color');
var txt    = document.getElementById('admin-header-color-text');
if (picker) picker.value = val;
if (txt)    txt.value    = val;
previewHeaderColor(val);
}
function previewClockColor(val) {
var txt  = document.getElementById('admin-clock-color-text');
var prev = document.getElementById('admin-clock-color-preview');
if (txt)  txt.value = val;
if (prev) prev.style.background = val;
var phDt = document.getElementById('ph-home-dt');
if (phDt) phDt.style.color = val;
}
function syncClockColorPicker(val) {
var picker = document.getElementById('admin-clock-color');
var prev   = document.getElementById('admin-clock-color-preview');
if (/^#([0-9a-fA-F]{3}){1,2}$/.test(val.trim())) {
if (picker) picker.value = val.trim();
}
if (prev) { try { prev.style.background = val; } catch(e){} }
previewClockColor(val);
}
function setClockColorQuick(val) {
var picker = document.getElementById('admin-clock-color');
var txt    = document.getElementById('admin-clock-color-text');
if (picker) picker.value = val;
if (txt)    txt.value    = val;
previewClockColor(val);
}
function syncBannerColorText(type, val) {
var textId = type === 'text' ? 'admin-banner-text-color-text' : type === 'bg' ? 'admin-banner-bg-color-text' : 'admin-banner-border-color-text';
var el = document.getElementById(textId);
if (el) el.value = val;
previewBanner();
}
function syncBannerColorPicker(type, val) {
var pickerId = type === 'text' ? 'admin-banner-text-color' : type === 'bg' ? 'admin-banner-bg-color' : 'admin-banner-border-color';
var picker = document.getElementById(pickerId);
if (/^#([0-9a-fA-F]{3}){1,2}$/.test(val.trim())) {
if (picker) picker.value = val.trim();
}
previewBanner();
}
function setBannerColor(type, val) {
var pickerId = type === 'text' ? 'admin-banner-text-color' : type === 'bg' ? 'admin-banner-bg-color' : 'admin-banner-border-color';
var textId   = type === 'text' ? 'admin-banner-text-color-text' : type === 'bg' ? 'admin-banner-bg-color-text' : 'admin-banner-border-color-text';
var picker = document.getElementById(pickerId);
var txt    = document.getElementById(textId);
if (picker && val !== 'transparent') { try { picker.value = val; } catch(e){} }
if (txt)    txt.value    = val;
previewBanner();
}
function previewBanner() {
var preview = document.getElementById('admin-banner-preview');
if (!preview) return;
var txt    = (document.getElementById('admin-banner-text') || {}).value || 'نمونه متن بنر شما';
var tc     = (document.getElementById('admin-banner-text-color-text') || {}).value || '#ffffff';
var bc     = (document.getElementById('admin-banner-border-color-text') || {}).value || '#0ea5e9';
var bgc    = (document.getElementById('admin-banner-bg-color-text') || {}).value || 'transparent';
var te     = (document.getElementById('admin-banner-text-effect') || {}).value || 'none';
var be     = (document.getElementById('admin-banner-border-effect') || {}).value || 'solid';
preview.innerHTML = txt || 'نمونه متن بنر شما';
preview.style.color = tc;
preview.style.background = (bgc === 'transparent' || !bgc) ? 'linear-gradient(135deg,rgba(14,165,233,0.2),rgba(244,114,182,0.15))' : bgc;
var bStyle = 'solid', bWidth = '2px', bShadow = 'none';
if (be === 'dashed')   bStyle = 'dashed';
else if (be === 'dotted')  bStyle = 'dotted';
else if (be === 'glow')  { bStyle = 'solid'; bShadow = '0 0 10px '+bc+', 0 0 20px '+bc; }
else if (be === 'double') { bStyle = 'double'; bWidth = '4px'; }
preview.style.border = bWidth + ' ' + bStyle + ' ' + bc;
preview.style.boxShadow = bShadow;
preview.style.textShadow = 'none';
preview.style.animation = '';
if (te === 'glow')        preview.style.textShadow = '0 0 8px ' + tc + ', 0 0 16px ' + tc;
else if (te === 'shadow') preview.style.textShadow = '2px 2px 4px rgba(0,0,0,0.4)';
else if (te === 'neon')   preview.style.textShadow = '0 0 5px #fff, 0 0 10px '+tc+', 0 0 20px '+tc+', 0 0 40px '+tc;
else if (te === 'fire')   preview.style.textShadow = '0 -1px 4px #fff, 0 -2px 10px #ff0, 0 -10px 20px #ff8000, 0 -18px 40px #f00';
}
function renderHeaderBanner(s) {
var wrap = document.getElementById('header-banner-wrap');
if (!wrap) { console.warn('renderHeaderBanner: عنصر #header-banner-wrap در صفحه پیدا نشد'); return; }
console.log('renderHeaderBanner اجرا شد — bannerText:', JSON.stringify(s && s.bannerText), '| bannerTextEffect:', s && s.bannerTextEffect, '| bannerBorderEffect:', s && s.bannerBorderEffect);
if (!s || !s.bannerText) { wrap.innerHTML = ''; console.log('renderHeaderBanner: bannerText خالی است، چیزی رندر نشد'); return; }
var txt  = s.bannerText;
var tc   = s.bannerTextColor   || '#ffffff';
var bc   = s.bannerBorderColor || '#0ea5e9';
var bgc  = s.bannerBgColor     || 'transparent';
var te   = s.bannerTextEffect  || 'none';
var be   = s.bannerBorderEffect|| 'solid';
var bgStyle = (bgc === 'transparent' || !bgc)
? 'background:linear-gradient(135deg,rgba(14,165,233,0.2),rgba(244,114,182,0.15));'
: 'background:' + bgc + ';';
var bStyle = 'solid', bWidth = '2px', bShadow = 'none';
if (be === 'dashed')        bStyle = 'dashed';
else if (be === 'dotted')   bStyle = 'dotted';
else if (be === 'double')  { bStyle = 'double'; bWidth = '4px'; }
else if (be === 'glow')    bShadow = '0 0 10px '+bc+', 0 0 22px '+bc;
var textShadow = 'none', animName = 'none', gradient = '';
if (te === 'glow')         textShadow = '0 0 8px ' + tc + ', 0 0 16px ' + tc;
else if (te === 'shadow')  textShadow = '2px 2px 4px rgba(0,0,0,0.4)';
else if (te === 'gradient') gradient = 'linear-gradient(90deg,#f472b6,#38bdf8,#f472b6)';
else if (te === 'neon')    textShadow = '0 0 5px #fff, 0 0 10px '+tc+', 0 0 20px '+tc+', 0 0 40px '+tc;
else if (te === 'fire')    textShadow = '0 -1px 4px #fff, 0 -2px 10px #ff0, 0 -10px 20px #ff8000, 0 -18px 40px #f00';
var extraStyle = '';
if (be === 'rainbow' || be === 'animated') {
extraStyle = 'background:linear-gradient(90deg,#f472b6,#38bdf8,#22c55e,#f59e0b,#f472b6);background-size:300%;-webkit-animation:bannerRainbow 3s linear infinite;animation:bannerRainbow 3s linear infinite;border:none;padding:2px;';
wrap.innerHTML = '' +
'<div style="'+extraStyle+'border-radius:11px;">' +
'<div style="background:rgba(0,0,0,0.55);border-radius:10px;padding:8px 14px;text-align:center;color:'+tc+';font-size:0.88rem;font-weight:800;">' + txt + '</div></div>';
return;
}
var animStyle = '';
if (te === 'blink')       animStyle = '-webkit-animation:bannerBlink 1.2s step-start infinite;animation:bannerBlink 1.2s step-start infinite;';
else if (te === 'pulse')  animStyle = '-webkit-animation:bannerPulse 1.5s ease-in-out infinite;animation:bannerPulse 1.5s ease-in-out infinite;';
else if (te === 'bounce') animStyle = '-webkit-animation:bannerBounce 1s ease-in-out infinite;animation:bannerBounce 1s ease-in-out infinite;';
else if (te === 'shake')  animStyle = '-webkit-animation:bannerShake 0.8s ease-in-out infinite;animation:bannerShake 0.8s ease-in-out infinite;';
else if (te === 'zoom')   animStyle = '-webkit-animation:bannerZoom 2s ease-in-out infinite;animation:bannerZoom 2s ease-in-out infinite;';
else if (te === 'typewriter') animStyle = 'overflow:hidden;white-space:nowrap;border-left:3px solid '+tc+';-webkit-animation:bannerType 2.5s steps(40,end) 1 normal both, bannerCursor 0.75s step-end infinite;animation:bannerType 2.5s steps(40,end) 1 normal both, bannerCursor 0.75s step-end infinite;';
var colorStyle = gradient ? 'background:'+gradient+';background-size:200%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;-webkit-animation:bannerGradAnim 3s linear infinite;animation:bannerGradAnim 3s linear infinite;' : 'color:'+tc+';';
var animKeyframes = '';
wrap.innerHTML = animKeyframes +
'<div style="text-align:center;padding:8px 14px;border-radius:11px;font-size:0.88rem;font-weight:800;' +
bgStyle +
'border:'+bWidth+' '+bStyle+' '+bc+';box-shadow:'+bShadow+';text-shadow:'+textShadow+';' +
colorStyle + animStyle + '">' + txt + '</div>';
}
var MARQUEE_BASE_PX_PER_SEC = 55;
var MARQUEE_VERTICAL_HEIGHT = 32;
var marqueeRafMap = {};
function buildMarqueeHTML(txt, tc, bgc, speedMult, idPrefix, direction) {
var dir = direction || 'rtl';
var isVertical = (dir === 'up' || dir === 'down');
var bgStyle = (bgc === 'transparent' || !bgc) ? 'background:transparent;' : 'background:'+bgc+';';
var safeTxt = (txt || '').replace(/</g,'&lt;').replace(/>/g,'&gt;');
var uid = idPrefix + '_' + Math.random().toString(36).slice(2,8);
var wrapStyle, trackStyle;
if (isVertical) {
wrapStyle = bgStyle + 'overflow:hidden;position:relative;border-radius:8px;height:' + MARQUEE_VERTICAL_HEIGHT + 'px;';
trackStyle = 'position:absolute;left:0;right:0;top:0;font-size:0.85rem;font-weight:700;color:' + tc + ';white-space:nowrap;will-change:top;direction:rtl;unicode-bidi:plaintext;text-align:center;';
} else {
wrapStyle = bgStyle + 'overflow:hidden;white-space:nowrap;padding:7px 0;position:relative;border-radius:8px;min-height:1.6em;';
trackStyle = 'position:absolute;top:7px;left:0;white-space:nowrap;font-size:0.85rem;font-weight:700;color:' + tc + ';will-change:left;direction:rtl;unicode-bidi:plaintext;';
}
var html = '<div id="wrap_' + uid + '" style="' + wrapStyle + '">'
+ '<div id="track_' + uid + '" style="' + trackStyle + '">'
+ safeTxt + '</div></div>';
return { html: html, uid: uid, direction: dir };
}
function startMarqueeAnimation(uid, speedMult, direction) {
if (marqueeRafMap[uid]) { cancelAnimationFrame(marqueeRafMap[uid]); delete marqueeRafMap[uid]; }
var wrap  = document.getElementById('wrap_' + uid);
var track = document.getElementById('track_' + uid);
if (!wrap || !track) return;
var dir = direction || 'rtl';
var isVertical = (dir === 'up' || dir === 'down');
var mult = parseFloat(speedMult);
if (!mult || mult <= 0) mult = 1;
var pxPerSec = MARQUEE_BASE_PX_PER_SEC * mult;
function whenReady(cb) {
if (document.fonts && document.fonts.ready) {
document.fonts.ready.then(function(){ requestAnimationFrame(function(){ requestAnimationFrame(cb); }); });
} else {
requestAnimationFrame(function(){ requestAnimationFrame(cb); });
}
}
whenReady(function() {
if (!track.isConnected) return;
if (wrap.offsetWidth === 0 || track.offsetWidth === 0) {
setTimeout(function() { startMarqueeAnimation(uid, speedMult, direction); }, 150);
return;
}
var last = null;
var pos;
if (isVertical) {
var wh = wrap.offsetHeight;
var th = track.offsetHeight || 20;
pos = (dir === 'up') ? wh : -th;
function vstep(ts) {
if (!track.isConnected) { delete marqueeRafMap[uid]; return; }
if (last === null) last = ts;
var dt = (ts - last) / 1000; last = ts;
var delta = pxPerSec * dt;
if (dir === 'up') {
pos -= delta;
if (pos < -th) pos = wh;
} else {
pos += delta;
if (pos > wh) pos = -th;
}
track.style.top = pos + 'px';
marqueeRafMap[uid] = requestAnimationFrame(vstep);
}
marqueeRafMap[uid] = requestAnimationFrame(vstep);
} else {
var ww = wrap.offsetWidth;
var tw = track.offsetWidth || 1;
pos = (dir === 'ltr') ? -tw : ww;
function hstep(ts) {
if (!track.isConnected) { delete marqueeRafMap[uid]; return; }
if (last === null) last = ts;
var dt = (ts - last) / 1000; last = ts;
var delta = pxPerSec * dt;
var curTw = track.offsetWidth || tw;
if (dir === 'ltr') {
pos += delta;
if (pos > ww) pos = -curTw;
} else {
pos -= delta;
if (pos < -curTw) pos = ww;
}
track.style.left = pos + 'px';
marqueeRafMap[uid] = requestAnimationFrame(hstep);
}
marqueeRafMap[uid] = requestAnimationFrame(hstep);
}
});
}
function syncMarqueeColorText(type, val) {
var textId = type === 'text' ? 'admin-marquee-text-color-text' : 'admin-marquee-bg-color-text';
var el = document.getElementById(textId);
if (el) el.value = val;
previewMarquee();
}
function syncMarqueeColorPicker(type, val) {
var pickerId = type === 'text' ? 'admin-marquee-text-color' : 'admin-marquee-bg-color';
var picker = document.getElementById(pickerId);
if (/^#([0-9a-fA-F]{3}){1,2}$/.test(val.trim())) {
if (picker) picker.value = val.trim();
}
previewMarquee();
}
function setMarqueeColor(type, val) {
var pickerId = type === 'text' ? 'admin-marquee-text-color' : 'admin-marquee-bg-color';
var textId   = type === 'text' ? 'admin-marquee-text-color-text' : 'admin-marquee-bg-color-text';
var picker = document.getElementById(pickerId);
var txt    = document.getElementById(textId);
if (picker && val !== 'transparent') { try { picker.value = val; } catch(e){} }
if (txt)    txt.value    = val;
previewMarquee();
}
function previewMarquee() {
var wrap = document.getElementById('admin-marquee-preview-wrap');
if (!wrap) return;
var txt   = (document.getElementById('admin-marquee-text') || {}).value || '🎁 نمونه متن خط تبلیغاتی متحرک شما';
var tc    = (document.getElementById('admin-marquee-text-color-text') || {}).value || '#b45309';
var bgc   = (document.getElementById('admin-marquee-bg-color-text') || {}).value || '#fffbeb';
var speed = (document.getElementById('admin-marquee-speed') || {}).value || '1';
var dirEl = document.querySelector('input[name="admin-marquee-direction"]:checked');
var dir   = dirEl ? dirEl.value : 'rtl';
var built = buildMarqueeHTML(txt, tc, bgc, speed, 'adminMarquee', dir);
wrap.innerHTML = built.html;
startMarqueeAnimation(built.uid, speed, dir);
}
function setMarqueeDirection(val) {
var radio = document.querySelector('input[name="admin-marquee-direction"][value="' + val + '"]');
if (radio) radio.checked = true;
previewMarquee();
}
function renderHeaderMarquee(s) {
var wrap = document.getElementById('header-marquee-wrap');
if (!wrap) { console.warn('renderHeaderMarquee: عنصر #header-marquee-wrap در صفحه پیدا نشد'); return; }
console.log('renderHeaderMarquee اجرا شد — marqueeText:', JSON.stringify(s && s.marqueeText), '| marqueeSpeed:', s && s.marqueeSpeed, '| marqueeDirection:', s && s.marqueeDirection);
if (!s || !s.marqueeText) { wrap.style.display = 'none'; wrap.innerHTML = ''; console.log('renderHeaderMarquee: marqueeText خالی است، چیزی رندر نشد'); return; }
var tc    = s.marqueeTextColor || '#b45309';
var bgc   = s.marqueeBgColor   || '#fffbeb';
var speed = s.marqueeSpeed     || '1';
var dir   = s.marqueeDirection || 'rtl';
wrap.style.display = 'block';
var built = buildMarqueeHTML(s.marqueeText, tc, bgc, speed, 'siteMarquee', dir);
wrap.innerHTML = built.html;
startMarqueeAnimation(built.uid, speed, dir);
}
function syncMarqueeColorText2(type, val) {
var textId = type === 'text' ? 'admin-marquee2-text-color-text' : 'admin-marquee2-bg-color-text';
var el = document.getElementById(textId);
if (el) el.value = val;
previewMarquee2();
}
function syncMarqueeColorPicker2(type, val) {
var pickerId = type === 'text' ? 'admin-marquee2-text-color' : 'admin-marquee2-bg-color';
var picker = document.getElementById(pickerId);
if (/^#([0-9a-fA-F]{3}){1,2}$/.test(val.trim())) {
if (picker) picker.value = val.trim();
}
previewMarquee2();
}
function setMarqueeColor2(type, val) {
var pickerId = type === 'text' ? 'admin-marquee2-text-color' : 'admin-marquee2-bg-color';
var textId   = type === 'text' ? 'admin-marquee2-text-color-text' : 'admin-marquee2-bg-color-text';
var picker = document.getElementById(pickerId);
var txt    = document.getElementById(textId);
if (picker && val !== 'transparent') { try { picker.value = val; } catch(e){} }
if (txt)    txt.value    = val;
previewMarquee2();
}
function previewMarquee2() {
var wrap = document.getElementById('admin-marquee2-preview-wrap');
if (!wrap) return;
var txt   = (document.getElementById('admin-marquee2-text') || {}).value || '📞 نمونه متن خط تبلیغاتی دوم شما';
var tc    = (document.getElementById('admin-marquee2-text-color-text') || {}).value || '#0369a1';
var bgc   = (document.getElementById('admin-marquee2-bg-color-text') || {}).value || '#f0f9ff';
var speed = (document.getElementById('admin-marquee2-speed') || {}).value || '1';
var dirEl = document.querySelector('input[name="admin-marquee2-direction"]:checked');
var dir   = dirEl ? dirEl.value : 'rtl';
var built = buildMarqueeHTML(txt, tc, bgc, speed, 'adminMarquee2', dir);
wrap.innerHTML = built.html;
startMarqueeAnimation(built.uid, speed, dir);
}
function setMarqueeDirection2(val) {
var radio = document.querySelector('input[name="admin-marquee2-direction"][value="' + val + '"]');
if (radio) radio.checked = true;
previewMarquee2();
}
function renderHeaderMarquee2(s) {
var wrap = document.getElementById('header-marquee2-wrap');
if (!wrap) { console.warn('renderHeaderMarquee2: عنصر #header-marquee2-wrap در صفحه پیدا نشد'); return; }
if (!s || !s.marquee2Text) { wrap.style.display = 'none'; wrap.innerHTML = ''; return; }
var tc    = s.marquee2TextColor || '#0369a1';
var bgc   = s.marquee2BgColor   || '#f0f9ff';
var speed = s.marquee2Speed     || '1';
var dir   = s.marquee2Direction || 'rtl';
wrap.style.display = 'block';
var built = buildMarqueeHTML(s.marquee2Text, tc, bgc, speed, 'siteMarquee2', dir);
wrap.innerHTML = built.html;
startMarqueeAnimation(built.uid, speed, dir);
}
function hexToRgbCsv(hex) {
hex = (hex || '').trim().replace('#', '');
if (hex.length === 3) hex = hex.split('').map(function(c){ return c + c; }).join('');
if (!/^[0-9a-fA-F]{6}$/.test(hex)) return '56,189,248';
var r = parseInt(hex.substr(0,2), 16);
var g = parseInt(hex.substr(2,2), 16);
var b = parseInt(hex.substr(4,2), 16);
return r + ',' + g + ',' + b;
}
function setWbtnFxColor(hex) {
var picker = document.getElementById('admin-wbtn-fx-color');
var text   = document.getElementById('admin-wbtn-fx-color-text');
if (picker) picker.value = hex;
if (text) text.value = hex;
previewWbtnFx();
}
function renderWelcomeBtnEffect(s) {
var grid = document.querySelector('.welcome-grid');
if (!grid) return;
var fx = (s && s.wbtnFxType) || 'pulse';
var step = parseFloat(s && s.wbtnFxSpeed) || 1;
var color = (s && s.wbtnFxColor) || '#38bdf8';
grid.className = 'welcome-grid wbtn-fx-' + fx;
grid.style.setProperty('--wbtn-fx-color-rgb', hexToRgbCsv(color));
if (fx === 'none') {
grid.style.removeProperty('--wbtn-fx-duration');
var oldStyle = document.getElementById('wbtn-fx-delays');
if (oldStyle) oldStyle.remove();
Array.prototype.forEach.call(grid.querySelectorAll('.welcome-btn'), function(btn){
btn.style.animationDelay = '';
});
return;
}
var btns = grid.querySelectorAll('.welcome-btn');
var total = btns.length;
grid.style.setProperty('--wbtn-fx-duration', (total * step) + 's');
var css = '';
Array.prototype.forEach.call(btns, function(btn, i) {
css += '.welcome-grid .welcome-btn:nth-child(' + (i + 1) + '){animation-delay:' + (i * step) + 's;}\n';
});
var styleTag = document.getElementById('wbtn-fx-delays');
if (!styleTag) {
styleTag = document.createElement('style');
styleTag.id = 'wbtn-fx-delays';
document.head.appendChild(styleTag);
}
styleTag.textContent = css;
}
function previewWbtnFx() {
var el = function(id){ return document.getElementById(id); };
renderWelcomeBtnEffect({
wbtnFxType:  el('admin-wbtn-fx-type')  ? el('admin-wbtn-fx-type').value  : 'pulse',
wbtnFxSpeed: el('admin-wbtn-fx-speed') ? el('admin-wbtn-fx-speed').value : '1',
wbtnFxColor: el('admin-wbtn-fx-color-text') ? el('admin-wbtn-fx-color-text').value : '#38bdf8'
});
}
var LOGO_GLOW_FX_TYPES = ['pulse','wave','rotate','breathe','rainbow','sparkle','aurora','mesh','liquid','flowing'];
function renderLogoGlow(s) {
var enabled = !!(s && s.logoGlowEnabled);
var type    = (s && s.logoGlowType) || 'pulse';
if (LOGO_GLOW_FX_TYPES.indexOf(type) === -1) type = 'pulse';
var color   = (s && s.logoGlowColor) || '#f472b6';
var speed   = parseFloat(s && s.logoGlowSpeed) || 1.8;
var rgb     = hexToRgbCsv(color);
[
document.getElementById('logo-glow-ring'),
document.getElementById('welcome-logo-glow-ring')
].forEach(function(ring) {
if (!ring) return;
if (!enabled) { ring.style.display = 'none'; return; }
ring.style.setProperty('--logo-glow-rgb',      rgb);
ring.style.setProperty('--logo-glow-duration', speed + 's');
ring.style.animation = 'none';
LOGO_GLOW_FX_TYPES.forEach(function(t){ ring.classList.remove('fx-' + t); });
if (type !== 'pulse') ring.classList.add('fx-' + type);
ring.style.display   = 'block';
requestAnimationFrame(function() {
requestAnimationFrame(function() {
ring.style.animation = '';
});
});
});
}
function setLogoGlowColor(hex) {
var picker = document.getElementById('admin-logo-glow-color');
var text   = document.getElementById('admin-logo-glow-color-text');
if (picker) picker.value = hex;
if (text) text.value = hex;
previewLogoGlow();
}
function previewLogoGlow() {
var el = function(id){ return document.getElementById(id); };
var enabled = el('admin-logo-glow-enabled') ? el('admin-logo-glow-enabled').checked : false;
var controls = el('admin-logo-glow-controls');
if (controls) controls.style.display = enabled ? 'block' : 'none';
renderLogoGlow({
logoGlowEnabled: enabled,
logoGlowType:    el('admin-logo-glow-type') ? el('admin-logo-glow-type').value : 'pulse',
logoGlowColor:   el('admin-logo-glow-color-text') ? el('admin-logo-glow-color-text').value : '#f472b6',
logoGlowSpeed:   el('admin-logo-glow-speed')       ? el('admin-logo-glow-speed').value       : '1.8'
});
}
function renderStatusGlow(s) {
var wrap = document.getElementById('status-photo-glow-wrap');
if (!wrap) return;
var color = (s && s.statusGlowColor) || '#38bdf8';
var rgb   = hexToRgbCsv(color);
wrap.style.setProperty('--status-glow-rgb', rgb);
}
function setStatusGlowColor(hex) {
var picker = document.getElementById('admin-status-glow-color');
var text   = document.getElementById('admin-status-glow-color-text');
if (picker) picker.value = hex;
if (text) text.value = hex;
previewStatusGlow();
}
function previewStatusGlow() {
var el = function(id){ return document.getElementById(id); };
renderStatusGlow({
statusGlowColor: el('admin-status-glow-color-text') ? el('admin-status-glow-color-text').value : '#38bdf8'
});
}
;
(function() {
function updateReserveBadge(data) {
var badge = document.getElementById('reserve-pending-badge');
var btn   = document.getElementById('reserve-btn');
if (!badge || !btn) return;
var hasPending = Object.values(data || {}).some(function(r) {
return r.status === 'pending';
});
if (hasPending) {
badge.style.display = 'block';
btn.classList.add('has-pending');
} else {
badge.style.display = 'none';
btn.classList.remove('has-pending');
}
}
window._updateReserveBadge = updateReserveBadge;
function hookFirebase() {
if (typeof window._fbListenRes === 'function') {
window._fbListenRes(function(data) {
updateReserveBadge(data);
});
} else if (typeof window._fbLoadRes === 'function') {
window._fbLoadRes().then(function(d) {
updateReserveBadge(d || {});
}).catch(function(){});
}
}
function hookShowWelcome() {
var orig = window.showWelcomePage;
if (typeof orig === 'function') {
window.showWelcomePage = function() {
var r = orig.apply(this, arguments);
if (window._fbLoadRes) {
window._fbLoadRes().then(function(d) {
updateReserveBadge(d || {});
}).catch(function(){});
}
return r;
};
}
}
if (window._fbReady) {
hookFirebase();
} else {
window.addEventListener('firebase-ready', hookFirebase);
}
document.addEventListener('DOMContentLoaded', function() {
setTimeout(hookShowWelcome, 700);
});
})();
;
(function() {
var ALL_SLOTS = ['10:00','10:30','11:00','11:30','12:00','12:30','13:00','17:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30','21:00'];
var _selectedHolidaySlots = [];
function initHolidaySlotsSelector() {
var wrap = document.getElementById('holiday-slots-selector');
if (!wrap) return;
_selectedHolidaySlots = [];
wrap.innerHTML = ALL_SLOTS.map(function(sl) {
return '<button type="button" id="hsl-' + sl.replace(':','-') + '" ' +
'onclick="toggleHolidaySlot(\'' + sl + '\')" ' +
'style="padding:6px 10px;border:1.5px solid rgba(56,189,248,0.4);border-radius:8px;' +
'background:rgba(56,189,248,0.08);color:#0369a1;font-family:Tahoma,Arial,sans-serif;' +
'font-size:0.78rem;font-weight:700;cursor:pointer;transition:all 0.15s">' + sl + '</button>';
}).join('');
}
window.toggleHolidaySlot = function(sl) {
var idx = _selectedHolidaySlots.indexOf(sl);
var btn = document.getElementById('hsl-' + sl.replace(':','-'));
if (idx === -1) {
_selectedHolidaySlots.push(sl);
if (btn) { btn.style.background = 'rgba(34,197,94,0.25)'; btn.style.borderColor = 'rgba(34,197,94,0.6)'; btn.style.color = '#15803d'; }
} else {
_selectedHolidaySlots.splice(idx, 1);
if (btn) { btn.style.background = 'rgba(56,189,248,0.08)'; btn.style.borderColor = 'rgba(56,189,248,0.4)'; btn.style.color = '#0369a1'; }
}
};
function toEnNum(s) {
return String(s).replace(/[۰-۹]/g, function(c){ return c.charCodeAt(0) - 1776; }).replace(/[٠-٩]/g, function(c){ return c.charCodeAt(0) - 1632; });
}
function getHolidayKey(year, month, day) {
var y = parseInt(toEnNum(year)), m = parseInt(toEnNum(month)), d = parseInt(toEnNum(day));
if (!y || !m || !d) return null;
return y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
}
window.addOpenHoliday = function() {
var msgEl = document.getElementById('holiday-add-msg');
var y = document.getElementById('holiday-year').value;
var m = document.getElementById('holiday-month').value;
var d = document.getElementById('holiday-day').value;
var note = (document.getElementById('holiday-note').value || '').trim();
var key = getHolidayKey(y, m, d);
if (!key) { msgEl.innerHTML = '<span style="color:#dc2626">⚠️ تاریخ را کامل وارد کنید</span>'; return; }
if (_selectedHolidaySlots.length === 0) { msgEl.innerHTML = '<span style="color:#dc2626">⚠️ حداقل یک ساعت انتخاب کنید</span>'; return; }
msgEl.innerHTML = '<span style="color:#d97706">⏳ در حال ذخیره...</span>';
waitForFb('_fbGetSiteSettings')().then(function(s) {
var merged = Object.assign({}, s || {});
var holidays = merged.holidayOverrides || {};
holidays[key] = { type: 'open', slots: _selectedHolidaySlots.slice().sort(), note: note };
merged.holidayOverrides = holidays;
return waitForFb('_fbSetSiteSettings')(merged).then(function() {
window.siteSettings = merged;
msgEl.innerHTML = '<span style="color:#15803d">✅ روز ' + key + ' با ' + _selectedHolidaySlots.length + ' ساعت ثبت شد</span>';
_selectedHolidaySlots = [];
initHolidaySlotsSelector();
setTimeout(function(){ msgEl.innerHTML = ''; }, 3500);
loadHolidayList();
if (typeof renderCalendar === 'function') renderCalendar();
});
}).catch(function(e){ msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + e.message + '</span>'; alert('خطای آزاد کردن روز: ' + e.message); });
};
window.addClosedDay = function() {
var msgEl = document.getElementById('close-add-msg');
var y = document.getElementById('close-year').value;
var m = document.getElementById('close-month').value;
var d = document.getElementById('close-day').value;
var note = (document.getElementById('close-note').value || '').trim();
var key = getHolidayKey(y, m, d);
if (!key) { msgEl.innerHTML = '<span style="color:#dc2626">⚠️ تاریخ را کامل وارد کنید</span>'; return; }
msgEl.innerHTML = '<span style="color:#d97706">⏳ در حال ذخیره...</span>';
waitForFb('_fbGetSiteSettings')().then(function(s) {
var merged = Object.assign({}, s || {});
var holidays = merged.holidayOverrides || {};
holidays[key] = { type: 'closed', note: note };
merged.holidayOverrides = holidays;
return waitForFb('_fbSetSiteSettings')(merged).then(function() {
window.siteSettings = merged;
msgEl.innerHTML = '<span style="color:#15803d">✅ روز ' + key + ' تعطیل ثبت شد</span>';
document.getElementById('close-year').value = '';
document.getElementById('close-month').value = '';
document.getElementById('close-day').value = '';
document.getElementById('close-note').value = '';
setTimeout(function(){ msgEl.innerHTML = ''; }, 3500);
loadHolidayList();
if (typeof renderCalendar === 'function') renderCalendar();
});
}).catch(function(e){ msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + e.message + '</span>'; alert('خطای بستن روز: ' + e.message); });
};
window.loadHolidayList = function() {
var wrap = document.getElementById('holiday-list-wrap');
if (!wrap) return;
wrap.innerHTML = '<div style="text-align:center;padding:10px"><div class="spinner"></div></div>';
waitForFb('_fbGetSiteSettings')().then(function(s) {
var h = (s && s.holidayOverrides) ? s.holidayOverrides : {};
var entries = Object.entries(h).sort(function(a,b){ return a[0].localeCompare(b[0]); });
if (!entries.length) {
wrap.innerHTML = '<div style="text-align:center;color:#aaa;font-size:0.82rem;padding:10px">هیچ تنظیمی ثبت نشده</div>';
return;
}
wrap.innerHTML = entries.map(function(e) {
var dk = e[0], v = e[1];
var isOpen = v.type === 'open';
var bg = isOpen ? 'rgba(240,253,244,0.8)' : 'rgba(254,242,242,0.8)';
var brd = isOpen ? '#86efac' : '#fca5a5';
var icon = isOpen ? '✅' : '🔒';
var slotsStr = isOpen && v.slots ? v.slots.join(' · ') : (isOpen ? '—' : 'تعطیل');
return '<div style="display:flex;align-items:center;justify-content:space-between;background:'+bg+';border:1.5px solid '+brd+';border-radius:9px;padding:9px 12px;margin-bottom:7px;gap:8px;flex-wrap:wrap">' +
'<div style="flex:1;min-width:0">' +
'<div style="font-weight:800;font-size:0.85rem;color:#1e293b">' + icon + ' ' + dk.replace(/-/g,'/') + (v.note ? ' — '+v.note : '') + '</div>' +
'<div style="font-size:0.72rem;color:#64748b;margin-top:2px">' + slotsStr + '</div>' +
'</div>' +
'<button onclick="removeHolidayEntry(\'' + dk + '\')" style="padding:4px 10px;background:rgba(239,68,68,0.15);border:1px solid rgba(239,68,68,0.35);color:#dc2626;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.72rem;font-weight:700;cursor:pointer;flex-shrink:0">🗑 حذف</button>' +
'</div>';
}).join('');
}).catch(function(){ wrap.innerHTML = '<div style="text-align:center;color:var(--gray);font-size:0.82rem">خطا در بارگذاری</div>'; });
};
window.removeHolidayEntry = function(dk) {
if (!confirm('حذف تنظیم ' + dk + '؟')) return;
waitForFb('_fbGetSiteSettings')().then(function(s) {
var merged = Object.assign({}, s || {});
var h = merged.holidayOverrides || {};
delete h[dk];
merged.holidayOverrides = h;
return waitForFb('_fbSetSiteSettings')(merged).then(function() {
window.siteSettings = merged;
loadHolidayList();
if (typeof renderCalendar === 'function') renderCalendar();
});
}).catch(function(e){ alert('خطا: ' + e.message); });
};
var _origRenderCalendar = null;
function patchRenderCalendar() {
if (typeof window.renderCalendar !== 'function') return;
if (_origRenderCalendar) return;
_origRenderCalendar = window.renderCalendar;
window.renderCalendar = function() {
_origRenderCalendar.apply(this, arguments);
applyHolidayOverridesToCalendar();
};
}
function applyHolidayOverridesToCalendar() {
var overrides = (window.siteSettings && window.siteSettings.holidayOverrides) || {};
var grid = document.getElementById('cal-grid');
if (!grid) return;
var cells = grid.querySelectorAll('.cal-day:not(.empty)');
cells.forEach(function(cell) {
var dk = cell.getAttribute('data-date');
if (!dk) return;
var ov = overrides[dk];
if (!ov) return;
if (ov.type === 'open') {
cell.classList.remove('disabled');
cell.style.border = '2px solid rgba(34,197,94,0.6)';
cell.style.background = 'rgba(240,253,244,0.85)';
cell.title = 'آزاد' + (ov.note ? ' — ' + ov.note : '') + ' | ساعات: ' + (ov.slots || []).join(', ');
(function(dateKey){ cell.onclick = function(){ selectCalDate(dateKey); }; })(dk);
} else if (ov.type === 'closed') {
cell.classList.add('disabled');
cell.onclick = null;
cell.style.background = '#fee2e2';
cell.style.color = '#dc2626';
cell.title = 'تعطیل' + (ov.note ? ' — ' + ov.note : '');
}
});
}
var _origRenderTimeSlots = null;
function patchRenderTimeSlots() {
if (typeof window.renderTimeSlots !== 'function') return;
if (_origRenderTimeSlots) return;
_origRenderTimeSlots = window.renderTimeSlots;
window.renderTimeSlots = function() {
_origRenderTimeSlots.apply(this, arguments);
var overrides = (window.siteSettings && window.siteSettings.holidayOverrides) || {};
if (!window.selectedDate || !overrides[window.selectedDate]) return;
var ov = overrides[window.selectedDate];
if (ov.type !== 'open' || !ov.slots || !ov.slots.length) return;
var allSlotBtns = [];
['morning-slots','evening-slots'].forEach(function(cid){
var g = document.getElementById(cid);
if (g) g.querySelectorAll('.time-slot').forEach(function(b){ allSlotBtns.push(b); });
});
allSlotBtns.forEach(function(btn) {
var t = btn.getAttribute('data-slot') || btn.textContent.replace(/[^0-9:]/g,'').trim();
if (!t) return;
if (ov.slots.indexOf(t) === -1 && !btn.classList.contains('occupied')) {
btn.classList.add('occupied','locked');
btn.onclick = null;
btn.title = 'این ساعت در این روز در دسترس نیست';
}
});
};
}
document.addEventListener('DOMContentLoaded', function() {
setTimeout(function() {
initHolidaySlotsSelector();
patchRenderCalendar();
patchRenderTimeSlots();
}, 800);
});
})();
(function() {
var GH_ALL_SLOTS = ['10:00','10:30','11:00','11:30','12:00','12:30','13:00','17:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30','21:00'];
var _selectedGhSlots = [];
var _ghEditingId = null;
var GH_REPEAT_LABELS = { once: 'بدون تکرار (فقط همین تاریخ)', daily: 'هر روز', everyOtherDay: 'یک روز در میان', random: 'رندم' };
var GH_DURATION_LABELS = { week: 'یک هفته', month: 'یک ماه', year: 'یک سال' };
function initGhSlotsSelector() {
var wrap = document.getElementById('gh-slots-selector');
if (!wrap) return;
_selectedGhSlots = [];
wrap.innerHTML = GH_ALL_SLOTS.map(function(sl) {
return '<button type="button" id="ghsl-' + sl.replace(':','-') + '" ' +
'onclick="toggleGhSlot(\'' + sl + '\')" ' +
'style="padding:6px 10px;border:1.5px solid rgba(244,114,182,0.4);border-radius:8px;' +
'background:rgba(244,114,182,0.08);color:#be185d;font-family:Tahoma,Arial,sans-serif;' +
'font-size:0.78rem;font-weight:700;cursor:pointer;transition:all 0.15s">' + sl + '</button>';
}).join('');
}
window.toggleGhSlot = function(sl) {
var idx = _selectedGhSlots.indexOf(sl);
var btn = document.getElementById('ghsl-' + sl.replace(':','-'));
if (idx === -1) {
_selectedGhSlots.push(sl);
if (btn) { btn.style.background = 'rgba(244,114,182,0.28)'; btn.style.borderColor = 'rgba(244,114,182,0.65)'; btn.style.color = '#9d174d'; }
} else {
_selectedGhSlots.splice(idx, 1);
if (btn) { btn.style.background = 'rgba(244,114,182,0.08)'; btn.style.borderColor = 'rgba(244,114,182,0.4)'; btn.style.color = '#be185d'; }
}
};
function ghToEnNum(s) {
return String(s).replace(/[۰-۹]/g, function(c){ return c.charCodeAt(0) - 1776; }).replace(/[٠-٩]/g, function(c){ return c.charCodeAt(0) - 1632; });
}
function getGhDateKey() {
var y = document.getElementById('gh-year').value;
var m = document.getElementById('gh-month').value;
var d = document.getElementById('gh-day').value;
var yy = parseInt(ghToEnNum(y)), mm = parseInt(ghToEnNum(m)), dd = parseInt(ghToEnNum(d));
if (!yy || !mm || !dd) return null;
return yy + '-' + (mm < 10 ? '0' : '') + mm + '-' + (dd < 10 ? '0' : '') + dd;
}
window.onGhRepeatChange = function() {
var rep = document.getElementById('gh-repeat-sel').value;
var durWrap = document.getElementById('gh-duration-wrap');
var pctWrap = document.getElementById('gh-random-pct-wrap');
if (durWrap) durWrap.style.display = (rep === 'once') ? 'none' : 'block';
if (pctWrap) pctWrap.style.display = (rep === 'random') ? 'block' : 'none';
};
window.addGoldenHourRule = function() {
var msgEl = document.getElementById('gh-add-msg');
var dk = getGhDateKey();
if (!dk) { msgEl.innerHTML = '<span style="color:#dc2626">⚠️ تاریخ را کامل وارد کنید</span>'; return; }
if (_selectedGhSlots.length === 0) { msgEl.innerHTML = '<span style="color:#dc2626">⚠️ حداقل یک ساعت انتخاب کنید</span>'; return; }
var repeat = document.getElementById('gh-repeat-sel').value;
var duration = document.getElementById('gh-duration-sel').value;
var randomPct = parseInt(document.getElementById('gh-random-pct').value, 10) || 50;
var label = (document.getElementById('gh-label').value || '').trim() || '✨ ساعت طلایی';
var color = document.getElementById('gh-color').value || '#ff3399';
msgEl.innerHTML = '<span style="color:#d97706">⏳ در حال ذخیره...</span>';
waitForFb('_fbGetSiteSettings')().then(function(s) {
var merged = Object.assign({}, s || {});
var list = (merged.goldenHours || []).slice();
if (_ghEditingId) {
var idx = list.findIndex(function(r){ return r.id === _ghEditingId; });
if (idx !== -1) {
list[idx] = Object.assign({}, list[idx], {
startDate: dk,
times: _selectedGhSlots.slice().sort(),
repeat: repeat,
duration: duration,
randomPct: randomPct,
label: label,
color: color
});
}
} else {
list.push({
id: 'gh_' + Date.now() + '_' + Math.random().toString(36).slice(2,7),
startDate: dk,
times: _selectedGhSlots.slice().sort(),
repeat: repeat,
duration: duration,
randomPct: randomPct,
label: label,
color: color,
active: true
});
}
merged.goldenHours = list;
var wasEditing = !!_ghEditingId;
return waitForFb('_fbSetSiteSettings')(merged).then(function() {
window.siteSettings = merged;
msgEl.innerHTML = '<span style="color:#15803d">✅ ' + (wasEditing ? 'تغییرات ذخیره شد' : 'ساعت طلایی ثبت شد') + '</span>';
_selectedGhSlots = [];
initGhSlotsSelector();
document.getElementById('gh-label').value = '';
document.getElementById('gh-year').value = '';
document.getElementById('gh-month').value = '';
document.getElementById('gh-day').value = '';
cancelGhEdit();
setTimeout(function(){ msgEl.innerHTML = ''; }, 3500);
loadGoldenHourList();
});
}).catch(function(e){ msgEl.innerHTML = '<span style="color:#dc2626">❌ خطا: ' + e.message + '</span>'; });
};
window.editGoldenHourRule = function(id) {
waitForFb('_fbGetSiteSettings')().then(function(s) {
var list = (s && s.goldenHours) || [];
var r = list.find(function(x){ return x.id === id; });
if (!r) return;
_ghEditingId = id;
var parts = (r.startDate || '').split('-');
document.getElementById('gh-year').value  = parts[0] || '';
document.getElementById('gh-month').value = parts[1] || '';
document.getElementById('gh-day').value   = parts[2] || '';
initGhSlotsSelector();
(r.times || []).forEach(function(t){ window.toggleGhSlot(t); });
document.getElementById('gh-repeat-sel').value = r.repeat || 'once';
document.getElementById('gh-duration-sel').value = r.duration || 'week';
document.getElementById('gh-random-pct').value = r.randomPct || 50;
window.onGhRepeatChange();
document.getElementById('gh-label').value = r.label || '';
document.getElementById('gh-color').value = r.color || '#ff3399';
var titleEl = document.getElementById('gh-form-title');
if (titleEl) titleEl.textContent = '✏️ ویرایش ساعت طلایی';
var submitBtn = document.getElementById('gh-submit-btn');
if (submitBtn) submitBtn.textContent = '💾 ذخیره تغییرات';
var cancelBtn = document.getElementById('gh-cancel-edit-btn');
if (cancelBtn) cancelBtn.style.display = 'block';
var formWrap = document.getElementById('gh-add-form');
if (formWrap) formWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
};
window.cancelGhEdit = function() {
_ghEditingId = null;
var titleEl = document.getElementById('gh-form-title');
if (titleEl) titleEl.textContent = '➕ افزودن ساعت طلایی';
var submitBtn = document.getElementById('gh-submit-btn');
if (submitBtn) submitBtn.textContent = '✨ ثبت ساعت طلایی';
var cancelBtn = document.getElementById('gh-cancel-edit-btn');
if (cancelBtn) cancelBtn.style.display = 'none';
};
window.loadGoldenHourList = function() {
var wrap = document.getElementById('gh-list-wrap');
if (!wrap) return;
wrap.innerHTML = '<div style="text-align:center;padding:10px"><div class="spinner"></div></div>';
waitForFb('_fbGetSiteSettings')().then(function(s) {
var list = (s && s.goldenHours) || [];
if (!list.length) {
wrap.innerHTML = '<div style="text-align:center;color:#aaa;font-size:0.82rem;padding:10px">هیچ ساعت طلایی‌ای ثبت نشده</div>';
return;
}
wrap.innerHTML = list.map(function(r) {
var repText = GH_REPEAT_LABELS[r.repeat] || 'بدون تکرار (فقط همین تاریخ)';
if (r.repeat && r.repeat !== 'once') repText += ' — ' + (GH_DURATION_LABELS[r.duration] || 'یک هفته');
if (r.repeat === 'random') repText += ' (' + toFarsiNum(r.randomPct || 50) + '٪)';
return '<div style="display:flex;align-items:center;justify-content:space-between;background:#fff;border:1.5px solid rgba(244,114,182,0.3);border-radius:9px;padding:9px 12px;margin-bottom:7px;gap:8px;flex-wrap:wrap">' +
'<div style="flex:1;min-width:0">' +
'<div style="font-weight:800;font-size:0.85rem;color:' + esc(r.color||'#ff3399') + '">🟣 ' + esc(r.startDate.replace(/-/g,'/')) + ' — ' + esc(r.label||'ساعت طلایی') + '</div>' +
'<div style="font-size:0.72rem;color:#64748b;margin-top:2px">' + esc((r.times||[]).join(' · ')) + '</div>' +
'<div style="font-size:0.7rem;color:#94a3b8;margin-top:1px">' + esc(repText) + '</div>' +
'</div>' +
'<div style="display:flex;gap:6px;flex-shrink:0">' +
'<button onclick="editGoldenHourRule(\'' + r.id + '\')" style="padding:4px 10px;background:rgba(56,189,248,0.15);border:1px solid rgba(56,189,248,0.35);color:#0369a1;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.72rem;font-weight:700;cursor:pointer">✏️ ویرایش</button>' +
'<button onclick="removeGoldenHourRule(\'' + r.id + '\')" style="padding:4px 10px;background:rgba(239,68,68,0.15);border:1px solid rgba(239,68,68,0.35);color:#dc2626;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.72rem;font-weight:700;cursor:pointer">🗑 حذف</button>' +
'</div>' +
'</div>';
}).join('');
}).catch(function(){ wrap.innerHTML = '<div style="text-align:center;color:var(--gray);font-size:0.82rem">خطا در بارگذاری</div>'; });
};
window.removeGoldenHourRule = function(id) {
if (!confirm('حذف این ساعت طلایی؟')) return;
waitForFb('_fbGetSiteSettings')().then(function(s) {
var merged = Object.assign({}, s || {});
merged.goldenHours = (merged.goldenHours || []).filter(function(r){ return r.id !== id; });
return waitForFb('_fbSetSiteSettings')(merged).then(function() {
window.siteSettings = merged;
if (_ghEditingId === id) cancelGhEdit();
loadGoldenHourList();
});
}).catch(function(e){ alert('خطا: ' + e.message); });
};
document.addEventListener('DOMContentLoaded', function() {
setTimeout(function() {
initGhSlotsSelector();
loadGoldenHourList();
}, 800);
});
})();
(function() {
var VISIT_KEY = 'menu_visits_v1';
function getVisits() {
try { return JSON.parse(localStorage.getItem(VISIT_KEY) || '{}'); } catch(e) { return {}; }
}
function saveVisits(v) {
try { localStorage.setItem(VISIT_KEY, JSON.stringify(v)); } catch(e) {}
}
function incVisit(menuId) {
var v = getVisits();
v[menuId] = (v[menuId] || 0) + 1;
saveVisits(v);
}
var ACTION_ID_MAP = {
'openSamplesPage()':        'samples',
'startReservation()':       'reserve',
"openModal('modal-address')":'address',
'openAddressModal()':       'address',
'openPricelist()':          'price',
'openFileRequest()':        'filereq',
'openSendFile()':           'sendfile',
'openActiveDiscounts()':    'discount',
'openVipPlans()':           'vip',
'openFeedback()':           'feedback',
"openModal('modal-about')": 'about',
"openModal('modal-contact')":'contact',
'openFaq()':                'faq',
'openLoyalCustomers()':     'loyal',
'openInternship()':         'internship',
'openPersonnel()':          'personnel',
'openShopPage()':           'shop',
'openJournal()':            'journal',
'openManagement()':         'management',
"openModal('modal-date-convert')":  'dt-convert',
"openModal('modal-date-diff')":     'dt-diff',
"openModal('modal-date-age')":      'dt-age',
"openModal('modal-date-candle')":   'dt-candle',
"openModal('modal-anniversary')":   'dt-anniversary',
"openModal('modal-age-compare')":   'dt-age-compare',
"openModal('modal-due-date')":      'dt-due-date'
};
window._trackMenuVisit = function(menuId) {
incVisit(menuId);
updateVisitBadges();
};
function updateVisitBadges() {
var visits = getVisits();
var btns = document.querySelectorAll('.welcome-grid .welcome-btn, .welcome-grid button[onclick], .date-tools-grid .welcome-btn, .date-tools-grid button[onclick]');
btns.forEach(function(btn) {
var action = btn.getAttribute('onclick') || '';
var id = null;
Object.keys(ACTION_ID_MAP).forEach(function(a) {
if (action.indexOf(a) !== -1) id = ACTION_ID_MAP[a];
});
if (!id) return;
var cnt = visits[id] || 0;
var old = btn.querySelector('.menu-visit-badge');
if (old) old.remove();
if (cnt > 0) {
var badge = document.createElement('span');
badge.className = 'menu-visit-badge';
badge.textContent = cnt;
btn.appendChild(badge);
}
});
}
function wrapMenuFunctions() {
var wraps = [
['openSamplesPage',     'samples'],
['startReservation',    'reserve'],
['openPricelist',       'price'],
['openFileRequest',     'filereq'],
['openSendFile',        'sendfile'],
['openActiveDiscounts', 'discount'],
['openVipPlans',        'vip'],
['openFeedback',        'feedback'],
['openFaq',             'faq'],
['openInternship',      'internship'],
['openPersonnel',       'personnel'],
['openShopPage',        'shop'],
['openJournal',         'journal'],
['openManagement',      'management']
];
wraps.forEach(function(pair) {
var fn = pair[0], id = pair[1];
var orig = window[fn];
if (typeof orig === 'function') {
window[fn] = function() {
incVisit(id);
setTimeout(updateVisitBadges, 300);
return orig.apply(this, arguments);
};
}
});
var origOpenModal = window.openModal;
if (typeof origOpenModal === 'function') {
var MODAL_ID_MAP = {
'modal-address':        'address',
'modal-about':          'about',
'modal-contact':        'contact',
'modal-date-convert':   'dt-convert',
'modal-date-diff':      'dt-diff',
'modal-date-age':       'dt-age',
'modal-date-candle':    'dt-candle',
'modal-anniversary':    'dt-anniversary',
'modal-age-compare':    'dt-age-compare',
'modal-due-date':       'dt-due-date'
};
window.openModal = function(modalId) {
if (MODAL_ID_MAP[modalId]) incVisit(MODAL_ID_MAP[modalId]);
setTimeout(updateVisitBadges, 300);
return origOpenModal.apply(this, arguments);
};
}
}
document.addEventListener('DOMContentLoaded', function() {
setTimeout(function() {
wrapMenuFunctions();
updateVisitBadges();
var origSWP = window.showWelcomePage;
if (typeof origSWP === 'function') {
window.showWelcomePage = function() {
var r = origSWP.apply(this, arguments);
setTimeout(updateVisitBadges, 200);
return r;
};
}
}, 600);
});
})();
(function() {
var SUB_PAGES = [
{ id: 'pricelist-page',    title: '📋 نرخنامه',                back: null },
{ id: 'filerequest-page',  title: '📸 دریافت فایل عکس',        back: null },
{ id: 'sendfile-page',     title: '📤 ارسال فایل به آتلیه',     back: null },
{ id: 'feedback-page',     title: '💬 انتقادات و پیشنهادات',    back: null },
{ id: 'samples-page',      title: '🖼️ نمونه کار',              back: null },
{ id: 'discount-page',     title: '🏷️ تخفیف‌های فعال',         back: null },
{ id: 'vip-page',          title: '⭐ طرح‌های VIP',             back: null },
{ id: 'faq-page',          title: '❓ سوالات متداول',           back: null },
{ id: 'internship-page',   title: '🎓 درخواست کارآموزی',        back: null },
{ id: 'personnel-page',    title: '👥 پرسنل‌های اتلیه',          back: null },
{ id: 'shop-page',         title: '🛍️ فروشگاه',                back: null },
{ id: 'journal-page',      title: '📔 ژورنال عکس',              back: null },
{ id: 'management-page',   title: '👑 مدیریت آتلیه',             back: null }
];
var BRAND = '📸 Fereshtegan Photo BABY';
function injectFixedBar(pageId, title) {
var page = document.getElementById(pageId);
if (!page) return;
if (page.querySelector('.sub-page-fixed-bar')) return;
var bar = document.createElement('div');
bar.className = 'sub-page-fixed-bar';
bar.innerHTML =
'<button class="spfb-back" onclick="history.back()">→ برگشت</button>' +
'<span class="spfb-brand">' + BRAND + '</span>' +
'<button class="spfb-home" onclick="showWelcomePage()">🏠 خانه</button>';
var oldPSH = page.querySelector('.page-sticky-header');
if (oldPSH) {
oldPSH.parentNode.replaceChild(bar, oldPSH);
} else {
page.insertBefore(bar, page.firstChild);
}
}
function initAllBars() {
SUB_PAGES.forEach(function(p) {
injectFixedBar(p.id, p.title);
});
}
document.addEventListener('DOMContentLoaded', function() {
setTimeout(initAllBars, 400);
});
})();
document.addEventListener('DOMContentLoaded', function() {
if (typeof loadCustomerAgeGenderStats === 'function') loadCustomerAgeGenderStats();
if (typeof loadCustomerVipList === 'function') loadCustomerVipList();
});
var _shopProducts = [];
var _shopActiveCat = 'all';
var _shopCart = [];
var SHOP_CART_KEY = 'shop_cart_v1';
function _shopLoadCartFromStorage() {
try { _shopCart = JSON.parse(sessionStorage.getItem(SHOP_CART_KEY) || '[]'); } catch(e) { _shopCart = []; }
}
function _shopSaveCartToStorage() {
try { sessionStorage.setItem(SHOP_CART_KEY, JSON.stringify(_shopCart)); } catch(e) {}
}
function openShopPage() {
hideAllPages();
_navPush('shop-page');
document.getElementById('shop-page').style.display = 'flex';
_shopLoadCartFromStorage();
_shopUpdateBadges();
loadShopProducts();
}
function loadShopProducts() {
var wrap = document.getElementById('shop-grid-wrap');
wrap.innerHTML = '<div class="spinner"></div>';
waitForFb('_fbGetProducts')().then(function(list) {
_shopProducts = (list || []).filter(function(p){ return p.active; });
renderShopCategories();
renderShopGrid();
}).catch(function() {
wrap.innerHTML = '<p style="color:var(--gray);text-align:center;padding:18px;font-size:0.88rem">خطا در بارگذاری محصولات</p>';
});
}
function renderShopCategories() {
var wrap = document.getElementById('shop-cats-wrap');
var cats = [];
_shopProducts.forEach(function(p) {
if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category);
});
if (!cats.length) { wrap.innerHTML = ''; return; }
var chips = ['<button class="shop-cat-chip' + (_shopActiveCat==='all'?' active':'') + '" onclick="filterShopCategory(\'all\')">همه</button>'];
cats.forEach(function(c) {
chips.push('<button class="shop-cat-chip' + (_shopActiveCat===c?' active':'') + '" onclick="filterShopCategory(\'' + esc(c).replace(/'/g,"&#39;") + '\')">' + esc(c) + '</button>');
});
wrap.innerHTML = chips.join('');
}
function filterShopCategory(cat) {
_shopActiveCat = cat;
renderShopCategories();
renderShopGrid();
}
function renderShopGrid() {
var wrap = document.getElementById('shop-grid-wrap');
var list = _shopActiveCat === 'all' ? _shopProducts : _shopProducts.filter(function(p){ return p.category === _shopActiveCat; });
if (!list.length) {
wrap.innerHTML = '<div class="shop-empty">' +
'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"></path><path d="M3 6h18"></path><path d="M16 10a4 4 0 0 1-8 0"></path></svg>' +
'<div style="font-size:0.9rem;font-weight:700">فعلاً محصولی موجود نیست</div>' +
'</div>';
return;
}
wrap.innerHTML = '<div class="shop-grid">' + list.map(function(p) {
var inCart = _shopCart.some(function(c){ return c.id === p.id; });
var outOfStock = (p.stock !== null && p.stock !== undefined && p.stock <= 0);
var stockLine = '';
if (p.stock !== null && p.stock !== undefined) {
stockLine = outOfStock
? '<div class="shop-card-stock" style="font-size:0.72rem;font-weight:700;color:#dc2626;margin-top:2px">ناموجود</div>'
: '<div class="shop-card-stock" style="font-size:0.72rem;font-weight:700;color:#15803d;margin-top:2px">' + toFarsiNum(p.stock) + ' عدد موجود</div>';
}
var img = p.imageUrl
? '<img src="' + esc(p.imageUrl) + '" alt="' + esc(p.name) + '" loading="lazy">'
: '<div class="ph-noimg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path></svg></div>';
return '<div class="shop-card">' +
'<div class="shop-card-img">' + img + (p.category ? '<span class="shop-card-cat">' + esc(p.category) + '</span>' : '') + '</div>' +
'<div class="shop-card-body">' +
'<div class="shop-card-name">' + esc(p.name) + '</div>' +
(p.description ? '<div class="shop-card-desc">' + esc(p.description) + '</div>' : '') +
'<div class="shop-card-price">' + formatPrice(p.price) + ' <span>تومان</span></div>' +
stockLine +
(outOfStock
? '<button class="shop-add-btn" disabled style="opacity:0.5;cursor:not-allowed">ناموجود</button>'
: '<button class="shop-add-btn' + (inCart ? ' in-cart' : '') + '" onclick="addToShopCart(\'' + p.id + '\')">' +
(inCart
? '✓ در سبد خرید'
: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><path d="M12 5v14M5 12h14"></path></svg> افزودن به سبد') +
'</button>') +
'</div>' +
'</div>';
}).join('') + '</div>';
}
function addToShopCart(productId) {
var p = _shopProducts.find(function(x){ return x.id === productId; });
if (!p) return;
var existing = _shopCart.find(function(c){ return c.id === productId; });
var currentQty = existing ? existing.qty : 0;
if (p.stock !== null && p.stock !== undefined && currentQty >= p.stock) {
alert('موجودی این محصول تنها ' + toFarsiNum(p.stock) + ' عدد است.');
return;
}
if (existing) {
existing.qty += 1;
} else {
_shopCart.push({ id: p.id, name: p.name, price: p.price, imageUrl: p.imageUrl, qty: 1 });
}
_shopSaveCartToStorage();
_shopUpdateBadges();
renderShopGrid();
}
function _shopCartCount() {
return _shopCart.reduce(function(sum, c){ return sum + c.qty; }, 0);
}
function _shopCartTotal() {
return _shopCart.reduce(function(sum, c){ return sum + (c.price * c.qty); }, 0);
}
function _shopUpdateBadges() {
var count = _shopCartCount();
var fab = document.getElementById('shop-fab-badge');
if (fab) {
fab.textContent = toFarsiNum(count);
fab.style.display = count > 0 ? 'flex' : 'none';
}
var menuBadge = document.getElementById('shop-cart-badge');
if (menuBadge) {
menuBadge.textContent = toFarsiNum(count);
menuBadge.style.display = count > 0 ? 'flex' : 'none';
}
}
function openShopCart() {
_shopLoadCartFromStorage();
document.getElementById('shop-cart-page').style.display = 'flex';
renderShopCart();
}
function closeShopCart() {
document.getElementById('shop-cart-page').style.display = 'none';
}
function renderShopCart() {
var itemsWrap = document.getElementById('shop-cart-items-wrap');
var totalWrap = document.getElementById('shop-cart-total-wrap');
var checkoutCard = document.getElementById('shop-checkout-card');
if (!_shopCart.length) {
itemsWrap.innerHTML = '<div class="shop-empty">' +
'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>' +
'<div style="font-size:0.9rem;font-weight:700">سبد خرید شما خالی است</div>' +
'</div>';
totalWrap.style.display = 'none';
checkoutCard.style.display = 'none';
return;
}
itemsWrap.innerHTML = _shopCart.map(function(c) {
var img = c.imageUrl
? '<img src="' + esc(c.imageUrl) + '" alt="">'
: '<svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.5" width="22" height="22"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path></svg>';
return '<div class="cart-row">' +
'<div class="cart-row-img">' + img + '</div>' +
'<div class="cart-row-body">' +
'<div class="cart-row-name">' + esc(c.name) + '</div>' +
'<div class="cart-row-price">' + formatPrice(c.price) + ' تومان</div>' +
'</div>' +
'<div class="cart-qty">' +
'<button onclick="changeCartQty(\'' + c.id + '\',-1)">−</button>' +
'<span>' + toFarsiNum(c.qty) + '</span>' +
'<button onclick="changeCartQty(\'' + c.id + '\',1)">+</button>' +
'</div>' +
'<span class="cart-row-remove" onclick="removeFromCart(\'' + c.id + '\')">' +
'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path></svg>' +
'</span>' +
'</div>';
}).join('');
totalWrap.style.display = 'flex';
document.getElementById('shop-cart-total').textContent = formatPrice(_shopCartTotal()) + ' تومان';
checkoutCard.style.display = 'block';
}
function changeCartQty(productId, delta) {
var item = _shopCart.find(function(c){ return c.id === productId; });
if (!item) return;
if (delta > 0) {
var p = _shopProducts.find(function(x){ return x.id === productId; });
if (p && p.stock !== null && p.stock !== undefined && item.qty >= p.stock) {
alert('موجودی این محصول تنها ' + toFarsiNum(p.stock) + ' عدد است.');
return;
}
}
item.qty += delta;
if (item.qty <= 0) {
_shopCart = _shopCart.filter(function(c){ return c.id !== productId; });
}
_shopSaveCartToStorage();
_shopUpdateBadges();
renderShopCart();
renderShopGrid();
}
function removeFromCart(productId) {
_shopCart = _shopCart.filter(function(c){ return c.id !== productId; });
_shopSaveCartToStorage();
_shopUpdateBadges();
renderShopCart();
renderShopGrid();
}
function submitShopOrder() {
var name  = document.getElementById('shop-co-name').value.trim();
var phone = document.getElementById('shop-co-phone').value.trim();
var notes = document.getElementById('shop-co-notes').value.trim();
var msg = document.getElementById('shop-checkout-msg');
if (!_shopCart.length) {
msg.innerHTML = '<div class="alert alert-error">⚠️ سبد خرید شما خالی است</div>';
return;
}
if (!name || !phone) {
msg.innerHTML = '<div class="alert alert-error">⚠️ لطفاً نام و شماره تماس را وارد کنید</div>';
return;
}
if (phone.length < 10) {
msg.innerHTML = '<div class="alert alert-error">⚠️ شماره تماس را به‌درستی وارد کنید</div>';
return;
}
msg.innerHTML = '<p style="font-size:0.82rem;color:var(--gray)">⏳ در حال ثبت سفارش...</p>';
var orderData = {
customerName:  name,
customerPhone: phone,
notes:         notes,
totalPrice:    _shopCartTotal(),
items: _shopCart.map(function(c){
return { id: c.id, name: c.name, price: c.price, qty: c.qty };
}),
status: 'pending',
createdAt: new Date().toISOString()
};
waitForFb('_fbSaveOrder')(orderData).then(function() {
_shopCart = [];
_shopSaveCartToStorage();
_shopUpdateBadges();
msg.innerHTML = '<div class="alert alert-success">✅ سفارش شما با موفقیت ثبت شد. آتلیه به‌زودی با شما تماس می‌گیرد.</div>';
document.getElementById('shop-co-name').value = '';
document.getElementById('shop-co-phone').value = '';
document.getElementById('shop-co-notes').value = '';
setTimeout(function() {
renderShopCart();
renderShopGrid();
}, 1400);
}).catch(function(e) {
msg.innerHTML = '<div class="alert alert-error">❌ خطا در ثبت سفارش: ' + esc(e.message) + '</div>';
});
}
;
(function() {
function toEn(s) {
return String(s).replace(/[۰-۹]/g, function(c){ return c.charCodeAt(0)-1776; }).replace(/[٠-٩]/g, function(c){ return c.charCodeAt(0)-1632; });
}
window.showInternSubmitConfirmPopup = function() {
var popup = document.getElementById('intern-confirm-popup');
if (popup) popup.style.display = 'flex';
};
window.openInternship = function() {
hideAllPages();
_navPush('internship-page');
var pg = document.getElementById('internship-page');
pg.classList.add('show');
pg.style.display = 'flex';
showInternLanding();
if (typeof window._trackMenuVisit === 'function') window._trackMenuVisit('internship');
};
window.showInternLanding = function() {
document.getElementById('intern-landing-step').style.display = 'block';
document.getElementById('intern-form-step').style.display = 'none';
document.getElementById('intern-sending-step').style.display = 'none';
document.getElementById('intern-done-step').style.display = 'none';
loadInternList();
};
window.showInternRegisterForm = function() {
resetInternForm();
document.getElementById('intern-landing-step').style.display = 'none';
document.getElementById('intern-form-step').style.display = 'block';
document.getElementById('intern-sending-step').style.display = 'none';
document.getElementById('intern-done-step').style.display = 'none';
};
window._listNorm = function(s) {
return String(s == null ? '' : s)
.replace(/[۰-۹]/g, function(c){ return String(c.charCodeAt(0) - 1776); })
.replace(/[٠-٩]/g, function(c){ return String(c.charCodeAt(0) - 1632); })
.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ۀ/g, 'ه')
.replace(/[\u200c\u200d]/g, ' ')
.replace(/\s+/g, ' ').trim().toLowerCase();
};
window._listActiveOnly = window._listActiveOnly || {};
window._listToolsHtml = function(prefix, total, active, color) {
window._listActiveOnly[prefix] = false;
var h = '<div style="display:flex;gap:8px;margin-bottom:10px">';
h += '<div id="' + prefix + '-stat-all" onclick="_listSetActiveOnly(\'' + prefix + '\',false)" style="flex:1;cursor:pointer;text-align:center;padding:8px 4px;background:#f8fafc;border:2px solid ' + color + ';border-radius:12px"><div style="font-size:0.72rem;color:#64748b;font-weight:700">تعداد کل</div><div style="font-size:1.1rem;font-weight:900;color:' + color + '">' + toFarsiNum(total) + '</div></div>';
h += '<div id="' + prefix + '-stat-active" onclick="_listSetActiveOnly(\'' + prefix + '\',true)" style="flex:1;cursor:pointer;text-align:center;padding:8px 4px;background:#f0fdf4;border:2px solid rgba(34,197,94,0.4);border-radius:12px"><div style="font-size:0.72rem;color:#64748b;font-weight:700">تعداد فعال</div><div style="font-size:1.1rem;font-weight:900;color:#15803d">' + toFarsiNum(active) + '</div></div>';
h += '</div>';
h += '<input type="search" id="' + prefix + '-search-input" class="form-control" placeholder="🔍 جستجوی نام..." oninput="_listFilter(\'' + prefix + '\')" style="margin-bottom:6px;text-align:right">';
h += '<div id="' + prefix + '-search-count" style="display:none;font-size:0.74rem;color:#64748b;font-weight:700;margin-bottom:8px;text-align:center"></div>';
return h;
};
window._listSetActiveOnly = function(prefix, on) {
window._listActiveOnly[prefix] = !!on;
var allEl = document.getElementById(prefix + '-stat-all');
var actEl = document.getElementById(prefix + '-stat-active');
if (allEl) allEl.style.boxShadow = on ? 'none' : '0 0 0 3px rgba(100,116,139,0.25)';
if (actEl) actEl.style.boxShadow = on ? '0 0 0 3px rgba(34,197,94,0.35)' : 'none';
if (actEl) actEl.style.borderColor = on ? '#22c55e' : 'rgba(34,197,94,0.4)';
window._listFilter(prefix);
};
window._listFilter = function(prefix) {
var inp = document.getElementById(prefix + '-search-input');
var wrap = document.getElementById(prefix + '-cards');
if (!inp || !wrap) return;
var q = _listNorm(inp.value);
var activeOnly = !!window._listActiveOnly[prefix];
var cards = wrap.querySelectorAll('[data-q]');
var shown = 0;
for (var i = 0; i < cards.length; i++) {
var okName = !q || _listNorm(cards[i].getAttribute('data-q')).indexOf(q) !== -1;
var okActive = !activeOnly || cards[i].getAttribute('data-active') === '1';
var ok = okName && okActive;
cards[i].style.display = ok ? '' : 'none';
if (ok) shown++;
}
var cnt = document.getElementById(prefix + '-search-count');
if (cnt) {
if (q || activeOnly) { cnt.style.display = 'block'; cnt.textContent = shown ? ('تعداد نمایش‌داده‌شده: ' + toFarsiNum(shown)) : 'موردی پیدا نشد'; }
else { cnt.style.display = 'none'; }
}
};
function loadInternList() {
var box = document.getElementById('intern-list-box');
if (!box) return;
if (typeof SUPA_URL === 'undefined') return;
box.innerHTML = '<div style="text-align:center;padding:14px;color:#a78bfa;font-size:0.88rem">در حال بارگذاری...</div>';
Promise.all([
fetch(SUPA_URL + '/rest/v1/internship_applications?status=eq.accepted&visible_to_customer=eq.true&order=created_at.desc', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.json(); }),
fetch(SUPA_URL + '/rest/v1/personnel_applications?from_internship=eq.true&status=eq.accepted&select=internship_id', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.json(); }).catch(function(){ return []; })
]).then(function(results){
var rows = results[0];
var hiredRows = Array.isArray(results[1]) ? results[1] : [];
var hiredIds = {};
hiredRows.forEach(function(h){ if (h.internship_id) hiredIds[String(h.internship_id)] = true; });
if (!Array.isArray(rows) || !rows.length) {
box.innerHTML = '<div style="text-align:center;padding:14px;color:#aaa;font-size:0.86rem">در حال حاضر کارآموزی نمایش داده نمی‌شود</div>';
return;
}
var html = '<div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:flex-start">';
var withDist = rows.map(function(r){
var dist = null;
if (r.accepted_at) {
var endForDist = (r.is_active === false && r.deactivated_at) ? r.deactivated_at : null;
dist = calcDateDistanceBetween(r.accepted_at, endForDist, r.tenure_adjustment_days || 0);
}
var manual = r.tenure_manual === true;
var durText = manual ? formatManualDuration(r.tenure_manual_years, r.tenure_manual_months, r.tenure_manual_days) : (dist ? dist.detailText : null);
var durDays = manual ? manualDurationToDays(r.tenure_manual_years, r.tenure_manual_months, r.tenure_manual_days) : (dist ? dist.totalDays : null);
var joinDateStr = (dist && dist.adjustedStartJalali) ? dist.adjustedStartJalali : r.accepted_at;
var joinYear = joinDateStr ? parseInt(String(joinDateStr).split('-')[0], 10) : null;
return { r: r, dist: dist, durText: durText, durDays: durDays, joinDateStr: joinDateStr, joinYear: joinYear };
});
withDist.sort(function(a,b){
/* اول سال کارآموزی (جدیدترین سال بالاتر)، بعد فعال‌ها قبل از غیرفعال‌ها، بعد بیشترین روز سابقه */
var ay = (a.joinYear != null) ? a.joinYear : -Infinity;
var by = (b.joinYear != null) ? b.joinYear : -Infinity;
if (ay !== by) return by - ay;
var aActive = a.r.is_active !== false;
var bActive = b.r.is_active !== false;
if (aActive !== bActive) return aActive ? -1 : 1;
var da = (a.durDays != null) ? a.durDays : -Infinity;
var db = (b.durDays != null) ? b.durDays : -Infinity;
return db - da;
});
withDist.forEach(function(item){
var r = item.r, dist = item.dist;
var isActive = r.is_active !== false;
var glowRgb = isActive ? '34,197,94' : '239,68,68';
var joinYear = item.joinYear;
var wasHired = !!hiredIds[String(r.id)];
html += '<div class="status-glow-wrap" data-active="' + (isActive ? '1' : '0') + '" data-q="' + esc((r.full_name||'') + ' ' + (r.school_name||'')).replace(/"/g,'&quot;') + '" style="--status-glow-rgb:' + glowRgb + ';width:90px">';
html += '<div class="status-glow-inner" style="padding:8px 4px;text-align:center;border-radius:24px">';
if (wasHired) {
html += '<div style="font-size:0.62rem;font-weight:800;color:#15803d;background:rgba(34,197,94,0.12);border:1.5px solid rgba(34,197,94,0.45);border-radius:20px;padding:2px 6px;margin-bottom:5px;display:inline-block">✅ استخدام شد</div>';
}
if (r.selfie_url) {
html += '<img src="' + esc(r.selfie_url) + '" alt="' + esc(r.full_name||'') + '" style="width:78px;height:78px;border-radius:50%;object-fit:cover;border:2.5px solid rgba(124,58,237,0.35)">';
} else {
html += '<div style="width:78px;height:78px;border-radius:50%;background:#f5f3ff;display:flex;align-items:center;justify-content:center;font-size:1.6rem;margin:0 auto">🎓</div>';
}
html += '<div style="font-size:0.76rem;font-weight:700;color:#4c1d95;margin-top:6px">' + esc(r.full_name||'-') + '</div>';
if (r.school_name) {
html += '<div style="font-size:0.63rem;color:#7c3aed;font-weight:600;margin-top:2px">آموزشگاه: ' + esc(r.school_name) + '</div>';
}
if (!isActive) {
html += '<div style="font-size:0.66rem;font-weight:700;color:#dc2626;margin-top:2px">⛔️ غیرفعال<br>(پایان دوره کارآموزی)</div>';
} else {
html += '<div style="font-size:0.66rem;font-weight:700;color:#15803d;margin-top:2px">✅ فعال</div>';
}
if (joinYear) {
html += '<div style="font-size:0.63rem;color:#7c3aed;font-weight:700;margin-top:3px">🗓 ورودی: ' + toFarsiNum(joinYear) + '</div>';
}
if (item.durText) {
html += '<div style="font-size:0.63rem;color:#7c3aed;font-weight:700;margin-top:2px">⏱ ' + item.durText + '</div>';
}
html += '</div></div>';
});
html += '</div>';
var _iTotal = withDist.length;
var _iActive = withDist.filter(function(it){ return it.r.is_active !== false; }).length;
box.innerHTML = _listToolsHtml('intern', _iTotal, _iActive, '#7c3aed') + '<div id="intern-cards">' + html + '</div>';
}).catch(function(){
box.innerHTML = '<div style="color:#dc2626;font-size:0.85rem;padding:10px;text-align:center">خطا در بارگذاری لیست</div>';
});
}
function resetInternForm() {
['intern-name','intern-birth-year','intern-birth-month','intern-birth-day','intern-field','intern-school','intern-phone','intern-exp-desc','intern-req-date','intern-start-date'].forEach(function(id){
var el = document.getElementById(id); if (el) el.value = '';
});
document.querySelectorAll('input[name="intern-gender"], input[name="intern-exp"], input[name="intern-shift"]').forEach(function(r){ r.checked = false; });
document.querySelectorAll('#intern-gender-girl-lbl,#intern-gender-boy-lbl,#intern-exp-yes-lbl,#intern-exp-no-lbl,#intern-shift-morning-lbl,#intern-shift-afternoon-lbl,#intern-shift-fulltime-lbl').forEach(function(l){ l.classList.remove('selected'); });
var expWrap = document.getElementById('intern-exp-desc-wrap');
if (expWrap) expWrap.style.display = 'none';
var msg = document.getElementById('intern-form-msg');
if (msg) msg.innerHTML = '';
removeInternSelfie();
document.getElementById('intern-form-step').style.display = 'block';
document.getElementById('intern-sending-step').style.display = 'none';
document.getElementById('intern-done-step').style.display = 'none';
checkInternForm();
}
var INTERN_SELFIE_MAX_BYTES = 5 * 1024 * 1024;
window._internSelfieFile = null;
window.onInternSelfieSelected = function(input) {
var file = input.files && input.files[0];
var errBox = document.getElementById('intern-selfie-err');
if (!file) return;
if (!file.type || file.type.indexOf('image/') !== 0) {
errBox.textContent = '⚠️ لطفاً یک فایل تصویری انتخاب کنید.';
errBox.style.display = 'block';
input.value = '';
return;
}
if (file.size > INTERN_SELFIE_MAX_BYTES) {
errBox.textContent = '⚠️ حجم فایل بیش از ۵ مگابایت است. لطفاً عکس کم‌حجم‌تری انتخاب کنید (حجم انتخابی: ' + (file.size/1024/1024).toFixed(1) + ' مگابایت).';
errBox.style.display = 'block';
input.value = '';
return;
}
errBox.style.display = 'none';
window._internSelfieFile = file;
var reader = new FileReader();
reader.onload = function(e) {
var img = document.getElementById('intern-selfie-preview');
img.src = e.target.result;
img.style.display = 'block';
document.getElementById('intern-selfie-placeholder').style.display = 'none';
document.getElementById('intern-selfie-pick-actions').style.display = 'none';
document.getElementById('intern-selfie-actions').style.display = 'flex';
};
reader.readAsDataURL(file);
checkInternForm();
};
window.removeInternSelfie = function() {
window._internSelfieFile = null;
var camInput = document.getElementById('intern-selfie-camera-input');
var galInput = document.getElementById('intern-selfie-gallery-input');
if (camInput) camInput.value = '';
if (galInput) galInput.value = '';
var img = document.getElementById('intern-selfie-preview');
if (img) { img.src = ''; img.style.display = 'none'; }
var ph = document.getElementById('intern-selfie-placeholder');
if (ph) ph.style.display = 'block';
var pickActions = document.getElementById('intern-selfie-pick-actions');
if (pickActions) pickActions.style.display = 'flex';
var actions = document.getElementById('intern-selfie-actions');
if (actions) actions.style.display = 'none';
var errBox = document.getElementById('intern-selfie-err');
if (errBox) errBox.style.display = 'none';
checkInternForm();
};
window.internExpChanged = function() {
var val = (document.querySelector('input[name="intern-exp"]:checked') || {}).value;
var wrap = document.getElementById('intern-exp-desc-wrap');
if (wrap) wrap.style.display = (val === 'yes') ? 'block' : 'none';
['yes','no'].forEach(function(v){
var lbl = document.getElementById('intern-exp-' + v + '-lbl');
if (lbl) lbl.classList.toggle('selected', val === v);
});
checkInternForm();
};
function calcInternAge() {
var byEl = document.getElementById('intern-birth-year');
var bmEl = document.getElementById('intern-birth-month');
var bdEl = document.getElementById('intern-birth-day');
var dispEl = document.getElementById('intern-age-display');
if (!byEl || !bmEl || !bdEl) return null;
var by = parseInt(toEn(byEl.value || ''), 10);
var bm = parseInt(toEn(bmEl.value || ''), 10);
var bd = parseInt(toEn(bdEl.value || ''), 10);
if (!by || !bm || !bd || by < 1340 || by > 1410 || bm < 1 || bm > 12 || bd < 1 || bd > 31) {
if (dispEl) dispEl.style.display = 'none';
return null;
}
var now = new Date();
var shamsiNow = new Intl.DateTimeFormat('fa-IR', {calendar:'persian', year:'numeric', month:'numeric', day:'numeric'}).format(now);
var parts = shamsiNow.replace(/[\u06F0-\u06F9]/g, function(d){ return d.charCodeAt(0) - 0x06F0; }).split('/');
var ty = parseInt(parts[0], 10);
var tm = parseInt(parts[1], 10);
var td = parseInt(parts[2], 10);
var age = ty - by;
if (tm < bm || (tm === bm && td < bd)) age--;
if (dispEl) {
if (age >= 5 && age <= 100) {
dispEl.style.display = 'block';
dispEl.textContent = '✅ سن: ' + age + ' سال';
} else {
dispEl.style.display = 'none';
}
}
return age;
}
window.checkInternForm = function() {
var name     = (document.getElementById('intern-name')       || {}).value || '';
var birthYear  = toEn((document.getElementById('intern-birth-year')  || {}).value || '');
var birthMonth = toEn((document.getElementById('intern-birth-month') || {}).value || '');
var birthDay   = toEn((document.getElementById('intern-birth-day')   || {}).value || '');
var field    = (document.getElementById('intern-field')      || {}).value || '';
var school   = (document.getElementById('intern-school')     || {}).value || '';
var phone    = toEn((document.getElementById('intern-phone') || {}).value || '');
var reqDate  = (document.getElementById('intern-req-date')   || {}).value || '';
var startDate= (document.getElementById('intern-start-date') || {}).value || '';
var gender   = (document.querySelector('input[name="intern-gender"]:checked') || {}).value;
var exp      = (document.querySelector('input[name="intern-exp"]:checked')    || {}).value;
var shift    = (document.querySelector('input[name="intern-shift"]:checked')  || {}).value;
var expDesc  = (document.getElementById('intern-exp-desc')   || {}).value || '';
['girl','boy'].forEach(function(v){
var lbl = document.getElementById('intern-gender-' + v + '-lbl');
if (lbl) lbl.classList.toggle('selected', gender === v);
});
['morning','afternoon','fulltime'].forEach(function(v){
var lbl = document.getElementById('intern-shift-' + v + '-lbl');
if (lbl) lbl.classList.toggle('selected', shift === v);
});
var ageNum = calcInternAge();
var phoneClean = phone.replace(/\D/g,'');
var byNum = parseInt(birthYear, 10);
var bmNum = parseInt(birthMonth, 10);
var bdNum = parseInt(birthDay, 10);
var birthValid = byNum >= 1340 && byNum <= 1410 && bmNum >= 1 && bmNum <= 12 && bdNum >= 1 && bdNum <= 31;
var ok = name.trim().length >= 2
&& birthValid
&& ageNum >= 14 && ageNum <= 40
&& field.trim().length >= 2
&& school.trim().length >= 2
&& phoneClean.length >= 10
&& reqDate.trim().length >= 4
&& startDate.trim().length >= 4
&& !!gender
&& !!exp
&& !!shift
&& (exp !== 'yes' || expDesc.trim().length >= 5)
&& !!window._internSelfieFile;
var btn = document.getElementById('intern-submit-btn');
if (btn) {
btn.style.opacity = ok ? '1' : '0.55';
btn.style.cursor  = 'pointer';
}
};
function getInternMissingFields() {
var name     = (document.getElementById('intern-name')       || {}).value || '';
var birthYear  = toEn((document.getElementById('intern-birth-year')  || {}).value || '');
var birthMonth = toEn((document.getElementById('intern-birth-month') || {}).value || '');
var birthDay   = toEn((document.getElementById('intern-birth-day')   || {}).value || '');
var field    = (document.getElementById('intern-field')      || {}).value || '';
var school   = (document.getElementById('intern-school')     || {}).value || '';
var phone    = toEn((document.getElementById('intern-phone') || {}).value || '');
var reqDate  = (document.getElementById('intern-req-date')   || {}).value || '';
var startDate= (document.getElementById('intern-start-date') || {}).value || '';
var gender   = (document.querySelector('input[name="intern-gender"]:checked') || {}).value;
var exp      = (document.querySelector('input[name="intern-exp"]:checked')    || {}).value;
var shift    = (document.querySelector('input[name="intern-shift"]:checked')  || {}).value;
var expDesc  = (document.getElementById('intern-exp-desc')   || {}).value || '';
var ageNum = calcInternAge();
var phoneClean = phone.replace(/\D/g,'');
var byNum = parseInt(birthYear, 10);
var bmNum = parseInt(birthMonth, 10);
var bdNum = parseInt(birthDay, 10);
var birthValid = byNum >= 1340 && byNum <= 1410 && bmNum >= 1 && bmNum <= 12 && bdNum >= 1 && bdNum <= 31;
var missing = [];
if (name.trim().length < 2) missing.push('نام و نام خانوادگی');
if (!gender) missing.push('جنسیت');
if (!birthValid) missing.push('تاریخ تولد (سال، ماه و روز)');
else if (!(ageNum >= 14 && ageNum <= 40)) missing.push('سن باید بین ۱۴ تا ۴۰ سال باشد');
if (field.trim().length < 2) missing.push('رشته تحصیلی');
if (school.trim().length < 2) missing.push('نام آموزشگاه');
if (!exp) missing.push('سابقه فعالیت');
if (exp === 'yes' && expDesc.trim().length < 5) missing.push('توضیحات سابقه فعالیت');
if (phoneClean.length < 10) missing.push('شماره تماس');
if (reqDate.trim().length < 4) missing.push('تاریخ درخواست');
if (startDate.trim().length < 4) missing.push('تاریخ شروع کارآموزی');
if (!shift) missing.push('نوبت کاری');
if (!window._internSelfieFile) missing.push('عکس سلفی');
return missing;
}
window.attemptInternSubmit = function() {
var missing = getInternMissingFields();
if (missing.length) {
alert('⚠️ لطفاً موارد زیر را تکمیل کنید:\n\n' + missing.map(function(m){ return '• ' + m; }).join('\n'));
return;
}
showInternSubmitConfirmPopup();
};
window.submitInternshipForm = function() {
var name      = (document.getElementById('intern-name')       || {}).value.trim();
var birthYear  = toEn((document.getElementById('intern-birth-year')  || {}).value || '').trim();
var birthMonth = toEn((document.getElementById('intern-birth-month') || {}).value || '').trim();
var birthDay   = toEn((document.getElementById('intern-birth-day')   || {}).value || '').trim();
var age       = calcInternAge();
var field     = (document.getElementById('intern-field')      || {}).value.trim();
var school    = (document.getElementById('intern-school')     || {}).value.trim();
var phone     = toEn((document.getElementById('intern-phone') || {}).value || '').trim();
var reqDate   = (document.getElementById('intern-req-date')   || {}).value.trim();
var startDate = (document.getElementById('intern-start-date') || {}).value.trim();
var gender    = (document.querySelector('input[name="intern-gender"]:checked') || {}).value;
var exp       = (document.querySelector('input[name="intern-exp"]:checked')    || {}).value;
var shift     = (document.querySelector('input[name="intern-shift"]:checked')  || {}).value;
var expDesc   = (document.getElementById('intern-exp-desc')   || {}).value.trim();
var selfieFile = window._internSelfieFile;
var birthDateStr = birthYear + '/' + birthMonth + '/' + birthDay;
if (!selfieFile) {
var msgBox = document.getElementById('intern-form-msg');
if (msgBox) msgBox.innerHTML = '<div class="alert alert-error">⚠️ لطفاً عکس سلفی خود را انتخاب کنید</div>';
return;
}
document.getElementById('intern-form-step').style.display = 'none';
document.getElementById('intern-sending-step').style.display = 'block';
waitForFb('_sbUploadInternshipSelfie')(selfieFile).then(function(selfieUrl) {
return _saveInternshipToSupabase({
full_name: name,
age: age || null,
birth_date: birthDateStr,
field: field,
school_name: school,
phone: phone,
gender: gender,
has_experience: exp === 'yes',
experience_desc: expDesc || null,
request_date: reqDate,
start_date: startDate,
shift: shift,
selfie_url: selfieUrl,
status: 'pending'
});
}).then(function() {
document.getElementById('intern-sending-step').style.display = 'none';
showInternDone();
}).catch(function(e) {
document.getElementById('intern-sending-step').style.display = 'none';
document.getElementById('intern-form-step').style.display = 'block';
var msgBox = document.getElementById('intern-form-msg');
if (msgBox) msgBox.innerHTML = '<div class="alert alert-error">❌ خطا در ارسال درخواست: ' + (e && e.message ? e.message : 'لطفاً دوباره تلاش کنید') + '</div>';
});
};
function _saveInternshipToSupabase(data) {
if (typeof SUPA_URL === 'undefined' || typeof SUPA_KEY === 'undefined') return Promise.reject(new Error('اتصال به سرور برقرار نیست'));
return fetch(SUPA_URL + '/rest/v1/internship_applications', {
method: 'POST',
headers: {
'Content-Type': 'application/json',
'apikey': SUPA_KEY,
'Authorization': 'Bearer ' + SUPA_KEY,
'Prefer': 'return=minimal'
},
body: JSON.stringify(data)
}).then(function(r){
if (!r.ok) return r.text().then(function(t){ throw new Error(t || ('کد ' + r.status)); });
return true;
});
}
window.showInternDone = function() {
document.getElementById('intern-done-step').style.display = 'block';
showInternSuccessPopup();
};
function showInternSuccessPopup() {
var popup = document.getElementById('intern-success-popup');
if (popup) {
popup.style.display = 'flex';
setTimeout(function() { popup.style.display = 'none'; }, 5000);
}
}
document.addEventListener('DOMContentLoaded', function() {
setTimeout(function() {
if (window.ACTION_ID_MAP) window.ACTION_ID_MAP['openInternship()'] = 'internship';
}, 700);
});
})();
;
(function() {
var shiftMap = { morning: '🌅 صبح', afternoon: '🌆 عصر', fulltime: '🕐 تمام وقت' };
var statusMap = { pending: '⏳ در انتظار', reviewed: '👁️ بررسی شد', accepted: '✅ پذیرفته شد', rejected: '❌ رد شد' };
window.adminToggleInternBox = function() {
var body = document.getElementById('admin-internships-body');
var arrow = document.getElementById('intern-box-arrow');
if (!body) return;
if (body.style.display === 'none') {
body.style.display = 'block';
if (arrow) arrow.style.transform = 'rotate(180deg)';
} else {
body.style.display = 'none';
if (arrow) arrow.style.transform = '';
}
};
window.adminLoadInternships = function() {
if (typeof SUPA_URL === 'undefined') return;
var list = document.getElementById('admin-internships-list');
if (!list) return;
list.innerHTML = '<div style="text-align:center;padding:14px;color:#7c3aed;font-size:0.9rem">در حال بارگذاری...</div>';
fetch(SUPA_URL + '/rest/v1/internship_applications?order=created_at.desc&limit=50', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
})
.then(function(r){ return r.json(); })
.then(function(rows) {
if (!rows || rows.length === 0) {
list.innerHTML = '<div style="text-align:center;padding:14px;color:#aaa;font-size:0.88rem">هنوز درخواستی ثبت نشده</div>';
return;
}
var html = '';
rows.forEach(function(r) {
var genderIcon = r.gender === 'girl' ? '👧' : '👦';
var shiftText  = shiftMap[r.shift]   || r.shift   || '-';
var statusText = statusMap[r.status]  || r.status  || '-';
var statusColor = r.status === 'accepted' ? '#15803d' : r.status === 'rejected' ? '#dc2626' : r.status === 'reviewed' ? '#0369a1' : '#7c3aed';
var bodyId = 'intern-body-' + r.id;
html += '<div style="background:#fff;border:1px solid rgba(124,58,237,0.2);border-radius:12px;padding:0;margin-bottom:10px;overflow:hidden">';
html += '<div onclick="adminToggleInternCard(\'' + bodyId + '\')" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;padding:12px 14px">';
html += '<div style="font-weight:800;font-size:0.95rem;color:#1e293b;display:flex;align-items:center;gap:6px">';
html += '<span class="intern-toggle-arrow" style="display:inline-block;transition:transform 0.2s;font-size:0.75rem;color:#7c3aed">▾</span>';
html += genderIcon + ' ' + (r.full_name || '-') + '</div>';
html += '<span style="font-size:0.75rem;font-weight:700;color:' + statusColor + ';background:rgba(124,58,237,0.08);padding:3px 9px;border-radius:20px">' + statusText + '</span>';
html += '</div>';
html += '<div id="' + bodyId + '" style="display:none;padding:0 14px 14px 14px">';
if (r.selfie_url) {
html += '<div style="margin-top:10px"><img src="' + esc(r.selfie_url) + '" alt="عکس سلفی" style="max-width:140px;max-height:140px;border-radius:12px;border:1.5px solid rgba(124,58,237,0.25);object-fit:cover" onclick="event.stopPropagation();window.open(\'' + esc(r.selfie_url) + '\',\'_blank\')"></div>';
}
html += '<div style="font-size:0.82rem;color:#475569;line-height:2;border-top:1px solid rgba(124,58,237,0.12);padding-top:10px;margin-top:8px">';
html += '📞 ' + (r.phone||'-') + ' &nbsp;|&nbsp; 🎂 تولد: ' + (r.birth_date || (r.age ? r.age + ' سال' : '-')) + (r.birth_date && r.age ? ' (' + r.age + ' سال)' : '') + ' &nbsp;|&nbsp; 🎓 ' + (r.field||'-') + '<br>';
if (r.school_name) html += 'آموزشگاه: <strong>' + esc(r.school_name) + '</strong><br>';
html += '⏰ ' + shiftText + ' &nbsp;|&nbsp; 📅 ' + (r.request_date||'-') + ' &nbsp;|&nbsp; 🗓️ شروع: ' + (r.start_date||'-') + '<br>';
if (r.accepted_at) {
var internTenureAdj = r.tenure_adjustment_days || 0;
var internManual = r.tenure_manual === true;
var internDist = (r.is_active === false && r.deactivated_at)
? calcDateDistanceBetween(r.accepted_at, r.deactivated_at, internTenureAdj)
: calcDateDistanceBetween(r.accepted_at, null, internTenureAdj);
var internDurLabel = (r.is_active === false && r.deactivated_at) ? 'مدت کارآموزی (فریز): ' : 'مدت کارآموزی: ';
var internDurText = internManual ? formatManualDuration(r.tenure_manual_years, r.tenure_manual_months, r.tenure_manual_days) : (internDist ? internDist.detailText : '');
html += '✅ تاریخ واقعی پذیرش: ' + esc(r.accepted_at) + (internDurText ? (' &nbsp;|&nbsp; ⏱ ' + internDurLabel + internDurText + (internManual ? ' <span style="color:#b45309;font-weight:800">(ثبت دستی)</span>' : '')) : '') + (internTenureAdj ? (' <span style="color:' + (internTenureAdj>0?'#15803d':'#dc2626') + ';font-weight:700">(' + (internTenureAdj>0?'+':'') + toFarsiNum(internTenureAdj) + ' روز دستی)</span>') : '') + '<br>';
if (internTenureAdj && internDist && internDist.adjustedStartJalali) {
html += '📅 تاریخ ورود نمایشی به مشتری (پس از ویرایش سابقه): <strong style="color:#6d28d9">' + esc(internDist.adjustedStartJalali) + '</strong><br>';
}
}
if (r.has_experience && r.experience_desc) html += '📝 ' + r.experience_desc + '<br>';
html += '<span style="font-size:0.72rem;color:#aaa">' + (r.created_at ? new Date(r.created_at).toLocaleString('fa-IR') : '') + '</span>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:10px;flex-wrap:wrap">';
html += '<button onclick="event.stopPropagation();adminUpdateInternStatus(\'' + r.id + '\',\'reviewed\')" style="flex:1;padding:7px 6px;background:rgba(14,165,233,0.12);border:1px solid rgba(14,165,233,0.35);color:#0369a1;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">👁️ بررسی شد</button>';
html += '<button onclick="event.stopPropagation();adminUpdateInternStatus(\'' + r.id + '\',\'accepted\')" style="flex:1;padding:7px 6px;background:rgba(34,197,94,0.12);border:1px solid rgba(34,197,94,0.35);color:#15803d;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">✅ پذیرفتن</button>';
html += '<button onclick="event.stopPropagation();adminUpdateInternStatus(\'' + r.id + '\',\'rejected\')" style="flex:1;padding:7px 6px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);color:#dc2626;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">❌ رد</button>';
html += '<button onclick="event.stopPropagation();adminDeleteInternship(\'' + r.id + '\')" style="flex:1;padding:7px 6px;background:rgba(100,116,139,0.1);border:1px solid rgba(100,116,139,0.3);color:#475569;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">🗑️ حذف</button>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:7px;flex-wrap:wrap">';
html += '<input type="file" id="intern-change-photo-' + r.id + '" accept="image/*" style="display:none" onchange="adminChangeInternPhoto(\'' + r.id + '\',this)">';
html += '<button onclick="event.stopPropagation();document.getElementById(\'intern-change-photo-' + r.id + '\').click()" style="flex:1;padding:7px 6px;background:rgba(124,58,237,0.1);border:1px solid rgba(124,58,237,0.3);color:#7c3aed;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">🖼️ تغییر عکس</button>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:7px;flex-wrap:wrap">';
html += '<button onclick="event.stopPropagation();adminConvertInternToPersonnel(\'' + r.id + '\')" style="flex:1;padding:8px 6px;background:rgba(217,119,6,0.12);border:1.5px solid rgba(217,119,6,0.4);color:#b45309;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:800;cursor:pointer">🔁 تبدیل کارآموز به پرسنل</button>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:7px;align-items:center;flex-wrap:wrap;background:rgba(124,58,237,0.05);border:1px solid rgba(124,58,237,0.2);border-radius:9px;padding:7px 9px">';
html += '<span style="font-size:0.76rem;font-weight:700;color:#4c1d95;white-space:nowrap">📅 ویرایش تاریخ ورود:</span>';
html += '<input type="text" id="intern-join-date-' + r.id + '" value="' + esc((internDist && internDist.adjustedStartJalali) ? internDist.adjustedStartJalali : (r.accepted_at || '')) + '" onclick="event.stopPropagation()" style="width:110px;padding:5px 6px;border:1px solid rgba(124,58,237,0.3);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.8rem;text-align:center" placeholder="1404-05-10">';
html += '<button onclick="event.stopPropagation();adminSetInternJoinDate(\'' + r.id + '\')" style="padding:6px 12px;background:rgba(124,58,237,0.14);border:1px solid rgba(124,58,237,0.4);color:#6d28d9;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">💾 ذخیره</button>';
html += '<span style="font-size:0.68rem;color:#64748b;width:100%">فرمت تاریخ شمسی: سال-ماه-روز (مثال: 1404-05-10)</span>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:7px;align-items:center;flex-wrap:wrap;background:rgba(124,58,237,0.05);border:1px solid rgba(124,58,237,0.2);border-radius:9px;padding:7px 9px">';
html += '<span style="font-size:0.76rem;font-weight:700;color:#4c1d95;white-space:nowrap">⏱ ویرایش سابقه (روز):</span>';
html += '<input type="number" id="intern-tenure-adj-' + r.id + '" value="' + (r.tenure_adjustment_days || 0) + '" onclick="event.stopPropagation()" style="width:80px;padding:5px 6px;border:1px solid rgba(124,58,237,0.3);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.8rem;text-align:center" placeholder="۰">';
html += '<button onclick="event.stopPropagation();adminSetInternTenureAdjustment(\'' + r.id + '\')" style="padding:6px 12px;background:rgba(124,58,237,0.14);border:1px solid rgba(124,58,237,0.4);color:#6d28d9;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">💾 ذخیره</button>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:7px;align-items:center;flex-wrap:wrap;background:rgba(180,83,9,0.06);border:1px solid rgba(180,83,9,0.3);border-radius:9px;padding:7px 9px">';
html += '<span style="font-size:0.76rem;font-weight:800;color:#92400e;width:100%">✍️ ثبت دستی مدت کارآموزی (برای کارآموزهای قدیمی که سابقه‌شان مشخص است)</span>';
html += '<label style="display:flex;align-items:center;gap:4px;font-size:0.74rem;color:#78350f;cursor:pointer" onclick="event.stopPropagation()"><input type="checkbox" id="intern-manual-on-' + r.id + '" ' + (r.tenure_manual === true ? 'checked' : '') + '> فعال</label>';
html += '<input type="number" id="intern-manual-y-' + r.id + '" value="' + (r.tenure_manual_years || 0) + '" onclick="event.stopPropagation()" placeholder="سال" style="width:56px;padding:5px 4px;border:1px solid rgba(180,83,9,0.35);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;text-align:center">';
html += '<span style="font-size:0.72rem;color:#92400e">سال</span>';
html += '<input type="number" id="intern-manual-m-' + r.id + '" value="' + (r.tenure_manual_months || 0) + '" onclick="event.stopPropagation()" placeholder="ماه" style="width:50px;padding:5px 4px;border:1px solid rgba(180,83,9,0.35);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;text-align:center">';
html += '<span style="font-size:0.72rem;color:#92400e">ماه</span>';
html += '<input type="number" id="intern-manual-d-' + r.id + '" value="' + (r.tenure_manual_days || 0) + '" onclick="event.stopPropagation()" placeholder="روز" style="width:50px;padding:5px 4px;border:1px solid rgba(180,83,9,0.35);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;text-align:center">';
html += '<span style="font-size:0.72rem;color:#92400e">روز</span>';
html += '<button onclick="event.stopPropagation();adminSetInternManualTenure(\'' + r.id + '\')" style="padding:6px 12px;background:rgba(180,83,9,0.16);border:1px solid rgba(180,83,9,0.45);color:#92400e;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">💾 ذخیره</button>';
html += '<span style="font-size:0.66rem;color:#78350f;width:100%">وقتی «فعال» تیک بخورد، همین مدت (نه محاسبه خودکار از تاریخ ورود) به مشتری نمایش داده می‌شود. تاریخ ورود را هم از بخش بالا («ویرایش تاریخ ورود») ثبت کنید.</span>';
html += '</div>';
var visOn = r.visible_to_customer === true;
var actOn = r.is_active !== false;
html += '<div style="display:flex;gap:7px;margin-top:7px;flex-wrap:wrap">';
html += '<button onclick="event.stopPropagation();adminToggleInternField(\'' + r.id + '\',\'visible_to_customer\',' + (!visOn) + ')" style="flex:1;padding:7px 6px;background:' + (visOn ? 'rgba(34,197,94,0.12)' : 'rgba(100,116,139,0.1)') + ';border:1px solid ' + (visOn ? 'rgba(34,197,94,0.35)' : 'rgba(100,116,139,0.3)') + ';color:' + (visOn ? '#15803d' : '#475569') + ';border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">' + (visOn ? '👁️ نمایش به مشتری: فعال' : '🚫 نمایش به مشتری: غیرفعال') + '</button>';
html += '<button onclick="event.stopPropagation();adminToggleInternField(\'' + r.id + '\',\'is_active\',' + (!actOn) + ')" style="flex:1;padding:7px 6px;background:' + (actOn ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.1)') + ';border:1px solid ' + (actOn ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.3)') + ';color:' + (actOn ? '#15803d' : '#dc2626') + ';border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">' + (actOn ? '⚡ وضعیت: فعال' : '⛔ وضعیت: غیرفعال') + '</button>';
html += '</div>';
html += '</div></div>';
});
list.innerHTML = html;
})
.catch(function(e) {
list.innerHTML = '<div style="color:#dc2626;font-size:0.85rem;padding:10px">خطا: ' + e.message + '</div>';
});
};
window.adminUpdateInternStatus = function(id, status) {
if (typeof SUPA_URL === 'undefined') return;
var patchBody = { status: status };
if (status === 'accepted') {
var td = getTodayJalali();
patchBody['accepted_at'] = Array.isArray(td) ? (td[0] + '-' + td[1] + '-' + td[2]) : String(td);
}
fetch(SUPA_URL + '/rest/v1/internship_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify(patchBody)
}).then(function(res){
if (!res.ok) {
return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
}
adminLoadInternships();
}).catch(function(e){ alert('خطا: ' + e.message); });
};
window.adminChangeInternPhoto = function(id, input) {
var file = input.files && input.files[0];
if (!file) return;
var maxSize = 5 * 1024 * 1024;
if (file.size > maxSize) { alert('حجم عکس نباید بیشتر از ۵ مگابایت باشد'); input.value = ''; return; }
window._imgCropper.open(file, { outputSize: 600, fileName: 'intern_' + id + '.jpg', mimeType: 'image/jpeg', quality: 0.85 })
.then(function(croppedFile) {
alert('⏳ در حال آپلود عکس...');
return window._sbUploadInternPhoto(croppedFile).then(function(url) {
return fetch(SUPA_URL + '/rest/v1/internship_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation' },
body: JSON.stringify({ selfie_url: url })
});
});
})
.then(function(r) {
if (!r || !r.ok) return r ? r.text().then(function(t){ throw new Error(t); }) : null;
return r.json().then(function(rows) {
if (!rows || rows.length === 0) throw new Error('هیچ ردیفی آپدیت نشد (احتمالاً دسترسی RLS). آی‌دی: ' + id);
alert('✅ عکس با موفقیت تغییر کرد');
adminLoadInternships();
});
})
.catch(function(e) {
if (e && e.message !== 'cancelled') alert('❌ خطا: ' + e.message);
})
.finally(function() { input.value = ''; });
};
window.adminToggleInternField = function(id, field, value) {
if (typeof SUPA_URL === 'undefined') return;
var body = {};
body[field] = value;
if (field === 'is_active') {
if (value === false) {
var td = getTodayJalali();
body['deactivated_at'] = Array.isArray(td) ? (td[0] + '-' + td[1] + '-' + td[2]) : String(td);
} else {
body['deactivated_at'] = null;
}
}
fetch(SUPA_URL + '/rest/v1/internship_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify(body)
}).then(function(res){
if (!res.ok) {
return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
}
adminLoadInternships();
}).catch(function(e){ alert('خطا: ' + e.message + '\n\nاحتمالاً ستون «' + field + '» هنوز در جدول internship_applications در Supabase ساخته نشده است.'); });
};
window.adminSetInternJoinDate = function(id) {
if (typeof SUPA_URL === 'undefined') return;
var inp = document.getElementById('intern-join-date-' + id);
if (!inp) return;
var val = (inp.value || '').trim();
if (val && !/^\d{3,4}-\d{1,2}-\d{1,2}$/.test(val)) { alert('تاریخ را به‌صورت شمسی و با فرمت سال-ماه-روز وارد کنید (مثال: 1404-05-10)'); return; }
fetch(SUPA_URL + '/rest/v1/internship_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify({ accepted_at: val || null, tenure_adjustment_days: 0 })
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
adminLoadInternships();
}).catch(function(e){ alert('خطا: ' + e.message); });
};
window.adminSetInternTenureAdjustment = function(id) {
if (typeof SUPA_URL === 'undefined') return;
var inp = document.getElementById('intern-tenure-adj-' + id);
if (!inp) return;
var val = parseInt(inp.value, 10);
if (isNaN(val)) val = 0;
fetch(SUPA_URL + '/rest/v1/internship_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify({ tenure_adjustment_days: val })
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
adminLoadInternships();
}).catch(function(e){ alert('خطا: ' + e.message + '\n\nاحتمالاً ستون «tenure_adjustment_days» هنوز در جدول internship_applications در Supabase ساخته نشده است.\nبرای ساخت آن، در Supabase SQL Editor دستور زیر را اجرا کنید:\n\nALTER TABLE internship_applications ADD COLUMN tenure_adjustment_days integer DEFAULT 0;'); });
};
window.adminSetInternManualTenure = function(id) {
if (typeof SUPA_URL === 'undefined') return;
var onInp = document.getElementById('intern-manual-on-' + id);
var yInp  = document.getElementById('intern-manual-y-' + id);
var mInp  = document.getElementById('intern-manual-m-' + id);
var dInp  = document.getElementById('intern-manual-d-' + id);
if (!onInp) return;
var body = {
tenure_manual: !!onInp.checked,
tenure_manual_years: parseInt(yInp && yInp.value, 10) || 0,
tenure_manual_months: parseInt(mInp && mInp.value, 10) || 0,
tenure_manual_days: parseInt(dInp && dInp.value, 10) || 0
};
fetch(SUPA_URL + '/rest/v1/internship_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify(body)
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
adminLoadInternships();
}).catch(function(e){ alert('خطا: ' + e.message + '\n\nاحتمالاً ستون‌های ثبت دستی مدت هنوز در جدول internship_applications در Supabase ساخته نشده‌اند.\nبرای ساخت آن‌ها، در Supabase SQL Editor دستور زیر را اجرا کنید:\n\nALTER TABLE internship_applications ADD COLUMN tenure_manual boolean DEFAULT false;\nALTER TABLE internship_applications ADD COLUMN tenure_manual_years integer DEFAULT 0;\nALTER TABLE internship_applications ADD COLUMN tenure_manual_months integer DEFAULT 0;\nALTER TABLE internship_applications ADD COLUMN tenure_manual_days integer DEFAULT 0;'); });
};
window.adminToggleInternCard = function(bodyId) {
var body = document.getElementById(bodyId);
if (!body) return;
var header = body.previousElementSibling;
var arrow = header ? header.querySelector('.intern-toggle-arrow') : null;
if (body.style.display === 'none') {
body.style.display = 'block';
if (arrow) arrow.style.transform = 'rotate(180deg)';
} else {
body.style.display = 'none';
if (arrow) arrow.style.transform = '';
}
};
window.adminDeleteInternship = function(id) {
if (typeof SUPA_URL === 'undefined') return;
if (!confirm('این درخواست کارآموزی برای همیشه حذف شود؟')) return;
fetch(SUPA_URL + '/rest/v1/internship_applications?id=eq.' + id, {
method: 'DELETE',
headers: {
'apikey': SUPA_KEY,
'Authorization': 'Bearer ' + SUPA_KEY,
'Prefer': 'return=representation',
'Content-Type': 'application/json'
}
}).then(function(res){
if (!res.ok) {
return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
}
return res.json();
}).then(function(deleted) {
if (!deleted || deleted.length === 0) {
alert('رکورد حذف نشد.\nاحتمالاً Row Level Security (RLS) در Supabase اجازه DELETE نمی‌دهد.\nلطفاً در داشبورد Supabase > Authentication > Policies یک policy برای DELETE روی جدول internship_applications اضافه کنید.');
return;
}
adminLoadInternships();
}).catch(function(e){ alert('خطا در حذف: ' + e.message); });
};
window.adminConvertInternToPersonnel = function(id) {
if (typeof SUPA_URL === 'undefined') return;
if (!confirm('این کارآموز به لیست پرسنل هم اضافه شود؟\nکارآموز همچنان در منوی کارآموزی باقی می‌ماند و چیزی حذف نمی‌شود.\nاطلاعات منتقل‌شده ممکن است ناقص باشد و می‌توانید بعداً از بخش پرسنل تکمیلش کنید.')) return;
fetch(SUPA_URL + '/rest/v1/internship_applications?id=eq.' + id, {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.json(); }).then(function(rows){
var r = rows && rows[0];
if (!r) throw new Error('کارآموز پیدا نشد');
var payload = {
full_name: r.full_name || null,
birth_date: r.birth_date || null,
personal_phone: r.phone || null,
has_experience: !!r.has_experience,
experience_desc: r.experience_desc || null,
selfie_url: r.selfie_url || null,
status: 'pending',
from_internship: true,
internship_id: String(r.id)
};
return fetch(SUPA_URL + '/rest/v1/personnel_applications', {
method: 'POST',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify(payload)
});
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error(t || ('کد ' + res.status)); });
alert('✅ کارآموز به لیست پرسنل اضافه شد.\nحالا از بخش «پرسنل» می‌توانید اطلاعات را کامل کرده و روی «✅ تایید به‌عنوان پرسنل» بزنید تا در پنل مشتری هم به‌عنوان پرسنل نمایش داده شود.');
if (typeof window.adminLoadPersonnel === 'function') window.adminLoadPersonnel();
}).catch(function(e){
alert('خطا: ' + e.message + '\n\nاحتمالاً ستون‌های «from_internship» یا «internship_id» هنوز در جدول personnel_applications در Supabase ساخته نشده‌اند.\nبرای ساخت آن‌ها، در Supabase SQL Editor این دستور را اجرا کنید:\n\nALTER TABLE personnel_applications ADD COLUMN from_internship boolean DEFAULT false;\nALTER TABLE personnel_applications ADD COLUMN internship_id text;');
});
};
document.addEventListener('DOMContentLoaded', function() {
var adminPanel = document.getElementById('admin-panel');
if (!adminPanel) return;
var observer = new MutationObserver(function() {
if (adminPanel.style.display && adminPanel.style.display !== 'none') {
var box = document.getElementById('admin-new-internships-box');
if (box) box.style.display = 'block';
adminLoadInternships();
var pbox = document.getElementById('admin-new-personnel-box');
if (pbox) pbox.style.display = 'block';
if (typeof window.adminLoadPersonnel === 'function') window.adminLoadPersonnel();
}
});
observer.observe(adminPanel, { attributes: true, attributeFilter: ['style'] });
});
})();
;
(function() {
function toEn(s) {
return String(s).replace(/[۰-۹]/g, function(c){ return c.charCodeAt(0)-1776; }).replace(/[٠-٩]/g, function(c){ return c.charCodeAt(0)-1632; });
}
function isValidNationalCode(code) {
code = (code||'').trim();
if (!/^\d{10}$/.test(code)) return false;
if (/^(\d)\1{9}$/.test(code)) return false;
var sum = 0;
for (var i = 0; i < 9; i++) sum += parseInt(code[i],10) * (10 - i);
var rem = sum % 11;
var check = parseInt(code[9],10);
return (rem < 2 && check === rem) || (rem >= 2 && check === 11 - rem);
}
window.openPersonnel = function() {
hideAllPages();
_navPush('personnel-page');
var pg = document.getElementById('personnel-page');
pg.classList.add('show');
pg.style.display = 'flex';
showPersLanding();
if (typeof window._trackMenuVisit === 'function') window._trackMenuVisit('personnel');
};
window.showPersLanding = function() {
document.getElementById('pers-landing-step').style.display = 'block';
document.getElementById('pers-form-step').style.display = 'none';
document.getElementById('pers-sending-step').style.display = 'none';
document.getElementById('pers-done-step').style.display = 'none';
loadPersList();
};
window.showPersRegisterForm = function() {
resetPersForm();
document.getElementById('pers-landing-step').style.display = 'none';
document.getElementById('pers-form-step').style.display = 'block';
document.getElementById('pers-sending-step').style.display = 'none';
document.getElementById('pers-done-step').style.display = 'none';
};
function persStarsHtml(avg, size) {
size = size || '0.95rem';
var full = Math.round(avg);
var html = '<span style="font-size:' + size + ';letter-spacing:1px;direction:ltr;unicode-bidi:bidi-override">';
for (var i = 1; i <= 5; i++) {
html += (i <= full) ? '<span style="color:#f59e0b">★</span>' : '<span style="color:#d1d5db">★</span>';
}
html += '</span>';
return html;
}
function getPersRatedSet() {
try { return JSON.parse(localStorage.getItem('pers_rated_v1') || '{}'); } catch(e) { return {}; }
}
function markPersRated(personnelId) {
var obj = getPersRatedSet();
obj[personnelId] = true;
try { localStorage.setItem('pers_rated_v1', JSON.stringify(obj)); } catch(e) {}
}
function hasRatedPersonnel(personnelId) {
return !!getPersRatedSet()[personnelId];
}
function loadPersList() {
var box = document.getElementById('pers-list-box');
if (!box) return;
if (typeof SUPA_URL === 'undefined') return;
box.innerHTML = '<div style="text-align:center;padding:14px;color:#93c5fd;font-size:0.88rem">در حال بارگذاری...</div>';
fetch(SUPA_URL + '/rest/v1/personnel_applications?status=eq.accepted&visible_to_customer=eq.true&order=approved_at.desc', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.json(); }).then(function(rows){
if (!Array.isArray(rows) || !rows.length) {
box.innerHTML = '<div style="text-align:center;padding:14px;color:#aaa;font-size:0.86rem">در حال حاضر پرسنلی نمایش داده نمی‌شود</div>';
return;
}
fetch(SUPA_URL + '/rest/v1/personnel_ratings?status=eq.approved&order=created_at.desc', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(rr){ return rr.json(); }).catch(function(){ return []; }).then(function(allRatings){
allRatings = Array.isArray(allRatings) ? allRatings : [];
var byPersonnel = {};
allRatings.forEach(function(rt){
if (!byPersonnel[rt.personnel_id]) byPersonnel[rt.personnel_id] = [];
byPersonnel[rt.personnel_id].push(rt);
});
var html = '';
var withDist = rows.map(function(r){
var dist = null;
if (r.approved_at) {
var endDateForDist = (r.is_active === false && r.deactivated_at) ? r.deactivated_at : null;
dist = calcDateDistanceBetween(r.approved_at, endDateForDist, r.tenure_adjustment_days || 0);
}
var manual = r.tenure_manual === true;
var durText = manual ? formatManualDuration(r.tenure_manual_years, r.tenure_manual_months, r.tenure_manual_days) : (dist ? dist.detailText : null);
var durDays = manual ? manualDurationToDays(r.tenure_manual_years, r.tenure_manual_months, r.tenure_manual_days) : (dist ? dist.totalDays : null);
return { r: r, dist: dist, durText: durText, durDays: durDays };
});
withDist.sort(function(a,b){
var aActive = a.r.is_active !== false;
var bActive = b.r.is_active !== false;
if (aActive !== bActive) return aActive ? -1 : 1;
var da = (a.durDays != null) ? a.durDays : -Infinity;
var db = (b.durDays != null) ? b.durDays : -Infinity;
return db - da;
});
withDist.forEach(function(item){
var r = item.r, dist = item.dist;
var myRatings = byPersonnel[r.id] || [];
var avg = 0;
if (myRatings.length) {
var sum = 0;
myRatings.forEach(function(rt){ sum += (rt.rating || 0); });
avg = sum / myRatings.length;
}
var avgText = avg ? avg.toFixed(1) : '0.0';
html += '<div data-active="' + (r.is_active !== false ? '1' : '0') + '" data-q="' + esc(r.full_name||'').replace(/"/g,'&quot;') + '" style="background:#f8fafc;border:1px solid rgba(37,99,235,0.15);border-radius:14px;padding:10px 12px;margin-bottom:10px">';
html += '<div style="display:flex;align-items:center;gap:12px">';
if (r.selfie_url) {
html += '<img src="' + esc(r.selfie_url) + '" alt="' + esc(r.full_name||'') + '" style="width:58px;height:58px;border-radius:50%;object-fit:cover;border:2.5px solid rgba(37,99,235,0.35);flex-shrink:0">';
} else {
html += '<div style="width:58px;height:58px;border-radius:50%;background:#eff6ff;display:flex;align-items:center;justify-content:center;font-size:1.4rem;flex-shrink:0">👤</div>';
}
html += '<div style="flex:1;min-width:0">';
if (r.from_internship) {
html += '<div style="font-size:0.68rem;font-weight:800;color:#7c3aed;background:rgba(124,58,237,0.1);border:1px solid rgba(124,58,237,0.3);border-radius:7px;padding:2px 7px;display:inline-block;margin-bottom:3px">🎓 کارآموزی که استخدام شد</div><br>';
}
html += '<div style="font-size:0.9rem;font-weight:800;color:#1e3a8a">' + esc(r.full_name||'-') + '</div>';
if (r.is_active === false) {
html += '<div style="font-size:0.72rem;font-weight:700;color:#dc2626;margin-top:2px">⛔️ غیرفعال (پایان همکاری)</div>';
} else {
html += '<div style="font-size:0.72rem;font-weight:700;color:#15803d;margin-top:2px">✅ فعال</div>';
}
if (r.approved_at) html += '<div style="font-size:0.74rem;color:#64748b;margin-top:2px">📅 تاریخ ورود: ' + esc((dist && dist.adjustedStartJalali) ? dist.adjustedStartJalali : r.approved_at) + '</div>';
if (item.durText) html += '<div style="font-size:0.74rem;color:#2563eb;font-weight:700;margin-top:2px">⏱ مدت همکاری: ' + item.durText + '</div>';
html += '<div style="margin-top:5px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">';
html += persStarsHtml(avg);
html += '<span style="font-size:0.78rem;font-weight:700;color:#92400e">(' + toFarsiNum(avgText) + ')</span>';
html += '<span style="font-size:0.7rem;color:#94a3b8">' + (myRatings.length ? ('از ' + toFarsiNum(myRatings.length) + ' نظر') : 'بدون امتیاز') + '</span>';
html += '</div>';
html += '</div></div>';
var already = hasRatedPersonnel(r.id);
html += '<div style="margin-top:9px">';
if (already) {
html += '<div style="text-align:center;padding:8px;background:rgba(34,197,94,0.08);border:1px solid rgba(34,197,94,0.25);border-radius:10px;font-size:0.78rem;color:#15803d;font-weight:700">✅ شما قبلاً به این پرسنل امتیاز داده‌اید</div>';
} else {
html += '<button onclick="openPersRateModal(\'' + r.id + '\',\'' + encodeURIComponent(r.full_name||'') + '\')" style="width:100%;padding:9px;background:rgba(37,99,235,0.1);border:1.5px solid rgba(37,99,235,0.35);color:#1d4ed8;border-radius:10px;font-family:Tahoma,Arial,sans-serif;font-size:0.82rem;font-weight:700;cursor:pointer">⭐ امتیازدهی</button>';
}
html += '</div>';
var withComments = myRatings.filter(function(rt){ return rt.comment && rt.comment.trim(); }).slice(0, 3);
if (withComments.length) {
html += '<div style="margin-top:9px;border-top:1px dashed rgba(37,99,235,0.18);padding-top:8px">';
withComments.forEach(function(rt){
html += '<div style="font-size:0.78rem;color:#475569;background:#fff;border:1px solid rgba(37,99,235,0.1);border-radius:9px;padding:7px 9px;margin-bottom:6px">';
html += '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px">';
html += '<span style="font-weight:700;color:#1e3a8a">👤 ' + esc(rt.customer_name||'ناشناس') + '</span>';
html += persStarsHtml(rt.rating || 0, '0.72rem');
html += '</div>';
html += '<div>' + esc(rt.comment) + '</div>';
html += '</div>';
});
html += '</div>';
}
html += '</div>';
});
var _pTotal = withDist.length;
var _pActive = withDist.filter(function(it){ return it.r.is_active !== false; }).length;
box.innerHTML = _listToolsHtml('pers', _pTotal, _pActive, '#2563eb') + '<div id="pers-cards">' + html + '</div>';
});
}).catch(function(){
box.innerHTML = '<div style="color:#dc2626;font-size:0.85rem;padding:10px;text-align:center">خطا در بارگذاری لیست</div>';
});
}
window._persRateTarget = null;
window._persRateValue = 0;
window.openPersRateModal = function(personnelId, nameEnc) {
if (hasRatedPersonnel(personnelId)) return;
window._persRateTarget = personnelId;
window._persRateValue = 0;
var name = decodeURIComponent(nameEnc);
var existing = document.getElementById('pers-rate-modal');
if (existing) existing.remove();
var modal = document.createElement('div');
modal.id = 'pers-rate-modal';
modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.55);z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px';
modal.innerHTML =
'<div style="background:#fff;border-radius:18px;padding:20px;max-width:380px;width:100%;max-height:88vh;overflow-y:auto" onclick="event.stopPropagation()">' +
'<div style="font-weight:800;font-size:1rem;color:#1e3a8a;margin-bottom:4px">⭐ امتیازدهی به ' + esc(name) + '</div>' +
'<div style="font-size:0.8rem;color:#64748b;margin-bottom:14px">لطفاً از ۱ تا ۵ ستاره امتیاز دهید</div>' +
'<div id="pers-rate-stars" style="display:flex;justify-content:center;gap:6px;font-size:2.1rem;direction:ltr;margin-bottom:16px;cursor:pointer">' +
[1,2,3,4,5].map(function(i){ return '<span onclick="setPersRateStar(' + i + ')" id="pers-rate-star-' + i + '" style="color:#d1d5db;transition:color 0.15s">★</span>'; }).join('') +
'</div>' +
'<div class="form-group"><label class="form-label">نام شما (اختیاری)</label>' +
'<input type="text" class="form-control" id="pers-rate-name" placeholder="نام شما"></div>' +
'<div class="form-group"><label class="form-label">نظر شما (اختیاری)</label>' +
'<textarea class="form-control" id="pers-rate-comment" placeholder="نظر خود را بنویسید..." style="min-height:80px"></textarea></div>' +
'<div id="pers-rate-msg" style="margin-bottom:10px"></div>' +
'<div style="display:flex;gap:8px">' +
'<button class="btn btn-primary" style="flex:1" onclick="submitPersRating()">📨 ثبت امتیاز</button>' +
'<button class="btn btn-secondary" onclick="closePersRateModal()">انصراف</button>' +
'</div>' +
'</div>';
modal.onclick = function(){ closePersRateModal(); };
document.body.appendChild(modal);
};
window.closePersRateModal = function() {
var modal = document.getElementById('pers-rate-modal');
if (modal) modal.remove();
};
window.setPersRateStar = function(val) {
window._persRateValue = val;
for (var i = 1; i <= 5; i++) {
var el = document.getElementById('pers-rate-star-' + i);
if (el) el.style.color = (i <= val) ? '#f59e0b' : '#d1d5db';
}
};
window.submitPersRating = function() {
var msg = document.getElementById('pers-rate-msg');
var personnelId = window._persRateTarget;
var rating = window._persRateValue;
if (!personnelId) return;
if (!rating) {
if (msg) msg.innerHTML = '<span style="color:#dc2626;font-size:0.82rem">⚠️ لطفاً تعداد ستاره را انتخاب کنید</span>';
return;
}
var name = (document.getElementById('pers-rate-name')||{}).value || '';
var comment = (document.getElementById('pers-rate-comment')||{}).value || '';
if (msg) msg.innerHTML = '<span style="color:#2563eb;font-size:0.82rem">⏳ در حال ارسال...</span>';
fetch(SUPA_URL + '/rest/v1/personnel_ratings', {
method: 'POST',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation' },
body: JSON.stringify({
personnel_id: personnelId,
rating: rating,
comment: comment.trim(),
customer_name: name.trim() || 'ناشناس',
status: 'pending'
})
}).then(function(r){
if (!r.ok) return r.text().then(function(t){ throw new Error(t); });
return r.json();
}).then(function(){
markPersRated(personnelId);
closePersRateModal();
loadPersList();
}).catch(function(e){
if (msg) msg.innerHTML = '<span style="color:#dc2626;font-size:0.82rem">❌ خطا در ارسال: ' + esc(e.message) + '</span>';
});
};
window.onPersBirthDateChange = function() {
var val = (document.getElementById('pers-birth-date')||{}).value || '';
var ageShow = document.getElementById('pers-age-show');
var age = (typeof calcAgeFromJalali === 'function') ? calcAgeFromJalali(val) : null;
if (ageShow) {
if (age !== null) {
ageShow.style.display = 'block';
ageShow.textContent = '🎂 سن: ' + age + ' سال';
} else {
ageShow.style.display = 'none';
}
}
checkPersForm();
};
window.persExpChanged = function() {
var val = (document.querySelector('input[name="pers-exp"]:checked') || {}).value;
var wrap = document.getElementById('pers-exp-desc-wrap');
if (wrap) wrap.style.display = (val === 'yes') ? 'block' : 'none';
['yes','no'].forEach(function(v){
var lbl = document.getElementById('pers-exp-' + v + '-lbl');
if (lbl) lbl.classList.toggle('selected', val === v);
});
checkPersForm();
};
window._persFiles = { nid: null, 'nid-back': null, selfie: null };
var PERS_MAX_BYTES = 5 * 1024 * 1024;
window.onPersFileSelected = function(input, kind) {
var errBox = document.getElementById('pers-' + kind + '-err');
if (errBox) { errBox.style.display = 'none'; errBox.textContent = ''; }
var file = input.files && input.files[0];
if (!file) return;
if (!/^image\//.test(file.type)) {
if (errBox) { errBox.textContent = '⚠️ لطفاً یک فایل تصویری انتخاب کنید'; errBox.style.display = 'block'; }
input.value = '';
return;
}
if (file.size > PERS_MAX_BYTES) {
if (errBox) { errBox.textContent = '⚠️ حجم فایل بیشتر از ۵ مگابایت است'; errBox.style.display = 'block'; }
input.value = '';
return;
}
window._persFiles[kind] = file;
var reader = new FileReader();
reader.onload = function(e) {
var img = document.getElementById('pers-' + kind + '-preview');
img.src = e.target.result;
img.style.display = 'block';
document.getElementById('pers-' + kind + '-placeholder').style.display = 'none';
var pickActions = document.getElementById('pers-' + kind + '-pick-actions');
if (pickActions) pickActions.style.display = 'none';
document.getElementById('pers-' + kind + '-actions').style.display = 'flex';
checkPersForm();
};
reader.readAsDataURL(file);
};
window.removePersFile = function(kind) {
window._persFiles[kind] = null;
var input = document.getElementById('pers-' + kind + '-input');
if (input) input.value = '';
var camInput = document.getElementById('pers-' + kind + '-camera-input');
if (camInput) camInput.value = '';
var galInput = document.getElementById('pers-' + kind + '-gallery-input');
if (galInput) galInput.value = '';
var img = document.getElementById('pers-' + kind + '-preview');
if (img) { img.style.display = 'none'; img.src = ''; }
var ph = document.getElementById('pers-' + kind + '-placeholder');
if (ph) ph.style.display = 'block';
var pickActions = document.getElementById('pers-' + kind + '-pick-actions');
if (pickActions) pickActions.style.display = 'flex';
var actions = document.getElementById('pers-' + kind + '-actions');
if (actions) actions.style.display = 'none';
checkPersForm();
};
function getPersValues() {
return {
name:        (document.getElementById('pers-name')||{}).value || '',
birthDate:   (document.getElementById('pers-birth-date')||{}).value || '',
nationalCode:toEn((document.getElementById('pers-national-code')||{}).value || '').trim(),
certNumber:  (document.getElementById('pers-cert-number')||{}).value || '',
birthPlace:  (document.getElementById('pers-birth-place')||{}).value || '',
exp:         (document.querySelector('input[name="pers-exp"]:checked') || {}).value,
expDesc:     (document.getElementById('pers-exp-desc')||{}).value || '',
phone:       toEn((document.getElementById('pers-phone')||{}).value || ''),
fatherPhone: toEn((document.getElementById('pers-father-phone')||{}).value || ''),
motherPhone: toEn((document.getElementById('pers-mother-phone')||{}).value || ''),
landline:    toEn((document.getElementById('pers-landline')||{}).value || ''),
address:     (document.getElementById('pers-address')||{}).value || ''
};
}
window.checkPersForm = function() {
var v = getPersValues();
['yes','no'].forEach(function(val){
var lbl = document.getElementById('pers-exp-' + val + '-lbl');
if (lbl) lbl.classList.toggle('selected', v.exp === val);
});
var missing = getPersMissingFields(v);
var btn = document.getElementById('pers-submit-btn');
if (btn) btn.style.opacity = missing.length ? '0.55' : '1';
};
function getPersMissingFields(v) {
v = v || getPersValues();
var missing = [];
if (v.name.trim().length < 2) missing.push('نام و نام خانوادگی');
if (calcAgeFromJalali(v.birthDate) === null) missing.push('تاریخ تولد');
if (!isValidNationalCode(v.nationalCode)) missing.push('کد ملی (۱۰ رقم معتبر)');
if (v.certNumber.trim().length < 1) missing.push('شماره شناسنامه');
if (v.birthPlace.trim().length < 2) missing.push('محل تولد');
if (!v.exp) missing.push('سابقه کار');
if (v.exp === 'yes' && v.expDesc.trim().length < 5) missing.push('توضیحات سابقه کار');
if (v.phone.replace(/\D/g,'').length < 10) missing.push('شماره تماس شخصی');
if (v.fatherPhone.replace(/\D/g,'').length < 10) missing.push('شماره تماس پدر');
if (v.motherPhone.replace(/\D/g,'').length < 10) missing.push('شماره تماس مادر');
if (v.landline.replace(/\D/g,'').length < 7) missing.push('شماره ثابت');
if (v.address.trim().length < 5) missing.push('آدرس کامل');
if (!window._persFiles.nid) missing.push('عکس روی کارت ملی');
if (!window._persFiles['nid-back']) missing.push('عکس پشت کارت ملی');
if (!window._persFiles.selfie) missing.push('عکس سلفی یا گالری');
return missing;
}
window.attemptPersSubmit = function() {
var missing = getPersMissingFields();
if (missing.length) {
alert('⚠️ لطفاً موارد زیر را تکمیل کنید:\n\n' + missing.map(function(m){ return '• ' + m; }).join('\n'));
return;
}
var v = getPersValues();
document.getElementById('pers-form-step').style.display = 'none';
document.getElementById('pers-sending-step').style.display = 'block';
Promise.all([
waitForFb('_sbUploadPersonnelNationalId')(window._persFiles.nid),
waitForFb('_sbUploadPersonnelNationalIdBack')(window._persFiles['nid-back']),
waitForFb('_sbUploadPersonnelSelfie')(window._persFiles.selfie)
]).then(function(urls){
return _savePersonnelToSupabase({
full_name: v.name.trim(),
birth_date: v.birthDate.trim(),
national_code: v.nationalCode,
certificate_number: v.certNumber.trim(),
birth_place: v.birthPlace.trim(),
has_experience: v.exp === 'yes',
experience_desc: v.expDesc.trim() || null,
personal_phone: v.phone,
father_phone: v.fatherPhone,
mother_phone: v.motherPhone,
landline: v.landline,
address: v.address.trim(),
national_id_photo_url: urls[0],
national_id_back_photo_url: urls[1],
selfie_url: urls[2],
status: 'pending'
});
}).then(function(){
document.getElementById('pers-sending-step').style.display = 'none';
document.getElementById('pers-done-step').style.display = 'block';
}).catch(function(e){
document.getElementById('pers-sending-step').style.display = 'none';
document.getElementById('pers-form-step').style.display = 'block';
var msgBox = document.getElementById('pers-form-msg');
if (msgBox) msgBox.innerHTML = '<div class="alert alert-error">❌ خطا در ارسال درخواست: ' + (e && e.message ? e.message : 'لطفاً دوباره تلاش کنید') + '</div>';
});
};
function _savePersonnelToSupabase(data) {
if (typeof SUPA_URL === 'undefined' || typeof SUPA_KEY === 'undefined') return Promise.reject(new Error('اتصال به سرور برقرار نیست'));
return fetch(SUPA_URL + '/rest/v1/personnel_applications', {
method: 'POST',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify(data)
}).then(function(r){
if (!r.ok) return r.text().then(function(t){ throw new Error(t || ('کد ' + r.status)); });
return true;
});
}
function resetPersForm() {
['pers-name','pers-birth-date','pers-national-code','pers-cert-number','pers-birth-place','pers-exp-desc','pers-phone','pers-father-phone','pers-mother-phone','pers-landline','pers-address'].forEach(function(id){
var el = document.getElementById(id); if (el) el.value = '';
});
document.querySelectorAll('input[name="pers-exp"]').forEach(function(r){ r.checked = false; });
document.querySelectorAll('#pers-exp-yes-lbl,#pers-exp-no-lbl').forEach(function(l){ l.classList.remove('selected'); });
var expWrap = document.getElementById('pers-exp-desc-wrap');
if (expWrap) expWrap.style.display = 'none';
var ageShow = document.getElementById('pers-age-show');
if (ageShow) ageShow.style.display = 'none';
var msg = document.getElementById('pers-form-msg');
if (msg) msg.innerHTML = '';
removePersFile('nid');
removePersFile('nid-back');
removePersFile('selfie');
document.getElementById('pers-form-step').style.display = 'block';
document.getElementById('pers-sending-step').style.display = 'none';
document.getElementById('pers-done-step').style.display = 'none';
checkPersForm();
}
document.addEventListener('DOMContentLoaded', function() {
setTimeout(function() {
if (window.ACTION_ID_MAP) window.ACTION_ID_MAP['openPersonnel()'] = 'personnel';
}, 700);
});
})();
;
(function() {
var statusMap = { pending: '⏳ در انتظار', accepted: '✅ تایید شده به‌عنوان پرسنل', rejected: '❌ رد شد' };
window.adminTogglePersonnelBox = function() {
var body = document.getElementById('admin-personnel-body');
var arrow = document.getElementById('personnel-box-arrow');
if (!body) return;
if (body.style.display === 'none') {
body.style.display = 'block';
if (arrow) arrow.style.transform = 'rotate(180deg)';
} else {
body.style.display = 'none';
if (arrow) arrow.style.transform = '';
}
};
window.adminLoadPersonnel = function() {
if (typeof SUPA_URL === 'undefined') return;
var list = document.getElementById('admin-personnel-list');
if (!list) return;
list.innerHTML = '<div style="text-align:center;padding:14px;color:#2563eb;font-size:0.9rem">در حال بارگذاری...</div>';
fetch(SUPA_URL + '/rest/v1/personnel_applications?order=created_at.desc&limit=100', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.json(); }).then(function(rows){
if (!rows || rows.length === 0) {
list.innerHTML = '<div style="text-align:center;padding:14px;color:#aaa;font-size:0.88rem">هنوز درخواستی ثبت نشده</div>';
return;
}
var html = '';
rows.forEach(function(r){
var statusText = statusMap[r.status] || r.status || '-';
var statusColor = r.status === 'accepted' ? '#15803d' : r.status === 'rejected' ? '#dc2626' : '#2563eb';
var bodyId = 'pers-body-' + r.id;
var age = (typeof calcAgeFromJalali === 'function') ? calcAgeFromJalali(r.birth_date) : null;
html += '<div style="background:#fff;border:1px solid rgba(37,99,235,0.2);border-radius:12px;padding:0;margin-bottom:10px;overflow:hidden">';
html += '<div onclick="adminTogglePersCard(\'' + bodyId + '\')" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;padding:12px 14px">';
html += '<div style="font-weight:800;font-size:0.95rem;color:#1e293b;display:flex;align-items:center;gap:6px">';
html += '<span class="pers-toggle-arrow" style="display:inline-block;transition:transform 0.2s;font-size:0.75rem;color:#2563eb">▾</span>';
html += '👤 ' + esc(r.full_name || '-') + '</div>';
html += '<span style="font-size:0.75rem;font-weight:700;color:' + statusColor + ';background:rgba(37,99,235,0.08);padding:3px 9px;border-radius:20px">' + statusText + '</span>';
html += '</div>';
html += '<div id="' + bodyId + '" style="display:none;padding:0 14px 14px 14px">';
html += '<div style="display:flex;gap:10px;margin-top:10px;flex-wrap:wrap">';
if (r.selfie_url) html += '<img src="' + esc(r.selfie_url) + '" alt="سلفی" style="max-width:120px;max-height:120px;border-radius:12px;border:1.5px solid rgba(37,99,235,0.25);object-fit:cover" onclick="event.stopPropagation();window.open(\'' + esc(r.selfie_url) + '\',\'_blank\')">';
if (r.national_id_photo_url) html += '<img src="' + esc(r.national_id_photo_url) + '" alt="روی کارت ملی" style="max-width:120px;max-height:120px;border-radius:12px;border:1.5px solid rgba(37,99,235,0.25);object-fit:cover" onclick="event.stopPropagation();window.open(\'' + esc(r.national_id_photo_url) + '\',\'_blank\')">';
if (r.national_id_back_photo_url) html += '<img src="' + esc(r.national_id_back_photo_url) + '" alt="پشت کارت ملی" style="max-width:120px;max-height:120px;border-radius:12px;border:1.5px solid rgba(37,99,235,0.25);object-fit:cover" onclick="event.stopPropagation();window.open(\'' + esc(r.national_id_back_photo_url) + '\',\'_blank\')">';
html += '</div>';
html += '<div style="font-size:0.82rem;color:#475569;line-height:2;border-top:1px solid rgba(37,99,235,0.12);padding-top:10px;margin-top:8px">';
html += '🎂 تاریخ تولد: ' + esc(r.birth_date||'-') + (age !== null ? (' (' + age + ' ساله)') : '') + '<br>';
html += '🆔 کد ملی: ' + esc(r.national_code||'-') + ' &nbsp;|&nbsp; 📋 شناسنامه: ' + esc(r.certificate_number||'-') + '<br>';
html += '📍 محل تولد: ' + esc(r.birth_place||'-') + '<br>';
html += '📞 شخصی: ' + esc(r.personal_phone||'-') + ' &nbsp;|&nbsp; 👨 پدر: ' + esc(r.father_phone||'-') + ' &nbsp;|&nbsp; 👩 مادر: ' + esc(r.mother_phone||'-') + '<br>';
html += '☎️ ثابت: ' + esc(r.landline||'-') + '<br>';
html += '🏠 آدرس: ' + esc(r.address||'-') + '<br>';
if (r.has_experience && r.experience_desc) html += '📝 سابقه کار: ' + esc(r.experience_desc) + '<br>';
if (r.approved_at) {
var tenureAdj = r.tenure_adjustment_days || 0;
var persManual = r.tenure_manual === true;
var dist = (r.is_active === false && r.deactivated_at)
? calcDateDistanceBetween(r.approved_at, r.deactivated_at, tenureAdj)
: calcDateDistanceBetween(r.approved_at, null, tenureAdj);
var durLabel = (r.is_active === false && r.deactivated_at)
? 'مدت همکاری (فریز شده): '
: 'مدت همکاری: ';
var persDurText = persManual ? formatManualDuration(r.tenure_manual_years, r.tenure_manual_months, r.tenure_manual_days) : (dist ? dist.detailText : '');
html += '✅ تاریخ واقعی تایید به‌عنوان پرسنل: ' + esc(r.approved_at) + (persDurText ? (' &nbsp;|&nbsp; ⏱ ' + durLabel + persDurText + (persManual ? ' <span style="color:#b45309;font-weight:800">(ثبت دستی)</span>' : '')) : '') + (tenureAdj ? (' <span style="color:' + (tenureAdj>0?'#15803d':'#dc2626') + ';font-weight:700">(' + (tenureAdj>0?'+':'') + toFarsiNum(tenureAdj) + ' روز دستی)</span>') : '') + '<br>';
if (tenureAdj && dist && dist.adjustedStartJalali) {
html += '📅 تاریخ ورود نمایشی به مشتری (پس از ویرایش سابقه): <strong style="color:#1d4ed8">' + esc(dist.adjustedStartJalali) + '</strong><br>';
}
}
html += '<span style="font-size:0.72rem;color:#aaa">' + (r.created_at ? new Date(r.created_at).toLocaleString('fa-IR') : '') + '</span>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:10px;flex-wrap:wrap">';
html += '<button onclick="event.stopPropagation();adminAcceptPersonnel(\'' + r.id + '\')" style="flex:1;padding:7px 6px;background:rgba(34,197,94,0.12);border:1px solid rgba(34,197,94,0.35);color:#15803d;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">✅ تایید به‌عنوان پرسنل</button>';
html += '<button onclick="event.stopPropagation();adminUpdatePersonnelStatus(\'' + r.id + '\',\'rejected\')" style="flex:1;padding:7px 6px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);color:#dc2626;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">❌ رد</button>';
html += '<button onclick="event.stopPropagation();adminDeletePersonnel(\'' + r.id + '\')" style="flex:1;padding:7px 6px;background:rgba(100,116,139,0.1);border:1px solid rgba(100,116,139,0.3);color:#475569;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer">🗑️ حذف</button>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:7px;flex-wrap:wrap">';
html += '<input type="file" id="pers-change-photo-' + r.id + '" accept="image/*" style="display:none" onchange="adminChangePersPhoto(\'' + r.id + '\',this)">';
html += '<button onclick="event.stopPropagation();document.getElementById(\'pers-change-photo-' + r.id + '\').click()" style="flex:1;padding:7px 6px;background:rgba(37,99,235,0.1);border:1px solid rgba(37,99,235,0.3);color:#2563eb;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">🖼️ تغییر عکس</button>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:7px;flex-wrap:wrap">';
html += '<input type="file" id="pers-change-nid-' + r.id + '" accept="image/*" style="display:none" onchange="adminChangePersNidPhoto(\'' + r.id + '\',this)">';
html += '<button onclick="event.stopPropagation();document.getElementById(\'pers-change-nid-' + r.id + '\').click()" style="flex:1;padding:7px 6px;background:rgba(124,58,237,0.1);border:1px solid rgba(124,58,237,0.3);color:#7c3aed;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">🪪 تغییر عکس روی کارت ملی</button>';
html += '<input type="file" id="pers-change-nid-back-' + r.id + '" accept="image/*" style="display:none" onchange="adminChangePersNidBackPhoto(\'' + r.id + '\',this)">';
html += '<button onclick="event.stopPropagation();document.getElementById(\'pers-change-nid-back-' + r.id + '\').click()" style="flex:1;padding:7px 6px;background:rgba(124,58,237,0.1);border:1px solid rgba(124,58,237,0.3);color:#7c3aed;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">🪪 تغییر عکس پشت کارت ملی</button>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:7px;align-items:center;flex-wrap:wrap;background:rgba(37,99,235,0.05);border:1px solid rgba(37,99,235,0.2);border-radius:9px;padding:7px 9px">';
html += '<span style="font-size:0.76rem;font-weight:700;color:#1e3a8a;white-space:nowrap">📅 ویرایش تاریخ ورود:</span>';
html += '<input type="text" id="pers-join-date-' + r.id + '" value="' + esc((dist && dist.adjustedStartJalali) ? dist.adjustedStartJalali : (r.approved_at || '')) + '" onclick="event.stopPropagation()" style="width:110px;padding:5px 6px;border:1px solid rgba(37,99,235,0.3);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.8rem;text-align:center" placeholder="1399-05-10">';
html += '<button onclick="event.stopPropagation();adminSetPersJoinDate(\'' + r.id + '\')" style="padding:6px 12px;background:rgba(37,99,235,0.14);border:1px solid rgba(37,99,235,0.4);color:#1d4ed8;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">💾 ذخیره</button>';
html += '<span style="font-size:0.68rem;color:#64748b;width:100%">فرمت تاریخ شمسی: سال-ماه-روز (مثال: 1399-05-10) — همین تاریخ به‌عنوان «تاریخ ورود» به مشتری نمایش داده می‌شود و «مدت همکاری» خودکار از روی آن حساب می‌شود.</span>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:7px;align-items:center;flex-wrap:wrap;background:rgba(37,99,235,0.05);border:1px solid rgba(37,99,235,0.2);border-radius:9px;padding:7px 9px">';
html += '<span style="font-size:0.76rem;font-weight:700;color:#1e3a8a;white-space:nowrap">⏱ ویرایش سابقه (روز):</span>';
html += '<input type="number" id="pers-tenure-adj-' + r.id + '" value="' + (r.tenure_adjustment_days || 0) + '" onclick="event.stopPropagation()" style="width:80px;padding:5px 6px;border:1px solid rgba(37,99,235,0.3);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.8rem;text-align:center" placeholder="۰">';
html += '<button onclick="event.stopPropagation();adminSetPersTenureAdjustment(\'' + r.id + '\')" style="padding:6px 12px;background:rgba(37,99,235,0.14);border:1px solid rgba(37,99,235,0.4);color:#1d4ed8;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">💾 ذخیره</button>';
html += '</div>';
html += '<div style="display:flex;gap:7px;margin-top:7px;align-items:center;flex-wrap:wrap;background:rgba(180,83,9,0.06);border:1px solid rgba(180,83,9,0.3);border-radius:9px;padding:7px 9px">';
html += '<span style="font-size:0.76rem;font-weight:800;color:#92400e;width:100%">✍️ ثبت دستی مدت همکاری (برای پرسنل قدیمی که سابقه‌شان مشخص است)</span>';
html += '<label style="display:flex;align-items:center;gap:4px;font-size:0.74rem;color:#78350f;cursor:pointer" onclick="event.stopPropagation()"><input type="checkbox" id="pers-manual-on-' + r.id + '" ' + (r.tenure_manual === true ? 'checked' : '') + '> فعال</label>';
html += '<input type="number" id="pers-manual-y-' + r.id + '" value="' + (r.tenure_manual_years || 0) + '" onclick="event.stopPropagation()" placeholder="سال" style="width:56px;padding:5px 4px;border:1px solid rgba(180,83,9,0.35);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;text-align:center">';
html += '<span style="font-size:0.72rem;color:#92400e">سال</span>';
html += '<input type="number" id="pers-manual-m-' + r.id + '" value="' + (r.tenure_manual_months || 0) + '" onclick="event.stopPropagation()" placeholder="ماه" style="width:50px;padding:5px 4px;border:1px solid rgba(180,83,9,0.35);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;text-align:center">';
html += '<span style="font-size:0.72rem;color:#92400e">ماه</span>';
html += '<input type="number" id="pers-manual-d-' + r.id + '" value="' + (r.tenure_manual_days || 0) + '" onclick="event.stopPropagation()" placeholder="روز" style="width:50px;padding:5px 4px;border:1px solid rgba(180,83,9,0.35);border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.78rem;text-align:center">';
html += '<span style="font-size:0.72rem;color:#92400e">روز</span>';
html += '<button onclick="event.stopPropagation();adminSetPersManualTenure(\'' + r.id + '\')" style="padding:6px 12px;background:rgba(180,83,9,0.16);border:1px solid rgba(180,83,9,0.45);color:#92400e;border-radius:7px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">💾 ذخیره</button>';
html += '<span style="font-size:0.66rem;color:#78350f;width:100%">وقتی «فعال» تیک بخورد، همین مدت (نه محاسبه خودکار از تاریخ ورود) به مشتری نمایش داده می‌شود. تاریخ ورود را هم از بخش بالا («ویرایش تاریخ ورود») ثبت کنید.</span>';
html += '</div>';
var visOn = r.visible_to_customer === true;
var actOn = r.is_active !== false;
html += '<div style="display:flex;gap:7px;margin-top:7px;flex-wrap:wrap">';
html += '<button onclick="event.stopPropagation();adminTogglePersField(\'' + r.id + '\',\'visible_to_customer\',' + (!visOn) + ')" style="flex:1;padding:7px 6px;background:' + (visOn ? 'rgba(34,197,94,0.12)' : 'rgba(100,116,139,0.1)') + ';border:1px solid ' + (visOn ? 'rgba(34,197,94,0.35)' : 'rgba(100,116,139,0.3)') + ';color:' + (visOn ? '#15803d' : '#475569') + ';border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">' + (visOn ? '👁️ نمایش به مشتری: فعال' : '🚫 نمایش به مشتری: غیرفعال') + '</button>';
html += '<button onclick="event.stopPropagation();adminTogglePersField(\'' + r.id + '\',\'is_active\',' + (!actOn) + ')" style="flex:1;padding:7px 6px;background:' + (actOn ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.1)') + ';border:1px solid ' + (actOn ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.3)') + ';color:' + (actOn ? '#15803d' : '#dc2626') + ';border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer">' + (actOn ? '⚡ وضعیت: فعال' : '⛔ وضعیت: غیرفعال') + '</button>';
html += '</div>';
html += '</div></div>';
});
list.innerHTML = html;
}).catch(function(e){
list.innerHTML = '<div style="color:#dc2626;font-size:0.85rem;padding:10px">خطا: ' + e.message + '</div>';
});
};
window.adminTogglePersCard = function(bodyId) {
var body = document.getElementById(bodyId);
if (!body) return;
var header = body.previousElementSibling;
var arrow = header ? header.querySelector('.pers-toggle-arrow') : null;
if (body.style.display === 'none') {
body.style.display = 'block';
if (arrow) arrow.style.transform = 'rotate(180deg)';
} else {
body.style.display = 'none';
if (arrow) arrow.style.transform = '';
}
};
window.adminAcceptPersonnel = function(id) {
if (typeof SUPA_URL === 'undefined') return;
var today = getTodayJalali();
var todayStr = (today && today.length === 3) ? (today[0] + '-' + today[1] + '-' + today[2]) : null;
fetch(SUPA_URL + '/rest/v1/personnel_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify({ status: 'accepted', approved_at: todayStr })
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
adminLoadPersonnel();
}).catch(function(e){ alert('خطا: ' + e.message); });
};
window.adminUpdatePersonnelStatus = function(id, status) {
if (typeof SUPA_URL === 'undefined') return;
fetch(SUPA_URL + '/rest/v1/personnel_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify({ status: status })
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
adminLoadPersonnel();
}).catch(function(e){ alert('خطا: ' + e.message); });
};
window.adminChangePersPhoto = function(id, input) {
var file = input.files && input.files[0];
if (!file) return;
var maxSize = 5 * 1024 * 1024;
if (file.size > maxSize) { alert('حجم عکس نباید بیشتر از ۵ مگابایت باشد'); input.value = ''; return; }
window._imgCropper.open(file, { outputSize: 600, fileName: 'pers_' + id + '.jpg', mimeType: 'image/jpeg', quality: 0.85 })
.then(function(croppedFile) {
alert('⏳ در حال آپلود عکس...');
return window._sbUploadPersonnelPhoto(croppedFile).then(function(url) {
return fetch(SUPA_URL + '/rest/v1/personnel_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation' },
body: JSON.stringify({ selfie_url: url })
});
});
})
.then(function(r) {
if (!r || !r.ok) return r ? r.text().then(function(t){ throw new Error(t); }) : null;
return r.json().then(function(rows) {
if (!rows || rows.length === 0) throw new Error('هیچ ردیفی آپدیت نشد (احتمالاً دسترسی RLS). آی‌دی: ' + id);
alert('✅ عکس با موفقیت تغییر کرد');
adminLoadPersonnel();
});
})
.catch(function(e) {
if (e && e.message !== 'cancelled') alert('❌ خطا: ' + e.message);
})
.finally(function() { input.value = ''; });
};
window.adminChangePersNidPhoto = function(id, input) {
var file = input.files && input.files[0];
if (!file) return;
var maxSize = 5 * 1024 * 1024;
if (file.size > maxSize) { alert('حجم عکس نباید بیشتر از ۵ مگابایت باشد'); input.value = ''; return; }
window._imgCropper.open(file, {
outputWidth: 640, outputHeight: 400, ratioW: 8, ratioH: 5,
title: '🪪 برش عکس روی کارت ملی',
fileName: 'pers_nid_' + id + '.jpg', mimeType: 'image/jpeg', quality: 0.85
})
.then(function(croppedFile) {
alert('⏳ در حال آپلود عکس...');
return window._sbUploadPersonnelNationalId(croppedFile).then(function(url) {
return fetch(SUPA_URL + '/rest/v1/personnel_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation' },
body: JSON.stringify({ national_id_photo_url: url })
});
});
})
.then(function(r) {
if (!r || !r.ok) return r ? r.text().then(function(t){ throw new Error(t); }) : null;
return r.json().then(function(rows) {
if (!rows || rows.length === 0) throw new Error('هیچ ردیفی آپدیت نشد (احتمالاً دسترسی RLS). آی‌دی: ' + id);
alert('✅ عکس روی کارت ملی با موفقیت تغییر کرد');
adminLoadPersonnel();
});
})
.catch(function(e) {
if (e && e.message !== 'cancelled') alert('❌ خطا: ' + e.message);
})
.finally(function() { input.value = ''; });
};
window.adminChangePersNidBackPhoto = function(id, input) {
var file = input.files && input.files[0];
if (!file) return;
var maxSize = 5 * 1024 * 1024;
if (file.size > maxSize) { alert('حجم عکس نباید بیشتر از ۵ مگابایت باشد'); input.value = ''; return; }
window._imgCropper.open(file, {
outputWidth: 640, outputHeight: 400, ratioW: 8, ratioH: 5,
title: '🪪 برش عکس پشت کارت ملی',
fileName: 'pers_nid_back_' + id + '.jpg', mimeType: 'image/jpeg', quality: 0.85
})
.then(function(croppedFile) {
alert('⏳ در حال آپلود عکس...');
return window._sbUploadPersonnelNationalIdBack(croppedFile).then(function(url) {
return fetch(SUPA_URL + '/rest/v1/personnel_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation' },
body: JSON.stringify({ national_id_back_photo_url: url })
});
});
})
.then(function(r) {
if (!r || !r.ok) return r ? r.text().then(function(t){ throw new Error(t); }) : null;
return r.json().then(function(rows) {
if (!rows || rows.length === 0) throw new Error('هیچ ردیفی آپدیت نشد (احتمالاً دسترسی RLS). آی‌دی: ' + id);
alert('✅ عکس پشت کارت ملی با موفقیت تغییر کرد');
adminLoadPersonnel();
});
})
.catch(function(e) {
if (e && e.message !== 'cancelled') alert('❌ خطا: ' + e.message);
})
.finally(function() { input.value = ''; });
};
window.adminTogglePersField = function(id, field, value) {
if (typeof SUPA_URL === 'undefined') return;
var body = {};
body[field] = value;
if (field === 'is_active') {
if (value === false) {
if (typeof getTodayJalali === 'function') {
var td = getTodayJalali();
body['deactivated_at'] = Array.isArray(td) ? (td[0] + '-' + td[1] + '-' + td[2]) : String(td);
} else {
body['deactivated_at'] = new Date().toISOString().slice(0,10);
}
} else {
body['deactivated_at'] = null;
}
}
fetch(SUPA_URL + '/rest/v1/personnel_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify(body)
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
adminLoadPersonnel();
}).catch(function(e){ alert('خطا: ' + e.message + '\n\nاحتمالاً ستون «' + field + '» هنوز در جدول personnel_applications در Supabase ساخته نشده است.'); });
};
window.adminSetPersJoinDate = function(id) {
if (typeof SUPA_URL === 'undefined') return;
var inp = document.getElementById('pers-join-date-' + id);
if (!inp) return;
var val = (inp.value || '').trim();
if (val && !/^\d{3,4}-\d{1,2}-\d{1,2}$/.test(val)) { alert('تاریخ را به‌صورت شمسی و با فرمت سال-ماه-روز وارد کنید (مثال: 1399-05-10)'); return; }
fetch(SUPA_URL + '/rest/v1/personnel_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify({ approved_at: val || null, tenure_adjustment_days: 0 })
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
adminLoadPersonnel();
}).catch(function(e){ alert('خطا: ' + e.message); });
};
window.adminSetPersTenureAdjustment = function(id) {
if (typeof SUPA_URL === 'undefined') return;
var inp = document.getElementById('pers-tenure-adj-' + id);
if (!inp) return;
var val = parseInt(inp.value, 10);
if (isNaN(val)) val = 0;
fetch(SUPA_URL + '/rest/v1/personnel_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify({ tenure_adjustment_days: val })
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
adminLoadPersonnel();
}).catch(function(e){ alert('خطا: ' + e.message + '\n\nاحتمالاً ستون «tenure_adjustment_days» هنوز در جدول personnel_applications در Supabase ساخته نشده است.\nبرای ساخت آن، در Supabase SQL Editor دستور زیر را اجرا کنید:\n\nALTER TABLE personnel_applications ADD COLUMN tenure_adjustment_days integer DEFAULT 0;'); });
};
window.adminSetPersManualTenure = function(id) {
if (typeof SUPA_URL === 'undefined') return;
var onInp = document.getElementById('pers-manual-on-' + id);
var yInp  = document.getElementById('pers-manual-y-' + id);
var mInp  = document.getElementById('pers-manual-m-' + id);
var dInp  = document.getElementById('pers-manual-d-' + id);
if (!onInp) return;
var body = {
tenure_manual: !!onInp.checked,
tenure_manual_years: parseInt(yInp && yInp.value, 10) || 0,
tenure_manual_months: parseInt(mInp && mInp.value, 10) || 0,
tenure_manual_days: parseInt(dInp && dInp.value, 10) || 0
};
fetch(SUPA_URL + '/rest/v1/personnel_applications?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify(body)
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
adminLoadPersonnel();
}).catch(function(e){ alert('خطا: ' + e.message + '\n\nاحتمالاً ستون‌های ثبت دستی مدت هنوز در جدول personnel_applications در Supabase ساخته نشده‌اند.\nبرای ساخت آن‌ها، در Supabase SQL Editor دستور زیر را اجرا کنید:\n\nALTER TABLE personnel_applications ADD COLUMN tenure_manual boolean DEFAULT false;\nALTER TABLE personnel_applications ADD COLUMN tenure_manual_years integer DEFAULT 0;\nALTER TABLE personnel_applications ADD COLUMN tenure_manual_months integer DEFAULT 0;\nALTER TABLE personnel_applications ADD COLUMN tenure_manual_days integer DEFAULT 0;'); });
};
window.adminDeletePersonnel = function(id) {
if (typeof SUPA_URL === 'undefined') return;
if (!confirm('این درخواست پرسنل برای همیشه حذف شود؟')) return;
fetch(SUPA_URL + '/rest/v1/personnel_applications?id=eq.' + id, {
method: 'DELETE',
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation', 'Content-Type': 'application/json' }
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error('کد ' + res.status + ' - ' + t); });
return res.json();
}).then(function(deleted){
if (!deleted || deleted.length === 0) {
alert('رکورد حذف نشد.\nاحتمالاً Row Level Security (RLS) در Supabase اجازه DELETE نمی‌دهد.\nلطفاً در داشبورد Supabase > Authentication > Policies یک policy برای DELETE روی جدول personnel_applications اضافه کنید.');
return;
}
adminLoadPersonnel();
}).catch(function(e){ alert('خطا در حذف: ' + e.message); });
};
})();
;
(function() {
function escR(s){ if(!s) return ''; return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function ratingStarsHtml(n) {
n = parseInt(n,10) || 0;
var html = '<span style="font-size:0.95rem;letter-spacing:1px;direction:ltr;unicode-bidi:bidi-override">';
for (var i = 1; i <= 5; i++) html += (i <= n) ? '<span style="color:#f59e0b">★</span>' : '<span style="color:#d1d5db">★</span>';
html += '</span>';
return html;
}
var _persNameCache = {};
function loadPersNamesIfNeeded(rows) {
var missing = [];
rows.forEach(function(r){
if (r.personnel_id && !_persNameCache[r.personnel_id]) missing.push(r.personnel_id);
});
if (!missing.length) return Promise.resolve();
return fetch(SUPA_URL + '/rest/v1/personnel_applications?id=in.(' + missing.join(',') + ')&select=id,full_name', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.json(); }).then(function(people){
(people||[]).forEach(function(p){ _persNameCache[p.id] = p.full_name; });
}).catch(function(){});
}
window.adminLoadPersRatings = function() {
if (typeof SUPA_URL === 'undefined') return;
var wrap = document.getElementById('admin-pers-ratings-wrap');
if (!wrap) return;
wrap.innerHTML = '<div class="spinner"></div>';
fetch(SUPA_URL + '/rest/v1/personnel_ratings?order=created_at.desc&limit=200', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.json(); }).then(function(rows){
rows = Array.isArray(rows) ? rows : [];
if (!rows.length) {
wrap.innerHTML = '<p style="color:var(--gray);font-size:0.88rem;text-align:center;padding:14px">هنوز امتیازی ثبت نشده است</p>';
return;
}
loadPersNamesIfNeeded(rows).then(function(){
renderAdminPersRatings(rows);
});
}).catch(function(e){
wrap.innerHTML = '<div style="color:#dc2626;font-size:0.85rem;padding:10px;text-align:center">خطا در بارگذاری: ' + escR(e.message) + '</div>';
});
};
function renderAdminPersRatings(rows) {
var wrap = document.getElementById('admin-pers-ratings-wrap');
if (!wrap) return;
var pending  = rows.filter(function(r){ return r.status === 'pending'; });
var approved = rows.filter(function(r){ return r.status === 'approved'; });
var rejected = rows.filter(function(r){ return r.status === 'rejected'; });
var html = '';
if (pending.length) {
html += '<p style="font-weight:800;color:var(--warning);margin-bottom:10px;font-size:0.88rem">⏳ در انتظار تایید (' + pending.length + ')</p>';
html += pending.map(function(r){ return persRatingCardHtml(r, true); }).join('');
}
if (approved.length) {
html += '<p style="font-weight:800;color:var(--success);margin:14px 0 10px;font-size:0.88rem">✅ تایید شده (' + approved.length + ')</p>';
html += approved.map(function(r){ return persRatingCardHtml(r, false); }).join('');
}
if (rejected.length) {
html += '<p style="font-weight:800;color:#dc2626;margin:14px 0 10px;font-size:0.88rem">❌ رد شده (' + rejected.length + ')</p>';
html += rejected.map(function(r){ return persRatingCardHtml(r, false); }).join('');
}
wrap.innerHTML = html;
}
function persRatingCardHtml(r, isPending) {
var personName = _persNameCache[r.personnel_id] || '—';
var d = r.created_at ? new Date(r.created_at).toLocaleDateString('fa-IR') : '-';
var borderColor = r.status === 'approved' ? '#bbf7d0' : (r.status === 'rejected' ? '#fecaca' : '#fde68a');
var bgColor = r.status === 'approved' ? '#f0fdf4' : (r.status === 'rejected' ? '#fef2f2' : '#fffbeb');
var html = '<div id="pers-rating-card-' + r.id + '" style="border:2px solid ' + borderColor + ';border-radius:12px;padding:13px;margin-bottom:10px;background:' + bgColor + '">';
html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:6px">';
html += '<strong style="color:var(--text);font-size:0.88rem">👤 ' + escR(r.customer_name||'ناشناس') + ' &nbsp;→&nbsp; 🧑‍💼 ' + escR(personName) + '</strong>';
html += '<span style="font-size:0.72rem;color:var(--gray)">' + d + '</span>';
html += '</div>';
html += '<div style="margin-bottom:8px">' + ratingStarsHtml(r.rating) + ' <span style="font-size:0.8rem;color:#92400e;font-weight:700">(' + (r.rating||0) + '/5)</span></div>';
html += '<div id="pers-rating-view-' + r.id + '">';
if (r.comment) html += '<p style="font-size:0.85rem;line-height:1.8;color:var(--text);margin-bottom:8px">' + escR(r.comment) + '</p>';
html += '</div>';
html += '<div id="pers-rating-edit-' + r.id + '" style="display:none;margin-bottom:8px">';
html += '<textarea class="form-control" id="pers-rating-edit-text-' + r.id + '" style="min-height:70px">' + escR(r.comment||'') + '</textarea>';
html += '</div>';
html += '<div style="display:flex;gap:7px;flex-wrap:wrap">';
if (isPending) {
html += '<button onclick="adminApprovePersRating(\'' + r.id + '\')" style="flex:1;padding:8px;background:#22c55e;color:#fff;border:none;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.82rem;font-weight:700;cursor:pointer">✅ تایید</button>';
html += '<button onclick="adminRejectPersRating(\'' + r.id + '\')" style="flex:1;padding:8px;background:#ef4444;color:#fff;border:none;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.82rem;font-weight:700;cursor:pointer">❌ رد</button>';
}
html += '<button onclick="adminStartEditPersRating(\'' + r.id + '\')" id="pers-rating-editbtn-' + r.id + '" style="flex:1;padding:8px;background:rgba(37,99,235,0.12);border:1px solid rgba(37,99,235,0.35);color:#1d4ed8;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.82rem;font-weight:700;cursor:pointer">✏️ ویرایش متن</button>';
html += '<button onclick="adminSavePersRatingEdit(\'' + r.id + '\')" id="pers-rating-savebtn-' + r.id + '" style="display:none;flex:1;padding:8px;background:#0ea5e9;color:#fff;border:none;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.82rem;font-weight:700;cursor:pointer">💾 ذخیره</button>';
html += '<button onclick="adminDeletePersRating(\'' + r.id + '\')" style="flex:1;padding:8px;background:rgba(100,116,139,0.12);border:1px solid rgba(100,116,139,0.3);color:#475569;border-radius:9px;font-family:Tahoma,Arial,sans-serif;font-size:0.82rem;font-weight:700;cursor:pointer">🗑️ حذف</button>';
html += '</div>';
html += '<div id="pers-rating-msg-' + r.id + '" style="margin-top:7px"></div>';
html += '</div>';
return html;
}
window.adminStartEditPersRating = function(id) {
var view = document.getElementById('pers-rating-view-' + id);
var edit = document.getElementById('pers-rating-edit-' + id);
var editBtn = document.getElementById('pers-rating-editbtn-' + id);
var saveBtn = document.getElementById('pers-rating-savebtn-' + id);
if (view) view.style.display = 'none';
if (edit) edit.style.display = 'block';
if (editBtn) editBtn.style.display = 'none';
if (saveBtn) saveBtn.style.display = 'block';
};
window.adminSavePersRatingEdit = function(id) {
var textEl = document.getElementById('pers-rating-edit-text-' + id);
var newText = textEl ? textEl.value.trim() : '';
var msg = document.getElementById('pers-rating-msg-' + id);
if (msg) msg.innerHTML = '<span style="color:#2563eb;font-size:0.8rem">⏳ در حال ذخیره...</span>';
fetch(SUPA_URL + '/rest/v1/personnel_ratings?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify({ comment: newText })
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error(t); });
adminLoadPersRatings();
}).catch(function(e){
if (msg) msg.innerHTML = '<span style="color:#dc2626;font-size:0.8rem">خطا: ' + escR(e.message) + '</span>';
});
};
window.adminApprovePersRating = function(id) {
fetch(SUPA_URL + '/rest/v1/personnel_ratings?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify({ status: 'approved' })
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error(t); });
adminLoadPersRatings();
}).catch(function(e){ alert('خطا: ' + e.message); });
};
window.adminRejectPersRating = function(id) {
fetch(SUPA_URL + '/rest/v1/personnel_ratings?id=eq.' + id, {
method: 'PATCH',
headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=minimal' },
body: JSON.stringify({ status: 'rejected' })
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error(t); });
adminLoadPersRatings();
}).catch(function(e){ alert('خطا: ' + e.message); });
};
window.adminDeletePersRating = function(id) {
if (!confirm('این امتیاز/نظر برای همیشه حذف شود؟')) return;
fetch(SUPA_URL + '/rest/v1/personnel_ratings?id=eq.' + id, {
method: 'DELETE',
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation', 'Content-Type': 'application/json' }
}).then(function(res){
if (!res.ok) return res.text().then(function(t){ throw new Error(t); });
return res.json();
}).then(function(deleted){
if (!deleted || deleted.length === 0) {
alert('رکورد حذف نشد.\nاحتمالاً Row Level Security (RLS) در Supabase اجازه DELETE نمی‌دهد.\nلطفاً در داشبورد Supabase یک policy برای DELETE روی جدول personnel_ratings اضافه کنید.');
return;
}
adminLoadPersRatings();
}).catch(function(e){ alert('خطا در حذف: ' + e.message); });
};
document.addEventListener('DOMContentLoaded', function(){
var adminPanel = document.getElementById('admin-panel');
if (!adminPanel) return;
var obs = new MutationObserver(function(){
if (adminPanel.style.display && adminPanel.style.display !== 'none') {
if (typeof window.adminLoadPersRatings === 'function') window.adminLoadPersRatings();
}
});
obs.observe(adminPanel, { attributes: true, attributeFilter: ['style'] });
setTimeout(function(){
if (adminPanel.style.display && adminPanel.style.display !== 'none') window.adminLoadPersRatings();
}, 900);
});
})();
;
(function(){
window.openManagement = function() {
hideAllPages();
if (typeof _navPush === 'function') _navPush('management-page');
var pg = document.getElementById('management-page');
if (pg) { pg.classList.add('show'); pg.style.display = 'flex'; pg.scrollTop = 0; }
if (typeof window._trackMenuVisit === 'function') window._trackMenuVisit('management');
loadManagementPage();
};
function loadManagementPage() {
var box = document.getElementById('mgmt-list-box');
if (!box) return;
if (typeof SUPA_URL === 'undefined') {
box.innerHTML = '<div class="mgmt-empty">اتصال به سرور برقرار نیست</div>';
return;
}
box.innerHTML = '<div class="mgmt-empty" style="color:#b8a080">در حال بارگذاری...</div>';
fetch(SUPA_URL + '/rest/v1/studio_managers?order=sort_order.asc,created_at.asc', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.json(); })
.then(function(rows){
if (!rows || rows.length === 0) {
box.innerHTML = '<div class="mgmt-empty">👑<br><br>مدیری ثبت نشده است</div>';
return;
}
var html = '';
rows.forEach(function(m){
html += '<div class="mgmt-card">';
html += '<div class="mgmt-avatar-wrap">';
if (m.photo_url) {
html += '<img class="mgmt-avatar" src="' + esc(m.photo_url) + '" alt="' + esc(m.full_name) + '" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'">';
html += '<div class="mgmt-avatar-default" style="display:none">👑</div>';
} else {
html += '<div class="mgmt-avatar-default">👑</div>';
}
html += '</div>';
html += '<div class="mgmt-name">' + esc(m.full_name) + '</div>';
if (m.job_title) html += '<div class="mgmt-title-badge">' + esc(m.job_title) + '</div>';
if (m.bio) html += '<div class="mgmt-bio">' + esc(m.bio) + '</div>';
html += '</div>';
});
box.innerHTML = html;
}).catch(function(){
box.innerHTML = '<div class="mgmt-empty">خطا در بارگذاری اطلاعات</div>';
});
}
function esc(s){ if(!s) return ''; return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
window.adminMgrPhotoPreview = function(input) {
if (!input.files || !input.files[0]) return;
var reader = new FileReader();
reader.onload = function(e){
var prev = document.getElementById('mgr-photo-preview');
var wrap = document.getElementById('mgr-photo-preview-wrap');
var b64el = document.getElementById('mgr-photo-b64');
if (prev) { prev.src = e.target.result; }
if (wrap) wrap.style.display = 'block';
if (b64el) b64el.textContent = e.target.result;
};
reader.readAsDataURL(input.files[0]);
};
function uploadMgrPhoto(dataUrl, filename) {
return new Promise(function(resolve, reject){
if (!dataUrl) { resolve(null); return; }
var base64 = dataUrl.split(',')[1];
var mime   = dataUrl.split(';')[0].split(':')[1];
var byteArr = Uint8Array.from(atob(base64), function(c){ return c.charCodeAt(0); });
var blob = new Blob([byteArr], { type: mime });
fetch(SUPA_URL + '/storage/v1/object/manager-photos/' + filename, {
method: 'POST',
headers: {
'apikey': SUPA_KEY,
'Authorization': 'Bearer ' + SUPA_KEY,
'Content-Type': mime,
'x-upsert': 'true'
},
body: blob
}).then(function(r){
if (!r.ok) return r.text().then(function(t){ throw new Error(t); });
var publicUrl = SUPA_URL + '/storage/v1/object/public/manager-photos/' + filename;
resolve(publicUrl);
}).catch(function(e){ reject(e); });
});
}
window.adminAddManager = function() {
var name  = (document.getElementById('mgr-name')  || {}).value  || '';
var title = (document.getElementById('mgr-title') || {}).value  || '';
var bio   = (document.getElementById('mgr-bio')   || {}).value  || '';
var b64el = document.getElementById('mgr-photo-b64');
var photoData = b64el ? b64el.textContent.trim() : '';
var msg   = document.getElementById('admin-mgr-add-msg');
if (!name.trim()) { if(msg) msg.innerHTML='<span style="color:#dc2626">نام الزامی است</span>'; return; }
if (msg) msg.innerHTML = '<span style="color:#b45309">در حال ذخیره...</span>';
function saveRecord(photoUrl) {
var record = { full_name: name.trim(), job_title: title.trim(), bio: bio.trim(), photo_url: photoUrl || null, sort_order: 0 };
fetch(SUPA_URL + '/rest/v1/studio_managers', {
method: 'POST',
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
body: JSON.stringify(record)
}).then(function(r){
if (!r.ok) return r.text().then(function(t){ throw new Error(t); });
return r.json();
}).then(function(){
if (msg) msg.innerHTML = '<span style="color:#16a34a">✅ مدیر با موفقیت اضافه شد</span>';
setTimeout(function(){ if(msg) msg.innerHTML=''; }, 2500);
['mgr-name','mgr-title','mgr-bio'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=''; });
var wrap = document.getElementById('mgr-photo-preview-wrap');
if (wrap) wrap.style.display='none';
if (b64el) b64el.textContent='';
var inp = document.getElementById('mgr-photo-input');
if (inp) inp.value='';
adminLoadManagers();
}).catch(function(e){
if (msg) msg.innerHTML='<span style="color:#dc2626">خطا: ' + e.message + '</span>';
});
}
if (photoData) {
var ext = photoData.indexOf('jpeg') !== -1 ? 'jpg' : 'png';
var filename = 'mgr_' + Date.now() + '.' + ext;
uploadMgrPhoto(photoData, filename).then(function(url){ saveRecord(url); }).catch(function(e){
console.error('خطای آپلود عکس مدیر:', e);
if (msg) msg.innerHTML = '<span style="color:#dc2626">خطای آپلود عکس: ' + (e && e.message ? e.message : e) + '</span>';
setTimeout(function(){ saveRecord(null); }, 3000);
});
} else {
saveRecord(null);
}
};
window.adminLoadManagers = function() {
var box = document.getElementById('admin-managers-list');
if (!box) return;
if (typeof SUPA_URL === 'undefined') return;
box.innerHTML = '<div style="text-align:center;padding:10px;color:#aaa;font-size:0.83rem">در حال بارگذاری...</div>';
fetch(SUPA_URL + '/rest/v1/studio_managers?order=sort_order.asc,created_at.asc', {
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
}).then(function(r){ return r.json(); })
.then(function(rows){
if (!rows || rows.length === 0) {
box.innerHTML = '<div style="text-align:center;padding:10px;color:#aaa;font-size:0.83rem">مدیری ثبت نشده</div>';
return;
}
var html = '';
rows.forEach(function(m){
html += '<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;border:1.5px solid rgba(180,83,9,0.18);border-radius:14px;margin-bottom:9px;background:rgba(255,251,235,0.7)">';
if (m.photo_url) {
html += '<img src="' + esc(m.photo_url) + '" style="width:52px;height:52px;border-radius:50%;object-fit:cover;border:2.5px solid #b45309;flex-shrink:0" onerror="this.src=\'\';this.style.display=\'none\'">';
} else {
html += '<div style="width:52px;height:52px;border-radius:50%;background:#fde68a;display:flex;align-items:center;justify-content:center;font-size:1.5rem;border:2.5px solid #b45309;flex-shrink:0">👑</div>';
}
html += '<div style="flex:1;min-width:0">';
html += '<div style="font-weight:800;font-size:0.9rem;color:#92400e">' + esc(m.full_name) + '</div>';
if (m.job_title) html += '<div style="font-size:0.75rem;color:#b45309;margin-top:1px">' + esc(m.job_title) + '</div>';
if (m.bio) html += '<div style="font-size:0.73rem;color:#9a7c50;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(m.bio.substring(0,60)) + (m.bio.length>60?'...':'') + '</div>';
html += '</div>';
html += '<button onclick="adminDeleteManager(\'' + m.id + '\')" style="padding:6px 10px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);color:#dc2626;border-radius:9px;font-size:0.75rem;font-weight:700;cursor:pointer;flex-shrink:0">🗑️ حذف</button>';
html += '<button onclick="adminEditManager(\'' + m.id + '\',\'' + encodeURIComponent(m.full_name||'') + '\',\'' + encodeURIComponent(m.job_title||'') + '\',\'' + encodeURIComponent(m.bio||'') + '\',\'' + encodeURIComponent(m.photo_url||'') + '\')" style="padding:6px 10px;background:rgba(14,165,233,0.1);border:1px solid rgba(14,165,233,0.3);color:#0369a1;border-radius:9px;font-size:0.75rem;font-weight:700;cursor:pointer;flex-shrink:0;margin-right:5px">✏️ ویرایش</button>';
html += '</div>';
});
box.innerHTML = html;
}).catch(function(){
box.innerHTML = '<div style="text-align:center;padding:10px;color:#dc2626;font-size:0.83rem">خطا در بارگذاری</div>';
});
};
window.adminEditManager = function(id, nameEnc, titleEnc, bioEnc, photoEnc) {
var name  = decodeURIComponent(nameEnc);
var title = decodeURIComponent(titleEnc);
var bio   = decodeURIComponent(bioEnc);
var photo = decodeURIComponent(photoEnc);
var existing = document.getElementById('mgr-edit-panel');
if (existing) existing.remove();
var panel = document.createElement('div');
panel.id = 'mgr-edit-panel';
panel.style.cssText = 'border:2px solid rgba(14,165,233,0.45);border-radius:14px;padding:14px;margin-bottom:14px;background:rgba(240,249,255,0.85)';
panel.innerHTML =
'<div style="font-weight:800;font-size:0.88rem;color:#0369a1;margin-bottom:10px">✏️ ویرایش مدیر</div>' +
'<div class="form-group"><label class="form-label">نام و نام‌خانوادگی <span class="req">*</span></label>' +
'<input type="text" class="form-control" id="mgr-edit-name" value="' + esc(name) + '"></div>' +
'<div class="form-group"><label class="form-label">سمت / عنوان شغلی</label>' +
'<input type="text" class="form-control" id="mgr-edit-title" value="' + esc(title) + '"></div>' +
'<div class="form-group"><label class="form-label">رزمه / توضیحات</label>' +
'<textarea class="form-control" id="mgr-edit-bio" style="min-height:80px">' + esc(bio) + '</textarea></div>' +
'<div class="form-group"><label class="form-label">تصویر جدید (اختیاری)</label>' +
'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
(photo ? '<img id="mgr-edit-current-photo" src="' + esc(photo) + '" style="width:56px;height:56px;border-radius:50%;object-fit:cover;border:2.5px solid #0369a1">' : '') +
'<button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById(\'mgr-edit-photo-input\').click()">📷 تغییر تصویر</button>' +
'</div>' +
'<input type="file" id="mgr-edit-photo-input" accept="image/*" style="display:none" onchange="adminMgrEditPhotoPreview(this)">' +
'<div id="mgr-edit-photo-preview-wrap" style="display:none;margin-top:8px">' +
'<img id="mgr-edit-photo-preview" style="width:56px;height:56px;border-radius:50%;object-fit:cover;border:2.5px solid #0369a1">' +
'</div>' +
'<div id="mgr-edit-photo-b64" style="display:none"></div>' +
'<div id="mgr-edit-current-url" style="display:none">' + esc(photo) + '</div>' +
'</div>' +
'<div style="display:flex;gap:8px">' +
'<button class="btn btn-primary" style="flex:1" onclick="adminUpdateManager(\'' + id + '\')">💾 ذخیره تغییرات</button>' +
'<button class="btn btn-secondary" style="flex:0 0 auto" onclick="document.getElementById(\'mgr-edit-panel\').remove()">❌ انصراف</button>' +
'</div>' +
'<div id="admin-mgr-edit-msg" class="mt-1"></div>';
var addBox = document.querySelector('#admin-managers-list').parentElement;
addBox.insertBefore(panel, document.getElementById('admin-managers-list'));
panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
window.adminMgrEditPhotoPreview = function(input) {
if (!input.files || !input.files[0]) return;
var reader = new FileReader();
reader.onload = function(e){
var prev = document.getElementById('mgr-edit-photo-preview');
var wrap = document.getElementById('mgr-edit-photo-preview-wrap');
var b64  = document.getElementById('mgr-edit-photo-b64');
if (prev) prev.src = e.target.result;
if (wrap) wrap.style.display = 'block';
if (b64)  b64.textContent = e.target.result;
};
reader.readAsDataURL(input.files[0]);
};
window.adminUpdateManager = function(id) {
var name  = (document.getElementById('mgr-edit-name')  || {}).value || '';
var title = (document.getElementById('mgr-edit-title') || {}).value || '';
var bio   = (document.getElementById('mgr-edit-bio')   || {}).value || '';
var b64el = document.getElementById('mgr-edit-photo-b64');
var curUrlEl = document.getElementById('mgr-edit-current-url');
var photoData = b64el ? b64el.textContent.trim() : '';
var currentUrl = curUrlEl ? curUrlEl.textContent.trim() : '';
var msg = document.getElementById('admin-mgr-edit-msg');
if (!name.trim()) { if(msg) msg.innerHTML='<span style="color:#dc2626">نام الزامی است</span>'; return; }
if (msg) msg.innerHTML = '<span style="color:#0369a1">در حال ذخیره...</span>';
function patchRecord(photoUrl) {
var record = { full_name: name.trim(), job_title: title.trim(), bio: bio.trim() };
if (photoUrl !== undefined) record.photo_url = photoUrl || null;
fetch(SUPA_URL + '/rest/v1/studio_managers?id=eq.' + id, {
method: 'DELETE',
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation', 'Content-Type': 'application/json' }
}).then(function(r){
if (!r.ok) return r.text().then(function(t){ throw new Error('حذف ناموفق: ' + t); });
return r.json();
}).then(function(deleted){
if (!deleted || deleted.length === 0) throw new Error('ردیف پیدا نشد یا RLS اجازه نداد');
var old = deleted[0];
var newRecord = {
full_name:  record.full_name,
job_title:  record.job_title,
bio:        record.bio,
photo_url:  ('photo_url' in record) ? record.photo_url : (old.photo_url || null),
sort_order: old.sort_order || 0
};
return fetch(SUPA_URL + '/rest/v1/studio_managers', {
method: 'POST',
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
body: JSON.stringify(newRecord)
});
}).then(function(r){
if (!r.ok) return r.text().then(function(t){ throw new Error('درج ناموفق: ' + t); });
return r.json();
}).then(function(){
if (msg) msg.innerHTML = '<span style="color:#16a34a">✅ ذخیره شد</span>';
setTimeout(function(){
var panel = document.getElementById('mgr-edit-panel');
if (panel) panel.remove();
adminLoadManagers();
}, 1000);
}).catch(function(e){
if (msg) msg.innerHTML = '<span style="color:#dc2626">خطا: ' + e.message + '</span>';
});
}
if (photoData) {
var ext = photoData.indexOf('jpeg') !== -1 ? 'jpg' : 'png';
var filename = 'mgr_' + Date.now() + '.' + ext;
uploadMgrPhoto(photoData, filename).then(function(url){ patchRecord(url); }).catch(function(){
patchRecord(currentUrl || undefined);
});
} else {
patchRecord(undefined);
}
};
window.adminDeleteManager = function(id) {
if (!confirm('این مدیر حذف شود؟')) return;
fetch(SUPA_URL + '/rest/v1/studio_managers?id=eq.' + id, {
method: 'DELETE',
headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation', 'Content-Type': 'application/json' }
}).then(function(r){
if (!r.ok) return r.text().then(function(t){ throw new Error(t); });
return r.json();
}).then(function(deleted){
if (!deleted || deleted.length === 0) {
alert('حذف نشد. RLS را در Supabase بررسی کنید.');
return;
}
adminLoadManagers();
}).catch(function(e){ alert('خطا: ' + e.message); });
};
document.addEventListener('DOMContentLoaded', function(){
var adminPanel = document.getElementById('admin-panel');
if (!adminPanel) return;
var obs = new MutationObserver(function(){
if (adminPanel.style.display && adminPanel.style.display !== 'none') {
if (typeof window.adminLoadManagers === 'function') adminLoadManagers();
}
});
obs.observe(adminPanel, { attributes: true, attributeFilter: ['style'] });
setTimeout(function(){
if (adminPanel.style.display && adminPanel.style.display !== 'none') adminLoadManagers();
}, 800);
});
})();
;
window._imgCropper = (function() {
var state = null;
var dragging = false, lastX = 0, lastY = 0;
var overlay = null, stageEl = null, imgEl = null, zoomEl = null, confirmBtn = null, titleEl = null;
function $(id) { return document.getElementById(id); }
function clampOffsets() {
var dispW = state.naturalW * state.scale;
var dispH = state.naturalH * state.scale;
var minX = state.stageW - dispW;
var minY = state.stageH - dispH;
if (state.offX > 0) state.offX = 0;
if (state.offY > 0) state.offY = 0;
if (state.offX < minX) state.offX = minX;
if (state.offY < minY) state.offY = minY;
if (dispW < state.stageW) state.offX = (state.stageW - dispW) / 2;
if (dispH < state.stageH) state.offY = (state.stageH - dispH) / 2;
}
function render() {
imgEl.style.width = (state.naturalW * state.scale) + 'px';
imgEl.style.height = (state.naturalH * state.scale) + 'px';
imgEl.style.transform = 'translate(' + state.offX + 'px,' + state.offY + 'px)';
}
function setScaleFromZoomPercent(pct) {
var oldScale = state.scale;
var newScale = state.baseScale * (pct / 100);
var cx = state.stageW / 2, cy = state.stageH / 2;
var imgX = (cx - state.offX) / oldScale;
var imgY = (cy - state.offY) / oldScale;
state.scale = newScale;
state.offX = cx - imgX * newScale;
state.offY = cy - imgY * newScale;
clampOffsets();
render();
}
function pointerDown(e) {
dragging = true;
var p = (e.touches ? e.touches[0] : e);
lastX = p.clientX; lastY = p.clientY;
stageEl.style.cursor = 'grabbing';
}
function pointerMove(e) {
if (!dragging || !state) return;
var p = (e.touches ? e.touches[0] : e);
var dx = p.clientX - lastX, dy = p.clientY - lastY;
lastX = p.clientX; lastY = p.clientY;
state.offX += dx; state.offY += dy;
clampOffsets();
render();
if (e.cancelable) e.preventDefault();
}
function pointerUp() { dragging = false; if (stageEl) stageEl.style.cursor = 'grab'; }
function init() {
if (overlay) return;
overlay = $('image-cropper-overlay');
stageEl = $('image-cropper-stage');
imgEl = $('image-cropper-img');
zoomEl = $('image-cropper-zoom');
confirmBtn = $('image-cropper-confirm-btn');
titleEl = $('image-cropper-title-text');
stageEl.addEventListener('mousedown', pointerDown);
window.addEventListener('mousemove', pointerMove);
window.addEventListener('mouseup', pointerUp);
stageEl.addEventListener('touchstart', pointerDown, { passive: true });
stageEl.addEventListener('touchmove', pointerMove, { passive: false });
stageEl.addEventListener('touchend', pointerUp);
zoomEl.addEventListener('input', function() { setScaleFromZoomPercent(parseFloat(zoomEl.value)); });
stageEl.addEventListener('wheel', function(e) {
e.preventDefault();
var next = parseFloat(zoomEl.value) - (e.deltaY > 0 ? 5 : -5);
next = Math.max(100, Math.min(400, next));
zoomEl.value = next;
setScaleFromZoomPercent(next);
}, { passive: false });
}
function open(baseFile, options) {
return new Promise(function(resolve, reject) {
init();
options = options || {};
var outW = options.outputWidth || options.outputSize || 600;
var outH = options.outputHeight || options.outputSize || 600;
var ratioW = options.ratioW || outW;
var ratioH = options.ratioH || outH;
titleEl.textContent = options.title || '✂️ برش و تنظیم عکس';
stageEl.style.setProperty('--cropper-ratio', ratioW + ' / ' + ratioH);
var reader = new FileReader();
reader.onload = function(e) {
var img = new Image();
img.onload = function() {
var stageW = stageEl.clientWidth || 360;
var stageH = stageW * (ratioH / ratioW);
state = {
naturalW: img.naturalWidth,
naturalH: img.naturalHeight,
stageW: stageW,
stageH: stageH,
outputW: outW,
outputH: outH,
fileName: options.fileName || 'photo.jpg',
mimeType: options.mimeType || 'image/jpeg',
quality: typeof options.quality === 'number' ? options.quality : 0.85,
onConfirm: resolve,
onCancel: reject
};
state.baseScale = Math.max(state.stageW / state.naturalW, state.stageH / state.naturalH);
state.scale = state.baseScale;
state.offX = (state.stageW - state.naturalW * state.scale) / 2;
state.offY = (state.stageH - state.naturalH * state.scale) / 2;
imgEl.src = e.target.result;
zoomEl.value = 100;
render();
overlay.classList.add('show');
};
img.onerror = function() { reject(new Error('فایل عکس نامعتبر است')); };
img.src = e.target.result;
};
reader.onerror = function() { reject(new Error('خطا در خواندن فایل')); };
reader.readAsDataURL(baseFile);
});
}
function close() {
if (overlay) overlay.classList.remove('show');
state = null;
}
function confirm() {
if (!state) return;
confirmBtn.disabled = true;
var out = document.createElement('canvas');
out.width = state.outputW;
out.height = state.outputH;
var ctx = out.getContext('2d');
var sx = -state.offX / state.scale;
var sy = -state.offY / state.scale;
var sW = state.stageW / state.scale;
var sH = state.stageH / state.scale;
ctx.drawImage(imgEl, sx, sy, sW, sH, 0, 0, state.outputW, state.outputH);
out.toBlob(function(blob) {
confirmBtn.disabled = false;
var resultFile = new File([blob], state.fileName, { type: state.mimeType });
var resolveFn = state.onConfirm;
close();
resolveFn(resultFile);
}, state.mimeType, state.quality);
}
function cancel() {
if (!state) { close(); return; }
var rejectFn = state.onCancel;
close();
rejectFn(new Error('cancelled'));
}
return { open: open, confirm: confirm, cancel: cancel };
})();
;
var _lceHoldTimer = null;
var _lceCurrentPhone = null;
var _lceCurrentCount = 0;
function loyalEditHoldStart(e) {
if (e && e.cancelable) e.preventDefault();
var btn = document.getElementById('loyal-edit-count-btn');
if (btn) { btn.style.background = 'rgba(245,158,11,0.35)'; btn.style.transform = 'scale(0.9)'; }
_lceHoldTimer = setTimeout(function() {
if (btn) { btn.style.background = ''; btn.style.transform = ''; }
lceOpen();
}, 2000);
}
function loyalEditHoldEnd() {
if (_lceHoldTimer) { clearTimeout(_lceHoldTimer); _lceHoldTimer = null; }
var btn = document.getElementById('loyal-edit-count-btn');
if (btn) { btn.style.background = ''; btn.style.transform = ''; }
}
function lceOpen() {
var overlay = document.getElementById('loyal-count-edit-overlay');
overlay.style.display = 'flex';
document.getElementById('lce-step-pass').style.display = 'block';
document.getElementById('lce-step-search').style.display = 'none';
document.getElementById('lce-step-edit').style.display = 'none';
var pi = document.getElementById('lce-pass-input');
if (pi) { pi.value = ''; setTimeout(function(){ pi.focus(); }, 100); }
var pe = document.getElementById('lce-pass-err');
if (pe) pe.style.display = 'none';
}
function lceClose() {
document.getElementById('loyal-count-edit-overlay').style.display = 'none';
_lceCurrentPhone = null;
_lceCurrentCount = 0;
}
function lceConfirmPass() {
var entered = (document.getElementById('lce-pass-input').value || '').trim();
var correct = (window.siteSettings && window.siteSettings.countEditPass) || '';
if (!correct || entered === correct) {
lceGoSearch();
} else {
var pe = document.getElementById('lce-pass-err');
if (pe) pe.style.display = 'block';
var pi = document.getElementById('lce-pass-input');
if (pi) { pi.value = ''; pi.focus(); }
}
}
function lceGoSearch() {
document.getElementById('lce-step-pass').style.display = 'none';
document.getElementById('lce-step-search').style.display = 'block';
var pi = document.getElementById('lce-phone-input');
if (pi) { pi.value = ''; setTimeout(function(){ pi.focus(); }, 100); }
var pe = document.getElementById('lce-phone-err');
if (pe) pe.style.display = 'none';
}
function lceSearchPhone() {
var ph = (document.getElementById('lce-phone-input').value || '').trim().replace(/[^0-9]/g, '');
var pe = document.getElementById('lce-phone-err');
if (ph.length < 10) {
if (pe) { pe.textContent = 'شماره تلفن معتبر نیست'; pe.style.display = 'block'; }
return;
}
if (pe) pe.style.display = 'none';
_lceGetCount(ph).then(function(count) {
_lceCurrentPhone = ph;
_lceCurrentCount = count;
document.getElementById('lce-step-search').style.display = 'none';
document.getElementById('lce-step-edit').style.display = 'block';
var pd = document.getElementById('lce-phone-display');
if (pd) pd.textContent = ph;
lceUpdateDisplay();
var sm = document.getElementById('lce-save-msg');
if (sm) sm.style.display = 'none';
}).catch(function() {
if (pe) { pe.textContent = 'خطا در دریافت اطلاعات'; pe.style.display = 'block'; }
});
}
function lceUpdateDisplay() {
var cd = document.getElementById('lce-count-display');
if (cd) cd.textContent = toFarsiNum(_lceCurrentCount);
var dp = document.getElementById('lce-discount-preview');
if (dp) {
if (_lceCurrentCount > 0) {
var disc = getLoyalDiscount(_lceCurrentCount);
var pos = ((_lceCurrentCount - 1) % 8) + 1;
if (disc > 0) {
dp.innerHTML = '🎁 تخفیف این رزرو: <b style="color:#16a34a">' + toFarsiNum(disc) + '٪</b>';
} else {
dp.textContent = 'رزرو ' + toFarsiNum(pos) + ' از ۸ — بدون تخفیف';
}
} else {
dp.textContent = 'هنوز رزروی ندارد';
}
}
}
function lceIncrement() {
_lceCurrentCount = Math.max(0, _lceCurrentCount + 1);
lceUpdateDisplay();
}
function lceDecrement() {
_lceCurrentCount = Math.max(0, _lceCurrentCount - 1);
lceUpdateDisplay();
}
function lceSave() {
if (!_lceCurrentPhone) return;
var btn = document.getElementById('lce-save-btn');
if (btn) btn.disabled = true;
var sm = document.getElementById('lce-save-msg');
_lceSetCount(_lceCurrentPhone, _lceCurrentCount).then(function() {
if (sm) { sm.style.display = 'block'; sm.style.color = '#16a34a'; sm.textContent = '✅ ذخیره شد — تعداد: ' + toFarsiNum(_lceCurrentCount) + ' بار'; }
if (btn) btn.disabled = false;
setTimeout(function() {
if (typeof openLoyalCustomers === 'function') openLoyalCustomers();
}, 900);
}).catch(function() {
if (sm) { sm.style.display = 'block'; sm.style.color = '#dc2626'; sm.textContent = '❌ خطا در ذخیره'; }
if (btn) btn.disabled = false;
});
}
function _lceSupa(path, opts) {
var url = (typeof SUPA_URL !== 'undefined' ? SUPA_URL : '') + '/rest/v1/' + path;
var key = (typeof SUPA_KEY !== 'undefined' ? SUPA_KEY : '');
return fetch(url, Object.assign({ headers: { 'apikey': key, 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' } }, opts || {}));
}
function _lceGetCount(phone) {
return _lceSupa('customer_orders?select=order_count&phone=eq.' + encodeURIComponent(phone) + '&limit=1', { method: 'GET' })
.then(function(r){ return r.json(); })
.then(function(rows){ return (rows && rows[0] && rows[0].order_count) || 0; });
}
function _lceSetCount(phone, count) {
return _lceSupa('customer_orders?select=phone&phone=eq.' + encodeURIComponent(phone) + '&limit=1', { method: 'GET' })
.then(function(r){ return r.json(); })
.then(function(rows) {
if (rows && rows.length > 0) {
return _lceSupa('customer_orders?phone=eq.' + encodeURIComponent(phone), { method: 'PATCH', body: JSON.stringify({ order_count: count }) });
} else {
return _lceSupa('customer_orders', { method: 'POST', body: JSON.stringify({ phone: phone, order_count: count, created_at: new Date().toISOString() }) });
}
});
}
/* ===== افکت پخش ذرات هنگام کلیک روی دکمه «رزرو نوبت» (Cool Mode - Liquid Glass) ===== */
(function () {
  var COOL_MODE_TARGET_ID = 'reserve-btn';
  var COOL_MODE_SIZES = [10, 14, 18, 24, 30];
  var COOL_MODE_COUNT = 20;
  var COOL_MODE_DURATION = 1000; // کل افکت دقیقاً در ۱ ثانیه تمام می‌شود
  var COOL_MODE_CONTAINER_ID = '_coolMode_effect';

  function getCoolModeContainer() {
    var el = document.getElementById(COOL_MODE_CONTAINER_ID);
    if (el) return el;
    el = document.createElement('div');
    el.id = COOL_MODE_CONTAINER_ID;
    el.setAttribute('style',
      'overflow:hidden;position:fixed;height:100%;top:0;left:0;right:0;bottom:0;pointer-events:none;z-index:2147483647'
    );
    document.body.appendChild(el);
    return el;
  }

  function spawnCoolParticle(x, y) {
    var container = getCoolModeContainer();
    var size = COOL_MODE_SIZES[Math.floor(Math.random() * COOL_MODE_SIZES.length)];
    var hue = Math.floor(Math.random() * 360);

    // مسیر پخش‌شدن: به‌صورت شعاعی به هر جهت، با کمی افت به سمت پایین (شبیه‌سازی جاذبه سبک)
    var angle = Math.random() * Math.PI * 2;
    var distance = 70 + Math.random() * 90;
    var dx = Math.cos(angle) * distance;
    var dy = Math.sin(angle) * distance + 30; // کمی کشش به سمت پایین
    var rotateEnd = (Math.random() * 240 - 120);

    var top = y - size / 2;
    var left = x - size / 2;

    var particle = document.createElement('div');
    particle.style.cssText =
      'position:absolute;top:' + top + 'px;left:' + left + 'px;' +
      'width:' + size + 'px;height:' + size + 'px;border-radius:50%;' +
      'background:linear-gradient(160deg,hsla(' + hue + ',85%,75%,0.55),hsla(' + hue + ',75%,50%,0.25));' +
      'backdrop-filter:blur(4px) saturate(180%);-webkit-backdrop-filter:blur(4px) saturate(180%);' +
      'border:1px solid hsla(' + hue + ',90%,90%,0.65);' +
      'box-shadow:inset 0 1px 1px rgba(255,255,255,0.9),inset 0 -3px 5px hsla(' + hue + ',70%,35%,0.3),0 3px 8px hsla(' + hue + ',70%,50%,0.28);' +
      'will-change:transform,opacity';
    container.appendChild(particle);

    var anim = particle.animate([
      { transform: 'translate(0px,0px) rotate(0deg) scale(1)', opacity: 1 },
      { transform: 'translate(' + (dx * 0.6) + 'px,' + (dy * 0.5 - 25) + 'px) rotate(' + (rotateEnd * 0.6) + 'deg) scale(1.05)', opacity: 1, offset: 0.4 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + rotateEnd + 'deg) scale(0.4)', opacity: 0 }
    ], {
      duration: COOL_MODE_DURATION,
      easing: 'cubic-bezier(0.22,0.61,0.36,1)',
      fill: 'forwards'
    });
    anim.onfinish = function () { particle.remove(); };
  }

  function coolModeBurst(x, y) {
    for (var i = 0; i < COOL_MODE_COUNT; i++) {
      spawnCoolParticle(x, y);
    }
  }

  // این listener صرفاً یک افکت بصری اضافه می‌کند و به onclick اصلی دکمه
  // (startReservation) دست نمی‌زند، هیچ preventDefault/stopPropagation ندارد
  // و روی document نصب شده تا حتی اگر دکمه بعداً دوباره ساخته شود همچنان کار کند.
  document.addEventListener('click', function (e) {
    var target = e.target;
    if (!target) return;
    var btn = (target.closest ? target.closest('#' + COOL_MODE_TARGET_ID) : null);
    if (!btn) return;
    var rect = btn.getBoundingClientRect();
    coolModeBurst(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }, false);
})();

/* ===== ابزارهای تاریخ (تبدیل شمسی به میلادی / فاصله دو تاریخ / سن دقیق) =====
   با استفاده از توابع موجود toJalali / jalaliToGregorian / isJalaliLeap /
   jalaliDaysInMonth / getTodayJalali / getDayOfWeek / _nextBirthdayInfo */
(function () {
  var PERSIAN_WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
  var GREGORIAN_MONTHS_FA = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];

  function dtValidJalali(y, m, d) {
    if (!y || !m || !d) return false;
    if (y < 1200 || y > 1600) return false;
    if (m < 1 || m > 12) return false;
    if (d < 1 || d > jalaliDaysInMonth(y, m)) return false;
    return true;
  }

  function dtDateObjFromJalali(y, m, d) {
    var g = jalaliToGregorian(y, m, d);
    return new Date(g[0], g[1] - 1, g[2]);
  }

  /* اختلاف تقویمی سال/ماه/روز بین دو تاریخ شمسی (date2 >= date1) با احتساب دقیق کبیسه */
  function jalaliDiffYMD(y1, m1, d1, y2, m2, d2) {
    var years = y2 - y1, months = m2 - m1, days = d2 - d1;
    if (days < 0) {
      months--;
      var pm = m2 - 1, py = y2;
      if (pm < 1) { pm = 12; py = y2 - 1; }
      days += jalaliDaysInMonth(py, pm);
    }
    if (months < 0) { years--; months += 12; }
    return { years: years, months: months, days: days };
  }
  window.dtValidJalali = dtValidJalali;
  window.dtDateObjFromJalali = dtDateObjFromJalali;
  window.jalaliDiffYMD = jalaliDiffYMD;

  window.dtFillToday = function (yId, mId, dId) {
    var t = getTodayJalali();
    var ey = document.getElementById(yId), em = document.getElementById(mId), ed = document.getElementById(dId);
    if (ey) ey.value = t[0];
    if (em) em.value = t[1];
    if (ed) ed.value = t[2];
  };

  window.dtRunConvert = function () {
    var y = parseInt(document.getElementById('dt-conv-y').value, 10);
    var m = parseInt(document.getElementById('dt-conv-m').value, 10);
    var d = parseInt(document.getElementById('dt-conv-d').value, 10);
    var box = document.getElementById('dt-conv-result');
    if (!dtValidJalali(y, m, d)) {
      box.innerHTML = '<div class="alert alert-error">⚠️ تاریخ واردشده معتبر نیست</div>';
      return;
    }
    var g = jalaliToGregorian(y, m, d);
    var gy = g[0], gm = g[1], gd = g[2];
    var wd = getDayOfWeek(y, m, d);
    var thatDate = new Date(gy, gm - 1, gd);
    var now = new Date();
    var todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var totalDays = Math.round((todayDate - thatDate) / 86400000);
    var elapsedTxt = totalDays === 0 ? 'امروز همین تاریخ است' :
      (totalDays > 0 ? (totalDays + ' روز از این تاریخ تا امروز گذشته است') : ((-totalDays) + ' روز تا رسیدن این تاریخ باقی مانده است'));
    box.innerHTML =
      '<div class="success-info">' +
      '<p><strong>📅 معادل میلادی:</strong> ' + gd + ' ' + GREGORIAN_MONTHS_FA[gm - 1] + ' ' + gy + '</p>' +
      '<p><strong>📆 روز هفته:</strong> ' + PERSIAN_WEEKDAYS[wd] + '</p>' +
      '<p><strong>⏳ فاصله تا امروز:</strong> ' + elapsedTxt + '</p>' +
      '</div>';
  };

  window.dtRunDiff = function () {
    var y1 = parseInt(document.getElementById('dt-diff-y1').value, 10);
    var m1 = parseInt(document.getElementById('dt-diff-m1').value, 10);
    var d1 = parseInt(document.getElementById('dt-diff-d1').value, 10);
    var y2 = parseInt(document.getElementById('dt-diff-y2').value, 10);
    var m2 = parseInt(document.getElementById('dt-diff-m2').value, 10);
    var d2 = parseInt(document.getElementById('dt-diff-d2').value, 10);
    var box = document.getElementById('dt-diff-result');
    if (!dtValidJalali(y1, m1, d1) || !dtValidJalali(y2, m2, d2)) {
      box.innerHTML = '<div class="alert alert-error">⚠️ یکی از دو تاریخ معتبر نیست</div>';
      return;
    }
    var date1 = dtDateObjFromJalali(y1, m1, d1);
    var date2 = dtDateObjFromJalali(y2, m2, d2);
    var swapped = false;
    if (date1 > date2) {
      var t;
      t = y1; y1 = y2; y2 = t;
      t = m1; m1 = m2; m2 = t;
      t = d1; d1 = d2; d2 = t;
      t = date1; date1 = date2; date2 = t;
      swapped = true;
    }
    var totalDays = Math.round((date2 - date1) / 86400000);
    var weeks = Math.floor(totalDays / 7), wRem = totalDays % 7;
    var ymd = jalaliDiffYMD(y1, m1, d1, y2, m2, d2);
    box.innerHTML =
      '<div class="success-info">' +
      '<p><strong>📆 مجموع روزها:</strong> ' + totalDays + ' روز</p>' +
      '<p><strong>🗓 هفته و روز:</strong> ' + weeks + ' هفته و ' + wRem + ' روز</p>' +
      '<p><strong>📅 سال، ماه و روز:</strong> ' + ymd.years + ' سال و ' + ymd.months + ' ماه و ' + ymd.days + ' روز</p>' +
      '</div>' +
      (swapped ? '<div class="dt-result-note">ترتیب دو تاریخ برعکس بود و به‌صورت خودکار اصلاح شد.</div>' : '') +
      '<div class="dt-result-note">سال‌های کبیسه در این محاسبه لحاظ شده‌اند.</div>';
  };

  window.dtRunAge = function () {
    var y = parseInt(document.getElementById('dt-age-y').value, 10);
    var m = parseInt(document.getElementById('dt-age-m').value, 10);
    var d = parseInt(document.getElementById('dt-age-d').value, 10);
    var box = document.getElementById('dt-age-result');
    if (!dtValidJalali(y, m, d)) {
      box.innerHTML = '<div class="alert alert-error">⚠️ تاریخ تولد معتبر نیست</div>';
      return;
    }
    var birthDate = dtDateObjFromJalali(y, m, d);
    var now = new Date();
    var todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (birthDate > todayDate) {
      box.innerHTML = '<div class="alert alert-error">⚠️ تاریخ تولد نمی‌تواند در آینده باشد</div>';
      return;
    }
    var totalDays = Math.round((todayDate - birthDate) / 86400000);
    var weeks = Math.floor(totalDays / 7), wRem = totalDays % 7;
    var today = getTodayJalali();
    var ymd = jalaliDiffYMD(y, m, d, today[0], today[1], today[2]);
    var nb = (typeof _nextBirthdayInfo === 'function') ? _nextBirthdayInfo(m, d, today) : null;
    var nbTxt = '';
    if (nb) {
      nbTxt = nb.daysUntil === 0 ? '<p><strong>🎉 سالگرد بعدی:</strong> امروز است!</p>' :
        ('<p><strong>🎉 تا سالگرد بعدی:</strong> ' + nb.daysUntil + ' روز مانده</p>');
      if (typeof window.dtFullDateStr === 'function') {
        nbTxt += window.dtFullDateStr(nb.jalaliYear, m, Math.min(d, jalaliDaysInMonth(nb.jalaliYear, m)));
      }
    }
    box.innerHTML =
      '<div class="success-info">' +
      '<p><strong>📅 سن دقیق:</strong> ' + ymd.years + ' سال و ' + ymd.months + ' ماه و ' + ymd.days + ' روز</p>' +
      '<p><strong>🗓 به هفته:</strong> ' + weeks + ' هفته و ' + wRem + ' روز</p>' +
      '<p><strong>☀️ مجموع روزهای زندگی:</strong> ' + totalDays + ' روز</p>' +
      nbTxt +
      '</div>';
  };

  /* عدد شمع تولد: طبق تعریف رسمی، عدد شمع = تعداد سال‌های کاملی که از
     تاریخ تولد تا سالروز تولد گذشته و به پایان رسیده‌اند (یعنی همان سن
     به سال کامل). به‌همراه مجموع شمع‌های فوت‌شده در طول عمر (۱+۲+...+N) */
  window.dtRunCandle = function () {
    var y = parseInt(document.getElementById('dt-candle-y').value, 10);
    var m = parseInt(document.getElementById('dt-candle-m').value, 10);
    var d = parseInt(document.getElementById('dt-candle-d').value, 10);
    var box = document.getElementById('dt-candle-result');
    if (!dtValidJalali(y, m, d)) {
      box.innerHTML = '<div class="alert alert-error">⚠️ تاریخ تولد معتبر نیست</div>';
      return;
    }
    var birthDate = dtDateObjFromJalali(y, m, d);
    var now = new Date();
    var todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (birthDate > todayDate) {
      box.innerHTML = '<div class="alert alert-error">⚠️ تاریخ تولد نمی‌تواند در آینده باشد</div>';
      return;
    }
    var today = getTodayJalali();
    var ymd = jalaliDiffYMD(y, m, d, today[0], today[1], today[2]);
    var candleNum = ymd.years;
    var nb = (typeof _nextBirthdayInfo === 'function') ? _nextBirthdayInfo(m, d, today) : null;
    var nbTxt = '';
    if (nb) {
      nbTxt = nb.daysUntil === 0 ?
        '<p><strong>🎉 امروز باید شمع بعدی را روشن کنید!</strong></p>' :
        ('<p><strong>🕯️ تا شمع بعدی:</strong> ' + nb.daysUntil + ' روز مانده</p>');
      nbTxt += '<p style="text-align:center;margin:6px 0"><span style="font-size:2.4rem;font-weight:900;color:#c8960c;text-shadow:0 1px 0 #fff8e1,0 2px 6px rgba(200,150,12,0.35)">' + (candleNum + 1) + '</span></p>';
      if (typeof window.dtFullDateStr === 'function') {
        nbTxt += window.dtFullDateStr(nb.jalaliYear, m, Math.min(d, jalaliDaysInMonth(nb.jalaliYear, m)));
      }
    }
    box.innerHTML =
      '<div class="success-info">' +
      '<p><strong>🕯️ عدد شمع تولد فعلی:</strong> ' + candleNum + '</p>' +
      '<p><strong>🎂 یعنی:</strong> ' + candleNum + ' سال کامل از تولدتان گذشته است</p>' +
      nbTxt +
      '</div>' +
      '<div class="dt-result-note">عدد شمع تولد یعنی تعداد سال‌های کامل‌شده از بدو تولد تا امروز — همان عددی که باید روی کیک تولد قرار بگیرد.</div>';
  };
})();

/* ===== سالگرد ازدواج/آشنایی، اختلاف سن دو نفر، ماشین‌حساب تاریخ زایمان =====
   با استفاده از همان توابع پایه‌ی تاریخ شمسی (dtValidJalali, dtDateObjFromJalali,
   jalaliDiffYMD, getTodayJalali, toJalali, PERSIAN_MONTHS, _nextBirthdayInfo) */
(function () {
  function toOrdinalFa(n) { return n + 'مین'; }

  /* ---------- چندمین سالگرد ازدواج / آشنایی ---------- */
  window._dtAnnivType = 'ازدواج';
  window.dtSetAnnivType = function (type) {
    window._dtAnnivType = type;
    var mBtn = document.getElementById('dt-anniv-type-marriage');
    var aBtn = document.getElementById('dt-anniv-type-meeting');
    if (mBtn) mBtn.classList.toggle('active', type === 'ازدواج');
    if (aBtn) aBtn.classList.toggle('active', type === 'آشنایی');
  };

  window.dtRunAnniversary = function () {
    var y = parseInt(document.getElementById('dt-anniv-y').value, 10);
    var m = parseInt(document.getElementById('dt-anniv-m').value, 10);
    var d = parseInt(document.getElementById('dt-anniv-d').value, 10);
    var box = document.getElementById('dt-anniv-result');
    if (!dtValidJalali(y, m, d)) {
      box.innerHTML = '<div class="alert alert-error">⚠️ تاریخ واردشده معتبر نیست</div>';
      return;
    }
    var eventDate = dtDateObjFromJalali(y, m, d);
    var now = new Date();
    var todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (eventDate > todayDate) {
      box.innerHTML = '<div class="alert alert-error">⚠️ این تاریخ در آینده است</div>';
      return;
    }
    var today = getTodayJalali();
    var ymd = jalaliDiffYMD(y, m, d, today[0], today[1], today[2]);
    var currentNum = ymd.years;
    var nextNum = currentNum + 1;
    var occasion = window._dtAnnivType || 'ازدواج';
    var nb = (typeof _nextBirthdayInfo === 'function') ? _nextBirthdayInfo(m, d, today) : null;
    var daysToNext = nb ? nb.daysUntil : null;
    var mainMsg = (daysToNext === 0) ?
      ('🎉 امروز ' + toOrdinalFa(nextNum) + ' سالگرد ' + occasion + 'تان است!') :
      ('در ' + daysToNext + ' روز به ' + toOrdinalFa(nextNum) + ' سالگرد ' + occasion + 'تان نزدیک می‌شوید');
    var fullDateHtml = (nb && typeof window.dtFullDateStr === 'function') ?
      window.dtFullDateStr(nb.jalaliYear, m, Math.min(d, jalaliDaysInMonth(nb.jalaliYear, m))) : '';
    box.innerHTML =
      '<div class="success-info">' +
      '<p><strong>💍 در حال حاضر:</strong> ' + currentNum + ' سال از تاریخ ' + occasion + ' شما گذشته است</p>' +
      '<p><strong>📆 ' + mainMsg + '</strong></p>' +
      fullDateHtml +
      '</div>';
  };

  /* ---------- اختلاف سن دو نفر ---------- */
  window.dtRunAgeCompare = function () {
    var y1 = parseInt(document.getElementById('dt-cmp-y1').value, 10);
    var m1 = parseInt(document.getElementById('dt-cmp-m1').value, 10);
    var d1 = parseInt(document.getElementById('dt-cmp-d1').value, 10);
    var y2 = parseInt(document.getElementById('dt-cmp-y2').value, 10);
    var m2 = parseInt(document.getElementById('dt-cmp-m2').value, 10);
    var d2 = parseInt(document.getElementById('dt-cmp-d2').value, 10);
    var box = document.getElementById('dt-cmp-result');
    if (!dtValidJalali(y1, m1, d1) || !dtValidJalali(y2, m2, d2)) {
      box.innerHTML = '<div class="alert alert-error">⚠️ یکی از دو تاریخ تولد معتبر نیست</div>';
      return;
    }
    var date1 = dtDateObjFromJalali(y1, m1, d1);
    var date2 = dtDateObjFromJalali(y2, m2, d2);
    var now = new Date();
    var todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (date1 > todayDate || date2 > todayDate) {
      box.innerHTML = '<div class="alert alert-error">⚠️ تاریخ تولد نمی‌تواند در آینده باشد</div>';
      return;
    }
    var totalDays = Math.round(Math.abs(date2 - date1) / 86400000);
    var weeks = Math.floor(totalDays / 7), wRem = totalDays % 7;
    var resultHtml = '<div class="success-info">';
    if (date1.getTime() === date2.getTime()) {
      resultHtml += '<p><strong>🎉 هم‌سن هستند!</strong> هر دو دقیقاً یک تاریخ تولد دارند</p>';
    } else {
      var olderNum, oy, om, od, yy, ym, yd;
      if (date1 < date2) { olderNum = 1; oy = y1; om = m1; od = d1; yy = y2; ym = m2; yd = d2; }
      else { olderNum = 2; oy = y2; om = m2; od = d2; yy = y1; ym = m1; yd = d1; }
      var ymd = jalaliDiffYMD(oy, om, od, yy, ym, yd);
      resultHtml +=
        '<p><strong>👤 نفر ' + olderNum + ' بزرگ‌تر است</strong></p>' +
        '<p><strong>📆 اختلاف سنی:</strong> ' + ymd.years + ' سال و ' + ymd.months + ' ماه و ' + ymd.days + ' روز</p>' +
        '<p><strong>🗓 به روز:</strong> ' + totalDays + ' روز (' + weeks + ' هفته و ' + wRem + ' روز)</p>';
    }
    resultHtml += '</div>';
    box.innerHTML = resultHtml;
  };

  /* ---------- ماشین‌حساب تاریخ زایمان ----------
     روش‌ها دقیقاً مطابق calculator.net/due-date-calculator.html:
     LMP (+280 روز با تنظیم طول سیکل)، لقاح (+266)، انتقال جنین روز۳ (+263)،
     روز۵ (+261)، سونوگرافی (بر اساس سن بارداری همان روز) */
  window.dtDueMethodChanged = function () {
    var method = document.getElementById('dtdue-method').value;
    var label = document.getElementById('dtdue-date-label');
    var cycleGroup = document.getElementById('dtdue-cycle-group');
    var gaGroup = document.getElementById('dtdue-ga-group');
    var labels = {
      lmp: 'تاریخ اولین روز آخرین قاعدگی (شمسی)',
      conception: 'تاریخ لقاح / تخمک‌گذاری (شمسی)',
      ivf3: 'تاریخ انتقال جنین - روز سوم (شمسی)',
      ivf5: 'تاریخ انتقال جنین - روز پنجم (شمسی)',
      ultrasound: 'تاریخ سونوگرافی (شمسی)'
    };
    label.textContent = labels[method] || labels.lmp;
    cycleGroup.style.display = (method === 'lmp') ? '' : 'none';
    gaGroup.style.display = (method === 'ultrasound') ? '' : 'none';
  };

  window.dtRunDueDate = function () {
    var method = document.getElementById('dtdue-method').value;
    var y = parseInt(document.getElementById('dtdue-y').value, 10);
    var m = parseInt(document.getElementById('dtdue-m').value, 10);
    var d = parseInt(document.getElementById('dtdue-d').value, 10);
    var box = document.getElementById('dtdue-result');
    if (!dtValidJalali(y, m, d)) {
      box.innerHTML = '<div class="alert alert-error">⚠️ تاریخ واردشده معتبر نیست</div>';
      return;
    }
    var inputDate = dtDateObjFromJalali(y, m, d);
    var now = new Date();
    var todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (inputDate > todayDate) {
      box.innerHTML = '<div class="alert alert-error">⚠️ این تاریخ نمی‌تواند در آینده باشد</div>';
      return;
    }

    var lmpEquivDate, dueDate;

    if (method === 'lmp') {
      var cycle = parseInt(document.getElementById('dtdue-cycle').value, 10);
      if (!cycle || cycle < 20 || cycle > 45) cycle = 28;
      lmpEquivDate = new Date(inputDate.getTime());
      dueDate = new Date(inputDate.getTime() + (280 + (cycle - 28)) * 86400000);
    } else if (method === 'conception') {
      dueDate = new Date(inputDate.getTime() + 266 * 86400000);
      lmpEquivDate = new Date(inputDate.getTime() - 14 * 86400000);
    } else if (method === 'ivf3') {
      dueDate = new Date(inputDate.getTime() + 263 * 86400000);
      lmpEquivDate = new Date(inputDate.getTime() - 17 * 86400000);
    } else if (method === 'ivf5') {
      dueDate = new Date(inputDate.getTime() + 261 * 86400000);
      lmpEquivDate = new Date(inputDate.getTime() - 19 * 86400000);
    } else if (method === 'ultrasound') {
      var gaW = parseInt(document.getElementById('dtdue-ga-w').value, 10) || 0;
      var gaD = parseInt(document.getElementById('dtdue-ga-d').value, 10) || 0;
      var gaDays = gaW * 7 + gaD;
      if (gaDays <= 0 || gaDays > 300) {
        box.innerHTML = '<div class="alert alert-error">⚠️ سن بارداری واردشده معتبر نیست</div>';
        return;
      }
      lmpEquivDate = new Date(inputDate.getTime() - gaDays * 86400000);
      dueDate = new Date(lmpEquivDate.getTime() + 280 * 86400000);
    }

    var gestDays = Math.round((todayDate - lmpEquivDate) / 86400000);
    var daysToDue = Math.round((dueDate - todayDate) / 86400000);
    var gestWeeks = Math.floor(gestDays / 7), gestRemDays = gestDays % 7;

    var trimester;
    if (gestDays < 0) trimester = '';
    else if (gestDays <= 13 * 7 + 6) trimester = 'سه‌ماهه اول';
    else if (gestDays <= 27 * 7 + 6) trimester = 'سه‌ماهه دوم';
    else trimester = 'سه‌ماهه سوم';

    var dueJalali = toJalali(dueDate.getFullYear(), dueDate.getMonth() + 1, dueDate.getDate());

    var statusMsg;
    if (daysToDue > 0) statusMsg = '<p><strong>⏳ تا زایمان:</strong> ' + daysToDue + ' روز مانده</p>';
    else if (daysToDue === 0) statusMsg = '<p><strong>🎉 امروز تاریخ تخمینی زایمان است!</strong></p>';
    else statusMsg = '<p><strong>📌 از تاریخ تخمینی زایمان:</strong> ' + (-daysToDue) + ' روز گذشته است</p>';

    var gestMsg = (gestDays >= 0) ?
      ('<p><strong>👶 سن بارداری فعلی (تقریبی):</strong> ' + gestWeeks + ' هفته و ' + gestRemDays + ' روز' + (trimester ? (' — ' + trimester) : '') + '</p>') : '';

    box.innerHTML =
      '<div class="success-info">' +
      '<p><strong>📅 تاریخ تخمینی زایمان (شمسی):</strong> ' + dueJalali[2] + ' ' + PERSIAN_MONTHS[dueJalali[1] - 1] + ' ' + dueJalali[0] + '</p>' +
      gestMsg +
      statusMsg +
      '</div>' +
      '<div class="dt-result-note">این تاریخ یک برآورد آماری بر مبنای میانگین ۴۰ هفته (۲۸۰ روز) بارداری است و معمولاً تا ۱ الی ۲ هفته با تاریخ واقعی زایمان تفاوت دارد. برای تشخیص قطعی حتماً به پزشک مراجعه کنید.</div>';
  };
})();

/* ===== تاریخ کامل با روز هفته + معادل میلادی + معادل قمری (هجری) =====
   برای نمایش تاریخ بعدی (تولد/شمع/سالگرد) به‌صورت کامل، مثل:
   «دوشنبه، ۲۶ آذر (۰۹) — میلادی: ... — قمری: ...» */
(function () {
  var PERSIAN_WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
  var GREGORIAN_MONTHS_FA = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];
  var HIJRI_MONTHS_FA = ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه'];

  function gregorianToJD(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var y2 = y + 4800 - a;
    var m2 = m + 12 * a - 3;
    return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
  }

  /* تقویم قمری جدولی (تبدیل حسابی/عربی) — همان روش رایج در اکثر مبدل‌های آنلاین */
  function jdToHijri(jd) {
    var l = jd - 1948440 + 10632;
    var n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    var j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    var month = Math.floor((24 * l) / 709);
    var day = l - Math.floor((709 * month) / 24);
    var year = 30 * n + j - 30;
    return [year, month, day];
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* jy/jm/jd: تاریخ شمسی. خروجی: رشته‌ی کامل روز هفته + تاریخ شمسی + معادل میلادی و قمری */
  window.dtFullDateStr = function (jy, jm, jd) {
    var wd = getDayOfWeek(jy, jm, jd);
    var g = jalaliToGregorian(jy, jm, jd);
    var gy = g[0], gm = g[1], gd = g[2];
    var jd_num = gregorianToJD(gy, gm, gd);
    var h = jdToHijri(jd_num);
    var shamsiPart = PERSIAN_WEEKDAYS[wd] + '، ' + jd + ' ' + PERSIAN_MONTHS[jm - 1] + ' (' + pad2(jm) + ')';
    var miladiPart = gd + ' ' + GREGORIAN_MONTHS_FA[gm - 1] + ' ' + gy;
    var qamariPart = h[2] + ' ' + HIJRI_MONTHS_FA[h[1] - 1] + ' ' + h[0];
    return '<div class="dt-fulldate">' +
      '<p>📅 <strong>' + shamsiPart + ' ' + jy + '</strong></p>' +
      '<p style="font-size:0.82rem;color:var(--gray)">🌍 میلادی: ' + miladiPart + ' &nbsp;|&nbsp; 🌙 قمری: ' + qamariPart + '</p>' +
      '</div>';
  };
})();
(function() {
  // Age-stats accordion toggle "tap me" motion hint: plays while the
  // circle is visible on screen (e.g. while scrolling down to it) and
  // stops once the accordion is opened or scrolled out of view.
  function initAgeAccHint() {
    var card = document.getElementById('customer-age-gender-card');
    if (!card) return;
    var det = card.querySelector('details');
    var circle = card.querySelector('.age-acc-circle');
    if (!det || !circle) return;
    if (circle._hintInit) return;
    circle._hintInit = true;
    function stopHint() { circle.classList.remove('age-acc-hint'); }
    function startHint() { if (!det.open) circle.classList.add('age-acc-hint'); }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function(entries) {
        entries.forEach(function(en) {
          if (en.isIntersecting) startHint(); else stopHint();
        });
      }, { threshold: 0.4 });
      io.observe(circle);
    } else {
      startHint();
    }
    det.addEventListener('toggle', function() {
      if (det.open) stopHint(); else startHint();
    });
  }
  document.addEventListener('DOMContentLoaded', function() {
    setTimeout(initAgeAccHint, 900);
  });
})();
(function() {
  // Reservation popups: pressing Enter in a single-line text/number field
  // moves focus to the next visible field in the same popup step, instead
  // of doing nothing (textareas keep normal Enter = newline behavior).
  function focusableResFields(overlay) {
    var all = overlay.querySelectorAll('input.form-control, select.form-control');
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.type === 'hidden' || el.disabled) continue;
      if (el.offsetParent === null) continue; // hidden / not laid out
      out.push(el);
    }
    return out;
  }
  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Enter') return;
    var t = e.target;
    if (!t || !t.matches) return;
    if (!t.matches('.res-popup-overlay input.form-control')) return;
    if (t.type === 'radio' || t.type === 'checkbox') return;
    var overlay = t.closest('.res-popup-overlay');
    if (!overlay) return;
    e.preventDefault();
    var fields = focusableResFields(overlay);
    var idx = fields.indexOf(t);
    if (idx > -1 && idx < fields.length - 1) {
      var next = fields[idx + 1];
      next.focus();
      if (typeof next.select === 'function') { try { next.select(); } catch(err){} }
    } else {
      t.blur();
    }
  });
})();
(function() {
  // Journal photo showcase widget (below age-stats card): auto-rotates
  // through approved journal photos — photo slow-fades on the left,
  // details (genre/photographer/price/description) cross-fade as a block
  // on the right using the same blur+drift+fade style as the gallery caption.
  var _jShowList = [];
  var _jShowIndex = 0;
  var _jShowTimer = null;
  var _jShowVisible = false;
  var _jShowActiveLayer = 'a';

  function jShowCatLabel(id) {
    if (typeof journalCatLabel === 'function') { try { return journalCatLabel(id); } catch(e){} }
    return id || '';
  }

  function jShowInfoHtml(r) {
    var catLabel = jShowCatLabel(r.category);
    var priceHtml = (r.for_sale && r.price) ? '<div style="font-size:0.82rem;font-weight:800;color:#16a34a">💰 ' + toFarsiNum(r.price) + ' تومان</div>' : '';
    var parts = '';
    if (catLabel) parts += '<div style="display:inline-block;width:fit-content;font-size:0.68rem;font-weight:700;color:#ec4899;background:rgba(236,72,153,0.1);padding:3px 10px;border-radius:20px">' + esc(catLabel) + '</div>';
    if (r.photographer) parts += '<div style="font-size:0.85rem;font-weight:800;color:#1f2937">📸 ' + esc(r.photographer) + '</div>';
    parts += priceHtml;
    if (r.description) parts += '<div style="font-size:0.74rem;color:#6b7280;line-height:1.55;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">' + esc(r.description) + '</div>';
    return parts;
  }

  function jShowRenderFrame(first) {
    var r = _jShowList[_jShowIndex];
    if (!r) return;
    var imgA = document.getElementById('journal-showcase-img-a');
    var imgB = document.getElementById('journal-showcase-img-b');
    var bgA = document.getElementById('journal-showcase-bg-a');
    var bgB = document.getElementById('journal-showcase-bg-b');
    if (imgA && imgB) {
      var incoming = (_jShowActiveLayer === 'a') ? imgB : imgA;
      var outgoing = (_jShowActiveLayer === 'a') ? imgA : imgB;
      var incomingBg = (_jShowActiveLayer === 'a') ? bgB : bgA;
      var outgoingBg = (_jShowActiveLayer === 'a') ? bgA : bgB;
      incoming.src = r.photo_url;
      incoming.alt = r.photographer || '';
      if (incomingBg) incomingBg.src = r.photo_url;
      if (first) {
        incoming.classList.add('active');
        if (incomingBg) incomingBg.classList.add('active');
      } else {
        // ambient blurred backdrop leads in first, then the sharp full photo "pulls into focus" ~140ms behind it —
        // this staggering is what makes the transition read as a deliberate blur→focus reveal rather than a plain crossfade
        if (incomingBg) incomingBg.classList.add('active');
        if (outgoingBg) outgoingBg.classList.remove('active');
        setTimeout(function() {
          incoming.classList.add('active');
          outgoing.classList.remove('active');
        }, 140);
      }
      _jShowActiveLayer = (_jShowActiveLayer === 'a') ? 'b' : 'a';
    }
    jShowRestartTimer();
    var infoWrap = document.getElementById('journal-showcase-info');
    if (infoWrap) {
      var old = infoWrap.querySelector('.journal-info-block:not(.jshow-exit)');
      var next = document.createElement('div');
      next.className = 'journal-info-block' + (first ? '' : ' jshow-enter');
      next.innerHTML = jShowInfoHtml(r);
      infoWrap.appendChild(next);
      if (!first) {
        void next.offsetWidth;
        if (old) old.classList.add('jshow-exit');
        requestAnimationFrame(function() {
          requestAnimationFrame(function() { next.classList.remove('jshow-enter'); });
        });
      }
      setTimeout(function() {
        if (old && old.parentNode) old.parentNode.removeChild(old);
      }, 620);
    }
  }

  function jShowAdvance() {
    if (_jShowList.length < 2) return;
    _jShowIndex = (_jShowIndex + 1) % _jShowList.length;
    jShowRenderFrame(false);
  }

  function jShowRestartTimer() {
    var bar = document.getElementById('journal-showcase-timer');
    if (!bar) return;
    if (_jShowList.length < 2) { bar.classList.remove('running'); bar.style.width = '0%'; return; }
    bar.classList.remove('running');
    void bar.offsetWidth; // force reflow so the CSS animation restarts from 0% instead of jumping
    bar.classList.add('running');
    if (!_jShowVisible) bar.classList.add('paused');
  }

  function jShowStartRotation() {
    if (_jShowTimer) clearInterval(_jShowTimer);
    if (_jShowList.length < 2) return;
    _jShowTimer = setInterval(function() {
      if (_jShowVisible) jShowAdvance();
    }, 5500);
  }

  function jShowInitVisibilityWatcher() {
    var wrap = document.getElementById('journal-showcase-wrap');
    if (!wrap) return;
    if (!('IntersectionObserver' in window)) { _jShowVisible = true; return; }
    var io = new IntersectionObserver(function(entries) {
      entries.forEach(function(en) {
        _jShowVisible = en.isIntersecting;
        var bar = document.getElementById('journal-showcase-timer');
        if (bar) bar.classList.toggle('paused', !_jShowVisible);
      });
    }, { threshold: 0.3 });
    io.observe(wrap);
  }

  function initJournalShowcase() {
    var wrap = document.getElementById('journal-showcase-wrap');
    if (!wrap) return;
    if (typeof waitForFb !== 'function') return;
    waitForFb('_jrnGetApproved')().then(function(rows) {
      _jShowList = (Array.isArray(rows) ? rows : []).filter(function(r) { return r && r.photo_url; });
      if (!_jShowList.length) { wrap.style.display = 'none'; return; }
      wrap.style.display = 'block';
      _jShowIndex = 0;
      jShowRenderFrame(true);
      jShowStartRotation();
      jShowInitVisibilityWatcher();
    }).catch(function() { wrap.style.display = 'none'; });
  }

  if (window._fbReady) initJournalShowcase(); else window.addEventListener('firebase-ready', initJournalShowcase);
})();

/* ===== مدیریت برچسب‌ها (سئو) — پنل مدیریت: افزودن/حذف ===== */
(function() {
  function tEsc(s){ if(!s) return ''; return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

  window.adminLoadTags = function() {
    var box = document.getElementById('admin-tags-list');
    if (!box) return;
    if (typeof SUPA_URL === 'undefined') return;
    box.innerHTML = '<div style="text-align:center;padding:10px;color:#aaa;font-size:0.83rem">در حال بارگذاری...</div>';
    fetch(SUPA_URL + '/rest/v1/site_tags?order=sort_order.asc,created_at.asc', {
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
    }).then(function(r){ return r.json(); })
    .then(function(rows){
      if (!rows || rows.length === 0) {
        box.innerHTML = '<div style="text-align:center;padding:10px;color:#aaa;font-size:0.83rem">برچسبی ثبت نشده</div>';
        return;
      }
      var html = '';
      rows.forEach(function(t){
        var urlId = 'tag-url-' + t.id;
        html += '<div style="padding:9px 12px;border:1.5px solid rgba(236,72,153,0.18);border-radius:14px;margin-bottom:8px;background:rgba(255,241,247,0.5)">';
        html += '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">';
        html += '<div style="flex:1;min-width:0;font-weight:700;font-size:0.85rem;color:#be185d;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + tEsc(t.label) + '</div>';
        html += '<button onclick="adminDeleteTag(\'' + t.id + '\')" style="padding:6px 10px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);color:#dc2626;border-radius:9px;font-size:0.75rem;font-weight:700;cursor:pointer;flex-shrink:0">🗑️ حذف</button>';
        html += '</div>';
        html += '<div style="display:flex;gap:8px;align-items:center">';
        html += '<input type="text" class="form-control" id="' + urlId + '" value="' + tEsc(t.url || '') + '" placeholder="لینک این برچسب (خالی = گالری)" dir="ltr" style="flex:1;font-size:0.8rem;padding:8px 10px">';
        html += '<button onclick="adminSaveTagUrl(\'' + t.id + '\',\'' + urlId + '\')" style="padding:8px 12px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.3);color:#0369a1;border-radius:9px;font-size:0.75rem;font-weight:700;cursor:pointer;flex-shrink:0;white-space:nowrap">🔗 ذخیره لینک</button>';
        html += '</div>';
        html += '<div id="' + urlId + '-msg" style="font-size:0.72rem;margin-top:5px"></div>';
        html += '</div>';
      });
      box.innerHTML = html;
    }).catch(function(){
      box.innerHTML = '<div style="text-align:center;padding:10px;color:#dc2626;font-size:0.83rem">خطا در بارگذاری</div>';
    });
  };

  window.adminAddTag = function() {
    var input = document.getElementById('tag-new-label');
    var urlInput = document.getElementById('tag-new-url');
    var msg = document.getElementById('admin-tag-add-msg');
    var label = ((input && input.value) || '').trim();
    var url = ((urlInput && urlInput.value) || '').trim();
    if (!label) { if (msg) msg.innerHTML = '<span style="color:#dc2626">متن برچسب الزامی است</span>'; return; }
    if (msg) msg.innerHTML = '<span style="color:#b45309">در حال ذخیره...</span>';
    fetch(SUPA_URL + '/rest/v1/site_tags', {
      method: 'POST',
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
      body: JSON.stringify({ label: label, sort_order: 0, url: url || null })
    }).then(function(r){
      if (!r.ok) return r.text().then(function(t){ throw new Error(t); });
      return r.json();
    }).then(function(){
      if (msg) msg.innerHTML = '<span style="color:#16a34a">✅ برچسب اضافه شد</span>';
      setTimeout(function(){ if (msg) msg.innerHTML=''; }, 2200);
      if (input) input.value = '';
      if (urlInput) urlInput.value = '';
      adminLoadTags();
    }).catch(function(e){
      if (msg) msg.innerHTML = '<span style="color:#dc2626">خطا: ' + e.message + '</span>';
    });
  };

  window.adminSaveTagUrl = function(id, inputId) {
    var input = document.getElementById(inputId);
    var msg = document.getElementById(inputId + '-msg');
    var url = ((input && input.value) || '').trim();
    if (msg) msg.innerHTML = '<span style="color:#b45309">در حال ذخیره...</span>';
    fetch(SUPA_URL + '/rest/v1/site_tags?id=eq.' + id, {
      method: 'PATCH',
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
      body: JSON.stringify({ url: url || null })
    }).then(function(r){
      if (!r.ok) return r.text().then(function(t){ throw new Error(t); });
      return r.json();
    }).then(function(){
      if (msg) msg.innerHTML = '<span style="color:#16a34a">✅ ذخیره شد</span>';
      setTimeout(function(){ if (msg) msg.innerHTML=''; }, 2200);
    }).catch(function(e){
      if (msg) msg.innerHTML = '<span style="color:#dc2626">خطا: ' + e.message + '</span>';
    });
  };

  window.adminDeleteTag = function(id) {
    if (!confirm('این برچسب حذف شود؟')) return;
    fetch(SUPA_URL + '/rest/v1/site_tags?id=eq.' + id, {
      method: 'DELETE',
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation' }
    }).then(function(r){ return r.json(); })
    .then(function(deleted){
      if (!deleted || deleted.length === 0) { alert('حذف نشد. RLS را در Supabase بررسی کنید.'); return; }
      adminLoadTags();
    }).catch(function(e){ alert('خطا: ' + e.message); });
  };

  document.addEventListener('DOMContentLoaded', function(){
    var adminPanel = document.getElementById('admin-panel');
    if (!adminPanel) return;
    var obs = new MutationObserver(function(){
      if (adminPanel.style.display && adminPanel.style.display !== 'none') {
        if (typeof window.adminLoadTags === 'function') adminLoadTags();
      }
    });
    obs.observe(adminPanel, { attributes: true, attributeFilter: ['style'] });
    setTimeout(function(){
      if (adminPanel.style.display && adminPanel.style.display !== 'none') adminLoadTags();
    }, 800);
  });
})();

/* ===== مدیریت تیترهای متحرک هدر — پنل مدیریت: افزودن/فعال‌سازی/حذف ===== */
(function() {
  function hEsc(s){ if(!s) return ''; return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

  window.adminLoadHeaderTitles = function() {
    var box = document.getElementById('admin-header-titles-list');
    if (!box) return;
    if (typeof SUPA_URL === 'undefined') return;
    box.innerHTML = '<div style="text-align:center;padding:10px;color:#aaa;font-size:0.83rem">در حال بارگذاری...</div>';
    fetch(SUPA_URL + '/rest/v1/site_header_titles?order=sort_order.asc,created_at.asc', {
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
    }).then(function(r){ return r.json(); })
    .then(function(rows){
      if (!rows || rows.length === 0) {
        box.innerHTML = '<div style="text-align:center;padding:10px;color:#aaa;font-size:0.83rem">تیتری ثبت نشده</div>';
        return;
      }
      var html = '';
      rows.forEach(function(t){
        var enabled = t.enabled !== false;
        html += '<div style="display:flex;align-items:center;gap:10px;padding:9px 12px;border:1.5px solid rgba(56,189,248,0.18);border-radius:14px;margin-bottom:8px;background:rgba(240,249,255,0.5)' + (enabled ? '' : ';opacity:0.55') + '">';
        html += '<label class="switch" style="flex-shrink:0;width:40px;height:22px">';
        html += '<input type="checkbox" ' + (enabled ? 'checked' : '') + ' onchange="adminToggleHeaderTitle(\'' + t.id + '\', this.checked)">';
        html += '<span class="slider"></span></label>';
        html += '<div style="flex:1;min-width:0;font-weight:700;font-size:0.85rem;color:#0369a1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + hEsc(t.text) + '</div>';
        html += '<button onclick="adminDeleteHeaderTitle(\'' + t.id + '\')" style="padding:6px 10px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);color:#dc2626;border-radius:9px;font-size:0.75rem;font-weight:700;cursor:pointer;flex-shrink:0">🗑️</button>';
        html += '</div>';
      });
      box.innerHTML = html;
    }).catch(function(){
      box.innerHTML = '<div style="text-align:center;padding:10px;color:#dc2626;font-size:0.83rem">خطا در بارگذاری</div>';
    });
  };

  window.adminAddHeaderTitles = function() {
    var input = document.getElementById('header-title-new-text');
    var msg = document.getElementById('admin-header-title-add-msg');
    var raw = ((input && input.value) || '');
    var lines = raw.split('\n').map(function(l){ return l.trim(); }).filter(Boolean);
    if (!lines.length) { if (msg) msg.innerHTML = '<span style="color:#dc2626">حداقل یک جمله وارد کنید</span>'; return; }
    if (msg) msg.innerHTML = '<span style="color:#b45309">در حال ذخیره...</span>';
    var rows = lines.map(function(text){ return { text: text, enabled: true, sort_order: 0 }; });
    fetch(SUPA_URL + '/rest/v1/site_header_titles', {
      method: 'POST',
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
      body: JSON.stringify(rows)
    }).then(function(r){
      if (!r.ok) return r.text().then(function(t){ throw new Error(t); });
      return r.json();
    }).then(function(){
      if (msg) msg.innerHTML = '<span style="color:#16a34a">✅ ' + lines.length + ' تیتر اضافه شد</span>';
      setTimeout(function(){ if (msg) msg.innerHTML=''; }, 2200);
      if (input) input.value = '';
      adminLoadHeaderTitles();
      if (typeof window.reloadHeaderTitles === 'function') window.reloadHeaderTitles();
    }).catch(function(e){
      if (msg) msg.innerHTML = '<span style="color:#dc2626">خطا: ' + e.message + '</span>';
    });
  };

  window.adminToggleHeaderTitle = function(id, enabled) {
    fetch(SUPA_URL + '/rest/v1/site_header_titles?id=eq.' + id, {
      method: 'PATCH',
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
      body: JSON.stringify({ enabled: !!enabled })
    }).then(function(r){
      if (!r.ok) return r.text().then(function(t){ throw new Error(t); });
      return r.json();
    }).then(function(){
      if (typeof window.reloadHeaderTitles === 'function') window.reloadHeaderTitles();
    }).catch(function(e){ alert('خطا: ' + e.message); });
  };

  window.adminDeleteHeaderTitle = function(id) {
    if (!confirm('این تیتر حذف شود؟')) return;
    fetch(SUPA_URL + '/rest/v1/site_header_titles?id=eq.' + id, {
      method: 'DELETE',
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Prefer': 'return=representation' }
    }).then(function(r){ return r.json(); })
    .then(function(deleted){
      if (!deleted || deleted.length === 0) { alert('حذف نشد. RLS را در Supabase بررسی کنید.'); return; }
      adminLoadHeaderTitles();
      if (typeof window.reloadHeaderTitles === 'function') window.reloadHeaderTitles();
    }).catch(function(e){ alert('خطا: ' + e.message); });
  };

  document.addEventListener('DOMContentLoaded', function(){
    var adminPanel = document.getElementById('admin-panel');
    if (!adminPanel) return;
    var obs = new MutationObserver(function(){
      if (adminPanel.style.display && adminPanel.style.display !== 'none') {
        if (typeof window.adminLoadHeaderTitles === 'function') adminLoadHeaderTitles();
      }
    });
    obs.observe(adminPanel, { attributes: true, attributeFilter: ['style'] });
    setTimeout(function(){
      if (adminPanel.style.display && adminPanel.style.display !== 'none') adminLoadHeaderTitles();
    }, 800);
  });
})();

/* ===== نمایش عمومی برچسب‌ها (آخرین بخش داشبورد مشتری) =====
   فقط یک خط وجود دارد که همه‌ی برچسب‌ها یکی‌یکی، به‌ترتیب،
   با افکت Text Morph در آن جایگزین می‌شوند (بدون برچسب‌های ثابت). */
(function() {
  var SLOT_COUNT = 1; // یک خط، یک برچسب — بقیه یکی پس از دیگری در همان جای در همان خط جایگزین می‌شوند
  var ROTATE_MS = 3200;

  var _tagsPool = [];
  var _tagsQueuePtr = 0;
  var _tagsTick = 0;
  var _tagsTimer = null;

  // اگر برای برچسب لینکی در پنل مدیریت تنظیم نشده باشد، با کلیک به صفحه «نمونه کار / گالری» هدایت می‌شود
  function applyTagLink(anchorEl, tagRow) {
    if (!anchorEl) return;
    var url = (tagRow && tagRow.url) ? String(tagRow.url).trim() : '';
    if (url) {
      anchorEl.href = url;
      anchorEl.removeAttribute('data-fallback-gallery');
    } else {
      anchorEl.href = '#';
      anchorEl.setAttribute('data-fallback-gallery', '1');
    }
  }

  function onTagPillClick(e) {
    if (this.getAttribute('data-fallback-gallery') === '1') {
      e.preventDefault();
      if (typeof openSamplesPage === 'function') openSamplesPage();
    }
    // برای لینک‌های واقعی، رفتار پیش‌فرض مرورگر (باز شدن در همان تب) حفظ می‌شود
  }

  function buildSlots(initialTexts) {
    var row = document.getElementById('tags-rotating-row');
    if (!row) return;
    row.innerHTML = '';
    for (var i = 0; i < SLOT_COUNT; i++) {
      var pill = document.createElement('a');
      pill.className = 'tag-pill tag-pill-rotating';
      pill.id = 'tag-slot-anchor-' + i;
      pill.addEventListener('click', onTagPillClick);
      var root = document.createElement('span');
      root.id = 'tag-slot-root-' + i;
      pill.appendChild(root);
      row.appendChild(pill);
      if (window.TextMorph) window.TextMorph.render(root, initialTexts[i] || '');
      var initialRow = _tagsPool[i % (_tagsPool.length || 1)];
      applyTagLink(pill, initialRow);
    }
  }

  function tagsAdvance() {
    if (!_tagsPool.length) return;
    _tagsTick++;
    // هر دو خط (همه‌ی SLOT_COUNT برچسب) هم‌زمان با افکت به برچسب بعدی تغییر می‌کنند
    for (var i = 0; i < SLOT_COUNT; i++) {
      var nextRow = _tagsPool[_tagsQueuePtr % _tagsPool.length];
      _tagsQueuePtr++;
      var root = document.getElementById('tag-slot-root-' + i);
      if (root && window.TextMorph) window.TextMorph.morph(root, nextRow.label);
      applyTagLink(document.getElementById('tag-slot-anchor-' + i), nextRow);
    }
  }

  function tagsStartRotation() {
    if (_tagsTimer) clearInterval(_tagsTimer);
    if (_tagsPool.length < 1) return;
    _tagsTimer = setInterval(tagsAdvance, ROTATE_MS);
  }

  function initTagsShowcase() {
    var wrap = document.getElementById('tags-showcase-wrap');
    if (!wrap) return;
    if (typeof SUPA_URL === 'undefined') return;
    fetch(SUPA_URL + '/rest/v1/site_tags?order=sort_order.asc,created_at.asc', {
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
    }).then(function(r){ return r.json(); })
    .then(function(rows){
      rows = Array.isArray(rows) ? rows.filter(function(r){ return r && r.label; }) : [];
      if (!rows.length) { wrap.style.display = 'none'; return; }
      wrap.style.display = 'block';
      _tagsPool = rows;
      var rotRow = document.getElementById('tags-rotating-row');
      if (!_tagsPool.length) {
        if (rotRow) rotRow.style.display = 'none';
        return;
      }
      if (rotRow) rotRow.style.display = 'flex';
      var initialTexts = [];
      for (var i = 0; i < SLOT_COUNT; i++) initialTexts.push(_tagsPool[i % _tagsPool.length].label);
      _tagsQueuePtr = SLOT_COUNT % _tagsPool.length;
      buildSlots(initialTexts);
      tagsStartRotation();
    }).catch(function(){ wrap.style.display = 'none'; });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTagsShowcase);
  } else {
    initTagsShowcase();
  }
})();
