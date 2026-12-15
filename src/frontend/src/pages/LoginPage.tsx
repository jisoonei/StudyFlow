import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight, BookOpen, Eye, EyeOff, ListChecks, Loader2, LockKeyhole, Timer, UserRound } from "lucide-react";
import "./login.css";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "../api/client";
import { useAuth } from "../hooks/useAuth";
import { registrationError } from "../lib/registrationRules";

type Mode = "login" | "register";

export default function LoginPage() {
  const { login } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      toast.error("请输入用户名");
      return;
    }
    if (mode === "register") {
      const error = registrationError(username, password);
      if (error) {
        toast.error(error);
        return;
      }
    } else if (password.length < 6) {
      // Existing accounts retain the pre-existing sign-in behavior.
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
    <main className="sf-login sf-a1-canvas" aria-label="萌爪伴学登录与注册">
      <div className="sf-login-shell">
        <section className="sf-login-brand" aria-label="萌爪伴学 StudyFlow">
          <div className="sf-login-brand-top">
            <img src={`${import.meta.env.BASE_URL}desk/logo.webp`} alt="StudyFlow" className="sf-login-logo" width="540" height="180"/>
            <span>萌爪伴学</span>
          </div>
          <div className="sf-login-story">
            <span className="sf-login-kicker"><span aria-hidden="true"/> 你的专属学习空间</span>
            <h2>慢慢积累，<br/>每天进步一点。</h2>
            <p>把计划变成行动，把专注变成看得见的成长。</p>
          </div>
          <div className="sf-login-illustration" aria-hidden="true">
            <div className="sf-login-halo"/>
            <img src={`${import.meta.env.BASE_URL}desk/idle.webp`} alt="" width="1024" height="1024"/>
          </div>
          <div className="sf-login-features" aria-label="产品功能">
            <div><ListChecks size={18}/><span>有序计划</span></div>
            <div><Timer size={18}/><span>专注计时</span></div>
            <div><BookOpen size={18}/><span>成长记录</span></div>
          </div>
        </section>
        <section className="sf-login-form-panel" aria-labelledby="sf-login-title">
          <div className="sf-login-form-content">
            <div className="sf-login-form-heading">
              <p className="sf-login-form-kicker">WELCOME TO STUDYFLOW</p>
              <h1 id="sf-login-title">{mode === "login" ? "欢迎回来" : "开启学习旅程"}</h1>
              <p>{mode === "login" ? "登录你的账号，继续今天的学习。" : "创建属于你的学习空间，记录每一次进步。"}</p>
            </div>
            <div className="sf-login-switch" role="group" aria-label="登录或注册">
              {(["login", "register"] as Mode[]).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} disabled={pending}
                  onClick={() => { setMode(m); setShowPassword(false); }}>
                  {m === "login" ? "登录" : "注册"}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="sf-login-form" aria-busy={pending}>
              <div className="sf-login-field">
                <Label htmlFor="login-username">用户名</Label>
                <div className="sf-login-input-wrap">
                  <UserRound size={18} aria-hidden="true"/>
                  <Input id="login-username" name="username" placeholder={mode === "register" ? "输入用户名（1–10 字符）" : "输入用户名"} autoComplete="username"
                    autoCapitalize="none" spellCheck={false} value={username}
                    onChange={(e) => setUsername(e.target.value)} className="sf-login-input"/>
                </div>
              </div>
              <div className="sf-login-field">
                <Label htmlFor="login-password">密码</Label>
                <div className="sf-login-input-wrap">
                  <LockKeyhole size={18} aria-hidden="true"/>
                  <Input id="login-password" name="password" type={showPassword ? "text" : "password"} placeholder={mode === "register" ? "输入密码（8–16 位）" : "输入密码"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"} value={password}
                    onChange={(e) => setPassword(e.target.value)} className="sf-login-input"/>
                  <button className="sf-login-password-toggle" type="button" aria-label={showPassword ? "隐藏密码" : "显示密码"}
                    aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)}>
                    {showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}
                  </button>
                </div>
              </div>
              <Button type="submit" disabled={pending} className="sf-login-submit">
                {pending ? <><Loader2 className="sf-login-spinner h-4 w-4 animate-spin"/>{mode === "login" ? "登录中..." : "注册中..."}</>
                  : <>{mode === "login" ? "开始学习" : "创建账号"}<ArrowRight size={18} aria-hidden="true"/></>}
              </Button>
            </form>
            <p className="sf-login-alternate">{mode === "login" ? "还没有账号？" : "已经有账号？"}<button type="button" disabled={pending} onClick={() => { setMode(mode === "login" ? "register" : "login"); setShowPassword(false); }}>{mode === "login" ? "立即注册" : "返回登录"}</button></p>
          </div>
          <footer className="sf-login-footer">StudyFlow · 让学习有迹可循</footer>
        </section>
      </div>
    </main>
  );
}
