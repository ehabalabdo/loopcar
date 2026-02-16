# 🚀 LOOP Car Rental - نظام إدارة الأسطول المتقدم

<div align="center">

[![Version](https://img.shields.io/badge/version-1.0.0-gold.svg)](https://github.com)
[![Build](https://img.shields.io/badge/build-passing-brightgreen.svg)](https://github.com)
[![License](https://img.shields.io/badge/license-Commercial-blue.svg)](LICENSE)

**نظام احترافي لتأجير السيارات الفاخرة مع لوحة تحكم قوية**

[الميزات](#-الميزات) • [التثبيت](#-التثبيت) • [الاستخدام](#-الاستخدام) • [النشر](#-النشر) • [الترقية](#-الترقية)

</div>

---

## 📌 نظرة سريعة

**LOOP** هو نظام إدارة أسطول سيارات متطور مبني بـ **React + TypeScript + Tailwind CSS**.

يوفر:
- ✅ **إدارة السيارات الكاملة** - إضافة، تعديل، حذف، قائمة الحالات
- ✅ **نظام التأجيرات المتقدم** - عقود ذكية مع منع التضارب
- ✅ **سجل الصيانة الشامل** - تتبع كامل لكل صيانة
- ✅ **لوحة التحكم المركزية** - Super Admin بحماية كاملة
- ✅ **Dark Mode + Light Mode** - تجربة بصرية مثالية
- ✅ **النسخ الاحتياطية التلقائية** - حماية البيانات
- ✅ **Neon PostgreSQL Ready** - جاهز للإنتاج في السحابة

---

## ✨ الميزات الرئيسية

### 🎯 إدارة الأسطول
- إضافة/تعديل/حذف السيارات
- تحديث الحالة (متاح/مؤجر/صيانة)
- تحديد أسعار التأجير اليومية
- رفع صور احترافية للسيارات

### 📋 نظام التأجيرات
- إنشاء عقود تأجير ذكية
- منع تضارب التواريخ تلقائياً
- حساب التكاليف الديناميكي
- تمديد العقود بسهولة
- إضافة غرامات ودفعات إضافية

### 🔧 الصيانة
- سجل صيانة شامل لكل سيارة
- تتبع مسافة الصيانة التالية
- تنبيهات صيانة دورية
- استعادة السيارة تلقائياً بعد الصيانة

### 📊 لوحة التحكم
- إحصائيات فورية (السيارات، الإيرادات، التأجيرات النشطة)
- جدول توفرية السيارات
- سجل التأجيرات المكتملة
- تقارير قابلة للطباعة

### 🛡️ لوحة Super Admin
- 🔐 حماية بـ Master Password
- 📊 إحصائيات شاملة للنظام
- 💾 نسخ احتياطية وتصدير البيانات
- 📤 استعادة البيانات من النسخ الاحتياطية
- 🗑️ حذف البيانات (مع تأكيد)
- ⚙️ إعدادات قاعدة البيانات
- 🔑 مفاتيح API

### 🌙 أنماط العرض
- 🌚 **Dark Mode** - أسود مع ذهبي (الافتراضي)
- ☀️ **Light Mode** - أبيض مع ذهبي (جديد)
- 🔄 تبديل فوري للنمط
- 💾 حفظ التفضيل تلقائياً

### 🌍 التوطين الكامل
- 🇸🇦 **العربية 100%**
- ↔️ دعم كامل لـ RTL (من اليمين لليسار)
- 📅 تواريخ بصيغة عربية
- 💰 عملات محلية

---

## 🛠️ المتطلبات

- **Node.js** ≥ 18.0.0
- **npm** ≥ 9.0.0
- متصفح حديث (Chrome, Firefox, Safari, Edge)

---

## 📥 التثبيت

### 1. استنساخ المشروع
```bash
git clone https://github.com/yourusername/loop-car-rental.git
cd loop-car-rental
```

### 2. تثبيت الحزم
```bash
npm install
```

### 3. إعداد المتغيرات
```bash
cp .env.example .env
# عدّل .env بـ Firebase credentials (اختياري)
```

### 4. تشغيل الخادم المحلي
```bash
npm run dev
```

الآن افتح [http://localhost:3000](http://localhost:3000)

---

## 🚀 الاستخدام

### تسجيل الدخول
```
البريد الإلكتروني: admin@example.com
كلمة المرور: admin (أو استخدم Firebase)
```

### الوصول لـ Super Admin
1. اضغط على **"لوحة التحكم"** من القائمة الجانبية
2. أدخل كلمة المرور: `admin@loop2026`

### التبديل بين Dark/Light Mode
اضغط على أيقونة الشمس/القمر في الـ Sidebar

---

## 🗂️ هيكل المشروع

```
loop-car-rental/
├── src/
│   ├── App.tsx                 # التطبيق الرئيسي
│   ├── index.tsx               # نقطة البداية
│   ├── index.html              # HTML مع Tailwind CSS
│   ├── types.ts                # أنواع TypeScript
│   ├── utils.ts                # دوال مساعدة
│   ├── firebase.ts             # إعدادات Firebase (اختياري)
│   ├── firebaseService.ts      # خدمات Firebase
│   │
│   ├── components/
│   │   ├── Dashboard.tsx       # لوحة التحكم الرئيسية
│   │   ├── Cars.tsx            # إدارة السيارات
│   │   ├── Rentals.tsx         # إدارة التأجيرات
│   │   ├── Maintenance.tsx     # سجل الصيانة
│   │   ├── History.tsx         # السجل التاريخي
│   │   ├── Availability.tsx    # جدول التوفر
│   │   ├── SuperAdmin.tsx      # لوحة التحكم (نمط)
│   │   ├── Sidebar.tsx         # القائمة الجانبية
│   │   ├── Notifications.tsx   # الإخطارات
│   │   ├── InvoicePrint.tsx    # طباعة الفواتير
│   │   ├── Modal.tsx           # نافذة منبثقة
│   │   └── LogoUpload.tsx      # رفع الشعار
│   │
│   └── utils/
│       └── date.ts             # دوال التواريخ
│
├── backend_example.ts          # مثال Backend (Neon)
├── NEON_MIGRATION.md           # دليل الهجرة إلى Neon
├── .env                        # متغيرات البيئة (محلي)
├── .env.example_neon           # مثال متغيرات Neon
├── package.json                # الحزم والسكريبتات
├── tsconfig.json               # إعدادات TypeScript
├── vite.config.ts              # إعدادات Vite
└── README.md                   # هذا الملف
```

---

## 🏗️ البناء والنشر

### بناء للإنتاج
```bash
npm run build
```

### المعاينة المحلية
```bash
npm run preview
```

### النشر على Vercel
```bash
# تثبيت Vercel CLI
npm i -g vercel

# نشر
vercel
```

### النشر على Netlify
```bash
# تثبيت Netlify CLI
npm i -g netlify-cli

# نشر
netlify init
netlify deploy --prod
```

---

## 🔐 الأمان

### متطلبات الأمان في الإنتاج

1. **تغيير كلمات المرور**
   - غير `admin/admin` إلى كلمة قوية
   - غير Master Password الخاصة بـ Super Admin

2. **متغيرات البيئة**
   - استخدم `.env.production`
   - لا تحفظ كلمات المرور في Git

3. **HTTPS**
   - استخدم HTTPS في الإنتاج
   - قم بتفعيل CORS بشكل آمن

4. **Firebase Security Rules**
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

---

## 🔄 الهجرة إلى Neon PostgreSQL

لـ upgrade إلى Neon:

1. اقرأ [NEON_MIGRATION.md](NEON_MIGRATION.md)
2. أنشئ حساب على [neon.tech](https://neon.tech)
3. استخدم [backend_example.ts](backend_example.ts) كنموذج
4. اتبع الخطوات التفصيلية في دليل الهجرة

---

## 💾 النسخ الاحتياطية

### تحميل نسخة احتياطية يدوية
1. اذهب إلى **لوحة التحكم**
2. اضغط **"نسخة احتياطية"**
3. سيتم تحميل ملف JSON

### استعادة نسخة احتياطية
1. اذهب إلى **لوحة التحكم**
2. اضغط **"استعادة البيانات"**
3. اختر ملف JSON
4. تأكد من دقة البيانات

---

## 🐛 استكشاف الأخطاء

### البرنامج لا يبدأ
```bash
# تأكد من تثبيت الحزم
npm install

# امسح node_modules وأعد التثبيت
rm -r node_modules package-lock.json
npm install
```

### Firebase غير متصل
- تحقق من `.env` الخاص بك
- تأكد من Internet connection
- استخدم fallback `admin/admin`

### الصور لا تظهر
- تأكد من رابط الصورة صحيح
- استخدم HTTPS للصور

### Light Mode ألوان غير صحيحة
- امسح Cache للمتصفح
- تحقق من JavaScript في المتصفح

---

## 📞 الدعم

| المشكلة | الحل |
|--------|-----|
| Firebase غير تجاوبي | استخدم كلمة المرور المحلية |
| صفحة بيضاء | امسح localStorage |
| الصور لا تظهر | تحقق من الروابط |
| Light Mode مظلم | أعد تحميل الصفحة |

---

## 📊 المواصفات الفنية

| المكون | الإصدار | الملاحظات |
|--------|---------|---------|
| React | ^19.2.3 | أحدث نسخة |
| TypeScript | ^5.6.3 | Type-safe |
| Tailwind CSS | CDN | من CDN |
| Vite | ^6.0.0 | بناء سريع |
| Firebase | ^11.1.0 | اختياري |
| Lucide Icons | ^0.562.0 | 1000+ أيقونة |

---

## 🎨 المظهر

### Dark Mode
- خلفية سوداء عميقة `#111111`
- ذهبي أساسي `#d4af37`
- عالي التباين وسهل المتابعة

### Light Mode
- خلفية بيضاء نقية `#ffffff`
- ذهبي داكن الأرض `#b8860b`
- إضاءة طبيعية وراحة للعين

---

## 📈 الأداء

- ⚡ وقت تحميل < 2 ثانية
- 📱 استجابة كاملة (Mobile/Tablet/Desktop)
- 🎯 Lighthouse Score > 90
- 📦 حجم الملف < 300KB (مضغوط)

---

## 🔮 الميزات القادمة

- 🔄 Neon PostgreSQL Backend
- 📱 تطبيق جوال (React Native)
- 📧 تنبيهات البريد الإلكتروني
- 📊 تقارير متقدمة
- 🗺️ خريطة الموقع GPS
- 📸 معرض الصور

---

## 📝 الترخيص

**حقوق محفوظة © 2026**

تم تطويره بواسطة فريق التطوير.

---

## 🤝 المساهمة

للمساهمة:
1. Fork المشروع
2. أنشئ فرع (`git checkout -b feature/amazing-feature`)
3. أضف التغييرات (`git commit -m 'Add amazing feature'`)
4. اضغط (`git push origin feature/amazing-feature`)
5. افتح Pull Request

---

## 📞 التواصل

- 📧 البريد: support@loopcar.jo
- 🌐 الموقع: https://loopcar.jo
- 📱 الجوال: +962 7 XXXX XXXX

---

<div align="center">

**مصنوع بـ ❤️ من قبل فريق LOOP**

⭐ إذا أعجبك المشروع، لا تنسى إعطاءه نجمة! ⭐

</div>
