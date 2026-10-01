"use client";

import { AuthRole } from "../lib/validation";

const ROLE_OPTIONS: { value: AuthRole; label: string; hint: string }[] = [
  { value: "guest", label: "Guest", hint: "Just browsing and sharing snippets" },
  { value: "student", label: "Tech Student", hint: "Learning and building first projects" },
  { value: "developer", label: "Tech Developer", hint: "Shipping production code every day" },
];

type RolePickerProps = {
  value: AuthRole;
  error?: string;
  onChange: (role: AuthRole) => void;
};

export default function RolePicker({ value, error, onChange }: RolePickerProps) {
  return (
    <>
      <fieldset className="m-0 grid grid-cols-3 gap-2 border-0 p-0 [@media(max-width:420px)]:grid-cols-1" aria-invalid={Boolean(error)}>
        <legend className="mb-2 text-[13px] font-medium text-[#55534d]">I am signing up as</legend>

        {ROLE_OPTIONS.map((option) => {
          const selected = value === option.value;

          return (
            <label
              key={option.value}
              className={`flex cursor-pointer items-center gap-3 border px-3 py-2.5 transition-[border-color,background-color,box-shadow] ${
                selected
                  ? "border-[#292822] bg-[#f1eee4] shadow-[0_0_0_3px_rgba(41,40,34,0.07)]"
                  : "border-[#c8c4b9] bg-[#fdfcf8] hover:border-[#8f8a80]"
              }`}
            >
              <input className="sr-only" type="radio" name="role" value={option.value} checked={selected} onChange={() => onChange(option.value)} />
              <span
                className={`grid size-[18px] flex-none cursor-pointer place-items-center rounded-full border transition-colors ${
                  selected ? "border-[#292822]" : "border-[#a9a59c]"
                }`}
                aria-hidden="true"
              >
                {selected && <span className="size-[9px] rounded-full bg-[#292822]" />}
              </span>
              <span className="grid gap-0.5">
                <span className="text-[14px] leading-tight font-medium text-[#292822]">{option.label}</span>
                <span className="text-[12px] leading-tight text-[#77736a] [@media(max-width:520px)]:hidden">{option.hint}</span>
              </span>
            </label>
          );
        })}
      </fieldset>

      {error && (
        <p className="mt-1.5 mb-0 text-[12px] leading-[1.5] text-[#8f2d22]" role="alert">
          {error}
        </p>
      )}
    </>
  );
}