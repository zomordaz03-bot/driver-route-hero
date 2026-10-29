# AHO Driver — ربط Expo / EAS

## 1. إنشاء Access Token (صاحب حساب Expo)
1. ادخل https://expo.dev → Account Settings → **Access Tokens** → **Create Token** (مثلاً `aho-driver-token`).
2. ابعت التوكن للمبرمج بشكل خاص (مش في جروب).

## 2. على جهاز المبرمج
```bash
cd mobile
npm install
npx expo install --fix          # يظبط نسخ المكتبات مع SDK 52
export EXPO_TOKEN=xxxxxxxx       # التوكن اللي وصله
npm i -g eas-cli
eas init                         # يربط المشروع ويحط projectId في app.json تلقائيًا
```

## 3. أوامر البناء
| الهدف | الأمر |
|---|---|
| APK تجربة داخلية | `eas build -p android --profile apk` |
| AAB لجوجل بلاي | `eas build -p android --profile production` |
| iOS للـ App Store | `eas build -p ios --profile production` |
| iOS + رفع TestFlight | `eas build -p ios --profile testflight --auto-submit` |

## ملاحظات
- المعرف `com.aho.driver` نفس نسخة جوجل بلاي الحالية. لو هترفعوا AAB من Expo على نفس التطبيق لازم يتوقّع بنفس مفتاح الرفع `aho-driver-upload.jks` (`eas credentials` → Android → Upload Keystore)، والـ versionCode يكون أكبر من 4.
- السيرفر: `https://aho-psi.vercel.app/api` (في `app.json` → `extra.apiBase`).
- حساب المراجعة: driver-review@aho-eg.com.
