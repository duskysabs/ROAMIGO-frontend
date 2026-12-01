"use client";

import { useState } from "react";
import Input, { type InputProps } from "@/components/ui/input";

export default function PasswordInput({ id, disabled, ...props }: InputProps & { id: string }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input {...props} id={id} type={visible ? "text" : "password"} disabled={disabled} className="pr-20" />
      <button
        type="button"
        aria-controls={id}
        aria-label={props.name === "passwordConfirmation" ? "Show confirmation password" : "Show password"}
        aria-pressed={visible}
        disabled={disabled}
        onClick={() => setVisible(current => !current)}
        className="absolute inset-y-0 right-0 min-w-16 rounded-r-xl px-3 text-sm font-semibold text-primary hover:bg-surface-warm focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-primary disabled:opacity-60"
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
