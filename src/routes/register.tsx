import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AuthShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dataSource } from "@/data";
import { toAppError } from "@/data/api/client";
import { useI18n } from "@/i18n/i18n-provider";

export const Route = createFileRoute("/register")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "تسجيل مندوب جديد — مندوب أهو" },
      { name: "description", content: "انضم كمندوب توصيل وابدأ استقبال الطلبات في مدينتك." },
      { property: "og:title", content: "تسجيل مندوب جديد — مندوب أهو" },
      { property: "og:description", content: "سجّل بياناتك وابدأ العمل كمندوب توصيل." },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    nationalId: "",
    city: "القاهرة",
    vehicle: "دراجة نارية",
  });

  const mutation = useMutation({
    mutationFn: () => dataSource.auth.register(form),
    onSuccess: (res) => navigate({ to: "/otp", search: { phone: res.phone } }),
    onError: (error) => toast.error(toAppError(error).message),
  });

  const set = (key: keyof typeof form) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <AuthShell>
      <h1 className="text-2xl font-extrabold">{t("auth.register")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("auth.registerDesc")}</p>

      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="fullName">{t("auth.fullName")}</Label>
          <Input
            id="fullName"
            value={form.fullName}
            onChange={(e) => set("fullName")(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">{t("auth.phone")}</Label>
          <Input
            id="phone"
            dir="ltr"
            inputMode="tel"
            value={form.phone}
            onChange={(e) => set("phone")(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="nationalId">{t("auth.nationalId")}</Label>
          <Input
            id="nationalId"
            dir="ltr"
            inputMode="numeric"
            value={form.nationalId}
            onChange={(e) => set("nationalId")(e.target.value)}
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>{t("auth.city")}</Label>
            <Select value={form.city} onValueChange={set("city")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["القاهرة", "الجيزة", "الإسكندرية", "المنصورة"].map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("auth.vehicle")}</Label>
            <Select value={form.vehicle} onValueChange={set("vehicle")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["دراجة نارية", "دراجة", "سيارة", "مشي"].map((v) => (
                  <SelectItem key={v} value={v}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button type="submit" className="h-12 w-full text-base" disabled={mutation.isPending}>
          {mutation.isPending ? t("common.loading") : t("auth.register")}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted-foreground">
        {t("auth.haveAccount")}{" "}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          {t("auth.login")}
        </Link>
      </p>
    </AuthShell>
  );
}
