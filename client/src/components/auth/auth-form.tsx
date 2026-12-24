"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { restoreSession } from "@/lib/api/client";
import { isApiError, userMessage } from "@/lib/api/errors";
import { submitAuth } from "@/lib/api/auth";
import { passwordIssue, USERNAME_PATTERN } from "@/lib/limits";

const schema = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(USERNAME_PATTERN, "Use 3-32 characters: a-z, 0-9, hyphen."),
    password: z.string().min(1, "Enter your password."),
    confirm: z.string().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.confirm !== undefined && values.confirm !== values.password) {
      ctx.addIssue({
        code: "custom",
        path: ["confirm"],
        message: "Passwords do not match.",
      });
    }
  });

type FormValues = z.infer<typeof schema>;

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: "", password: "", confirm: mode === "register" ? "" : undefined },
  });

  useEffect(() => {
    let cancelled = false;
    restoreSession().then((ok) => {
      if (!cancelled && ok) {
        router.replace("/");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function onSubmit(values: FormValues) {
    setServerError(null);
    if (mode === "register") {
      const issue = passwordIssue(values.password, values.username);
      if (issue) {
        form.setError("password", { message: issue });
        return;
      }
    }
    try {
      await submitAuth(mode, { username: values.username, password: values.password });
      router.replace("/");
    } catch (error) {
      if (isApiError(error)) {
        if (error.fields.username) {
          form.setError("username", { message: error.fields.username });
        }
        if (error.fields.password) {
          form.setError("password", { message: error.fields.password });
        }
        if (!error.fields.username && !error.fields.password) {
          setServerError(error.message);
        }
        return;
      }
      setServerError(userMessage(error, "Could not continue."));
    }
  }

  const title = mode === "login" ? "Sign in" : "Create account";

  return (
    <Card className="w-full max-w-sm shadow-none">
      <CardHeader>
        <p className="text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">Panah</p>
        <CardTitle className="text-xl">{title}</CardTitle>
        <CardDescription>Username and password. No email or phone.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(form.formState.errors.username)}
              {...form.register("username")}
            />
            {form.formState.errors.username ? (
              <p className="text-sm text-destructive">{form.formState.errors.username.message}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              aria-invalid={Boolean(form.formState.errors.password)}
              {...form.register("password")}
            />
            {form.formState.errors.password ? (
              <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>
            ) : null}
          </div>
          {mode === "register" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="confirm">Confirm password</Label>
              <Input
                id="confirm"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(form.formState.errors.confirm)}
                {...form.register("confirm")}
              />
              {form.formState.errors.confirm ? (
                <p className="text-sm text-destructive">{form.formState.errors.confirm.message}</p>
              ) : null}
            </div>
          ) : null}
          {serverError ? <p className="text-sm text-destructive">{serverError}</p> : null}
          <Button type="submit" disabled={form.formState.isSubmitting} className="h-9">
            {form.formState.isSubmitting ? "Please wait…" : title}
          </Button>
          {mode === "login" ? (
            <Link className="text-sm text-muted-foreground underline-offset-4 hover:underline" href="/register">
              Create an account
            </Link>
          ) : (
            <Link className="text-sm text-muted-foreground underline-offset-4 hover:underline" href="/login">
              Already have an account
            </Link>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
