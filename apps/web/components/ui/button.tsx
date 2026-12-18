import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

// Sizes follow Apollo's button (fixed height per size, bold, icon size set by size),
// with larger text than Apollo's sm/md because older family members use this app.
const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap border font-sans font-semibold leading-none no-underline transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-wait [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'border-primary bg-primary text-primary-foreground hover:border-primary-hover hover:bg-primary-hover',
        outline: 'border-2 border-primary bg-transparent text-primary hover:bg-secondary',
        secondary: 'border-border-strong bg-card text-foreground hover:bg-secondary',
        ghost: 'border-transparent bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground',
        destructive: 'border-border bg-transparent text-destructive hover:border-destructive hover:bg-destructive-surface',
        link: 'h-auto border-transparent px-0 text-link underline decoration-2 underline-offset-4 decoration-link-underline hover:text-link-hover hover:decoration-link-underline-hover',
      },
      size: {
        default: 'h-12 rounded-lg px-6 text-base [&_svg]:size-5',
        md: 'h-10 rounded-md px-5 text-[15px] [&_svg]:size-5',
        sm: 'h-9 rounded-md px-4 text-sm [&_svg]:size-4',
        icon: 'size-10 rounded-md p-0 [&_svg]:size-5',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean }

// forwardRef keeps `ref` reaching Radix triggers and ConfirmSubmit; React 19 also accepts `ref` as a prop.
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild = false, loading = false, disabled, children, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      ref={ref}
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? children : (
        <>
          {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {children}
        </>
      )}
    </Comp>
  )
})

export { Button, buttonVariants, type ButtonProps }
