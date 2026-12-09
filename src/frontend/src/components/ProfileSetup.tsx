import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useGetCallerUserProfile, useSaveProfile } from "../hooks/useQueries";
import { useCompactDialogViewport } from "../hooks/useCompactDialogViewport";

const AVATARS = [["🐱", "小猫"], ["🐶", "小狗"], ["🐰", "小兔"], ["🐹", "仓鼠"], ["🐼", "熊猫"], ["🦊", "小狐狸"]];

interface Props {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function ProfileSetup({ open, onOpenChange }: Props) {
  const { data: profile } = useGetCallerUserProfile();
  const saveProfile = useSaveProfile();
  const dialogViewport = useCompactDialogViewport(open);

  const [name, setName] = useState(profile?.name ?? "");
  const [signature, setSignature] = useState(profile?.signature ?? "");
  const [avatar, setAvatar] = useState(profile?.avatar ?? "🐱");

  // 打开时用当前资料回填
  useEffect(() => {
    if (open) {
      setName(profile?.name ?? "");
      setSignature(profile?.signature ?? "");
      setAvatar(profile?.avatar ?? "🐱");
    }
  }, [open, profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("请输入名字");
      return;
    }
    try {
      await saveProfile.mutateAsync({
        name: name.trim(),
        signature: signature.trim() || null,
        avatar,
      });
      toast.success("资料已保存");
      onOpenChange?.(false);
    } catch {
      toast.error("保存失败");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange ?? (() => {})}>
      <DialogContent
        className="sf-compact-dialog sf-profile-dialog rounded-3xl border-border shadow-cat"
        style={dialogViewport}
        onOpenAutoFocus={(e) => { if (window.matchMedia("(max-width: 767px)").matches) e.preventDefault(); }}
        data-ocid="profile_setup.dialog"
      >
        <DialogHeader className="text-center">
          <DialogTitle className="text-xl font-bold text-foreground">
            {profile ? "编辑资料" : "完善你的资料"}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            设置头像、名字和个性签名
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="sf-profile-form">
          <div className="sf-profile-fields">
          <div className="space-y-1.5">
            <Label>头像</Label>
            <div className="sf-profile-avatar-options">
              {AVATARS.map(([a, label]) => (
                <button
                  key={a}
                  aria-label={label}
                  aria-pressed={a === avatar}
                  type="button"
                  onClick={() => setAvatar(a)}
                  className={cn(
                    "sf-profile-avatar-choice rounded-full text-xl flex items-center justify-center border-2 transition-all",
                    avatar === a
                      ? "border-primary bg-primary/10"
                      : "border-transparent bg-muted",
                  )}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-name">名字</Label>
            <Input
              id="profile-name"
              placeholder="例如：小樱"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-signature">个性签名（可选）</Label>
            <Input
              id="profile-signature"
              placeholder="写一句鼓励自己的话"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              className="rounded-xl"
            />
          </div>
          </div>
          <Button
            type="submit"
            disabled={!name.trim() || saveProfile.isPending}
            className="w-full rounded-xl bg-primary text-foreground hover:opacity-90 font-bold min-h-11"
          >
            {saveProfile.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> 保存中...
              </>
            ) : (
              "保存"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
