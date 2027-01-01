"use client";

import React, {
  Children,
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { LoadingButton } from "@/components/ui/loading-button";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader,
  Lock,
  Mail,
  PartyPopper,
  User,
  X,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useInView,
  type Transition,
  type Variants,
} from "framer-motion";
import confetti, {
  type CreateTypes as ConfettiInstance,
  type GlobalOptions as ConfettiGlobalOptions,
  type Options as ConfettiOptions,
} from "canvas-confetti";
import { cn } from "@/lib/utils";

type Api = { fire: (options?: ConfettiOptions) => void };
export type ConfettiRef = Api | null;

const DEFAULT_CONFETTI_GLOBAL_OPTIONS: ConfettiGlobalOptions = {
  resize: true,
  useWorker: true,
};

const Confetti = forwardRef<
  ConfettiRef,
  React.ComponentPropsWithRef<"canvas"> & {
    options?: ConfettiOptions;
    globalOptions?: ConfettiGlobalOptions;
    manualstart?: boolean;
  }
>((props, ref) => {
  const {
    options,
    globalOptions = DEFAULT_CONFETTI_GLOBAL_OPTIONS,
    manualstart = false,
    ...rest
  } = props;
  const instanceRef = useRef<ConfettiInstance | null>(null);
  const canvasRef = useCallback(
    (node: HTMLCanvasElement | null) => {
      if (node !== null) {
        if (instanceRef.current) return;
        instanceRef.current = confetti.create(node, { ...globalOptions, resize: true });
      } else if (instanceRef.current) {
        instanceRef.current.reset();
        instanceRef.current = null;
      }
    },
    [globalOptions]
  );
  const fire = useCallback(
    (opts = {}) => instanceRef.current?.({ ...options, ...opts }),
    [options]
  );
  const api = useMemo(() => ({ fire }), [fire]);
  useImperativeHandle(ref, () => api, [api]);
  useEffect(() => {
    if (!manualstart) fire();
  }, [manualstart, fire]);
  return <canvas ref={canvasRef} {...rest} />;
});
Confetti.displayName = "Confetti";

type TextLoopProps = {
  children: React.ReactNode[];
  className?: string;
  interval?: number;
  transition?: Transition;
  variants?: Variants;
  onIndexChange?: (index: number) => void;
  stopOnEnd?: boolean;
};

