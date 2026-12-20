import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";
import { EchoLogo } from "@/components/echo-logo";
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
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center gap-2 md:justify-start">
          <a href="/" className="flex items-center">
            <EchoLogo className="h-6 w-auto" />
          </a>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <ForgotPasswordForm
              onSubmit={handleForgotPassword}
              onBackToLogin={() => router.navigate({ to: "/login", search: { redirect } })}
              isLoading={requestPasswordResetMutation.isPending}
              serverError={serverError}
              serverSuccess={serverSuccess}
            />
          </div>
        </div>
      </div>
      <div className="relative hidden bg-muted lg:block">
        <img
          src="/placeholder.svg"
          alt="Image"
          className="absolute inset-0 h-full w-full object-cover dark:brightness-[0.2] dark:grayscale"
        />
      </div>
    </div>
  );
}
