import React, { useEffect, useRef } from "react";

const AREA_PER_PARTICLE = 9000;
const MAX_PARTICLES = 140;
const CONNECT_DIST = 148;
const CURSOR_RADIUS = 190;

export function ParticleField({ className = "" }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let particles = [];
    let width = 0, height = 0, frame = 0, visible = true;
    let nodeColor = "#a12aeb", lineColor = "#a12aeb";
    const cursor = { x: null, y: null };

    function readColors() {
      const style = getComputedStyle(document.documentElement);
      const no = style.getPropertyValue("--hero-no").trim();
      const line = style.getPropertyValue("--hero-linha").trim();
      nodeColor = no.startsWith("#") ? no : nodeColor;
      lineColor = line.startsWith("#") ? line : nodeColor;
    }
    function seed() {
      const target = Math.min(Math.floor((width * height) / AREA_PER_PARTICLE), MAX_PARTICLES);
      particles = Array.from({ length: target }, () => ({
        x: Math.random() * width, y: Math.random() * height,
        dx: Math.random() * 0.4 - 0.2, dy: Math.random() * 0.4 - 0.2, r: Math.random() * 1.6 + 0.9,
      }));
    }
    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const box = container.getBoundingClientRect();
      width = box.width; height = box.height;
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      seed();
    }
    function draw() {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        ctx.globalAlpha = 0.75; ctx.fillStyle = nodeColor;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.lineWidth = 1; ctx.strokeStyle = lineColor;
      for (let a = 0; a < particles.length; a++) {
        for (let b = a + 1; b < particles.length; b++) {
          const dx = particles[a].x - particles[b].x, dy = particles[a].y - particles[b].y;
          const dist2 = dx * dx + dy * dy;
          if (dist2 > CONNECT_DIST * CONNECT_DIST) continue;
          ctx.globalAlpha = (1 - Math.sqrt(dist2) / CONNECT_DIST) * 0.35;
          ctx.beginPath(); ctx.moveTo(particles[a].x, particles[a].y); ctx.lineTo(particles[b].x, particles[b].y); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    function step() {
      for (const p of particles) {
        if (p.x < 0 || p.x > width) p.dx = -p.dx;
        if (p.y < 0 || p.y > height) p.dy = -p.dy;
        if (cursor.x !== null) {
          const dx = cursor.x - p.x, dy = cursor.y - p.y, dist = Math.hypot(dx, dy);
          if (dist > 0 && dist < CURSOR_RADIUS) {
            const force = (CURSOR_RADIUS - dist) / CURSOR_RADIUS;
            p.x -= (dx / dist) * force * 4; p.y -= (dy / dist) * force * 4;
          }
        }
        p.x += p.dx; p.y += p.dy;
      }
      draw();
    }
    function animate() { step(); frame = requestAnimationFrame(animate); }
    function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; }
    function resume() { if (frame || reduced.matches || !visible) return; frame = requestAnimationFrame(animate); }
    function applyMode() { stop(); if (reduced.matches) { draw(); return; } resume(); }

    readColors(); resize(); applyMode();
    const ro = new ResizeObserver(() => { resize(); if (reduced.matches) draw(); });
    ro.observe(container);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) resume(); else stop(); }, { threshold: 0 });
    io.observe(container);
    const mo = new MutationObserver(() => { readColors(); if (reduced.matches) draw(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    function onMove(e) { const box = canvas.getBoundingClientRect(); cursor.x = e.clientX - box.left; cursor.y = e.clientY - box.top; }
    function onLeave() { cursor.x = null; cursor.y = null; }
    container.addEventListener("pointermove", onMove);
    container.addEventListener("pointerleave", onLeave);
    reduced.addEventListener("change", applyMode);
    return () => {
      stop(); ro.disconnect(); io.disconnect(); mo.disconnect();
      container.removeEventListener("pointermove", onMove);
      container.removeEventListener("pointerleave", onLeave);
      reduced.removeEventListener("change", applyMode);
    };
  }, []);

  return (
    <div ref={containerRef} className={className} aria-hidden style={{ position: "absolute", inset: 0 }}>
      <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />
    </div>
  );
}
