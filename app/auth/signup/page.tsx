"use client";

import { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/Button";
import Input from "@/components/Input";

export default function SignupPage() {
  const router = useRouter();
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    router.push("/dashboard");
  };

  return (
    <main className="flex min-h-screen flex-col justify-between bg-bg px-4 py-8 md:px-8">
      <div>
        <Link
          href="/"
          className="text-sm font-semibold tracking-tight text-ink transition-colors duration-150 ease-out hover:text-accent"
        >
          Portability
        </Link>
      </div>

      <form onSubmit={onSubmit} className="mx-auto w-full max-w-sm space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-ink">
            Create account
          </h1>
          <p className="text-sm text-muted">Start extracting portable conversation memory.</p>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="name" className="block text-xs font-medium text-muted">
              Name
            </label>
            <Input id="name" type="text" required placeholder="Alex Rivera" />
          </div>

          <div className="space-y-2">
            <label htmlFor="email" className="block text-xs font-medium text-muted">
              Email
            </label>
            <Input id="email" type="email" required placeholder="you@domain.com" />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block text-xs font-medium text-muted">
              Password
            </label>
            <Input id="password" type="password" required minLength={8} placeholder="••••••••" />
          </div>
        </div>

        <Button type="submit" className="w-full">
          Create account
        </Button>

        <p className="text-xs text-muted">
          Already have an account?{" "}
          <Link
            href="/auth/login"
            className="text-ink underline underline-offset-4 transition-colors duration-150 ease-out hover:text-accent"
          >
            Sign in
          </Link>
        </p>
      </form>

      <div />
    </main>
  );
}
