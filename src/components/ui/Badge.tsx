import React, { HTMLAttributes } from 'react';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'default';
}

export function Badge({ children, variant = 'default', className = '', ...props }: BadgeProps) {
  
  const getStyles = () => {
    switch(variant) {
      case 'success':
        return { bg: 'var(--accent-light)', color: 'var(--success)', border: 'transparent' };
      case 'warning':
        return { bg: '#fef3c7', color: 'var(--warning)', border: 'transparent' };
      case 'danger':
        return { bg: '#fee2e2', color: 'var(--danger)', border: 'transparent' };
      case 'info':
        return { bg: '#e0e7ff', color: '#4f46e5', border: 'transparent' };
      default:
        return { bg: 'var(--bg-secondary)', color: 'var(--text-primary)', border: 'var(--border-color)' };
    }
  };

  const styles = getStyles();

  return (
    <span 
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '0.25rem 0.625rem',
        borderRadius: 'var(--radius-full)',
        fontSize: '0.75rem',
        fontWeight: 600,
        backgroundColor: styles.bg,
        color: styles.color,
        border: styles.border === 'transparent' ? 'none' : `1px solid ${styles.border}`,
        whiteSpace: 'nowrap'
      }}
      {...props}
    >
      {children}
    </span>
  );
}
