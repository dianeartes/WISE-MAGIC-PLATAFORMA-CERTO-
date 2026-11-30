import { Card, CardContent } from "@/components/precifique/components/ui/card";
import { cn } from "@/components/precifique/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: number | string;
  className?: string;
  valueColor?: "primary" | "secondary" | "default";
  icon?: LucideIcon;
}

export function StatCard({ title, value, className, icon: Icon }: StatCardProps) {
  return (
    <Card className={cn("text-center bg-white border border-[#e2ebe3] rounded-2xl shadow-sm", className)}>
      <CardContent className="p-8">
        {Icon && (
          <div className="flex justify-center mb-4">
            <Icon className="h-12 w-12 text-[#2d4f4e]" strokeWidth={1.5} />
          </div>
        )}
        <h3 className="text-base font-semibold text-[#1e3836] mb-2">{title}</h3>
        <p className="text-5xl font-bold text-[#d96b27]">{value}</p>
      </CardContent>
    </Card>
  );
}
