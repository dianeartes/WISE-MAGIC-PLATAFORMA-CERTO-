import React from "react";

interface AccessGuardProps {
  children: React.ReactNode;
}

export function AccessGuard({ children }: AccessGuardProps) {
  // Directly grant access - no login or payment required
  return <>{children}</>;
}
