import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Button({
  children,
  onClick,
  type = 'button',
  variant = 'primary', // 'primary' | 'secondary' | 'danger' | 'outline' | 'dashed' | 'violet-light' | 'rose-light'
  size = 'md', // 'sm' | 'md' | 'lg'
  disabled = false,
  loading = false,
  className = '',
  icon: Icon = null,
  ...props
}) {
  const baseStyle = "inline-flex items-center justify-center gap-1.5 font-bold transition-all duration-200 rounded-2xl active:scale-[0.98] select-none outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-900 disabled:opacity-50 disabled:active:scale-100 disabled:pointer-events-none";
  
  const variants = {
    primary: "bg-indigo-600 hover:bg-indigo-700 text-white shadow-md hover:shadow-lg border border-transparent focus:ring-indigo-500",
    secondary: "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-transparent focus:ring-slate-500",
    danger: "bg-rose-600 hover:bg-rose-700 text-white shadow-md hover:shadow-lg border border-transparent focus:ring-rose-500",
    outline: "border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-650 dark:text-slate-300 focus:ring-slate-500",
    dashed: "border border-dashed border-slate-300 hover:border-indigo-400 dark:border-slate-800 dark:hover:border-slate-750 text-slate-650 dark:text-slate-355 focus:ring-indigo-500",
    'violet-light': "bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/30 focus:ring-indigo-500",
    'rose-light': "bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/20 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/30 focus:ring-rose-500",
  };

  const sizes = {
    sm: "py-2 px-4 text-xs",
    md: "py-2.5 px-5 text-xs sm:text-sm",
    lg: "py-3.5 px-6 text-sm",
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      ) : Icon ? (
        <Icon className="w-4 h-4 shrink-0" />
      ) : null}
      <span className="inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}
