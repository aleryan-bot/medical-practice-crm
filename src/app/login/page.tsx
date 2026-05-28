import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm rounded-xl border bg-background p-8 shadow-sm">
        <h1 className="mb-1 text-xl font-semibold">Medical Practice CRM</h1>
        <p className="mb-6 text-sm text-muted-foreground">Sign in to continue</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
