"use client";

import React, { useState } from "react";
import { ApiKeyRecord, ApiSlotStats } from "@/types/api-key";
import { ApiCard } from "./api-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Key, Plus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

interface ApiListProps {
  keys: ApiKeyRecord[];
  stats: ApiSlotStats;
  onOpenCreate: () => void;
  onRefresh: () => void;
}

export function ApiList({ keys, stats, onOpenCreate, onRefresh }: ApiListProps) {
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");

  const filteredKeys = keys.filter((k) => {
    if (filter !== "all" && k.status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return k.name.toLowerCase().includes(q) || k.keyLastFour.includes(q);
    }
    return true;
  });

  const isSlotAvailable = stats.availableSlots > 0;

  if (keys.length === 0) {
    return (
      <EmptyState
        icon={Key}
        title="No API Keys Yet"
        description="Create your first API key to begin accessing TechyBoy developer endpoints and services."
        action={
          <Button onClick={onOpenCreate} disabled={!isSlotAvailable}>
            <Plus className="h-4 w-4 mr-2" />
            Create API Key
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Controls Bar: Search & Status Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search API keys..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            maxLength={150}
            className="pl-9 h-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-1 bg-secondary/50 p-1 rounded-lg border border-border/60 self-stretch sm:self-auto overflow-x-auto">
          {["all", "active", "expired", "revoked"].map((statusOption) => (
            <button
              key={statusOption}
              onClick={() => setFilter(statusOption)}
              className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                filter === statusOption
                  ? "bg-card text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {statusOption}
            </button>
          ))}
        </div>
      </div>

      {/* API Cards Grid */}
      {filteredKeys.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/80 p-8 text-center text-xs text-muted-foreground">
          No API keys match your active filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredKeys.map((k) => (
            <ApiCard key={k.id} apiKey={k} onUpdated={onRefresh} />
          ))}
        </div>
      )}
    </div>
  );
}
