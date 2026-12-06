"use client";
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-primary-cta hover:bg-primary-hover",
        destructive: "bg-rose-600 text-white shadow-sm hover:bg-rose-700",
        outline:
          "border border-input bg-white text-slate-700 shadow-control hover:bg-slate-50 hover:text-slate-900",
        secondary: "bg-secondary text-secondary-foreground shadow-control hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        pillPrimary:
          "bg-primary text-primary-foreground rounded-full shadow-primary-cta text-xs font-semibold hover:bg-primary-hover",
        pillSecondary:
          "border border-slate-200 bg-white text-slate-700 rounded-full shadow-control text-xs font-semibold hover:bg-slate-50",
      },
      size: {
        default: "min-h-10 sm:h-9 px-4 py-2",
        sm: "min-h-9 sm:h-8 px-3.5 text-xs",
        lg: "min-h-11 sm:h-10 px-6",
        icon: "h-10 w-10 sm:h-9 sm:w-9",
      },
      shape: {
        pill: "rounded-full",
        rounded: "rounded-lg",
        default: "rounded-full",
      },
    },
    compoundVariants: [
      {
        variant: ["pillPrimary", "pillSecondary"],
        class: "rounded-full",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
      shape: "pill",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, shape, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, shape }), className)}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
