import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { signInWithIdentifier } from "@/lib/auth-client";
import { useI18n } from "@/context/I18nContext";

export function useLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { t, lang, setLang } = useI18n();
  const router = useRouter();
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await signInWithIdentifier(email, password);
      if (result.error) {
        toast.error(result.error.message ?? t("invalid_credentials"));
      } else {
        toast.success(t("sign_in") + " ✓");
        router.push("/");
      }
    } catch {
      toast.error(t("invalid_credentials"));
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
