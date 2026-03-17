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
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { useSaveProfile } from "../hooks/useQueries";

interface Props {
  open: boolean;
}

export default function ProfileSetup({ open }: Props) {
  const [name, setName] = useState("");
  const saveProfile = useSaveProfile();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await saveProfile.mutateAsync(name.trim());
  };

  return (
    <Dialog open={open}>
      <DialogContent
        className="rounded-3xl border-border shadow-cat max-w-sm"
        data-ocid="profile_setup.dialog"
      >
        <DialogHeader className="text-center">
          <div className="flex justify-center mb-2">
            <img
              src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
              alt="Study cat"
              className="w-24 h-24 object-contain"
            />
          </div>
          <DialogTitle className="text-xl font-bold text-foreground">
            What's your name? 🐱
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Let's set up your study space!
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-1.5">
            <Label htmlFor="profile-name">Your name</Label>
            <Input
              id="profile-name"
              placeholder="e.g. Sakura"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl"
              data-ocid="profile_setup.input"
              autoFocus
            />
          </div>
          <Button
            type="submit"
            disabled={!name.trim() || saveProfile.isPending}
            className="w-full rounded-xl bg-primary text-primary-foreground hover:opacity-90 font-bold"
            data-ocid="profile_setup.submit_button"
          >
            {saveProfile.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Setting up...
              </>
            ) : (
              "Let's Study! 🎀"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
