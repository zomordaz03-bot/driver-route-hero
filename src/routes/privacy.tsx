import { createFileRoute } from "@tanstack/react-router";
import { AhoLogo } from "@/components/common/aho-logo";
import { AuthShell } from "@/components/layout/app-shell";
import { BackButton } from "@/components/layout/back-button";

export const Route = createFileRoute("/privacy")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "سياسة الخصوصية — مندوب أهو" },
      {
        name: "description",
        content:
          "سياسة خصوصية تطبيق مندوب أهو: البيانات التي نجمعها من السائقين، كيف نستخدمها، ومشاركتها.",
      },
      { property: "og:title", content: "سياسة الخصوصية — مندوب أهو" },
      {
        property: "og:description",
        content: "تعرف على البيانات التي يجمعها تطبيق مندوب أهو وكيف تُستخدم.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PrivacyPage,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="space-y-2 text-sm leading-7 text-muted-foreground">{children}</div>
    </section>
  );
}

function PrivacyPage() {
  const updated = "أكتوبر 2026";

  return (
    <AuthShell>
      <div className="flex items-center justify-between">
        <BackButton />
        <AhoLogo className="h-7" />
        <span className="w-10" aria-hidden="true" />
      </div>

      <div className="mt-6 space-y-8 text-right">
        <header className="space-y-1">
          <h1 className="text-2xl font-extrabold">سياسة الخصوصية</h1>
          <p className="text-sm text-muted-foreground">
            تطبيق مندوب أهو (AHO Driver) — آخر تحديث: {updated}
          </p>
        </header>

        <Section title="١. مقدمة">
          <p>
            هذه السياسة توضح كيف يتعامل تطبيق مندوب أهو مع بيانات السائقين والمندوبين الذين
            يستخدمون التطبيق للتوصيل نيابة عن الشركة. باستخدامك التطبيق فأنت توافق على ما هو
            مذكور في هذه السياسة.
          </p>
        </Section>

        <Section title="٢. البيانات التي نجمعها">
          <ul className="list-disc space-y-1.5 pe-5">
            <li>
              <span className="font-semibold text-foreground">بيانات التسجيل:</span> الاسم، رقم
              الهاتف، الرقم القومي، رقم لوحة المركبة، بيانات المركز (الهاب) الذي تعمل منه، وكلمة
              مرور الدخول.
            </li>
            <li>
              <span className="font-semibold text-foreground">بيانات التوثيق:</span> صورة البطاقة
              الشخصية، الرخصة، الفيش الجنائي، تحليل المخدرات، وصور الفحص الحي للوجه (السيلفي
              الحي) للتأكد من مطابقة الوجه للوثائق.
            </li>
            <li>
              <span className="font-semibold text-foreground">الموقع الجغرافي:</span> موقعك أثناء
              العمل لتوزيع الطلبات القريبة، ومتابعة المسار، وإظهار الموقع والوقت المتوقع للوصول
              للعميل أثناء التوصيل.
            </li>
            <li>
              <span className="font-semibold text-foreground">إثباتات التوصيل:</span> صور تُلتقط
              بالكاميرا عند استلام الطلب من المتجر أو المطعم وعند تسليمه للعميل.
            </li>
            <li>
              <span className="font-semibold text-foreground">بيانات الأرباح:</span> سجل
              الطلبات، الأرباح والمكافآت، وبيانات التحويل (محفظة إلكترونية أو حساب بنكي أو
              InstaPay).
            </li>
            <li>
              <span className="font-semibold text-foreground">بيانات الجهاز:</span> نوع الجهاز،
              إصدار التطبيق، ورمز الإشعارات لاستلام تنبيهات الطلبات الجديدة وتحديثات الطلب.
            </li>
          </ul>
        </Section>

        <Section title="٣. كيف نستخدم البيانات">
          <ul className="list-disc space-y-1.5 pe-5">
            <li>إنشاء حسابك والتحقق من هويتك ووثائقك قبل بدء العمل.</li>
            <li>توزيع الطلبات عليك حسب منطقتك وموقعك.</li>
            <li>متابعة الطلب أثناء التوصيل وإظهار موقعك ووقت الوصول المتوقع للعميل.</li>
            <li>حساب أرباحك والمستحقات وتنفيذ طلبات السحب.</li>
            <li>إرسال إشعارات الطلبات والتحديثات المهمة.</li>
            <li>دعمك في حالات المشكلات والنزاعات، وتحسين جودة الخدمة.</li>
          </ul>
        </Section>

        <Section title="٤. مشاركة البيانات">
          <p>لا نبيع بياناتك لأي طرف خارجي. نشاركها فقط بالحد اللازم لتشغيل الخدمة:</p>
          <ul className="list-disc space-y-1.5 pe-5">
            <li>
              <span className="font-semibold text-foreground">العميل:</span> يظهر له الاسم
              والصورة وموقعك ووقت الوصول المتوقع أثناء الطلب الجاري فقط.
            </li>
            <li>
              <span className="font-semibold text-foreground">مزودو الخرائط والملاحة:</span>{" "}
              مواقع ونقاط الطريق لخدمات الخرائط (Mapbox وGoogle) لحساب المسارات.
            </li>
            <li>
              <span className="font-semibold text-foreground">خدمات الإشعارات:</span> رمز جهازك
              لخدمات الإشعارات (Firebase لجهاز أندرويد وAPNs لجهاز آيفون) لتوصيل التنبيهات.
            </li>
            <li>
              <span className="font-semibold text-foreground">الجهات الرسمية:</span> عند وجود
              طلب رسمي من الجهات المختصة وفقًا للقانون.
            </li>
          </ul>
        </Section>

        <Section title="٥. الاحتفاظ بالبيانات والحذف">
          <p>
            نحتفظ ببياناتك طالما حسابك مُنشئ ولما تحتاجه الخدمة والالتزامات النظامية. يمكنك طلب
            حذف حسابك، وبناءً عليه نحذف بيانات التسجيل والتوثيق، مع الاحتفاظ بما يتطلبه القانون
            أو ما يخص طلبات وأرباح لم تُستوفَ بعد.
          </p>
        </Section>

        <Section title="٦. حقوقك">
          <ul className="list-disc space-y-1.5 pe-5">
            <li>الوصول إلى بياناتك المسجلة لدينا وطلب تصحيح أي بيانات غير صحيحة.</li>
            <li>طلب حذف الحساب وفقًا للفقرة السابقة.</li>
            <li>سحب الموافقة على استخدام الموقع أثناء إيقاف العمل (وضع غير متصل).</li>
          </ul>
        </Section>

        <Section title="٧. التعديلات على السياسة">
          <p>
            قد نحدّث هذه السياسة عند تغيّر الخدمة أو المتطلبات النظامية، ونُعلن عن أي تحديث
            مهم داخل التطبيق. تاريخ آخر تحديث ظاهر أعلى الصفحة.
          </p>
        </Section>

        <Section title="٨. التواصل">
          <p>
            لأي استفسار عن خصوصيتك أو بياناتك، تواصل مع فريق الدعم من شاشة الدعم داخل التطبيق،
            أو من خلال رقم خدمة العملاء المعلن عنه من الشركة.
          </p>
        </Section>
      </div>
    </AuthShell>
  );
}
