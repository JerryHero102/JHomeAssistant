import React from "react";

interface JLogoProps {
  size?: number;
  className?: string;
  withBackground?: boolean;
}

export const JLogo: React.FC<JLogoProps> = ({
  size = 32,
  className = "",
  withBackground = false,
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={className}
      style={{ display: "inline-block", verticalAlign: "middle" }}
    >
      <defs>
        <linearGradient id="jLogoBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0f172a" />
          <stop offset="50%" stop-color="#090d16" />
          <stop offset="100%" stop-color="#030712" />
        </linearGradient>

        <linearGradient id="jLogoRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.85" />
          <stop offset="40%" stop-color="#0ea5e9" stop-opacity="0.25" />
          <stop offset="70%" stop-color="#10b981" stop-opacity="0.3" />
          <stop offset="100%" stop-color="#10b981" stop-opacity="0.9" />
        </linearGradient>

        <radialGradient id="jLogoCenterGlow" cx="48%" cy="45%" r="60%">
          <stop offset="0%" stop-color="#0284c7" stop-opacity="0.45" />
          <stop offset="40%" stop-color="#0f172a" stop-opacity="0.2" />
          <stop offset="100%" stop-color="#030712" stop-opacity="0" />
        </radialGradient>

        <linearGradient id="jLogoMainGrad" x1="75%" y1="0%" x2="20%" y2="100%">
          <stop offset="0%" stop-color="#7dd3fc" />
          <stop offset="25%" stop-color="#38bdf8" />
          <stop offset="60%" stop-color="#0284c7" />
          <stop offset="85%" stop-color="#059669" />
          <stop offset="100%" stop-color="#10b981" />
        </linearGradient>

        <linearGradient id="jLogoHighlight" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
        </linearGradient>

        <linearGradient id="jLogoOrbitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#10b981" stop-opacity="0.9" />
          <stop offset="35%" stop-color="#38bdf8" stop-opacity="0.8" />
          <stop offset="75%" stop-color="#0284c7" stop-opacity="0.4" />
          <stop offset="100%" stop-color="#0284c7" stop-opacity="0.05" />
        </linearGradient>

        <radialGradient id="jLogoNodeCoreGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
          <stop offset="25%" stop-color="#7dd3fc" stop-opacity="0.9" />
          <stop offset="55%" stop-color="#0ea5e9" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#0284c7" stop-opacity="0" />
        </radialGradient>

        <radialGradient id="jLogoNodeGreenGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
          <stop offset="25%" stop-color="#6ee7b7" stop-opacity="0.9" />
          <stop offset="55%" stop-color="#10b981" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#059669" stop-opacity="0" />
        </radialGradient>

        <radialGradient id="jLogoNodeCyanGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
          <stop offset="25%" stop-color="#a5f3fc" stop-opacity="0.9" />
          <stop offset="55%" stop-color="#06b6d4" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#0891b2" stop-opacity="0" />
        </radialGradient>
      </defs>

      {withBackground && (
        <>
          <rect
            x="16"
            y="16"
            width="480"
            height="480"
            rx="116"
            ry="116"
            fill="url(#jLogoBgGrad)"
            stroke="url(#jLogoRimGrad)"
            strokeWidth="5"
          />
          <rect
            x="22"
            y="22"
            width="468"
            height="468"
            rx="110"
            ry="110"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.2"
            strokeOpacity="0.08"
          />
        </>
      )}

      <circle cx="256" cy="245" r="215" fill="url(#jLogoCenterGlow)" />

      {/* Ecosystem Orbit 1: Elliptical Satellite Path */}
      <path
        d="M 125 240 C 135 150 210 100 315 108"
        fill="none"
        stroke="url(#jLogoOrbitGrad)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="12 8"
        opacity="0.75"
      />

      {/* Ecosystem Orbit 2: Smart Feedback Arc */}
      <path
        d="M 170 330 C 145 285 155 210 205 165"
        fill="none"
        stroke="url(#jLogoOrbitGrad)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="8 6"
        opacity="0.45"
      />

      {/* Micro Constellation Mesh Links */}
      <line
        x1="125"
        y1="240"
        x2="215"
        y2="135"
        stroke="#38bdf8"
        strokeWidth="2"
        strokeOpacity="0.35"
        strokeDasharray="4 4"
      />
      <line
        x1="215"
        y1="135"
        x2="335"
        y2="115"
        stroke="#38bdf8"
        strokeWidth="2"
        strokeOpacity="0.35"
        strokeDasharray="4 4"
      />
      <line
        x1="125"
        y1="240"
        x2="200"
        y2="280"
        stroke="#10b981"
        strokeWidth="1.5"
        strokeOpacity="0.25"
        strokeDasharray="3 3"
      />

      {/* Shadow Silhouette for Depth */}
      <path
        d="M 335 145 L 335 315 C 335 385 280 425 215 425 C 145 425 105 380 105 330 C 105 305 125 285 150 285 C 175 285 195 305 195 328 C 195 348 208 365 230 365 C 255 365 275 345 275 315 L 275 145 Z"
        fill="#0284c7"
        opacity="0.25"
        transform="translate(0, 10)"
      />

      {/* Main 'J' Ribbon */}
      <path
        d="M 335 145 L 335 315 C 335 385 280 425 215 425 C 145 425 105 380 105 330 C 105 305 125 285 150 285 C 175 285 195 305 195 328 C 195 348 208 365 230 365 C 255 365 275 345 275 315 L 275 145 Z"
        fill="url(#jLogoMainGrad)"
      />

      {/* Left Inner Edge Light Highlight for 3D Bevel */}
      <path
        d="M 275 145 L 285 145 L 285 315 C 285 350 262 370 230 370 C 205 370 190 350 190 328 L 195 328 C 195 348 208 365 230 365 C 255 365 275 345 275 315 Z"
        fill="url(#jLogoHighlight)"
      />

      {/* Top Cyber Notch on J Stem */}
      <polygon
        points="275,145 335,145 335,160 275,150"
        fill="#ffffff"
        opacity="0.4"
      />

      {/* 1. Master Server Node (Jerry Core): Top of J */}
      <circle
        cx="335"
        cy="115"
        r="50"
        fill="url(#jLogoNodeCoreGlow)"
        opacity="0.6"
      />
      <circle
        cx="335"
        cy="115"
        r="26"
        fill="#0f172a"
        stroke="#38bdf8"
        strokeWidth="4"
      />
      <circle cx="335" cy="115" r="14" fill="#38bdf8" />
      <circle cx="335" cy="115" r="6" fill="#ffffff" />

      {/* 2. Device Node 1 (Green: Comfee / Environmental Sensor): Left */}
      <circle
        cx="125"
        cy="240"
        r="34"
        fill="url(#jLogoNodeGreenGlow)"
        opacity="0.65"
      />
      <circle
        cx="125"
        cy="240"
        r="16"
        fill="#0f172a"
        stroke="#10b981"
        strokeWidth="3"
      />
      <circle cx="125" cy="240" r="8" fill="#10b981" />
      <circle cx="125" cy="240" r="3.5" fill="#ffffff" />

      {/* 3. Gateway Node 2 (Cyan: ESP32 Smart Hub / Wi-Fi): Top-Left */}
      <circle
        cx="215"
        cy="135"
        r="28"
        fill="url(#jLogoNodeCyanGlow)"
        opacity="0.6"
      />
      <circle
        cx="215"
        cy="135"
        r="13"
        fill="#0f172a"
        stroke="#0ea5e9"
        strokeWidth="2.5"
      />
      <circle cx="215" cy="135" r="6.5" fill="#0ea5e9" />
      <circle cx="215" cy="135" r="2.5" fill="#ffffff" />

      {/* Smart Home Pulse Sparkle in Inner Loop */}
      <g transform="translate(235, 265)">
        <circle cx="0" cy="0" r="18" fill="#38bdf8" opacity="0.25" />
        <path
          d="M 0 -18 Q 0 0 -18 0 Q 0 0 0 18 Q 0 0 18 0 Q 0 0 0 -18 Z"
          fill="#ffffff"
        />
        <circle cx="0" cy="0" r="3" fill="#38bdf8" />
      </g>
    </svg>
  );
};
