"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/server/types";

type Action = (state: ActionState, fd: FormData) => Promise<ActionState>;

export interface FormMessages {
  errors: Record<string, string>;
  success: Record<string, string>;
  loading: string;
}

/** Wraps a server action with pending state and localized success/error feedback. */
export function ActionForm({
  action,
  children,
  submitLabel,
  messages,
  className,
  variant = "default",
  resetOnSuccess = false,
}: {
  action: Action;
  children?: ReactNode;
  submitLabel: string;
  messages: FormMessages;
  className?: string;
  variant?: "default" | "outline" | "destructive" | "secondary";
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state?.ok) formRef.current?.reset();
  }, [state, resetOnSuccess]);
  const text =
    state && !state.ok
      ? messages.errors[state.error] ?? messages.errors.server
      : state?.ok && state.message
        ? messages.success[state.message] ?? messages.success.saved
        : null;

  return (
    <form action={formAction} className={cn("flex flex-col gap-4", className)} ref={formRef}>
      {children}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button type="submit" variant={variant} disabled={pending} className="w-full sm:w-auto">
          {pending ? messages.loading : submitLabel}
        </Button>
        {text ? (
          <p role="status" className={cn("text-sm", state?.ok ? "text-emerald-700 dark:text-emerald-400" : "text-destructive")}>
            {text}
          </p>
        ) : null}
      </div>
    </form>
  );
}
