import { useState } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { useLingui } from "@lingui/react/macro";
import { VerifyEmailForm, type VerifyEmailFormValues } from "@/components/verify-email-form";
import {
  useSendVerificationOtpMutation,
  useVerifyEmailOtpMutation,
} from "@/services/resources/auth";
import { toast } from "@/components/ui/toast";

const searchSchema = z.object({
  email: z.string().optional(),
  redirect: z.string().optional(),
});

export const Route = createFileRoute("/verify-email")({
  staticData: { title: "Verify email" },
  validateSearch: searchSchema,
  beforeLoad: ({ search }) => {
    if (!search.email) {
      throw redirect({ to: "/" });
    }
  },
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { email, redirect: redirectTo } = Route.useSearch();
  const { t } = useLingui();
  const [serverError, setServerError] = useState<string | undefined>();
  const [serverSuccess, setServerSuccess] = useState<string | undefined>();
  const verifyEmailOtpMutation = useVerifyEmailOtpMutation();
  const sendVerificationOtpMutation = useSendVerificationOtpMutation();

  const handleVerify = (values: VerifyEmailFormValues) => {
    if (!email) return;
    setServerError(undefined);
    setServerSuccess(undefined);

    verifyEmailOtpMutation.mutate(
      { email, otp: values.otp },
      {
        onSuccess: () => {
          toast.add({ type: "success", title: t`Email verified` });
          // Delay: gives the backend's async personal-org creation time to finish.
          // Hard navigation avoids racing the SPA router against the new session cookie.
          setTimeout(() => {
            window.location.href = redirectTo ?? "/";
          }, 600);
        },
        onError: (error) => setServerError(error.message),
      },
    );
  };

  const handleResend = () => {
    if (!email) return;
    setServerError(undefined);
    setServerSuccess(undefined);

    sendVerificationOtpMutation.mutate(
      { email },
      {
        onSuccess: () => setServerSuccess("A new code has been sent"),
        onError: (error) => setServerError(error.message),
      },
    );
  };

  return (
    <AuthLayout>
      <VerifyEmailForm
        email={email ?? ""}
        onSubmit={handleVerify}
        onResend={handleResend}
        isLoading={verifyEmailOtpMutation.isPending}
        isResending={sendVerificationOtpMutation.isPending}
        serverError={serverError}
        serverSuccess={serverSuccess}
      />
    </AuthLayout>
  );
}
