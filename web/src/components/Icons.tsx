import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 20, ...rest }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    ...rest,
  };
}

export const CloudIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M7.5 18a4.5 4.5 0 0 1-.3-8.99A6 6 0 0 1 18.7 10.5 3.75 3.75 0 0 1 18 18H7.5Z" />
  </svg>
);

export const UserIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M4.8 20c.8-3.5 3.6-5.4 7.2-5.4S18.4 16.5 19.2 20" />
  </svg>
);

export const HeartIcon = ({ filled = false, ...props }: IconProps & { filled?: boolean }) => (
  <svg {...base(props)} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 20.2s-7.4-4.6-7.4-9.6A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.4 3.2c0 5-7.4 9.6-7.4 9.6Z" />
  </svg>
);

export const PlusIcon = (props: IconProps) => (
  <svg {...base(props)} strokeWidth={2.2}>
    <path d="M12 5.5v13M5.5 12h13" />
  </svg>
);

export const CursorIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="m5 4 6.6 16 2.2-6.6L20 11.2 5 4Z" />
  </svg>
);

export const HandIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M8.4 11V6.2a1.4 1.4 0 0 1 2.8 0V11" />
    <path d="M11.2 10.4V4.9a1.4 1.4 0 0 1 2.8 0v5.5" />
    <path d="M14 10.6V6.6a1.4 1.4 0 0 1 2.8 0v6.9c0 4-2.8 6.5-6 6.5-2.4 0-4-1.3-5-3.3L4.4 13a1.5 1.5 0 0 1 2.6-1.4l1.4 2.2" />
  </svg>
);

export const CloseIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

export const SparkleIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M12 3.5 13.6 9 19 10.6 13.6 12.2 12 17.7 10.4 12.2 5 10.6 10.4 9 12 3.5Z" />
    <path d="M18.5 16.5 19.3 19l2.2.8-2.2.8-.8 2.4-.8-2.4-2.2-.8 2.2-.8.8-2.5Z" />
  </svg>
);

export const ChevronDownIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const CollapseIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="m7 14 5-5 5 5" />
  </svg>
);

export const BoldIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M7 5h5.5a3.5 3.5 0 0 1 0 7H7V5Zm0 7h6.5a3.5 3.5 0 0 1 0 7H7v-7Z" />
  </svg>
);

export const ItalicIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M10 5h8M6 19h8M14.5 5 9.5 19" />
  </svg>
);

export const UnderlineIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M7 4v7a5 5 0 0 0 10 0V4M5.5 20h13" />
  </svg>
);

export const StrikeIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M7 8a3.5 3.5 0 0 1 3.6-3h2.6A3.4 3.4 0 0 1 17 8M6 12h12M8.6 12c-1 1-1.1 3.4.5 4.4 1 .6 2.4.6 4 .6 2 0 3.4-.6 3.6-2.4" />
  </svg>
);

export const OrderedListIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M10 7h9M10 12h9M10 17h9M5 5.5 6.4 5v3M4.6 16.1c.2-1 1.8-1.2 2 0 .1.8-1.9 2-2 2.9h2.2" />
  </svg>
);

export const BulletListIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M10 7h9M10 12h9M10 17h9" />
    <circle cx="5.2" cy="7" r="1" fill="currentColor" stroke="none" />
    <circle cx="5.2" cy="12" r="1" fill="currentColor" stroke="none" />
    <circle cx="5.2" cy="17" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const EyeIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M2.8 12S6 6.8 12 6.8 21.2 12 21.2 12 18 17.2 12 17.2 2.8 12 2.8 12Z" />
    <circle cx="12" cy="12" r="2.6" />
  </svg>
);

export const EyeOffIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M4 4 20 20M9.5 7.4A9.7 9.7 0 0 1 12 7.2c6 0 9 4.8 9 4.8a16 16 0 0 1-2.7 3.1M6.1 9.6A15.7 15.7 0 0 0 3 12s3 4.8 9 4.8c1 0 2-.2 2.8-.5" />
  </svg>
);

export const SendIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="m4 11.5 15-6-4.2 13.2-3.2-5.4L4 11.5Z" />
  </svg>
);

export const LogoutIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M14 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h7M10 12h10M17 9l3 3-3 3" />
  </svg>
);

export const PenIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="m4 20 4.2-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
    <path d="m13.8 7.4 2.8 2.8" />
  </svg>
);

export const LockIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <rect x="5" y="10.5" width="14" height="9" rx="2" />
    <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" />
    <circle cx="12" cy="15" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);
