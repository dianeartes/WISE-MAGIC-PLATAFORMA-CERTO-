import React from "react";
import { Header } from "./Header";
import { WhatsAppButton } from "./WhatsAppButton";
import { MobileNav } from "./MobileNav";
import { AccessGuard } from "./AccessGuard";

interface LayoutProps {
  children: React.ReactNode;
  onClose?: () => void;
}

export function Layout({ children, onClose }: LayoutProps) {
  return (
    <AccessGuard>
      <div className="min-h-screen bg-background">
        <Header onClose={onClose} />
        <main className="px-3 sm:px-6 md:px-10 pb-24 md:pb-10">
          <div className="max-w-[1700px] lg:max-w-[2200px] w-full mx-auto">
            {children}
          </div>
        </main>
        <WhatsAppButton />
        <MobileNav />
      </div>
    </AccessGuard>
  );
}
