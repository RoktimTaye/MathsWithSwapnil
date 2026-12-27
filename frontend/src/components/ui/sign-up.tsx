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
  className?: string;
}

const loadingMessages = [
  "Verifying credentials...",
  "Preparing your workspace...",
  "Almost there...",
];

export const AuthComponent = ({ onLogin, onRegister, className }: AuthComponentProps) => {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [inlineError, setInlineError] = useState("");
  const [modalStatus, setModalStatus] = useState<"closed" | "loading" | "error" | "success">("closed");
  const [modalErrorMessage, setModalErrorMessage] = useState("");

  const formId = useId();
  const fullNameId = `${formId}-full-name`;
  const emailId = `${formId}-email`;
  const passwordId = `${formId}-password`;
  const confirmPasswordId = `${formId}-confirm-password`;

  const confettiRef = useRef<ConfettiRef>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const submittingRef = useRef(false);
  const trimmedEmail = email.trim();
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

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

  const switchMode = (nextMode: "signin" | "signup") => {
    if (modalStatus === "loading") return;
    setMode(nextMode);
    setPassword("");
    setConfirmPassword("");
    setInlineError("");
    setModalStatus("closed");
    setModalErrorMessage("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || modalStatus !== "closed") return;

    if (!isEmailValid) {
      setInlineError("Please enter a valid email address.");
      return;
    }

    if (mode === "signup") {
      if (fullName.trim().length < 2) {
        setInlineError("Please enter your full name (at least 2 characters).");
        return;
      }
      if (password.length < 8) {
        setInlineError("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setInlineError("Passwords do not match.");
        return;
      }
    } else if (password.length < 1) {
      setInlineError("Please enter your password.");
      return;
    }

    submittingRef.current = true;
    setInlineError("");
    setModalStatus("loading");
    setModalErrorMessage("");

    try {
      if (mode === "signin") {
        await onLogin({ email: trimmedEmail, password });
      } else {
        await onRegister({ fullName: fullName.trim(), email: trimmedEmail, password });
      }
      setModalStatus("success");
      fireSideCanons();
    } catch (err) {
      setModalErrorMessage(
        err instanceof Error ? err.message : "Authentication failed. Please try again."
      );
      setModalStatus("error");
    } finally {
      submittingRef.current = false;
    }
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
        .glass-button { -webkit-tap-highlight-color: transparent; transition: background-color var(--anim-time) var(--anim-ease), transform var(--anim-time) var(--anim-ease); background: var(--color-accent); border: 1px solid var(--color-accent); }
        .glass-button:hover { background: var(--color-accent-deep); border-color: var(--color-accent-deep); transform: scale(0.985); }
        .glass-button-text { color: var(--color-accent-ink); }
        .glass-input-wrap { position: relative; z-index: 2; border-radius: 9999px; }
        .glass-input { display: flex; position: relative; width: 100%; align-items: center; gap: 0.5rem; border-radius: 9999px; padding: 0.3rem; backdrop-filter: blur(6px); transition: border-color 300ms ease, box-shadow 300ms ease; background: var(--color-surface-card); border: 1px solid var(--color-rule-2); }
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
                  <p className="text-base font-medium text-foreground">{modalErrorMessage}</p>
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
        <div className="mb-6 w-full">
          <div className="portal-tabs" role="tablist" aria-label="Account mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              disabled={modalStatus !== "closed"}
              className={mode === "signin" ? "is-active" : ""}
              onClick={() => switchMode("signin")}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              disabled={modalStatus !== "closed"}
              className={mode === "signup" ? "is-active" : ""}
              onClick={() => switchMode("signup")}
            >
              Create account
            </button>
          </div>
        </div>

        <fieldset disabled={modalStatus !== "closed"} className="w-full space-y-5">
          <BlurFade delay={0.03}>
            <p className="font-[var(--font-italic)] italic text-3xl tracking-tight text-foreground sm:text-4xl">
              {mode === "signin" ? "Welcome back" : "Create your account"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "signin"
                ? "Sign in with your email and password."
                : "Fill in your details to get started."}
            </p>
          </BlurFade>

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
                      onChange={(e) => setFullName(e.target.value)}
                      className="h-10 w-0 flex-grow bg-transparent pr-4 text-sm text-foreground placeholder:text-foreground/50"
                      required
                    />
                  </div>
                </div>
              </div>
            )}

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
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-10 w-0 flex-grow bg-transparent pr-4 text-sm text-foreground placeholder:text-foreground/50"
                    required
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor={passwordId}
                className="mb-1.5 block pl-3 text-xs font-semibold text-muted-foreground"
              >
                Password
              </label>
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
                    placeholder={mode === "signup" ? "At least 8 characters" : "Enter your password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 w-0 flex-grow bg-transparent text-sm text-foreground placeholder:text-foreground/50"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword(!showPassword)}
                    className="mr-1 rounded-full p-2 text-foreground/75 transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            {mode === "signup" && (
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
                      onChange={(e) => setConfirmPassword(e.target.value)}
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

            <div className="pt-2">
              <GlassButton
                type="submit"
                className="w-full"
                contentClassName="flex w-full items-center justify-center gap-2 font-semibold"
              >
                <span>{mode === "signin" ? "Sign in to workspace" : "Create student account"}</span>
                <ArrowRight className="h-4 w-4" />
              </GlassButton>
            </div>
          </form>
        </fieldset>
      </div>
    </div>
  );
};