export function TextLoop({
  children,
  className,
  interval = 1.4,
  transition = { duration: 0.3 },
  variants,
  onIndexChange,
  stopOnEnd = false,
}: TextLoopProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const items = Children.toArray(children);

  useEffect(() => {
    const intervalMs = interval * 1000;
    const timer = setInterval(() => {
      setCurrentIndex((current) => {
        if (stopOnEnd && current === items.length - 1) {
          clearInterval(timer);
          return current;
        }
        const next = (current + 1) % items.length;
        onIndexChange?.(next);
        return next;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [items.length, interval, onIndexChange, stopOnEnd]);

  const motionVariants: Variants = {
    initial: { y: 18, opacity: 0 },
    animate: { y: 0, opacity: 1 },
    exit: { y: -18, opacity: 0 },
  };

  return (
    <div className={cn("relative inline-block whitespace-nowrap", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={currentIndex}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={transition}
          variants={variants || motionVariants}
        >
          {items[currentIndex]}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

interface BlurFadeProps {
  children: React.ReactNode;
  className?: string;
  variant?: { hidden: { y: number }; visible: { y: number } };
  duration?: number;
  delay?: number;
  yOffset?: number;
  inView?: boolean;
  blur?: string;
}

function BlurFade({
  children,
  className,
  variant,
  duration = 0.35,
  delay = 0,
  yOffset = 6,
  inView = true,
  blur = "6px",
}: BlurFadeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inViewResult = useInView(ref, { once: true, margin: "-40px" });
  const isInView = !inView || inViewResult;
  const defaultVariants: Variants = {
    hidden: { y: yOffset, opacity: 0, filter: `blur(${blur})` },
    visible: { y: 0, opacity: 1, filter: "blur(0px)" },
  };
  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={isInView ? "visible" : "hidden"}
      exit="hidden"
      variants={variant || defaultVariants}
      transition={{ delay: 0.03 + delay, duration, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const glassButtonVariants = cva(
  "relative isolate all-unset cursor-pointer rounded-full transition-all",
  {
    variants: {
      size: {
        default: "text-base font-medium",
        sm: "text-sm font-medium",
        lg: "text-lg font-medium",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { size: "default" },
  }
);

const glassButtonTextVariants = cva(
  "glass-button-text relative block select-none tracking-tighter",
  {
    variants: {
      size: {
        default: "px-6 py-3.5",
        sm: "px-4 py-2",
        lg: "px-8 py-4",
        icon: "flex h-10 w-10 items-center justify-center",
      },
    },
    defaultVariants: { size: "default" },
  }
);

export interface GlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof glassButtonVariants> {
  contentClassName?: string;
}

const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(
  ({ className, children, size, contentClassName, onClick, ...props }, ref) => {
    const handleWrapperClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const button = e.currentTarget.querySelector("button");
      if (button && !button.contains(e.target as Node)) button.click();
    };
    return (
      <div
        className={cn("glass-button-wrap cursor-pointer rounded-full relative", className)}
        onClick={handleWrapperClick}
      >
        <button
          className={cn("glass-button relative z-10", glassButtonVariants({ size }))}
          ref={ref}
          onClick={onClick}
          {...props}
        >
          <span className={cn(glassButtonTextVariants({ size }), contentClassName)}>
            {children}
          </span>
        </button>
      </div>
    );
  }
);
GlassButton.displayName = "GlassButton";

export interface AuthComponentProps {
  onLogin: (payload: { email: string; password: string }) => Promise<void>;
  onRegister: (payload: { fullName: string; email: string; password: string }) => Promise<void>;
  onGoogleAuth?: () => void;
  onForgotPassword?: (email: string) => Promise<void>;
  onVerifyResetOtp?: (payload: { email: string; otp: string }) => Promise<void>;
  onResetPassword?: (payload: { email: string; otp: string; password: string }) => Promise<void>;
  className?: string;
}

const loadingMessages = [
  "Verifying credentials...",
  "Preparing your workspace...",
  "Almost there...",
];

export const AuthComponent = ({
  onLogin,
  onRegister,
  onGoogleAuth,
  onForgotPassword,
  onVerifyResetOtp,
  onResetPassword,
  className,
}: AuthComponentProps) => {
  const [mode, setMode] = useState<"signin" | "signup" | "reset-otp" | "reset-password">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [otpStatus, setOtpStatus] = useState<"idle" | "verifying" | "error">("idle");
  const [otpError, setOtpError] = useState("");
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [inlineError, setInlineError] = useState("");
  const [oauthNotice, setOauthNotice] = useState("");
  const [forgotNotice, setForgotNotice] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [modalStatus, setModalStatus] = useState<"closed" | "loading" | "error" | "success">("closed");
  const [modalErrorMessage, setModalErrorMessage] = useState("");

  const formId = useId();
  const fullNameId = `${formId}-full-name`;
  const emailId = `${formId}-email`;
  const passwordId = `${formId}-password`;
  const confirmPasswordId = `${formId}-confirm-password`;

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const forgotSeqRef = useRef(0);
  const verifySeqRef = useRef(0);
  const modeRef = useRef(mode);
  const emailRef = useRef("");
  const confettiRef = useRef<ConfettiRef>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const submittingRef = useRef(false);
  const trimmedEmail = email.trim();
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    emailRef.current = trimmedEmail;
  }, [trimmedEmail]);

  useEffect(() => {
    if (modalStatus !== "closed") {
      if (!previousFocusRef.current && document.activeElement instanceof HTMLElement) {
        previousFocusRef.current = document.activeElement;
      }
      requestAnimationFrame(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const focusable = dialog.querySelector<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        (focusable ?? dialog).focus();
      });
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [modalStatus]);

  const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    );
    if (focusables.length === 0) {
      e.preventDefault();
      dialog.focus();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const fireSideCanons = useCallback(() => {
    const fire = confettiRef.current?.fire;
    if (fire) {
      const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 100 };
      fire({ ...defaults, particleCount: 45, origin: { x: 0, y: 1 }, angle: 60 });
      fire({ ...defaults, particleCount: 45, origin: { x: 1, y: 1 }, angle: 120 });
    }
  }, []);

  const switchMode = (nextMode: "signin" | "signup" | "reset-otp" | "reset-password") => {
    if (modalStatus === "loading") return;
    forgotSeqRef.current += 1;
    verifySeqRef.current += 1;
    setSendingOtp(false);
    setMode(nextMode);
    setOtp("");
    setOtpDigits(["", "", "", "", "", ""]);
    setOtpStatus("idle");
    setOtpError("");
    setPassword("");
    setConfirmPassword("");
    setInlineError("");
    setOauthNotice("");
    setForgotNotice("");
    setModalStatus("closed");
    setModalErrorMessage("");
  };

  useEffect(() => {
    if (mode !== "reset-otp" || otpSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setOtpSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, otpSecondsLeft]);

  const verifyOtpCode = useCallback(
    async (code: string) => {
      if (otpStatus === "verifying" || !/^\d{6}$/.test(code)) return;
      const targetEmail = trimmedEmail;
      const seq = ++verifySeqRef.current;
      if (!onVerifyResetOtp) {
        setOtp(code);
        setMode("reset-password");
        return;
      }
      setOtpStatus("verifying");
      setOtpError("");
      try {
        await onVerifyResetOtp({ email: targetEmail, otp: code });
        if (
          verifySeqRef.current !== seq ||
          modeRef.current !== "reset-otp" ||
          emailRef.current !== targetEmail
        ) {
          return;
        }
        setOtp(code);
        setOtpStatus("idle");
        setPassword("");
        setConfirmPassword("");
        setInlineError("");
        setMode("reset-password");
      } catch (err) {
        if (
          verifySeqRef.current !== seq ||
          modeRef.current !== "reset-otp" ||
          emailRef.current !== targetEmail
        ) {
          return;
        }
        setOtpStatus("error");
        setOtpError(
          err instanceof Error ? err.message : "Incorrect code, please try again"
        );
      }
    },
    [onVerifyResetOtp, otpStatus, trimmedEmail]
  );

  const handleOtpDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = "";
      setOtpDigits(next);
      setOtpStatus("idle");
      setOtpError("");
      return;
    }

    const digit = cleaned.slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    setOtpStatus("idle");
    setOtpError("");
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
    const joined = next.join("");
    if (joined.length === 6 && next.every((d) => d !== "")) {
      void verifyOtpCode(joined);
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      e.preventDefault();
      const next = [...otpDigits];
      next[index - 1] = "";
      setOtpDigits(next);
      setOtpStatus("idle");
      setOtpError("");
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ["", "", "", "", "", ""];
    pasted.split("").forEach((ch, idx) => {
      next[idx] = ch;
    });
    setOtpDigits(next);
    setOtpStatus("idle");
    setOtpError("");
    const focusIdx = Math.min(pasted.length - 1, 5);
    otpRefs.current[focusIdx]?.focus();
    if (pasted.length === 6) {
      void verifyOtpCode(pasted);
    }
  };

  const handleForgotClick = async () => {
    if (modalStatus !== "closed" || sendingOtp) return;
    setInlineError("");
    setOtpError("");
    if (onForgotPassword) {
      if (!isEmailValid) {
        setInlineError("Enter your email address first to reset your password.");
        return;
      }
      const targetEmail = trimmedEmail;
      const startMode = mode;
      const seq = ++forgotSeqRef.current;
      verifySeqRef.current += 1;
      setSendingOtp(true);
      try {
        let timerId: ReturnType<typeof setTimeout> | undefined;
        await Promise.race([
          onForgotPassword(targetEmail),
          new Promise<never>((_, reject) => {
            timerId = setTimeout(
              () => reject(new Error("Request timed out. Please try again.")),
              15000
            );
          }),
        ]).finally(() => {
          if (timerId) clearTimeout(timerId);
        });
        const modeMatches =
          modeRef.current === startMode ||
          (startMode === "reset-otp" && modeRef.current === "reset-password");
        if (
          forgotSeqRef.current !== seq ||
          !modeMatches ||
          emailRef.current !== targetEmail
        ) {
          return;
        }
        setMode("reset-otp");
        setOtp("");
        setOtpDigits(["", "", "", "", "", ""]);
        setOtpStatus("idle");
        setOtpError(
          modeRef.current === "reset-password"
            ? "A new code was sent. Please enter the latest 6-digit code."
            : ""
        );
        setOtpSecondsLeft(15 * 60);
        setPassword("");
        setConfirmPassword("");
        requestAnimationFrame(() => {
          otpRefs.current[0]?.focus();
        });
      } catch (err) {
        if (
          forgotSeqRef.current !== seq ||
          modeRef.current !== startMode ||
          emailRef.current !== targetEmail
        ) {
          return;
        }
        const msg = err instanceof Error ? err.message : "Unable to send reset OTP right now.";
        if (startMode === "reset-otp") {
          setOtpError(msg);
        } else {
          setInlineError(msg);
        }
      } finally {
        if (forgotSeqRef.current === seq) {
          setSendingOtp(false);
        }
      }
      return;
    }
    setForgotNotice(
      isEmailValid
        ? `Password reset for ${trimmedEmail} will be enabled once connected to the backend.`
        : "Password reset will be enabled once connected to the backend."
    );
  };

  const handleGoogleClick = () => {
    if (modalStatus !== "closed") return;
    if (onGoogleAuth) {
      onGoogleAuth();
      return;
    }
    setOauthNotice("Google sign-in will be enabled once OAuth is connected to the backend.");
  };

  const submitAuth = async () => {
    if (submittingRef.current || modalStatus !== "closed") return;

    if (!isEmailValid) {
      const msg = "Please enter a valid email address.";
      setInlineError(msg);
      throw new Error(msg);
    }

    if (mode === "signup" || mode === "reset-password") {
      if (mode === "signup" && fullName.trim().length < 2) {
        const msg = "Please enter your full name (at least 2 characters).";
        setInlineError(msg);
        throw new Error(msg);
      }
      if (password.length < 8) {
        const msg = "Password must be at least 8 characters.";
        setInlineError(msg);
        throw new Error(msg);
      }
      if (password !== confirmPassword) {
        const msg = "Passwords do not match.";
        setInlineError(msg);
        throw new Error(msg);
      }
    } else if (mode === "signin" && password.length < 1) {
      const msg = "Please enter your password.";
      setInlineError(msg);
      throw new Error(msg);
    }

    submittingRef.current = true;
    setInlineError("");
    setModalStatus("loading");
    setModalErrorMessage("");

    try {
      if (mode === "signin") {
        await onLogin({ email: trimmedEmail, password });
        setModalStatus("success");
        fireSideCanons();
      } else if (mode === "signup") {
        await onRegister({ fullName: fullName.trim(), email: trimmedEmail, password });
        setModalStatus("success");
        fireSideCanons();
      } else if (mode === "reset-password") {
        if (!onResetPassword) {
          throw new Error("Password reset is not configured.");
        }
        await onResetPassword({ email: trimmedEmail, otp, password });
        setModalStatus("closed");
        setMode("signin");
        setOtp("");
        setOtpDigits(["", "", "", "", "", ""]);
        setPassword("");
        setConfirmPassword("");
        setForgotNotice("Password updated! Sign in with your new password.");
      }
    } catch (err) {
      setModalErrorMessage(
        err instanceof Error ? err.message : "Authentication failed. Please try again."
      );
      setModalStatus("error");
      throw err;
    } finally {
      submittingRef.current = false;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitAuth().catch(() => {});
  };

  const closeModal = () => {
    setModalStatus("closed");
    setModalErrorMessage("");
  };

  return (
    <div className={cn("relative w-full", className)}>
      <style>{`
        .mws-glass-auth input[type="password"]::-ms-reveal,
        .mws-glass-auth input[type="password"]::-ms-clear { display: none !important; }
        .mws-glass-auth .glass-input input:focus,
        .mws-glass-auth .glass-input input:focus-visible {
          outline: none !important;
          box-shadow: none !important;
        }
        .mws-glass-auth input:-webkit-autofill,
        .mws-glass-auth input:-webkit-autofill:hover,
        .mws-glass-auth input:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0 30px transparent inset !important;
          -webkit-text-fill-color: var(--color-ink) !important;
          transition: background-color 5000s ease-in-out 0s !important;
        }
        .glass-button-wrap { --anim-time: 200ms; --anim-ease: cubic-bezier(0.25, 1, 0.5, 1); position: relative; z-index: 2; }
        .glass-button { -webkit-tap-highlight-color: transparent; transition: background-color var(--anim-time) var(--anim-ease), transform var(--anim-time) var(--anim-ease); background: var(--color-accent); border: 1px solid var(--color-accent); border-radius: 0.5rem; }
        .glass-button:hover { background: var(--color-accent-deep); border-color: var(--color-accent-deep); }
        .glass-button-text { color: var(--color-accent-ink); }
        .glass-input-wrap { position: relative; z-index: 2; border-radius: 0.5rem; }
        .glass-input { display: flex; position: relative; width: 100%; align-items: center; gap: 0.5rem; border-radius: 0.5rem; padding: 0.15rem 0.45rem; transition: border-color 200ms ease, box-shadow 200ms ease; background: var(--color-surface-card); border: 1px solid var(--color-rule-2); }
        .glass-input-wrap:focus-within .glass-input { border-color: var(--color-accent); box-shadow: 0 0 0 3px var(--color-accent-soft); }
      `}</style>

      <Confetti
        ref={confettiRef}
        manualstart
        className="pointer-events-none fixed inset-0 z-[999] h-full w-full"
      />

      <AnimatePresence>
        {modalStatus !== "closed" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          >
            <motion.div
              ref={dialogRef}
              tabIndex={-1}
              onKeyDown={handleDialogKeyDown}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="relative flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-border bg-card p-8 text-center shadow-2xl outline-none"
              role="alertdialog"
              aria-modal="true"
              aria-live="assertive"
              aria-label={
                modalStatus === "error"
                  ? "Authentication error"
                  : modalStatus === "success"
                    ? "Authentication successful"
                    : "Signing in"
              }
              aria-describedby={modalStatus === "error" ? "auth-dialog-message" : undefined}
            >
              {(modalStatus === "error" || modalStatus === "success") && (
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Close dialog"
                  className="absolute right-3 top-3 p-1 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
              {modalStatus === "error" && (
                <>
                  <AlertCircle className="h-12 w-12 text-destructive" />
                  <p id="auth-dialog-message" className="text-base font-medium text-foreground">
                    {modalErrorMessage}
                  </p>
                  <GlassButton type="button" onClick={closeModal} size="sm" className="mt-2">
                    Try Again
                  </GlassButton>
                </>
              )}
              {modalStatus === "loading" && (
                <TextLoop interval={1.3} stopOnEnd>
                  {loadingMessages.map((msg) => (
                    <div key={msg} className="flex flex-col items-center gap-3">
                      <Loader className="h-10 w-10 animate-spin text-primary" />
                      <p className="text-base font-medium text-foreground">{msg}</p>
                    </div>
                  ))}
                </TextLoop>
              )}
              {modalStatus === "success" && (
                <div className="flex flex-col items-center gap-3">
                  <PartyPopper className="h-11 w-11 text-green-500" />
                  <p className="text-base font-medium text-foreground">Welcome Aboard!</p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className="mws-glass-auth relative flex w-full flex-col justify-center"
        inert={modalStatus !== "closed"}
      >
        <fieldset disabled={modalStatus !== "closed"} className="w-full space-y-5">
          <BlurFade delay={0.03} className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {mode === "signin"
                ? "Log in to Maths With Swapnil"
                : mode === "signup"
                  ? "Create your account"
                  : mode === "reset-otp"
                    ? "Enter verification code"
                    : "Set new password"}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {mode === "signin" ? (
                "Connect to your student workspace with:"
              ) : mode === "signup" ? (
                "Get started with your student account:"
              ) : mode === "reset-otp" ? (
                <>
                  Please enter the 6 digit OTP code sent to{" "}
                  <span className="font-medium text-[var(--color-accent)]">{trimmedEmail}</span>.
                </>
              ) : (
                <>
                  Code verified for{" "}
                  <span className="font-medium text-[var(--color-accent)]">{trimmedEmail}</span>.
                </>
              )}
            </p>
          </BlurFade>

          {(mode === "signin" || mode === "signup") && (
            <>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleGoogleClick}
                  disabled={modalStatus !== "closed"}
                  className="flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-[var(--color-rule-2)] bg-[var(--color-surface-card)] px-4 text-sm font-medium text-foreground transition-colors hover:border-[var(--color-ink)]/30 hover:bg-[var(--color-paper-2)]"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.05 21.22 7.21 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.02 14.03A7.2 7.2 0 0 1 4.64 12c0-.7.13-1.39.38-2.03V6.83H1.01A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.01 5.17l4.01-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.78 1.01 6.83l4.01 3.14c.98-2.95 3.73-5.22 6.98-5.22z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>
                {oauthNotice ? (
                  <p className="text-center text-xs text-muted-foreground" role="status">
                    {oauthNotice}
                  </p>
                ) : null}
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[var(--color-rule)]" />
                <span className="mx-3 shrink-0 text-xs text-muted-foreground">Or continue with</span>
                <div className="flex-grow border-t border-[var(--color-rule)]" />
              </div>
            </>
          )}

          {mode === "reset-otp" ? (
            <div className="w-full space-y-5 pt-2">
              <div
                className="grid w-full grid-cols-6 gap-2 sm:gap-2.5"
                role="group"
                aria-label="6-digit verification code"
              >
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    aria-label={`Digit ${index + 1} of 6`}
                    value={digit}
                    disabled={otpStatus === "verifying"}
                    onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    onPaste={handleOtpPaste}
                    className={`h-13 w-full rounded-lg border bg-[var(--color-surface-card)] text-center text-lg font-semibold tabular-nums text-foreground transition-colors focus:outline-none focus-visible:outline-none ${
                      otpStatus === "error"
                        ? "border-red-500 text-red-600 dark:text-red-400"
                        : digit
                          ? "border-[var(--color-ink)]"
                          : "border-[var(--color-rule-2)] focus-visible:border-[var(--color-ink)]"
                    }`}
                  />
                ))}
              </div>

              {otpError ? (
                <p className="text-center text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {otpError}
                </p>
              ) : (
                <p className="text-center text-xs tabular-nums text-muted-foreground" aria-live="polite">
                  {otpSecondsLeft > 0 ? (
                    <>
                      Expires in{" "}
                      <span className="font-semibold text-foreground">
                        {String(Math.floor(otpSecondsLeft / 60)).padStart(2, "0")}:
                        {String(otpSecondsLeft % 60).padStart(2, "0")}
                      </span>
                    </>
                  ) : (
                    <span className="font-medium text-red-600 dark:text-red-400">
                      Code expired. Please resend.
                    </span>
                  )}
                </p>
              )}

              <button
                type="button"
                disabled={otpDigits.some((d) => d === "") || otpStatus === "verifying"}
                onClick={() => void verifyOtpCode(otpDigits.join(""))}
                className={`flex h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors ${
                  otpDigits.some((d) => d === "") || otpStatus === "verifying"
                    ? "cursor-not-allowed border border-[var(--color-rule-2)] bg-[var(--color-surface-card)] text-muted-foreground"
                    : "cursor-pointer bg-[var(--color-accent)] text-[var(--color-accent-ink)] hover:bg-[var(--color-accent-deep)]"
                }`}
              >
                {otpStatus === "verifying" ? "Verifying..." : "Verify"}
              </button>

              <p className="text-center text-xs text-muted-foreground">
                Didn&apos;t receive a code?{" "}
                <button
                  type="button"
                  disabled={sendingOtp || otpStatus === "verifying"}
                  onClick={handleForgotClick}
                  className="cursor-pointer font-medium text-foreground underline underline-offset-4 hover:text-[var(--color-accent)] disabled:opacity-50"
                >
                  {sendingOtp ? "Sending..." : "Resend code"}
                </button>
              </p>
            </div>
          ) : (
          <form onSubmit={handleSubmit} noValidate autoComplete="off" className="w-full space-y-4">
            {mode === "signup" && (
              <div>
                <label
                  htmlFor={fullNameId}
                  className="mb-1.5 block pl-3 text-xs font-semibold text-muted-foreground"
                >
                  Full name
                </label>
                <div className="glass-input-wrap w-full">
                  <div className="glass-input">
                    <div className="flex w-9 flex-shrink-0 items-center justify-center pl-1">
                      <User className="h-4 w-4 text-foreground/75" />
                    </div>
                    <input
                      id={fullNameId}
                      type="text"
                      name="mws-full-name"
                      autoComplete="off"
                      placeholder="Your full name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (inlineError) setInlineError("");
                      }}
                      className="h-10 w-0 flex-grow bg-transparent pr-4 text-sm text-foreground placeholder:text-foreground/50"
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            {mode !== "reset-password" && (
            <div>
              <label
                htmlFor={emailId}
                className="mb-1.5 block pl-3 text-xs font-semibold text-muted-foreground"
              >
                Email address
              </label>
              <div className="glass-input-wrap w-full">
                <div className="glass-input">
                  <div className="flex w-9 flex-shrink-0 items-center justify-center pl-1">
                    <Mail className="h-4 w-4 text-foreground/75" />
                  </div>
                  <input
                    id={emailId}
                    type="email"
                    name="mws-email"
                    autoComplete="off"
                    placeholder="student@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (inlineError) setInlineError("");
                    }}
                    className="h-10 w-0 flex-grow bg-transparent pr-4 text-sm text-foreground placeholder:text-foreground/50"
                    required
                  />
                </div>
              </div>
            </div>
            )}

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                <label
                  htmlFor={passwordId}
                  className="block text-xs font-semibold text-muted-foreground"
                >
                  {mode === "reset-password" ? "New password" : "Password"}
                </label>
                {mode === "signin" ? (
                  <button
                    type="button"
                    disabled={modalStatus !== "closed" || sendingOtp}
                    onClick={handleForgotClick}
                    className="cursor-pointer text-xs font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-[var(--color-accent)]"
                  >
                    {sendingOtp ? "Sending OTP..." : "Forgot password?"}
                  </button>
                ) : null}
              </div>
              <div className="glass-input-wrap w-full">
                <div className="glass-input">
                  <div className="flex w-9 flex-shrink-0 items-center justify-center pl-1">
                    <Lock className="h-4 w-4 text-foreground/75" />
                  </div>
                  <input
                    id={passwordId}
                    type={showPassword ? "text" : "password"}
                    name="mws-password"
                    autoComplete="new-password"
                    placeholder={mode === "signin" ? "Enter your password" : "At least 8 characters"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (inlineError) setInlineError("");
                    }}
                    className="h-10 w-0 flex-grow bg-transparent text-sm text-foreground placeholder:text-foreground/50"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword(!showPassword)}
                    className="mr-1 inline-flex h-11 w-11 items-center justify-center rounded-full text-foreground/75 transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              {forgotNotice && mode === "signin" ? (
                <p className="mt-1.5 pl-1 text-xs text-muted-foreground" role="status">
                  {forgotNotice}
                </p>
              ) : null}
            </div>

            {(mode === "signup" || mode === "reset-password") && (
              <div>
                <label
                  htmlFor={confirmPasswordId}
                  className="mb-1.5 block pl-3 text-xs font-semibold text-muted-foreground"
                >
                  Confirm password
                </label>
                <div className="glass-input-wrap w-full">
                  <div className="glass-input">
                    <div className="flex w-9 flex-shrink-0 items-center justify-center pl-1">
                      <Lock className="h-4 w-4 text-foreground/75" />
                    </div>
                    <input
                      id={confirmPasswordId}
                      type={showConfirmPassword ? "text" : "password"}
                      name="mws-confirm-password"
                      autoComplete="new-password"
                      placeholder="Confirm password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (inlineError) setInlineError("");
                      }}
                      className="h-10 w-0 flex-grow bg-transparent text-sm text-foreground placeholder:text-foreground/50"
                      required
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="mr-1 rounded-full p-2 text-foreground/75 transition-colors hover:text-foreground"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {inlineError ? (
              <p className="portal-error" role="alert">
                {inlineError}
              </p>
            ) : null}

            <div className="pt-1">
              <LoadingButton
                type="submit"
                variant="accent"
                onAction={submitAuth}
                pendingLabel={
                  mode === "signin"
                    ? "Signing in…"
                    : mode === "signup"
                      ? "Creating…"
                      : "Updating…"
                }
                successLabel={
                  mode === "signin"
                    ? "Signed in"
                    : mode === "signup"
                      ? "Created"
                      : "Updated"
                }
                errorLabel="Try again"
                disabled={modalStatus !== "closed"}
                className="w-full !h-11"
              >
                {mode === "signin"
                  ? "Log in"
                  : mode === "signup"
                    ? "Create account"
                    : "Reset password"}
              </LoadingButton>
            </div>
          </form>
          )}

          <p className="text-center text-sm text-muted-foreground">
            {mode === "signin" ? (
              <>
                New to Maths With Swapnil?{" "}
                <button
                  type="button"
                  disabled={modalStatus !== "closed"}
                  onClick={() => switchMode("signup")}
                  className="cursor-pointer font-medium text-foreground underline underline-offset-4 hover:text-[var(--color-accent)]"
                >
                  Sign up for an account
                </button>
              </>
            ) : mode === "reset-otp" || mode === "reset-password" ? (
              <>
                Remembered your password?{" "}
                <button
                  type="button"
                  disabled={modalStatus !== "closed"}
                  onClick={() => switchMode("signin")}
                  className="cursor-pointer font-medium text-foreground underline underline-offset-4 hover:text-[var(--color-accent)]"
                >
                  Back to log in
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  disabled={modalStatus !== "closed"}
                  onClick={() => switchMode("signin")}
                  className="cursor-pointer font-medium text-foreground underline underline-offset-4 hover:text-[var(--color-accent)]"
                >
                  Log in
                </button>
              </>
            )}
          </p>
        </fieldset>
      </div>
    </div>
  );
};
