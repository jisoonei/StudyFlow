import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "../api/client";
import { useAuth } from "../hooks/useAuth";

type Mode = "login" | "register";

export default function LoginPage() {
  const { login } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      toast.error("请输入用户名");
      return;
    }
    if (password.length < 6) {
      toast.error("密码至少 6 位");
      return;
    }
    setPending(true);
    try {
      const res =
        mode === "login"
          ? await api.login(username.trim(), password)
          : await api.register(username.trim(), password);
      login(res.token, res.username);
      toast.success(mode === "login" ? "欢迎回来！" : "注册成功，欢迎加入！");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "操作失败");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="min-h-screen sf-a1-canvas flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="sf-a1-card rounded-3xl shadow-cat border border-border p-8 max-w-sm w-full text-center"
      >
        <div className="flex h-24 justify-center items-center mb-1">
          <img
            src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
            alt="Study Cat Mascot"
            className="w-36 h-36 object-contain drop-shadow-lg"
          />
        </div>

        <h1 className="text-3xl font-extrabold text-foreground mb-2 tracking-tight">
          StudyFlow 🎀
        </h1>
        <p className="text-muted-foreground text-sm mb-6 leading-relaxed">
          你的温馨学习伙伴，记录学习、保持专注
        </p>

        {/* 登录 / 注册切换 */}
        <div className="flex rounded-xl bg-muted p-1 mb-6">
          {(["login", "register"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`flex-1 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                mode === m
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground"
              }`}
            >
              {m === "login" ? "登录" : "注册"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          <div className="space-y-1.5">
            <Label htmlFor="login-username">用户名</Label>
            <Input
              id="login-username"
              placeholder="2~20 个字符"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="rounded-xl"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="login-password">密码</Label>
            <Input
              id="login-password"
              type="password"
              placeholder="至少 6 位"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <Button
            type="submit"
            disabled={pending}
            className="w-full rounded-2xl bg-primary text-foreground font-bold py-5 shadow-cat-pink hover:opacity-90 transition-opacity"
          >
            {pending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {mode === "login" ? "登录中..." : "注册中..."}
              </>
            ) : mode === "login" ? (
              "开始学习"
            ) : (
              "创建账号"
            )}
          </Button>
        </form>
      </motion.div>
    </div>
  );
}
