"use client";
import Image from "next/image";
export default function GoogleSignInButton({
  disabled,
  onClick
}: {
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4 text-xs text-ink-secondary">
        <span className="h-px flex-1 bg-border" />
        <span>or continue with</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="relative flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#747775] bg-white px-4 text-sm font-medium text-[#1F1F1F] hover:bg-[#F8FAFD] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
      >
        <Image
          src="/google-g.png"
          alt="google auth link"
          width={20}
          height={20}
          className="shrink-0"
        />
        Continue with Google
      </button>
    </div>
  );
}
