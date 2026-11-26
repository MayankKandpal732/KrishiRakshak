import React from 'react';

const SIZE_MAP = {
  sm: {
    badge: 'w-7 h-7',
    text: 'text-base',
    subtitle: 'text-[9px]',
    gap: 'gap-2',
  },
  md: {
    badge: 'w-8 h-8',
    text: 'text-lg',
    subtitle: 'text-[10px]',
    gap: 'gap-2.5',
  },
  lg: {
    badge: 'w-10 h-10',
    text: 'text-xl',
    subtitle: 'text-[11px]',
    gap: 'gap-3',
  },
};

export function BrandLogo({
  size = 'md',
  variant = 'default',
  subtitle,
  className = '',
}) {
  const s = SIZE_MAP[size] || SIZE_MAP.md;
  const isLight = variant === 'light';

  return (
    <div className={`inline-flex items-center ${s.gap} ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${s.badge} rounded-xl shrink-0 shadow-xs`}
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="12" fill="#14533C" />
        <path
          d="M20 23.5C20 15.5 25.5 10 31 9.5C30.5 16 26.5 21.5 20 23.5Z"
          fill="#D4F077"
        />
        <path
          d="M20 23.5C20 17.5 15.8 13.2 10.5 13C11 18.2 14.8 22 20 23.5Z"
          fill="#D4F077"
          fillOpacity="0.72"
        />
        <path
          d="M20 27V18.5"
          stroke="#D4F077"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M9.5 29.5C13.5 27.2 26.5 27.2 30.5 29.5"
          stroke="#D4F077"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M12.5 33.2C16 31.4 24 31.4 27.5 33.2"
          stroke="#D4F077"
          strokeOpacity="0.65"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>

      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-extrabold ${s.text} tracking-tight leading-tight ${
            isLight ? 'text-white' : 'text-main'
          }`}
        >
          Krishi
          <span className={isLight ? 'text-[#D4F077]' : 'text-[#14533C] dark:text-[#D4F077]'}>
            Rakshak
          </span>
        </span>
        {subtitle && (
          <span
            className={`${s.subtitle} uppercase tracking-widest font-mono font-medium mt-0.5 hidden sm:inline ${
              isLight ? 'text-white/65' : 'text-charcoal-muted'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
