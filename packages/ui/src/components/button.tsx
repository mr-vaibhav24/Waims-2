import * as React from 'react';
import { cn } from '../lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'critical' | 'plain';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'p-btn inline-flex items-center justify-center font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-50 disabled:pointer-events-none',
          {
            'bg-[#303030] text-white hover:bg-[#1A1A1A] shadow-sm': variant === 'primary',
            'bg-white text-gray-800 border border-gray-300 hover:bg-gray-50 shadow-sm': variant === 'secondary',
            'bg-[#E51C00] text-white hover:bg-[#C91800] shadow-sm': variant === 'critical',
            'bg-transparent text-blue-600 hover:underline': variant === 'plain',
            'h-7 px-2.5 text-xs': size === 'sm',
            'h-9 px-3.5 text-sm': size === 'md',
            'h-11 px-5 text-base': size === 'lg'
          },
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

