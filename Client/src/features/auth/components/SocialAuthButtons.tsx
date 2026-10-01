type SocialAuthButtonsProps = {
  pending: SocialProviderKey | null;
  onSelect: (provider: SocialProviderKey) => void;
};

type SocialProviderKey = "google" | "github";

const PROVIDERS: { key: SocialProviderKey; label: string }[] = [
  { key: "google", label: "Google" },
  { key: "github", label: "GitHub" },
];

function GoogleIcon() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="size-[17px] flex-none">
      <path fill="#4285F4" d="M23.5 12.27c0-.86-.08-1.68-.22-2.47H12v4.68h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.83Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.08 7.94-2.9l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.95H1.28v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l3.99-3.1Z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.2 15.24 0 12 0A12 12 0 0 0 1.28 6.6l3.99 3.1C6.22 6.86 8.87 4.75 12 4.75Z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="size-[17px] flex-none fill-[#181717]">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2.1c-3.2.7-3.88-1.37-3.88-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.84 1.18 3.1 0 4.43-2.69 5.4-5.25 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

export default function SocialAuthButtons({ pending, onSelect }: SocialAuthButtonsProps) {
  return (
    <div className="mt-[clamp(8px,1.4vh,16px)] grid grid-cols-2 gap-2.5">
      {PROVIDERS.map((provider) => (
        <button
          key={provider.key}
          type="button"
          aria-label={`Continue with ${provider.label}`}
          disabled={pending !== null}
          onClick={() => onSelect(provider.key)}
          className="flex min-h-[clamp(44px,5.6vh,50px)] cursor-pointer items-center justify-center gap-2.5 border border-[#c8c4b9] bg-[#fdfcf8] px-4 text-[14px] font-medium text-[#292822] transition-colors hover:border-[#292822] hover:bg-[#f1eee4] disabled:cursor-wait disabled:opacity-70"
        >
          {pending === provider.key ? (
            "Connecting…"
          ) : (
            <>
              {provider.key === "google" ? <GoogleIcon /> : <GitHubIcon />}
              {provider.label}
            </>
          )}
        </button>
      ))}
    </div>
  );
}