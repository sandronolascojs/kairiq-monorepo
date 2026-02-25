import * as React from "react";
import type { SVGProps } from "react";

/**
 * Kairiq logo — the two interlocking bracket shapes with blue gradient.
 * Use `size` for uniform scaling, or pass explicit `width`/`height` as props.
 */
export function Logo({
  size = 20,
  ...props
}: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        fill="url(#kairiq-a)"
        d="M24 0h-8v12.063A4 4 0 0 1 12 16H0v8h8.686a8 8 0 0 0 5.657-2.343l7.314-7.314A8 8 0 0 0 24 8.686V0Z"
      />
      <path
        fill="url(#kairiq-b)"
        d="M16 40h8V27.937A4 4 0 0 1 28 24h12v-8h-8.686a8 8 0 0 0-5.657 2.343l-7.314 7.314A8 8 0 0 0 16 31.314V40Z"
      />
      <defs>
        <linearGradient
          id="kairiq-a"
          x1={20}
          x2={20}
          y1={-0.997}
          y2={33.793}
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#75D8FC" />
          <stop offset={1} stopColor="#0072E5" />
        </linearGradient>
        <linearGradient
          id="kairiq-b"
          x1={20}
          x2={20}
          y1={-0.997}
          y2={33.793}
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#75D8FC" />
          <stop offset={1} stopColor="#0072E5" />
        </linearGradient>
      </defs>
    </svg>
  );
}
