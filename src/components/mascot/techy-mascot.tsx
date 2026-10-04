"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/context/auth-context";
import { isUnrestrictedAdminUser } from "@/lib/security/admin-privileges";
import { X, Zap } from "lucide-react";

const HELPFUL_QUOTES = [
  "Beep boop! ⚡ TechyBoy Gateway is running at 100% speed!",
  "Pro tip: Test endpoints live in the Dashboard Tester tab!",
  "Cheerio + Playwright combo is ready to crawl any site 🚀",
  "0 errors in the matrix. Everything is running smooth!",
  "Structured JSON data ready for training AI models ✨",
  "Need to inspect crawl telemetry? Head to Request Logs!",
  "Keep building awesome APIs today! ⚡",
];

export function TechyMascot() {
  const { user } = useAuth();
  const isAdmin = isUnrestrictedAdminUser(user?.email) || isUnrestrictedAdminUser(user?.uid);

  // Core state
  const [mounted, setMounted] = useState(false);
  const [isSnoozed, setIsSnoozed] = useState(false);
  const [xPos, setXPos] = useState(120);
  const [direction, setDirection] = useState<1 | -1>(1); // 1 = right, -1 = left
  const [isWalking, setIsWalking] = useState(true);
  const [isJumping, setIsJumping] = useState(false);
  const [isMicroHop, setIsMicroHop] = useState(false);
  const [speech, setSpeech] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0 });

  const animFrameRef = useRef<number | null>(null);
  const speechTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pauseTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const jumpTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize from localStorage
  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem("techyboy_mascot_snooze");
      if (saved === "true") setIsSnoozed(true);
    } catch {}

    if (typeof window !== "undefined") {
      setXPos(Math.max(60, Math.min(window.innerWidth - 180, 140)));
    }
  }, []);

  const toggleSnooze = useCallback(() => {
    setIsSnoozed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("techyboy_mascot_snooze", String(next));
      } catch {}
      return next;
    });
    setSpeech(null);
  }, []);

  const showQuote = useCallback(
    (customText?: string) => {
      if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);

      if (customText) {
        setSpeech(customText);
      } else {
        const adminQuotes = [
          `Welcome Master ${user?.displayName || "Ammar"}! ⚡ Super-Admin clearance verified!`,
          "Unlimited quota active: No limits, no expiration for you!",
          ...HELPFUL_QUOTES,
        ];
        const list = isAdmin ? adminQuotes : HELPFUL_QUOTES;
        const randomQuote = list[Math.floor(Math.random() * list.length)];
        setSpeech(randomQuote);
      }

      speechTimeoutRef.current = setTimeout(() => {
        setSpeech(null);
      }, 4200);
    },
    [isAdmin, user?.displayName]
  );

  // Direct Click on Mascot: Joy Jump + Speech Bubble
  const handleDirectClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isDragging) return;

      setIsJumping(true);
      if (jumpTimeoutRef.current) clearTimeout(jumpTimeoutRef.current);
      jumpTimeoutRef.current = setTimeout(() => setIsJumping(false), 600);

      showQuote();
    },
    [isDragging, showQuote]
  );

  // Global Click Listener: Micro-hop whenever user clicks anywhere on website
  useEffect(() => {
    if (!mounted || isSnoozed) return;

    let lastHop = 0;
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("#techyboy-mascot-root")) return;

      const now = Date.now();
      if (now - lastHop < 600) return; // Debounce hops
      lastHop = now;

      setIsMicroHop(true);
      setTimeout(() => setIsMicroHop(false), 350);
    };

    window.addEventListener("click", handleGlobalClick, { passive: true });
    return () => window.removeEventListener("click", handleGlobalClick);
  }, [mounted, isSnoozed]);

  // Autonomous Walking Patrol Loop (smooth 60 FPS translation)
  useEffect(() => {
    if (!mounted || isSnoozed || isDragging || !isWalking) return;

    const SPEED = 0.9; // Pixels per frame (~55px/sec)

    const tick = () => {
      setXPos((currentX) => {
        const screenWidth = typeof window !== "undefined" ? window.innerWidth : 1024;
        const minX = 40;
        const maxX = Math.max(minX + 120, screenWidth - 120);

        let nextX = currentX + direction * SPEED;

        // Reach right boundary -> turn around
        if (nextX >= maxX) {
          nextX = maxX;
          setDirection(-1);
          setIsWalking(false);
          pauseTimeoutRef.current = setTimeout(() => setIsWalking(true), 2400);
        }
        // Reach left boundary -> turn around
        else if (nextX <= minX) {
          nextX = minX;
          setDirection(1);
          setIsWalking(false);
          pauseTimeoutRef.current = setTimeout(() => setIsWalking(true), 2400);
        }

        return nextX;
      });

      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (pauseTimeoutRef.current) clearTimeout(pauseTimeoutRef.current);
    };
  }, [mounted, isSnoozed, isDragging, isWalking, direction]);

  // Periodic Idle Moments (Waving, Pausing, Talking)
  useEffect(() => {
    if (!mounted || isSnoozed) return;

    const interval = setInterval(() => {
      if (isWalking && !isDragging) {
        setIsWalking(false);
        if (Math.random() > 0.6) {
          showQuote();
        }
        setTimeout(() => setIsWalking(true), 3200);
      }
    }, 16000);

    return () => clearInterval(interval);
  }, [mounted, isSnoozed, isWalking, isDragging, showQuote]);

  // Mouse Drag & Drop
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragOffset({ x: e.clientX - xPos });
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const screenWidth = window.innerWidth;
      const newX = Math.max(20, Math.min(screenWidth - 100, e.clientX - dragOffset.x));
      setXPos(newX);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  if (!mounted) return null;

  // Snoozed State: Compact badge in corner
  if (isSnoozed) {
    return (
      <div className="fixed bottom-4 right-4 z-40 select-none">
        <button
          onClick={toggleSnooze}
          className="group flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-background/90 px-3 py-1.5 text-xs text-muted-foreground shadow-lg backdrop-blur-md transition-all hover:border-cyan-400 hover:text-cyan-400 hover:shadow-cyan-500/20"
          title="Click to wake up TechyBoy Mascot"
        >
          <Zap className="h-3.5 w-3.5 text-cyan-400 transition-transform group-hover:scale-125" />
          <span className="font-mono text-[11px] font-medium">Wake Mascot</span>
        </button>
      </div>
    );
  }

  return (
    <div
      id="techyboy-mascot-root"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 select-none overflow-visible h-32"
      aria-hidden="true"
    >
      <div
        style={{
          transform: `translateX(${xPos}px)`,
          transition: isDragging ? "none" : "transform 0.05s linear",
        }}
        className="pointer-events-auto absolute bottom-1 flex flex-col items-center"
      >
        {/* Sleek Floating Speech Bubble */}
        {speech && (
          <div
            className="mb-2 max-w-[220px] rounded-xl border border-cyan-500/40 bg-card/95 px-3 py-2 text-center text-xs font-medium text-foreground shadow-xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-200"
            style={{
              boxShadow: "0 8px 24px -4px rgba(6, 182, 212, 0.3)",
            }}
          >
            <p className="line-clamp-3 text-[11px] leading-tight">{speech}</p>
            {/* Bubble arrow pointing down */}
            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-0 w-0 border-x-4 border-x-transparent border-t-4 border-t-card/95" />
          </div>
        )}

        {/* Mascot Robot Wrapper with Flip & Jump Dynamics */}
        <div
          onMouseDown={handleMouseDown}
          onClick={handleDirectClick}
          className={`group relative cursor-pointer ${
            isJumping
              ? "animate-puppet-jump-root"
              : isMicroHop
              ? "animate-puppet-hop-root"
              : ""
          }`}
          style={{
            transform: direction === -1 ? "scaleX(-1)" : "scaleX(1)",
          }}
          title="TechyBoy Mascot — Click to jump, drag to move, hover to snooze!"
        >
          {/* REMOVE / CLOSE BUTTON (✕ icon) */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleSnooze();
            }}
            className="absolute -top-3 -right-2 z-20 flex h-5 w-5 items-center justify-center rounded-full border border-border/80 bg-destructive/90 text-white shadow-md transition-all hover:scale-110 hover:bg-destructive"
            title="Remove Mascot from screen"
          >
            <X className="h-3 w-3 stroke-[2.5]" />
          </button>

          {/* ================================================================= */}
          {/* PURE ARTICULATED SVG ROBOT PUPPET (Zero Image Files - 100% Vector) */}
          {/* ================================================================= */}
          <svg
            width="72"
            height="96"
            viewBox="0 0 100 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="overflow-visible filter drop-shadow-[0_8px_16px_rgba(6,182,212,0.25)]"
          >
            <defs>
              {/* White Armor Gloss Gradient */}
              <linearGradient id="bodyArmorGrad" x1="20" y1="20" x2="80" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="60%" stopColor="#f0fdf4" />
                <stop offset="100%" stopColor="#cffafe" />
              </linearGradient>

              {/* Cyan Neon Glow Gradient */}
              <linearGradient id="cyanNeonGrad" x1="0" y1="0" x2="100" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#06b6d4" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>

              {/* Dark Visor Gradient */}
              <linearGradient id="visorGrad" x1="50" y1="26" x2="50" y2="52" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#08101a" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>

              {/* Lightning Antenna Gradient */}
              <linearGradient id="antennaGrad" x1="50" y1="3" x2="50" y2="20" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="100%" stopColor="#eab308" />
              </linearGradient>
            </defs>

            {/* 1. Dynamic Ground Shadow */}
            <ellipse
              cx="50"
              cy="115"
              rx="24"
              ry="4"
              fill="#06b6d4"
              className={
                isJumping
                  ? "animate-puppet-shadow-jump"
                  : isWalking
                  ? "animate-puppet-shadow-walk"
                  : "opacity-40"
              }
            />

            {/* 2. LEFT LEG & BOOT (Articulated Walking Limb) */}
            <g
              className={
                isJumping
                  ? "animate-puppet-jump-legs"
                  : isWalking
                  ? "animate-puppet-walk-leg-l"
                  : ""
              }
            >
              {/* Thigh */}
              <rect x="34" y="75" width="8" height="18" rx="4" fill="url(#bodyArmorGrad)" stroke="#06b6d4" strokeWidth="1.5" />
              {/* Neon Knee Ring */}
              <rect x="33" y="87" width="10" height="3" rx="1.5" fill="#06b6d4" />
              {/* Shin & Boot Foot */}
              <path
                d="M32 96 C32 93, 44 93, 44 96 L47 110 C47 112, 45 113, 42 113 L29 113 C26 113, 27 110, 29 108 Z"
                fill="url(#bodyArmorGrad)"
                stroke="#06b6d4"
                strokeWidth="1.5"
              />
              {/* Cyan Sole Tread */}
              <rect x="28" y="111" width="18" height="2.5" rx="1" fill="#06b6d4" />
            </g>

            {/* 3. RIGHT LEG & BOOT (Articulated Walking Limb) */}
            <g
              className={
                isJumping
                  ? "animate-puppet-jump-legs"
                  : isWalking
                  ? "animate-puppet-walk-leg-r"
                  : ""
              }
            >
              {/* Thigh */}
              <rect x="58" y="75" width="8" height="18" rx="4" fill="url(#bodyArmorGrad)" stroke="#06b6d4" strokeWidth="1.5" />
              {/* Neon Knee Ring */}
              <rect x="57" y="87" width="10" height="3" rx="1.5" fill="#06b6d4" />
              {/* Shin & Boot Foot */}
              <path
                d="M56 96 C56 93, 68 93, 68 96 L71 110 C71 112, 69 113, 66 113 L53 113 C50 113, 51 110, 53 108 Z"
                fill="url(#bodyArmorGrad)"
                stroke="#06b6d4"
                strokeWidth="1.5"
              />
              {/* Cyan Sole Tread */}
              <rect x="52" y="111" width="18" height="2.5" rx="1" fill="#06b6d4" />
            </g>

            {/* 4. LEFT ARM & MITTEN HAND */}
            <g
              className={
                isJumping
                  ? "animate-puppet-jump-arms-l"
                  : isWalking
                  ? "animate-puppet-walk-arm-l"
                  : ""
              }
            >
              {/* Shoulder Pivot Orb */}
              <circle cx="28" cy="54" r="5" fill="#06b6d4" />
              {/* Upper Arm Segment */}
              <rect x="24" y="56" width="7" height="16" rx="3.5" fill="url(#bodyArmorGrad)" stroke="#06b6d4" strokeWidth="1.2" />
              {/* Cyan Elbow Ring */}
              <circle cx="27.5" cy="72" r="3.5" fill="#06b6d4" />
              {/* Forearm & Round Hand */}
              <rect x="24" y="74" width="7" height="12" rx="3.5" fill="url(#bodyArmorGrad)" stroke="#06b6d4" strokeWidth="1.2" />
              <circle cx="27.5" cy="88" r="5.5" fill="url(#bodyArmorGrad)" stroke="#06b6d4" strokeWidth="1.2" />
            </g>

            {/* 5. RIGHT ARM & MITTEN HAND (Waving or Walking) */}
            <g
              className={
                isJumping
                  ? "animate-puppet-jump-arms-r"
                  : isWalking
                  ? "animate-puppet-walk-arm-r"
                  : "animate-puppet-arm-wave"
              }
            >
              {/* Shoulder Pivot Orb */}
              <circle cx="72" cy="54" r="5" fill="#06b6d4" />
              {/* Upper Arm Segment */}
              <rect x="69" y="56" width="7" height="16" rx="3.5" fill="url(#bodyArmorGrad)" stroke="#06b6d4" strokeWidth="1.2" />
              {/* Cyan Elbow Ring */}
              <circle cx="72.5" cy="72" r="3.5" fill="#06b6d4" />
              {/* Forearm & Round Hand */}
              <rect x="69" y="74" width="7" height="12" rx="3.5" fill="url(#bodyArmorGrad)" stroke="#06b6d4" strokeWidth="1.2" />
              <circle cx="72.5" cy="88" r="5.5" fill="url(#bodyArmorGrad)" stroke="#06b6d4" strokeWidth="1.2" />
            </g>

            {/* 6. BOBBING TORSO & HEAD GROUP */}
            <g className={isWalking && !isJumping ? "animate-puppet-body-bounce" : ""}>
              {/* A. Robot Torso Body */}
              <rect
                x="32"
                y="50"
                width="36"
                height="32"
                rx="14"
                fill="url(#bodyArmorGrad)"
                stroke="#06b6d4"
                strokeWidth="2"
              />

              {/* Glowing Chest Badge ("T" Logo for TechyBoy) */}
              <circle cx="50" cy="63" r="7" fill="#08101a" stroke="#06b6d4" strokeWidth="1.5" />
              <path d="M47 60 H53 M50 60 V67" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />

              {/* Subtle Body Vents */}
              <line x1="44" y1="74" x2="56" y2="74" stroke="#06b6d4" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="46" y1="77" x2="54" y2="77" stroke="#06b6d4" strokeWidth="1.5" strokeLinecap="round" />

              {/* B. Robot Head / Helmet */}
              <g>
                {/* Glowing Lightning Bolt Antenna on Top */}
                <g className="animate-puppet-antenna">
                  <path
                    d="M50 4 L53 11 L48 12 L52 19 L46 13 L50 12 Z"
                    fill="url(#antennaGrad)"
                    stroke="#ca8a04"
                    strokeWidth="0.8"
                  />
                  <circle cx="50" cy="19" r="2.5" fill="#06b6d4" />
                </g>

                {/* Left & Right Ear Pods */}
                <rect x="20" y="27" width="5" height="12" rx="2.5" fill="#06b6d4" />
                <rect x="75" y="27" width="5" height="12" rx="2.5" fill="#06b6d4" />

                {/* Round Outer Helmet */}
                <rect
                  x="23"
                  y="16"
                  width="54"
                  height="34"
                  rx="17"
                  fill="url(#bodyArmorGrad)"
                  stroke="#06b6d4"
                  strokeWidth="2"
                />

                {/* Translucent Cyan Visor Rim */}
                <rect
                  x="26"
                  y="20"
                  width="48"
                  height="26"
                  rx="13"
                  fill="#06b6d4"
                  opacity="0.4"
                />

                {/* Dark Glossy Inner Visor Screen */}
                <rect
                  x="28"
                  y="22"
                  width="44"
                  height="22"
                  rx="11"
                  fill="url(#visorGrad)"
                />

                {/* Visor Gloss Reflection Arc */}
                <path
                  d="M32 25 Q50 20 64 25"
                  stroke="#ffffff"
                  strokeWidth="1"
                  strokeLinecap="round"
                  opacity="0.5"
                />

                {/* Digital LED Glowing Eyes (Happy Smiling Arcs + Blink) */}
                <g className="animate-puppet-eyes">
                  {/* Left Eye */}
                  <path
                    d="M36 33 Q40 28 44 33"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    fill="none"
                    filter="drop-shadow(0 0 3px #38bdf8)"
                  />
                  {/* Right Eye */}
                  <path
                    d="M56 33 Q60 28 64 33"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    fill="none"
                    filter="drop-shadow(0 0 3px #38bdf8)"
                  />
                  {/* Cute LED Smile */}
                  <path
                    d="M48 38 Q50 40 52 38"
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
              </g>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
