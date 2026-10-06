import React from "react";
import { PERMISSION_GROUPS, ApiPermission } from "@/types/permissions";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface PermissionSelectorProps {
  selectedPermissions: string[];
  onChange: (permissions: string[]) => void;
  groupIds?: string[];
  maxHeightClass?: string;
}

export function PermissionSelector({
  selectedPermissions,
  onChange,
  groupIds,
  maxHeightClass = "max-h-[320px]",
}: PermissionSelectorProps) {
  const togglePermission = (permId: string) => {
    if (selectedPermissions.includes(permId)) {
      onChange(selectedPermissions.filter((p) => p !== permId));
    } else {
      onChange([...selectedPermissions, permId]);
    }
  };

  const groupsToRender =
    groupIds && groupIds.length > 0
      ? PERMISSION_GROUPS.filter((g) => groupIds.includes(g.id))
      : PERMISSION_GROUPS;

  return (
    <div className={cn("space-y-4 overflow-y-auto pr-1", maxHeightClass)}>
      {groupsToRender.map((group) => (
        <div key={group.id} className="rounded-lg border border-border/70 bg-secondary/20 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <h5 className="text-xs font-bold uppercase tracking-wider text-foreground">{group.name}</h5>
            <span className="text-[11px] text-muted-foreground">{group.description}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
            {group.permissions.map((perm) => {
              const isSelected = selectedPermissions.includes(perm.id);
              const isDisabled = !perm.implemented;

              return (
                <button
                  type="button"
                  key={perm.id}
                  disabled={isDisabled}
                  onClick={() => togglePermission(perm.id)}
                  className={cn(
                    "flex items-start gap-2.5 rounded-md border p-2.5 text-left transition-all text-xs",
                    isSelected
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/60 bg-card/60 text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                    isDisabled && "opacity-40 cursor-not-allowed hover:bg-card/60 hover:text-muted-foreground"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded border mt-0.5 transition-colors",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-muted-foreground/40 bg-secondary/50"
                    )}
                  >
                    {isSelected && <Check className="h-3 w-3" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                      <span>{perm.label}</span>
                      {!perm.implemented && (
                        <Badge variant="outline" className="text-[9px] py-0 px-1 border-border">
                          Part 5+
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                      {perm.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
