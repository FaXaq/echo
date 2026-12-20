import type { ReactNode } from "react";
import { Card } from "@/ui/card";
import EchoGradient from "@/components/echo-gradient";
import { EchoLogo } from "@/components/echo-logo";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-svh flex-col items-center justify-center p-6 md:p-10">
      <EchoGradient
        className="fixed! inset-0 -z-10"
        style={{ aspectRatio: "auto", height: "100%" }}
      />
      <Card className="w-full max-w-sm gap-6 bg-background/80 px-6 py-8 shadow-2xl backdrop-blur-md">
        <a href="/" className="mb-4 flex justify-center">
          <EchoLogo className="h-5 w-auto" />
        </a>
        {children}
      </Card>
    </div>
  );
}
