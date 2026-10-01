type AlertProps = {
  children: string;
  className?: string;
};

export function Alert({ children, className = "" }: AlertProps) {
  return (
    <p
      role="alert"
      className={`my-0 border border-[#d99b91] bg-[#fdf0ee] px-4 py-3 text-[13px] leading-[1.6] text-[#8f2d22] ${className}`}
    >
      {children}
    </p>
  );
}