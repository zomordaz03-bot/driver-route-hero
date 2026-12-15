# تسجيل دخول المندوب بجوجل وApple

نفس عقد تطبيق العميل (`aho-2026-daqa-94c2a095/mobile/src/lib/social-login.ts`) مع `app: "driver"`.
المكتبة: `@capgo/capacitor-social-login` (native). لا يوجد أي secret في التطبيق.

## المسار
1. زرا Google وApple ظاهران في شاشتي الدخول والتسجيل على الموبايل والويب والمعاينة. الموبايل يستخدم الـ plugin؛ المتصفح يستخدم زر Google Identity Services الرسمي ونافذة Apple JS المنبثقة. النسخ القديمة بلا plugin تعرض طلب التحديث. في التسجيل يظهران قبل النموذج، ويختفيان أثناء كود الإيميل أو استكمال بيانات حساب Google/Apple. نفس تحقق AHO يظل إلزاميًا قبل دخول الحساب.
2. Google: منتقي الحسابات من الموبايل نفسه ← `idToken`.
   Apple على iPhone: شاشة النظام ← `identityToken` + `authorizationCode`.
   Apple على Android: صفحة Apple بالـ Services ID ← Apple تبعت `form_post` لـ `/api/auth/apple/callback` ← الصفحة ترجع النتيجة للتطبيق على `aho-driver://apple-login` ← الـ plugin.
3. `POST https://www.aho-eg.com/api/auth/oauth/google|apple` (عن طريق `/api/proxy`) بالجسم:
   - Google: `{ idToken, app: "driver", client: "mobile" }`
   - Apple: `{ identityToken, authorizationCode?, nonce, fullName?, app: "driver", client: "mobile" }`
   الـ `nonce` الخام بيتبعت للسيرفر، وApple بيوقّع `sha256(nonce)` جوه الـ token.
4. لو الرد `needsRiderRegistration: true` (أو الحساب دوره `customer` من غير العلم): الجلسة الأساسية تتحفظ ويفتح `/register` في وضع Google/Apple: الاسم والإيميل جاهزين، من غير كلمة مرور ومن غير كود إيميل. عند الإرسال: `PATCH /auth/me { phone }` ثم `POST /rider/register` زي التسجيل العادي.
5. لو الحساب مندوب: دخول مباشر للرئيسية. أي دور تاني يترفض من غير جلسة.

أسباب الرفض من السيرفر: `ACCOUNT_EXISTS_LOGIN_REQUIRED`, `OAUTH_EMAIL_UNVERIFIED`, `OAUTH_TOKEN_INVALID`, `ACCOUNT_DISABLED`, `ROLE_MISMATCH`. 404/501 = المسار لسه مش منشور.

## المعرفات (عامة، مش أسرار) — `src/features/session/social-auth.ts`
| | القيمة |
|---|---|
| Google Web | `298635346313-dfee349m0u1ubhfh0h0pd5p5n0b77mq5.apps.googleusercontent.com` |
| Google Android | `298635346313-epbv93hi38nr8tufp7irk52ei0kmrmp1.apps.googleusercontent.com` (يطابق الحزمة `com.aho.driver` + SHA-1، مش بيتبعت من التطبيق) |
| Google iOS | `298635346313-hc7tb2pv0nmkg9vpjtmuh71avumoqm73.apps.googleusercontent.com` |
| Apple Bundle | `com.aho.driver` |
| Apple Services ID | `com.aho.driver.service` |
| Apple Return URL | `https://server-driver.aho-server.online/api/auth/apple/callback` |

الباك إند يتحقق من Google بـ `aud` = Web client ID (التطبيق بيطلب نفس الـ audience على iPhone عن طريق `iOSServerClientId`)، ومن Apple بـ `aud` = `com.aho.driver` على iPhone أو `com.aho.driver.service` على Android.

## إعداد المتصفح
- Google Web Client: أضف `https://server-driver.aho-server.online` إلى Authorized JavaScript origins. للاختبار المحلي أضف `http://localhost:8080`؛ وللمعاينة المباشرة أضف أصل المعاينة الثابت فقط لو Google يقبله. داخل إطار محرر Lovable قد تمنع سياسة المتصفح الدخول؛ اختبر في تبويب مستقل على الدومين المنشور.
- Apple Services ID: الدومين `server-driver.aho-server.online` وReturn URL الحالية `https://server-driver.aho-server.online/api/auth/apple/callback`. تدفق المتصفح يستخدم `usePopup: true` ويستقبل النتيجة من SDK في الذاكرة، ولا يستدعي تحويل Android إلى `aho-driver://`.
- `social-web.ts` يحمل SDK من المصادر الرسمية فقط، ويتحقق من تطابق Apple state ويرسل nonce الخام لـ AHO. لا تحفظ إثباتات Google/Apple في localStorage، ولا تدخل الحساب من بيانات مزود الهوية وحدها.
- يلزم AHO قبول Google Web audience وApple Services ID كما سبق؛ ظهور الزر واختبارات الاستجابات المعزولة ليست إثباتًا لقبول إعدادات المزود أو حساب حقيقي.
- فحص المتصفح المحلي: أدوات Apple الرسمية وزر Google تم تحميلهما، لكن Google أعاد `The given origin is not allowed for the given client ID` على localhost. لم يتم إرسال موافقة حساب حقيقي، ولا يمكن اعتبار إعدادات الدومين المنشور مؤكدة من هذه التجربة.

## الإعداد native
- Android: `MainActivity.onNewIntent` يسلّم `aho-driver://apple-login` للـ plugin بس (مش لراوتر الروابط). الـ SHA-1 في Google Cloud لازم يكون بصمة **App signing key** من Play Console (وبصمة مفتاح الرفع لو بتجرب APK موقّع محليًا).
- iOS: `Info.plist` فيه الـ URL scheme المعكوس لـ iOS client ID، و`App.entitlements` فيه Sign In with Apple. فعّل Sign In with Apple على App ID `com.aho.driver` في Apple Developer.
- المكتبة native جديدة: لازم **بناء جديد للمتجر** (`npx cap sync` ثم APK/AAB وTestFlight)؛ التحديث على الويب وحده مش كفاية للنسخ المتثبتة.
