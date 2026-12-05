// Author: Nahid Hasan Rayan (NHR)
'use client'

import { useEffect, useRef } from 'react'
import styles from '@/styles/shader-lines.module.css'

/** The canopy circle in a design viewBox, laid out like an SVG with preserveAspectRatio "xMidYMid slice". */
export type CanopyArc = { width: number; height: number; cx: number; cy: number; r: number }

type ShaderAnimationProps = {
  className?: string
  /** Rings are centred on this circle and never leave it, so they line up with the drawn canopy. */
  arc?: CanopyArc
}

const HERO_ARC: CanopyArc = { width: 1440, height: 860, cx: 893, cy: 1381, r: 893 }

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`

// Concentric scan lines with a mosaic grain, after the supplied shader-lines component.
// Three passes offset in time give the soft colour fringe; they are mapped onto the
// Monsoon palette (Rain, Jade, Mist) instead of raw RGB.
const FRAGMENT_SHADER = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  uniform vec2 u_resolution;
  uniform vec2 u_center;
  uniform float u_radius;
  uniform float u_time;
  uniform vec3 u_rain;
  uniform vec3 u_jade;
  uniform vec3 u_mist;

  float random(in float x) {
    return fract(sin(x) * 1e4);
  }

  void main(void) {
    vec2 uv = (gl_FragCoord.xy - u_center) / u_radius;

    vec2 mosaic = vec2(4.0, 2.0);
    vec2 screen = vec2(256.0, 256.0);
    uv.x = floor(uv.x * screen.x / mosaic.x) / (screen.x / mosaic.x);
    uv.y = floor(uv.y * screen.y / mosaic.y) / (screen.y / mosaic.y);

    float t = u_time * 0.06 + random(uv.x) * 0.4;
    float lineWidth = 0.0008;
    float d = length(uv);

    vec3 c = vec3(0.0);
    for (int j = 0; j < 3; j++) {
      for (int i = 0; i < 5; i++) {
        c[j] += lineWidth * float(i * i) / abs(fract(t - 0.01 * float(j) + float(i) * 0.01) - d);
      }
    }
    c = clamp(c, 0.0, 1.0);

    // Fade towards the canopy edge so rings settle under the arc.
    float edge = 1.0 - smoothstep(0.82, 1.0, d);
    vec3 tint = u_rain * c.y + u_jade * c.z * 0.7 + u_mist * c.x * 0.35;
    float a = clamp(max(max(c.x, c.y), c.z) * edge, 0.0, 1.0);
    gl_FragColor = vec4(tint * a, a);
  }
`

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

/** Reads a design token (a 6-digit colour) and returns it as linear 0..1 RGB for the shader. */
function tokenRgb(el: Element, name: string, fallback: [number, number, number]): [number, number, number] {
  const raw = getComputedStyle(el).getPropertyValue(name).trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return fallback
  return [0, 2, 4].map((i) => parseInt(raw.slice(i, i + 2), 16) / 255) as [number, number, number]
}

/**
 * Shader lines: a dependency-free WebGL ring field for hero surfaces. Runs no network
 * request, pauses off-screen and in background tabs, and draws one still frame when the
 * visitor prefers reduced motion.
 */
export function ShaderAnimation({ className = '', arc = HERO_ARC }: ShaderAnimationProps) {
  const { width: aw, height: ah, cx: acx, cy: acy, r: ar } = arc
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    container.appendChild(canvas)

    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
    const vs = gl && compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    const fs = gl && compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    const program = gl && vs && fs ? gl.createProgram() : null
    if (!gl || !vs || !fs || !program) {
      canvas.remove()
      return
    }
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    const buffer = gl.createBuffer()
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) || !buffer) {
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      canvas.remove()
      return
    }

    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'a_position')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    const u = (name: string) => gl.getUniformLocation(program, name)
    const uResolution = u('u_resolution'), uCenter = u('u_center'), uRadius = u('u_radius'), uTime = u('u_time')
    gl.uniform3fv(u('u_rain'), tokenRgb(container, '--rain', [0.56, 0.84, 0.76]))
    gl.uniform3fv(u('u_jade'), tokenRgb(container, '--jade', [0.09, 0.53, 0.46]))
    gl.uniform3fv(u('u_mist'), tokenRgb(container, '--mist', [0.89, 0.95, 0.93]))

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let elapsed = 1
    let visible = true
    let disposed = false

    const render = () => {
      if (disposed) return
      const { width, height } = container.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 1.25)
      const w = Math.max(1, Math.round(width * ratio))
      const h = Math.max(1, Math.round(height * ratio))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, w, h)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(uResolution, w, h)
      // Same placement as the SVG canopy (slice), then flip y: gl_FragCoord starts at the bottom left.
      const scale = Math.max(w / aw, h / ah)
      const ox = (w - aw * scale) / 2
      const oy = (h - ah * scale) / 2
      const rtl = document.documentElement.dir === 'rtl'
      const x = ox + acx * scale
      gl.uniform2f(uCenter, rtl ? w - x : x, h - (oy + acy * scale))
      gl.uniform1f(uRadius, ar * scale)
      gl.uniform1f(uTime, elapsed)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
    }

    const loop = () => {
      frame = 0
      if (disposed || document.hidden || !visible || reducedMotion.matches) return
      elapsed += 0.035
      render()
      frame = window.requestAnimationFrame(loop)
    }
    const restart = () => {
      if (frame) window.cancelAnimationFrame(frame)
      frame = 0
      render()
      if (!document.hidden && visible && !reducedMotion.matches) frame = window.requestAnimationFrame(loop)
    }

    const resize = new ResizeObserver(render)
    resize.observe(container)
    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting)
      restart()
    })
    io.observe(container)
    document.addEventListener('visibilitychange', restart)
    reducedMotion.addEventListener('change', restart)
    restart()

    return () => {
      disposed = true
      if (frame) window.cancelAnimationFrame(frame)
      resize.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', restart)
      reducedMotion.removeEventListener('change', restart)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      canvas.remove()
    }
  }, [aw, ah, acx, acy, ar])

  return <div ref={containerRef} className={`${styles.root} ${className}`.trim()} aria-hidden="true" />
}

export default ShaderAnimation
