"use client";

import { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
}

interface NetworkBackgroundProps {
  particleCount?: number;
  connectionDistance?: number;
  className?: string;
}

export function NetworkBackground({
  particleCount,
  connectionDistance = 120,
  className = "",
}: NetworkBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const particlesRef = useRef<Particle[]>([]);
  const dimensionsRef = useRef({ width: 0, height: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = mq.matches;

    const colors = [
      "rgba(37, 99, 235, 0.4)",
      "rgba(37, 99, 235, 0.3)",
      "rgba(6, 182, 212, 0.35)",
      "rgba(6, 182, 212, 0.25)",
    ];

    function getParticleCount(): number {
      const area = window.innerWidth * window.innerHeight;
      const base = Math.floor(area / 15000);
      const max = window.innerWidth < 768 ? 30 : 60;
      return particleCount ?? Math.min(base, max);
    }

    function initParticles() {
      const count = getParticleCount();
      const particles: Particle[] = [];
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * dimensionsRef.current.width,
          y: Math.random() * dimensionsRef.current.height,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          radius: Math.random() * 1.5 + 1,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
      particlesRef.current = particles;
    }

    function resize() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const prevWidth = dimensionsRef.current.width || rect.width;
      const prevHeight = dimensionsRef.current.height || rect.height;
      dimensionsRef.current = { width: rect.width, height: rect.height };
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);

      if (particlesRef.current.length === 0) {
        initParticles();
      } else {
        const scaleX = rect.width / prevWidth;
        const scaleY = rect.height / prevHeight;
        for (const p of particlesRef.current) {
          p.x *= scaleX;
          p.y *= scaleY;
        }
      }
    }

    function drawStaticFallback() {
      if (!ctx) return;
      ctx.clearRect(0, 0, dimensionsRef.current.width, dimensionsRef.current.height);
      const particles = particlesRef.current;
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
    }

    function animate() {
      if (!ctx) return;
      if (reducedMotion) {
        drawStaticFallback();
        return;
      }

      ctx.clearRect(0, 0, dimensionsRef.current.width, dimensionsRef.current.height);
      const particles = particlesRef.current;
      const { width, height } = dimensionsRef.current;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < connectionDistance) {
            const opacity = (1 - dist / connectionDistance) * 0.15;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(37, 99, 235, ${opacity})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }

      animationRef.current = requestAnimationFrame(animate);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = 0;
      } else if (!reducedMotion && !animationRef.current) {
        animationRef.current = requestAnimationFrame(animate);
      }
    }

    function handleMotionChange(e: MediaQueryListEvent) {
      reducedMotion = e.matches;
      if (reducedMotion) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = 0;
        drawStaticFallback();
      } else if (!animationRef.current) {
        animationRef.current = requestAnimationFrame(animate);
      }
    }

    const resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(canvas);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    mq.addEventListener("change", handleMotionChange);

    resize();
    if (!reducedMotion) {
      animationRef.current = requestAnimationFrame(animate);
    } else {
      drawStaticFallback();
    }

    return () => {
      cancelAnimationFrame(animationRef.current);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      mq.removeEventListener("change", handleMotionChange);
    };
  }, [particleCount, connectionDistance]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      style={{ zIndex: 0 }}
    />
  );
}
