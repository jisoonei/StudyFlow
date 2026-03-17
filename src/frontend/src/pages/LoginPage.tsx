import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { useInternetIdentity } from "../hooks/useInternetIdentity";

export default function LoginPage() {
  const { login, loginStatus } = useInternetIdentity();
  const isLoggingIn = loginStatus === "logging-in";

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      {/* Decorative paw prints */}
      <div className="absolute top-8 left-8 text-4xl opacity-20 rotate-12">
        🐾
      </div>
      <div className="absolute top-16 right-12 text-3xl opacity-15 -rotate-12">
        🐾
      </div>
      <div className="absolute bottom-12 left-16 text-2xl opacity-20 rotate-6">
        🐾
      </div>
      <div className="absolute bottom-8 right-8 text-4xl opacity-15 -rotate-6">
        🐾
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="bg-card rounded-3xl shadow-cat border border-border p-10 max-w-sm w-full text-center"
      >
        {/* Cat mascot */}
        <motion.div
          animate={{ y: [-6, 6, -6] }}
          transition={{
            duration: 3,
            repeat: Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
          className="flex justify-center mb-5"
        >
          <img
            src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
            alt="Study Cat Mascot"
            className="w-36 h-36 object-contain drop-shadow-lg"
          />
        </motion.div>

        <h1 className="text-3xl font-extrabold text-foreground mb-2 tracking-tight">
          StudyNeko 🎀
        </h1>
        <p className="text-muted-foreground text-sm mb-8 leading-relaxed">
          Your cozy study companion~
          <br />
          Track sessions, build streaks, stay focused! ✨
        </p>

        {/* Cat ear divider */}
        <div className="flex items-center justify-center gap-3 mb-7">
          <CatEarSVG />
          <span className="text-xs text-muted-foreground font-semibold uppercase tracking-widest">
            Sign in to start
          </span>
          <CatEarSVG flip />
        </div>

        <Button
          onClick={() => login()}
          disabled={isLoggingIn}
          className="w-full rounded-2xl bg-primary text-primary-foreground font-bold text-base py-6 shadow-cat-pink hover:opacity-90 transition-opacity"
          data-ocid="login.primary_button"
        >
          {isLoggingIn ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Connecting...
            </>
          ) : (
            "🐱 Let's Study!"
          )}
        </Button>

        <p className="text-xs text-muted-foreground mt-5 opacity-70">
          Powered by Internet Identity — secure & private
        </p>
      </motion.div>
    </div>
  );
}

function CatEarSVG({ flip }: { flip?: boolean }) {
  return (
    <svg
      width="20"
      height="18"
      viewBox="0 0 20 18"
      fill="none"
      aria-hidden="true"
      className="text-primary opacity-70"
      style={flip ? { transform: "scaleX(-1)" } : {}}
    >
      <title>Cat ear decoration</title>
      <path d="M2 16 L2 4 L10 14 Z" fill="currentColor" />
    </svg>
  );
}
