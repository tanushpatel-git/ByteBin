"use client";

import { useState } from "react";
import { Code2, Eye, EyeOff } from "lucide-react";
import { FieldShell, INPUT_WRAP, INPUT_WRAP_ERROR, INPUT_WRAP_OK } from "@/components/ui";

type PasswordFieldProps = {
  id?: string;
  value: string;
  autoComplete: "new-password" | "current-password";
  placeholder: string;
  error?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
};

export default function PasswordField({
  id = "password",
  value,
  autoComplete,
  placeholder,
  error,
  onChange,
  onBlur,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <FieldShell id={id} label="Password" error={error}>
      <span className={`${INPUT_WRAP} ${error ? INPUT_WRAP_ERROR : INPUT_WRAP_OK}`}>
        <Code2 size={18} strokeWidth={1.6} />
        <input
          aria-invalid={Boolean(error)}
          className="h-[clamp(42px,6vh,50px)] w-full min-w-0 border-0 bg-transparent text-[15px] text-[#292822] outline-0 placeholder:text-[#9d998f]"
          id={id}
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((current) => !current)}
          className="grid size-8 flex-none cursor-pointer place-items-center border-0 bg-transparent text-[#77736a] hover:text-[#292822]"
        >
          {visible ? <EyeOff size={18} strokeWidth={1.6} /> : <Eye size={18} strokeWidth={1.6} />}
        </button>
      </span>
    </FieldShell>
  );
}