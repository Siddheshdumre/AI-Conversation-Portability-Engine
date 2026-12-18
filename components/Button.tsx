import { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
};

export default function Button({
  className = "",
  variant = "primary",
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center rounded px-4 py-2 text-sm font-medium transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40";
  const variants = {
    primary: "bg-accent text-bg hover:bg-accent/90",
    secondary: "border border-ink/15 bg-surface text-ink hover:border-ink/30",
  };
  return <button className={`${base} ${variants[variant]} ${className}`} {...props} />;
}
