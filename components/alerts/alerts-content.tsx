"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAlerts } from "@/hooks/use-alerts";
import { alertKeys } from "@/lib/query-keys";
import { CreateAlertDialog } from "./create-alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Bell, ArrowUp, ArrowDown } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";
import { toast } from "sonner";
import type { AlertData } from "@/types/api";

function AlertStatusBadge({ alert }: { alert: AlertData }) {
  if (alert.isTriggered) {
    return <Badge className="bg-amber-500/15 text-amber-600 hover:bg-amber-500/15">Triggered</Badge>;
  }
  if (alert.isActive) {
    return <Badge className="bg-green-500/15 text-green-600 hover:bg-green-500/15">Active</Badge>;
  }
  return <Badge variant="outline" className="text-muted-foreground">Inactive</Badge>;
}

export function AlertsContent() {
  const { data: alerts, isLoading } = useAlerts();
  const queryClient = useQueryClient();

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch("/api/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isActive }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to update alert");
      }
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: alertKeys.all });
      toast.success(variables.isActive ? "Alert activated" : "Alert deactivated");
    },
    onError: (err: Error) => {
      toast.error("Failed to update alert", { description: err.message });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-32" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const alertList = alerts ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Price Alerts</h1>
        <CreateAlertDialog />
      </div>

      {alertList.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Bell className="mb-4 size-12" />
          <p className="text-lg font-medium">No alerts yet</p>
          <p className="text-sm">
            Create alerts to get notified when prices hit your targets.
          </p>
        </div>
      ) : (
        <>
        {/* Desktop table */}
        <div className="hidden md:block rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset</TableHead>
                <TableHead>Condition</TableHead>
                <TableHead>Target Price</TableHead>
                <TableHead>Current Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Active</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {alertList.map((alert) => (
                <TableRow key={alert.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">{alert.symbol}</span>
                      <span className="text-xs text-muted-foreground">
                        {alert.name}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {alert.condition === "ABOVE" ? (
                        <ArrowUp className="size-3 text-green-500" />
                      ) : (
                        <ArrowDown className="size-3 text-red-500" />
                      )}
                      {alert.condition}
                    </div>
                  </TableCell>
                  <TableCell>{formatCurrency(alert.targetPrice)}</TableCell>
                  <TableCell>{formatCurrency(alert.currentPrice)}</TableCell>
                  <TableCell>
                    <AlertStatusBadge alert={alert} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Switch
                      checked={alert.isActive}
                      disabled={alert.isTriggered || toggleMutation.isPending}
                      onCheckedChange={(checked: boolean) =>
                        toggleMutation.mutate({ id: alert.id, isActive: checked })
                      }
                      size="sm"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Mobile card layout */}
        <div className="space-y-3 md:hidden">
          {alertList.map((alert) => (
            <Card key={alert.id} size="sm">
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-semibold">{alert.symbol}</span>
                    <p className="text-xs text-muted-foreground">{alert.name}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <AlertStatusBadge alert={alert} />
                    <Switch
                      checked={alert.isActive}
                      disabled={alert.isTriggered || toggleMutation.isPending}
                      onCheckedChange={(checked: boolean) =>
                        toggleMutation.mutate({ id: alert.id, isActive: checked })
                      }
                      size="sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Condition</span>
                    <span className="flex items-center gap-1">
                      {alert.condition === "ABOVE" ? (
                        <ArrowUp className="size-3 text-green-500" />
                      ) : (
                        <ArrowDown className="size-3 text-red-500" />
                      )}
                      {alert.condition}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Current</span>
                    <span>{formatCurrency(alert.currentPrice)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Target</span>
                    <span className="font-medium">{formatCurrency(alert.targetPrice)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        </>
      )}
    </div>
  );
}
