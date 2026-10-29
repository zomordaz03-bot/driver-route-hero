# AHO Driver — بناء نسخة iOS

## المطلوب
- حساب **Apple Developer** مدفوع (99$/سنة).
- تطبيق جديد في **App Store Connect** بالـ Bundle ID: `com.aho.driver`.
- `EXPO_TOKEN` (شوف EAS.md).

## الخطوات
1. املأ في `eas.json` → `submit.testflight.ios`: `appleId` و`ascAppId` و`appleTeamId`.
2. `cd mobile && npm install && eas init`
3. `eas build -p ios --profile testflight --auto-submit`
   - EAS هيطلب تسجيل دخول Apple مرة واحدة وينشئ الشهادات والـ Provisioning لوحده.
4. بعد ~20 دقيقة النسخة تظهر في TestFlight → ضيف المختبرين.
5. للنشر: App Store Connect → اختار الـ build → املأ الوصف والصور → Submit for Review.
   - بيانات المراجعة: driver-review@aho-eg.com وكلمة مرور حساب المراجعة.

## زيادة النسخة
قبل كل رفع جديد زوّد `ios.buildNumber` و`version` في `app.json`.

## اختبار محلي
`npx expo start` ثم افتح Expo Go على الموبايل وامسح الكود (أو `npx expo run:ios` على ماك بـ Xcode).
