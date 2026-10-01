import { ReactNode } from "react";

const FIELD_LABEL = "grid gap-2 text-[13px] font-medium text-[#55534d]";
const INPUT_WRAP =
  "flex min-h-[clamp(44px,6.2vh,52px)] items-center gap-3 border bg-[#fdfcf8] px-4 text-[#77736a] transition-[border-color,box-shadow] focus-within:shadow-[0_0_0_3px_rgba(41,40,34,0.07)]";
const INPUT_WRAP_OK = "border-[#c8c4b9] focus-within:border-[#292822] focus-within:shadow-[0_0_0_3px_rgba(41,40,34,0.07)]";
const INPUT_WRAP_ERROR = "border-[#d99b91] focus-within:border-[#8f2d22]";
const INPUT_CLASS =
  "h-[clamp(42px,6vh,50px)] w-full min-w-0 border-0 bg-transparent text-[15px] text-[#292822] outline-0 placeholder:text-[#9d998f]";
const MESSAGE = "mt-1.5 mb-0 text-[12px] leading-[1.5] text-[#8f2d22]";

type FieldShellProps = {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
};

export function FieldShell({ id, label, error, children }: FieldShellProps) {
  return (
    <label className={FIELD_LABEL} htmlFor={id}>
      <span>{label}</span>
      {children}
      {error && (
        <p className={MESSAGE} role="alert">
          {error}
        </p>
      )}
    </label>
  );
}

type TextFieldProps = {
  id: string;
  label: string;
  name: string;
  value: string;
  placeholder: string;
  autoComplete?: string;
  inputMode?: "text" | "email";
  icon: ReactNode;
  error?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  trailing?: ReactNode;
};

export function TextField({
  id,
  label,
  name,
  value,
  placeholder,
  autoComplete,
  inputMode,
  icon,
  error,
  onChange,
  onBlur,
  trailing,
}: TextFieldProps) {
  return (
    <FieldShell id={id} label={label} error={error}>
      <span className={`${INPUT_WRAP} ${error ? INPUT_WRAP_ERROR : INPUT_WRAP_OK}`}>
        {icon}
        <input
          aria-invalid={Boolean(error)}
          className={INPUT_CLASS}
          id={id}
          name={name}
          autoComplete={autoComplete}
          inputMode={inputMode}
          placeholder={placeholder}
          value={value}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
        />
        {trailing}
      </span>
    </FieldShell>
  );
}

export { INPUT_WRAP, INPUT_WRAP_ERROR, INPUT_WRAP_OK, MESSAGE };
