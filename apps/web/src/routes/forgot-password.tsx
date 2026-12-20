import { useState } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";
import {
  ForgotPasswordForm,
  type ForgotPasswordFormValues,
} from "@/components/forgot-password-form";
import { useRequestPasswordResetMutation } from "@/services/resources/auth";

const searchSchema = z.object({
  redirect: z.string().optional(),
});

export const Route = createFileRoute("/forgot-password")({
  staticData: { title: "Forgot password" },
  validateSearch: searchSchema,
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { redirect } = Route.useSearch();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | undefined>();
  const [serverSuccess, setServerSuccess] = useState<string | undefined>();
  const requestPasswordResetMutation = useRequestPasswordResetMutation();

  const handleForgotPassword = (values: ForgotPasswordFormValues) => {
    setServerError(undefined);
    setServerSuccess(undefined);

    requestPasswordResetMutation.mutate(
      { email: values.email, redirectTo: "/reset-password" },
      {
        onSuccess: () => {
          setServerSuccess("Check your email for a password reset link");
        },
        onError: (error) => {
          setServerError(error.message);
        },
      },
    );
  };

  return (
    <AuthLayout>
      <ForgotPasswordForm
        onSubmit={handleForgotPassword}
        onBackToLogin={() => router.navigate({ to: "/login", search: { redirect } })}
        isLoading={requestPasswordResetMutation.isPending}
        serverError={serverError}
        serverSuccess={serverSuccess}
      />
    </AuthLayout>
  );
}
