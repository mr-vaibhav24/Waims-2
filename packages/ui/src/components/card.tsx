import * as React from 'react';
import { cn } from '../lib/utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'solid' | 'glass';
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'solid', ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'p-card rounded-xl transition-shadow',
          {
            'bg-white border border-gray-200 shadow-sm': variant === 'solid',
            'bg-white/80 backdrop-blur-md border border-white/40 shadow-md': variant === 'glass'
          },
          className
        )}
        {...props}
      />
    );
  }
);
Card.displayName = 'Card';

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('p-card-h flex items-center justify-between p-4 border-b border-gray-100', className)} {...props} />
  )
);
CardHeader.displayName = 'CardHeader';

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('p-card-b p-4', className)} {...props} />
  )
);
CardContent.displayName = 'CardContent';

