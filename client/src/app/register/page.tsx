import { AuthForm } from "@/components/auth/auth-form";

export default function RegisterPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-muted/40 p-6">
      <AuthForm mode="register" />
    </main>
  );
}
