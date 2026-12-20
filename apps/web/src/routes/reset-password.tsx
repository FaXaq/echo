import { useState } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { usePostHog } from "posthog-js/react";
import { z } from "zod";
import { ResetPasswordForm, type ResetPasswordFormValues } from "@/components/reset-password-form";
import { useResetPasswordMutation } from "@/services/resources/auth";

const searchSchema = z.object({
  token: z.string().optional(),
});

export const Route = createFileRoute("/reset-password")({
  staticData: { title: "Reset password" },
  validateSearch: searchSchema,
  beforeLoad: ({ search }) => {
    if (!search.token) {
      throw redirect({ to: "/" });
    }
  },
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token } = Route.useSearch();
  const posthog = usePostHog();
  const [serverError, setServerError] = useState<string | undefined>();
  const resetPasswordMutation = useResetPasswordMutation();

  const handleSubmit = (values: ResetPasswordFormValues) => {
    if (!token) return;
    setServerError(undefined);

    resetPasswordMutation.mutate(
      { token, newPassword: values.password },
      {
        onSuccess: () => {
          posthog.capture("password_reset_completed");
          // Hard navigation to avoid race condition
          window.location.href = "/";
        },
        onError: (error) => {
          setServerError(error.message);
        },
      },
    );
  };

  return (
    <AuthLayout>
      <ResetPasswordForm
        onSubmit={handleSubmit}
        isLoading={resetPasswordMutation.isPending}
        serverError={serverError}
      />
    </AuthLayout>
  );
}
