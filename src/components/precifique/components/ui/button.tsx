import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/components/precifique/lib/utils";

// Button variants for Precifiq Artes
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d96b27] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer shadow-xs",
  {
    variants: {
      variant: {
        default: "bg-[#d96b27] text-white hover:bg-[#c65d1d] shadow-sm",
        destructive: "bg-[#dc2626] text-white hover:bg-[#b91c1c] shadow-sm",
        outline: "border border-[#cad7cb] bg-white text-[#1e3836] hover:bg-[#eaf3ed]",
        secondary: "bg-[#d96b27] text-white hover:bg-[#c65d1d] shadow-sm",
        ghost: "hover:bg-[#eaf3ed] text-[#1e3836] shadow-none",
        link: "text-[#d96b27] underline-offset-4 hover:underline shadow-none",
        nav: "bg-[#d96b27] text-white hover:bg-[#c65d1d] shadow-sm rounded-xl",
        navSecondary: "bg-[#d96b27] text-white hover:bg-[#c65d1d] shadow-sm rounded-xl",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-4",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
