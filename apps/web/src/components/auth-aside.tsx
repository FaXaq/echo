import EchoGradient from "@/components/echo-gradient";

export function AuthAside() {
  return (
    <div className="relative hidden overflow-hidden bg-primary lg:block">
      <EchoGradient className="absolute! inset-0" style={{ aspectRatio: "auto", height: "100%" }} />
    </div>
  );
}
