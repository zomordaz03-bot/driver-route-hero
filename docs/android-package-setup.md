# إعداد حزمة أندرويد لتطبيق المندوب (AHO Driver)

## المشكلة
كان تطبيق المندوب وتطبيق العميل يتشاركان نفس `applicationId`، فيرفض أندرويد تثبيت
الثاني برسالة «حزمة التثبيت تتعارض مع حزمة حالية». الحل: معرّف فريد لكل تطبيق.

## المعرّفات النهائية
| التطبيق | applicationId |
|---|---|
| AHO Customer (العميل) | `com.aho.customer` |
| AHO Driver (المندوب) | `com.aho.driver` |

المعرّف مضبوط في `capacitor.config.ts` (`appId: "com.aho.driver"`).

## خطوات البناء بعد أي تحديث
```bash
npx cap sync android     # يحدّث المشروع الأصلي (android/ موجود بالفعل في المستودع)
cd android && ./gradlew assembleRelease
```

التطبيق SSR، لذلك الـ WebView يحمّل النسخة المنشورة عبر `server.url` في
`capacitor.config.ts` (https://server-driver.aho-server.online)، ومجلد
`capacitor-web/` مجرد shell احتياطي. أي تحديث ويب يظهر تلقائيًا دون إعادة بناء
الـ APK — إعادة البناء مطلوبة فقط عند تغيير الإعدادات الأصلية أو الإضافات.

## ما تم ضبطه في مشروع android/
- `applicationId "com.aho.driver"` في `android/app/build.gradle`
- الاسم «AHO Driver» في `res/values/strings.xml`
- الأيقونات (adaptive + legacy + round) وشاشة البداية مولّدة من شعار AHO
  على خلفية `#1D4ED8` في `res/mipmap-*` و`res/drawable/splash.png`
- أذونات `POST_NOTIFICATIONS` و`ACCESS_FINE_LOCATION` و`ACCESS_COARSE_LOCATION`
  في `AndroidManifest.xml`

## تحقق بعد `cap sync`
افتح `android/app/build.gradle` وتأكد أن:
```gradle
applicationId "com.aho.driver"
```
وأن `android/app/src/main/res/values/strings.xml` فيه:
```xml
<string name="app_name">AHO Driver</string>
```

## ملاحظات
- **التوقيع**: استخدم نفس keystore لكل الإصدارات المستقبلية من تطبيق المندوب؛
  اختلاف مفتاح التوقيع مع نفس المعرف يسبب نفس رسالة التعارض.
- **إشعارات FCM**: في Firebase Console أنشئ تطبيق أندرويد منفصل بمعرّف
  `com.aho.driver` وحمّل `google-services.json` الخاص به إلى `android/app/`.
  لا تعيد استخدام ملف تطبيق العميل.
- **التثبيت بجانب العميل**: بعد ضبط المعرف الفريد لا حاجة لإزالة أي نسخة —
  التطبيقان يتعايشان على نفس الجهاز.
- **تطبيق موجود بالفعل بالمعرف القديم**: لو جهازك عليه نسخة مندوب قديمة بالمعرف
  المتعارض، احذف تلك النسخة القديمة مرة واحدة فقط ثم ثبّت الجديدة؛ لن يتكرر ذلك.
