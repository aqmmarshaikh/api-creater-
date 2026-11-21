"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/auth-context";
import {
  Flame,
  AlertTriangle,
  ShieldAlert,
  Trash2,
  Lock,
  CheckCircle2,
  XCircle,
  Key,
  Database,
  Users,
  Layers,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase/client";

export default function MasterDangerZonePage() {
  const { firebaseUser } = useAuth();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    "api_keys",
    "request_logs",
    "telemetry",
    "websites",
  ]);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [reauthDone, setReauthDone] = useState(false);
  const [confirmationInput, setConfirmationInput] = useState("");
  const [purging, setPurging] = useState(false);
  const [purgeResults, setPurgeResults] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleReauth = async () => {
    setErrorMessage(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setReauthDone(true);
      setStep(3);
    } catch (err: any) {
      console.error("Re-authentication error:", err);
      setErrorMessage(err.message || "Re-authentication failed. Please try again.");
    }
  };

  const handleExecutePurge = async () => {
    if (confirmationInput !== "DELETE EVERYTHING") {
      setErrorMessage("You must enter the exact confirmation phrase 'DELETE EVERYTHING'.");
      return;
    }

    setPurging(true);
    setErrorMessage(null);

    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch("/api/admin/danger/purge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-user-uid": firebaseUser?.uid || "",
          "x-user-email": firebaseUser?.email || "",
        },
        body: JSON.stringify({
          confirmationPhrase: confirmationInput,
          categories: selectedCategories,
        }),
      });

      const resData = await res.json();
      if (res.ok && resData.success) {
        setPurgeResults(resData.data);
        setStep(4);
      } else {
        setErrorMessage(resData.error?.message || "Purge execution failed.");
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Network error during purge operation.");
    } finally {
      setPurging(false);
    }
  };

  const resetModal = () => {
    setModalOpen(false);
    setStep(1);
    setReauthDone(false);
    setConfirmationInput("");
    setPurgeResults(null);
    setErrorMessage(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-destructive flex items-center gap-2">
            <Flame className="h-6 w-6" />
            Master Danger Zone
          </h1>
          <Badge variant="destructive" className="font-mono text-xs">
            HIGH-SECURITY LEVEL
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Perform controlled, atomic administrative purge operations across platform databases with 4-step multi-confirmation.
        </p>
      </div>

      {/* Safety Notice Card */}
      <Card className="border-destructive/40 bg-destructive/5">
        <CardContent className="p-5 space-y-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 text-destructive font-semibold text-sm">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>Multi-Confirmation Safety Architecture</span>
          </div>
          <p className="leading-relaxed">
            Destructive operations permanently delete records from Cloud Firestore. Accidental deletion is prevented by requiring:
          </p>
          <ol className="list-decimal list-inside space-y-1 font-mono text-[11px] text-foreground">
            <li>Explicit category selection & destructive modal warning</li>
            <li>Google OAuth Administrator Re-authentication</li>
            <li>Exact phrase verification: <strong className="text-destructive">DELETE EVERYTHING</strong></li>
            <li>Server-side audit logging and atomic collection processing</li>
          </ol>
          <p className="text-[11px] text-emerald-500 font-mono pt-1">
            ✓ The administrator&apos;s authentication identity, admin role, and application codebase are permanently preserved.
          </p>
        </CardContent>
      </Card>

      {/* Category Selection Card */}
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            Select Data Categories for Purge
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
            <label className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/20 cursor-pointer hover:bg-secondary/40">
              <input
                type="checkbox"
                checked={selectedCategories.includes("api_keys")}
                onChange={() => toggleCategory("api_keys")}
                className="h-4 w-4 rounded border-border text-destructive focus:ring-destructive"
              />
              <div>
                <span className="font-semibold text-foreground block">API Keys (`apiKeys`)</span>
                <span className="text-[10px] text-muted-foreground">All generated developer API keys</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/20 cursor-pointer hover:bg-secondary/40">
              <input
                type="checkbox"
                checked={selectedCategories.includes("request_logs")}
                onChange={() => toggleCategory("request_logs")}
                className="h-4 w-4 rounded border-border text-destructive focus:ring-destructive"
              />
              <div>
                <span className="font-semibold text-foreground block">Request Logs (`request_logs`)</span>
                <span className="text-[10px] text-muted-foreground">Historical HTTP request records</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/20 cursor-pointer hover:bg-secondary/40">
              <input
                type="checkbox"
                checked={selectedCategories.includes("telemetry")}
                onChange={() => toggleCategory("telemetry")}
                className="h-4 w-4 rounded border-border text-destructive focus:ring-destructive"
              />
              <div>
                <span className="font-semibold text-foreground block">AI Telemetry (`telemetryLogs`)</span>
                <span className="text-[10px] text-muted-foreground">Gemini model token & latency metrics</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/20 cursor-pointer hover:bg-secondary/40">
              <input
                type="checkbox"
                checked={selectedCategories.includes("websites")}
                onChange={() => toggleCategory("websites")}
                className="h-4 w-4 rounded border-border text-destructive focus:ring-destructive"
              />
              <div>
                <span className="font-semibold text-foreground block">Website Data (`website_snapshots`)</span>
                <span className="text-[10px] text-muted-foreground">Crawled snapshots and HTML pages</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3 rounded-lg border border-destructive/30 bg-destructive/5 cursor-pointer hover:bg-destructive/10 sm:col-span-2">
              <input
                type="checkbox"
                checked={selectedCategories.includes("non_admin_users")}
                onChange={() => toggleCategory("non_admin_users")}
                className="h-4 w-4 rounded border-destructive text-destructive focus:ring-destructive"
              />
              <div>
                <span className="font-semibold text-destructive block">Non-Admin User Profiles (`users`)</span>
                <span className="text-[10px] text-muted-foreground">Deletes developer accounts (Admin user is preserved)</span>
              </div>
            </label>
          </div>

          <div className="pt-2">
            <Button
              variant="destructive"
              onClick={() => setModalOpen(true)}
              disabled={selectedCategories.length === 0}
              className="text-xs h-10 px-5 shadow-lg"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              DELETE SELECTED PLATFORM DATA ({selectedCategories.length} Categories)
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 4-Step Destructive Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
          <div className="max-w-lg w-full rounded-2xl border border-destructive/40 bg-card p-6 shadow-2xl space-y-5">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2 text-destructive font-bold text-base">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <span>⚠️ PERMANENT PURGE OPERATION</span>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                Step {step} of 4
              </Badge>
            </div>

            {errorMessage && (
              <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-lg text-xs text-destructive flex items-center gap-2">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Step 1: Confirmation & Impact Review */}
            {step === 1 && (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  This operation will permanently delete documents from the following selected collections:
                </p>

                <ul className="space-y-1.5 font-mono text-xs bg-secondary/30 p-3 rounded-lg border border-border">
                  {selectedCategories.map((c) => (
                    <li key={c} className="flex items-center gap-2 text-foreground">
                      <span className="text-destructive font-bold">✕</span> {c}
                    </li>
                  ))}
                </ul>

                <p className="text-[11px] text-destructive font-mono font-semibold">
                  This action cannot be undone.
                </p>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" size="sm" onClick={resetModal} className="text-xs">
                    Cancel
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => setStep(2)} className="text-xs">
                    Proceed to Re-authentication →
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Google Re-authentication */}
            {step === 2 && (
              <div className="space-y-4 text-center py-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <Lock className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-foreground">Administrator Re-authentication</h3>
                  <p className="text-xs text-muted-foreground">
                    Please re-authenticate with your administrator Google credentials to confirm identity.
                  </p>
                </div>

                <div className="pt-2">
                  <Button onClick={handleReauth} variant="default" className="w-full text-xs h-10">
                    Authenticate with Google Account
                  </Button>
                </div>

                <div className="flex justify-start">
                  <Button variant="ghost" size="sm" onClick={resetModal} className="text-xs">
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Exact Confirmation Phrase */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-foreground block">
                    Type exact confirmation phrase to unlock execution:
                  </span>
                  <p className="text-xs font-mono text-destructive bg-destructive/10 p-2 rounded border border-destructive/20 select-all">
                    DELETE EVERYTHING
                  </p>
                </div>

                <Input
                  value={confirmationInput}
                  onChange={(e) => setConfirmationInput(e.target.value)}
                  placeholder="Type 'DELETE EVERYTHING' here..."
                  maxLength={50}
                  className="font-mono text-xs text-destructive border-destructive/40"
                  autoFocus
                />

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" size="sm" onClick={resetModal} className="text-xs">
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={confirmationInput !== "DELETE EVERYTHING" || purging}
                    onClick={handleExecutePurge}
                    className="text-xs font-mono"
                  >
                    {purging ? "Purging Collections..." : "CONFIRM AND PERMANENTLY PURGE"}
                  </Button>
                </div>
              </div>
            )}

            {/* Step 4: Purge Complete Results */}
            {step === 4 && purgeResults && (
              <div className="space-y-4 text-center py-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-foreground">Purge Execution Finished</h3>
                  <p className="text-xs text-muted-foreground">{purgeResults.message}</p>
                </div>

                <div className="bg-secondary/30 p-3 rounded-lg border border-border text-left font-mono text-xs space-y-1">
                  {Object.entries(purgeResults.results).map(([cat, ok]) => (
                    <div key={cat} className="flex justify-between">
                      <span className="text-foreground">{cat}</span>
                      <span className={ok ? "text-emerald-500" : "text-destructive"}>
                        {ok ? "✓ Purged" : "✕ Failed"}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2">
                  <Button variant="outline" size="sm" onClick={resetModal} className="w-full text-xs">
                    Close Danger Zone
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
