import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { signInWithIdentifier } from "@/lib/auth-client";
import { sanitizeCallbackUrl } from "@/lib/callback-url";
import { useI18n } from "@/context/I18nContext";

export function useLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { t, lang, setLang } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = sanitizeCallbackUrl(searchParams.get("callbackUrl"));
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await signInWithIdentifier(email, password);
      if (result.error) {
        const err = result.error;
        const msg = err.message?.trim();
        if (err.status === 429 || (msg && /too many requests/i.test(msg))) {
          toast.error(t("too_many_requests"));
        } else if (
          err.code === "INVALID_EMAIL_OR_PASSWORD" ||
          err.code === "INVALID_USERNAME_OR_PASSWORD"
        ) {
          toast.error(t("invalid_credentials"));
        } else {
          toast.error(msg || err.statusText || t("invalid_credentials"));
        }
      } else {
        toast.success(t("sign_in") + " ✓");
        router.push(callbackUrl);
        router.refresh();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message.trim() : "";
      toast.error(msg || t("invalid_credentials"));
    } finally {
      setLoading(false);
    }
  };

  return {
    email,
    setEmail,
    password,
    setPassword,
    loading,
    setLoading,
    t,
    lang,
    setLang,
    router,
    submit,
  };
}

export type LoginPageState = ReturnType<typeof useLoginPage>;
