"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { authClient } from "@/lib/auth-client";
import { toast } from "sonner";
import { LogOut, Loader2 } from "lucide-react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SettingsData {
  account: {
    name: string;
    email: string;
  };
  rateLimits: {
    globalRateLimitTokensPerMin: number;
    globalRateLimitCostPerDay: number;
  };
  notifications: {
    notifyUsageAlerts: boolean;
    notifyKeyExpiration: boolean;
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SettingsPage() {
  const router = useRouter();

  // Loading / error state
  const [loading, setLoading] = useState(true);
  const [savingAccount, setSavingAccount] = useState(false);
  const [savingLimits, setSavingLimits] = useState(false);

  // Account info
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");

  // Rate limits
  const [tokensPerMin, setTokensPerMin] = useState(10000);
  const [costPerDay, setCostPerDay] = useState(50);

  // Notifications
  const [notifyUsageAlerts, setNotifyUsageAlerts] = useState(true);
  const [notifyKeyExpiration, setNotifyKeyExpiration] = useState(true);

  // --------------------------------------------------------------------------
  // Fetch settings on mount
  // --------------------------------------------------------------------------

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      if (!res.ok) {
        throw new Error("Failed to load settings");
      }
      const data: SettingsData = await res.json();

      setEmail(data.account.email);
      setName(data.account.name);
      setTokensPerMin(data.rateLimits.globalRateLimitTokensPerMin);
      setCostPerDay(data.rateLimits.globalRateLimitCostPerDay);
      setNotifyUsageAlerts(data.notifications.notifyUsageAlerts);
      setNotifyKeyExpiration(data.notifications.notifyKeyExpiration);
    } catch {
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // --------------------------------------------------------------------------
  // Save account info
  // --------------------------------------------------------------------------

  async function handleSaveAccount() {
    setSavingAccount(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to save account info");
      }

      const data: SettingsData = await res.json();
      setEmail(data.account.email);
      setName(data.account.name);
      toast.success("Account information updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save account info"
      );
    } finally {
      setSavingAccount(false);
    }
  }

  // --------------------------------------------------------------------------
  // Save rate limits
  // --------------------------------------------------------------------------

  async function handleSaveLimits() {
    if (tokensPerMin <= 0 || costPerDay <= 0) {
      toast.error("Rate limit values must be positive numbers");
      return;
    }

    setSavingLimits(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          globalRateLimitTokensPerMin: tokensPerMin,
          globalRateLimitCostPerDay: costPerDay,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to update rate limits");
      }

      const data: SettingsData = await res.json();
      setTokensPerMin(data.rateLimits.globalRateLimitTokensPerMin);
      setCostPerDay(data.rateLimits.globalRateLimitCostPerDay);
      toast.success("Rate limits updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update rate limits"
      );
    } finally {
      setSavingLimits(false);
    }
  }

  // --------------------------------------------------------------------------
  // Toggle notification preference
  // --------------------------------------------------------------------------

  async function handleToggleNotification(
    key: "notifyUsageAlerts" | "notifyKeyExpiration",
    value: boolean
  ) {
    // Optimistically update state
    if (key === "notifyUsageAlerts") {
      setNotifyUsageAlerts(value);
    } else {
      setNotifyKeyExpiration(value);
    }

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: value }),
      });

      if (!res.ok) {
        // Revert on failure
        if (key === "notifyUsageAlerts") {
          setNotifyUsageAlerts(!value);
        } else {
          setNotifyKeyExpiration(!value);
        }
        toast.error("Failed to update notification preference");
        return;
      }

      toast.success("Notification preference updated");
    } catch {
      // Revert on failure
      if (key === "notifyUsageAlerts") {
        setNotifyUsageAlerts(!value);
      } else {
        setNotifyKeyExpiration(!value);
      }
      toast.error("Failed to update notification preference");
    }
  }

  // --------------------------------------------------------------------------
  // Sign out
  // --------------------------------------------------------------------------

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/");
  }

  // --------------------------------------------------------------------------
  // Loading skeleton
  // --------------------------------------------------------------------------

  if (loading) {
    return (
      <div className="flex flex-col gap-6 p-6 max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // Render
  // --------------------------------------------------------------------------

  return (
    <div className="flex flex-col gap-6 p-6 max-w-2xl">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>

      {/* Account Information */}
      <Card>
        <CardHeader>
          <CardTitle>Account Information</CardTitle>
          <CardDescription>Manage your account details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="name">Display Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <Button onClick={handleSaveAccount} disabled={savingAccount}>
            {savingAccount && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Save Changes
          </Button>
        </CardContent>
      </Card>

      {/* Global Rate Limits */}
      <Card>
        <CardHeader>
          <CardTitle>Global Rate Limits</CardTitle>
          <CardDescription>
            Set default limits for all connected apps.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label>Max Tokens per Minute</Label>
            <Input
              type="number"
              min={1}
              value={tokensPerMin}
              onChange={(e) => setTokensPerMin(Number(e.target.value))}
            />
          </div>
          <div className="grid gap-2">
            <Label>Max Cost per Day ($)</Label>
            <Input
              type="number"
              min={0.01}
              step={0.01}
              value={costPerDay}
              onChange={(e) => setCostPerDay(Number(e.target.value))}
            />
          </div>
          <Button onClick={handleSaveLimits} disabled={savingLimits}>
            {savingLimits && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Update Limits
          </Button>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>
            Configure how you want to be alerted.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Usage Alerts</Label>
              <p className="text-xs text-muted-foreground">
                Get notified when you approach your budget limit.
              </p>
            </div>
            <Switch
              checked={notifyUsageAlerts}
              onCheckedChange={(checked) =>
                handleToggleNotification("notifyUsageAlerts", checked)
              }
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Key Expiration</Label>
              <p className="text-xs text-muted-foreground">
                Get notified when a key is invalid or expired.
              </p>
            </div>
            <Switch
              checked={notifyKeyExpiration}
              onCheckedChange={(checked) =>
                handleToggleNotification("notifyKeyExpiration", checked)
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Sign Out */}
      <div className="flex justify-start">
        <Button variant="outline" className="gap-2" onClick={handleSignOut}>
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </div>
  );
}
