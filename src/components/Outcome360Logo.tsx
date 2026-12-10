import React from 'react';

interface Outcome360LogoProps {
  size?: number;
  className?: string;
}

export function Outcome360Logo({ size = 36, className = '' }: Outcome360LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Outcome360 Logo"
    >
      <defs>
        <linearGradient id="o360-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#o360-bg)" />
      {/* 360-degree outer arc */}
      <path
        d="M20 8.5C13.6487 8.5 8.5 13.6487 8.5 20C8.5 26.3513 13.6487 31.5 20 31.5C26.3513 31.5 31.5 26.3513 31.5 20"
        stroke="white"
        strokeWidth="2.75"
        strokeLinecap="round"
      />
      {/* Upward attainment / target arrow */}
      <path
        d="M15.5 22.5L20 17.5L23 20.5L29 13.5"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25.5 13.5H29V17"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
