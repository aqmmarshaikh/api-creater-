import React from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "TechyBoy Admin Panel",
  description: "Administrative command and control platform for TechyBoy APIs.",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}
