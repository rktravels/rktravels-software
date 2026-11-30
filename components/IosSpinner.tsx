import React from "react";

export interface IosSpinnerProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  size?: number | string;
}

/**
 * Authentic Apple iOS Activity Indicator (iOS Spinner)
 * Features 12 radial pill-shaped spokes with progressive gradient opacities
 * and the iconic 12-step discrete ticking rotation.
 */
export function IosSpinner({ className = "w-4 h-4", size, style, ...props }: IosSpinnerProps) {
  // Normalize className: replace standard animate-spin with animate-ios-spin for the authentic iOS stepping tick
  const baseClass = className.includes("animate-")
    ? className.replace(/\banimate-spin\b/g, "animate-ios-spin")
    : `animate-ios-spin ${className}`;

  const customStyle: React.CSSProperties = {
    ...style,
    ...(size ? { width: size, height: size } : {}),
  };

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 inline-block align-middle ${baseClass}`}
      style={customStyle}
      role="status"
      aria-label="Loading..."
      {...props}
    >
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="1" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.92" transform="rotate(30 12 12)" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.84" transform="rotate(60 12 12)" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" transform="rotate(90 12 12)" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.67" transform="rotate(120 12 12)" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.58" transform="rotate(150 12 12)" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.5" transform="rotate(180 12 12)" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.42" transform="rotate(210 12 12)" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.33" transform="rotate(240 12 12)" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.25" transform="rotate(270 12 12)" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.17" transform="rotate(300 12 12)" />
      <line x1="12" y1="2.2" x2="12" y2="6.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.08" transform="rotate(330 12 12)" />
    </svg>
  );
}

export default IosSpinner;
export { IosSpinner as Spinner, IosSpinner as Loader2 };
