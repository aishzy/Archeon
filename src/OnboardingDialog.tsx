import { useEffect, useRef } from "react";
import { BookOpen, HardDrive, X } from "lucide-react";

export type OnboardingChoice = "fresh" | "sample";

interface OnboardingDialogProps {
  onChoose: (choice: OnboardingChoice) => void;
  onClose: () => void;
}

/**
 * Shown after "Get Started" (and after sign up / sign in): asks whether the
 * user wants an empty workspace or one pre-filled with the sample pages.
 */
export function OnboardingDialog({ onChoose, onClose }: OnboardingDialogProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="quick-switcher-overlay onboarding-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="onboarding-dialog" role="dialog" aria-modal="true" aria-label="Set up your workspace">
        <div className="onboarding-head">
          <div>
            <h2>Set up your workspace</h2>
            <p>Everything stays on this device either way. You can add or remove pages anytime.</p>
          </div>
          <button type="button" ref={closeRef} className="icon-button" aria-label="Close setup" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="onboarding-options">
          <button type="button" className="onboarding-option" onClick={() => onChoose("fresh")} autoFocus={false}>
            <span className="onboarding-option-icon"><HardDrive size={18} aria-hidden="true" /></span>
            <span className="onboarding-option-copy">
              <strong>Start fresh</strong>
              <span>An empty workspace, no pages to start. Home is always one click away. Clean slate, your own ideas.</span>
            </span>
          </button>
          <button type="button" className="onboarding-option" onClick={() => onChoose("sample")}>
            <span className="onboarding-option-icon"><BookOpen size={18} aria-hidden="true" /></span>
            <span className="onboarding-option-copy">
              <strong>Start with sample pages</strong>
              <span>Includes the guided pages and example notes — great for seeing how Archeon works.</span>
            </span>
          </button>
        </div>
        <p className="onboarding-foot">
          No account needed — sign up later only if you want to sync across devices.
        </p>
      </div>
    </div>
  );
}
