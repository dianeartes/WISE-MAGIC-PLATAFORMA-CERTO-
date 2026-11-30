import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        brand:
          "bg-brand text-primary-foreground font-display font-bold uppercase tracking-[0.12em] text-[11px] shadow-glow hover:brightness-110 hover:-translate-y-px active:translate-y-0",
        panel:
          "border border-purple-900/60 bg-[#160d26] text-white font-display font-semibold uppercase tracking-[0.1em] text-[10px] hover:border-pink-500/60 hover:bg-[#201135]",
        soft: "border border-lilac/30 bg-soft text-foreground font-display font-semibold uppercase tracking-[0.1em] text-[10px] hover:border-lilac/70 hover:shadow-glow-sm",
        icon: "border border-purple-900/60 bg-[#160d26] text-lilac hover:border-pink-500/60 hover:bg-[#201135]",
        danger:
          "border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20",
        chip: "bg-surface text-muted-foreground border border-purple-900/50 hover:text-white hover:border-pink-500/60 data-[active=true]:bg-brand-soft data-[active=true]:text-foreground data-[active=true]:border-primary",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        xs: "h-7 rounded-md px-2 text-xs",
        lg: "h-11 px-6",
        icon: "h-9 w-9",
        "icon-sm": "h-7 w-7 rounded-md [&_svg]:size-3.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
