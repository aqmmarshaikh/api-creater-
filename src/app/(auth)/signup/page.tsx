"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword, updateProfile, signInWithPopup } from "firebase/auth";
import { auth, googleProvider, ensureAuthPersistence } from "@/lib/firebase/client";
import { useAuth } from "@/context/auth-context";
import { UserService } from "@/services/user.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/components/auth/auth-card";
import { mapFirebaseAuthError } from "@/lib/firebase/error-mapper";
import { useToast } from "@/components/ui/toast";
import { Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { TerminalLoader } from "@/components/ui/terminal-loader";

export default function SignupPage() {
  const router = useRouter();
  const { error, success } = useToast();
  const { authenticated, loading: authLoading } = useAuth();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");

  // Automatically redirect if already authenticated with persistent session
  useEffect(() => {
    if (!authLoading && authenticated) {
      router.replace("/dashboard");
    }
  }, [authenticated, authLoading, router]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!displayName.trim() || displayName.trim().length < 2) {
      setFormError("Full Name must be at least 2 characters.");
      return;
    }
    if (!email.trim()) {
      setFormError("Valid email is required.");
      return;
    }
    if (password.length < 8) {
      setFormError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await ensureAuthPersistence();
      const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(userCredential.user, { displayName: displayName.trim() });
      
      // Provision profile in Firestore
      await UserService.ensureProfile({
        uid: userCredential.user.uid,
        email: email.trim(),
        displayName: displayName.trim(),
      });

      success("Account created successfully! Welcome to TechyBoy.");
      router.push("/dashboard");
    } catch (err: any) {
      const msg = mapFirebaseAuthError(err);
      setFormError(msg);
      error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setLoading(true);
    setFormError("");
    try {
      await ensureAuthPersistence();
      const cred = await signInWithPopup(auth, googleProvider);
      await UserService.ensureProfile({
        uid: cred.user.uid,
        email: cred.user.email || "",
        displayName: cred.user.displayName || "User",
        photoURL: cred.user.photoURL,
      });

      success("Signed up with Google successfully!");
      router.push("/dashboard");
    } catch (err: any) {
      const msg = mapFirebaseAuthError(err);
      setFormError(msg);
      error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Create your account"
      description="Start creating and managing 5-slot API keys today."
      footer={
        <div className="space-y-1 text-center">
          <div>
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Sign In
            </Link>
          </div>
          <div className="text-[11px] text-muted-foreground">
            By creating an account, you agree to our{" "}
            <Link href="/privacy" className="underline hover:text-foreground">
              Privacy Policy &amp; Rules
            </Link>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSignup} className="space-y-3.5 relative">
        {loading && (
          <TerminalLoader
            overlay
            message="Registering developer account..."
            title="Sign Up"
            size="sm"
          />
        )}
        {formError && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            {formError}
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-foreground mb-1.5 block">Full Name</label>
          <div className="relative">
            <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ammar Khan"
              className="pl-9"
              disabled={loading}
              maxLength={100}
              required
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground mb-1.5 block">Email</label>
          <div className="relative">
            <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="developer@example.com"
              className="pl-9"
              disabled={loading}
              maxLength={100}
              required
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground mb-1.5 block">Password</label>
          <div className="relative">
            <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="pl-9 pr-9"
              disabled={loading}
              maxLength={128}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground mb-1.5 block">Confirm Password</label>
          <div className="relative">
            <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="pl-9 pr-9"
              disabled={loading}
              maxLength={128}
              required
            />
          </div>
        </div>

        <Button type="submit" className="w-full mt-2" loading={loading}>
          Create Account
        </Button>

        <div className="relative my-3">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border/80" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground font-mono">Or continue with</span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full text-xs font-medium"
          onClick={handleGoogleSignup}
          disabled={loading}
        >
          <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
            <path
              fill="currentColor"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="currentColor"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="currentColor"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="currentColor"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          Google Account
        </Button>
      </form>
    </AuthCard>
  );
}
