import React from 'react';
import { Card, CardContent } from './Card';

interface StatCardProps {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: {
    value: number;
    label: string;
    isPositive: boolean;
  };
}

export function StatCard({ title, value, icon, trend }: StatCardProps) {
  return (
    <Card>
      <CardContent className="flex flex-col h-full justify-between">
        <div className="flex justify-between items-start mb-4">
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 500, margin: 0 }}>
            {title}
          </p>
          {icon && (
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-[var(--accent-light)] text-[var(--accent-primary)]">
              {icon}
            </div>
          )}
        </div>
        <div>
          <h4 style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, lineHeight: 1 }}>
            {value}
          </h4>
          {trend && (
            <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', fontSize: '0.75rem' }}>
              <span style={{ 
                color: trend.isPositive ? 'var(--success)' : 'var(--danger)',
                fontWeight: 600,
                marginRight: '0.25rem'
              }}>
                {trend.isPositive ? '+' : ''}{trend.value}%
              </span>
              <span style={{ color: 'var(--text-secondary)' }}>
                {trend.label}
              </span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
