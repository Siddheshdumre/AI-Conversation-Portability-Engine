import { InputHTMLAttributes } from "react";

export default function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded border border-ink/15 bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted transition-colors duration-150 ease-out focus:border-accent focus:outline-none ${className}`}
      {...props}
    />
  );
}
