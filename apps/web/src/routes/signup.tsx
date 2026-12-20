import { useState } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { z } from "zod";
import { usePostHog } from "posthog-js/react";
import { SignupForm, type SignupFormValues } from "@/components/signup-form";
import { logger } from "@/lib/logger";
import { useSignUpEmailMutation } from "@/services/resources/auth";

const searchSchema = z.object({
  redirect: z.string().optional(),
});

export const Route = createFileRoute("/signup")({
  staticData: { title: "Sign up" },
  validateSearch: searchSchema,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/login", search });
  },
  component: SignupPage,
});

function SignupPage() {
  const { redirect } = Route.useSearch();
  const router = useRouter();
  const posthog = usePostHog();
  const [serverError, setServerError] = useState<string | undefined>();
  const signUpEmailMutation = useSignUpEmailMutation();

  const handleSignup = (values: SignupFormValues) => {
    setServerError(undefined);

    signUpEmailMutation.mutate(
      {
        name: values.name,
        username: values.username,
        email: values.email,
        password: values.password,
        locale: navigator.language.split("-")[0] ?? "en",
      },
      {
        onSuccess: () => {
          posthog.capture("account_signed_up");
          router.navigate({ to: "/verify-email", search: { email: values.email, redirect } });
        },
        onError: (error) => {
          logger.error(error);
          setServerError(error.message);
        },
      },
    );
  };

  return (
    <AuthLayout>
      <SignupForm
        onSubmit={handleSignup}
        onLoginClick={() => router.navigate({ to: "/login", search: { redirect } })}
        isLoading={signUpEmailMutation.isPending}
        serverError={serverError}
      />
    </AuthLayout>
  );
}
