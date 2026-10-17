type DividerProps = {
  label: string;
};

export function Divider({ label }: DividerProps) {
  return (
    <div className="flex items-center gap-3 text-[11px] tracking-[.12em] text-[#9d998f] uppercase [@media(max-height:660px)]:hidden">
      <span className="h-px flex-1 bg-[#d8d5cc]" />
      {label}
      <span className="h-px flex-1 bg-[#d8d5cc]" />
    </div>
  );
}
