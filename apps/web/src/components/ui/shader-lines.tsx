// Author: Nahid Hasan Rayan (NHR)
'use client'

import { useEffect, useRef } from 'react'
import styles from '@/styles/shader-lines.module.css'

type ShaderAnimationProps = {
  className?: string
  opacity?: number
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`

const FRAGMENT_SHADER = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  uniform vec2 u_resolution;
  uniform float u_time;

  float hash(float n) {
    return fract(sin(n) * 43758.5453123);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y);
    uv.x *= u_resolution.x / u_resolution.y;

    float radius = length(uv);
    float angle = atan(uv.y, uv.x);
    float time = u_time * 0.075;
    float distortion = sin(angle * 4.0 + time * 0.7) * 0.034
      + cos(angle * 7.0 - time * 0.45) * 0.014
      + sin(angle * 13.0 + time * 0.22) * 0.005;
    float warpedRadius = radius + distortion;

    float energy = 0.0;
    for (int i = 0; i < 7; i++) {
      float index = float(i);
      float localNoise = hash(floor((uv.x + 2.0) * 7.0) + index * 17.0);
      float phase = fract(time * 0.17 + index * 0.137 + localNoise * 0.11);
      float target = 0.12 + phase * 1.36;
      float distanceToLine = abs(warpedRadius - target);
      float line = exp(-distanceToLine * 175.0);
      energy += line * (0.11 + index * 0.018);
    }

    float fineWave = abs(sin(angle * 15.0 + radius * 9.0 - time * 1.9));
    float filaments = exp(-fineWave * 30.0) * 0.025;
    float vignette = 1.0 - smoothstep(0.8, 2.0, radius);
    float visibility = clamp((energy + filaments) * vignette, 0.0, 0.88);

    vec3 jade = vec3(0.25, 0.82, 0.68);
    vec3 citron = vec3(0.72, 0.86, 0.53);
    vec3 color = mix(jade, citron, clamp(energy * 0.34, 0.0, 0.48));
    color *= 0.48 + energy * 1.9;

    gl_FragColor = vec4(color, visibility);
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

/** Lightweight, dependency-free WebGL line field for the Payung marketing hero. */
export function ShaderAnimation({ className = '', opacity = 0.78 }: ShaderAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    container.appendChild(canvas)

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    })

    if (!gl) {
      container.classList.add(styles.fallback)
      return () => canvas.remove()
    }

    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    if (!vertexShader || !fragmentShader) {
      if (vertexShader) gl.deleteShader(vertexShader)
      if (fragmentShader) gl.deleteShader(fragmentShader)
      container.classList.add(styles.fallback)
      canvas.remove()
      return () => undefined
    }

    const program = gl.createProgram()
    if (!program) {
      gl.deleteShader(vertexShader)
      gl.deleteShader(fragmentShader)
      canvas.remove()
      return () => undefined
    }

    gl.attachShader(program, vertexShader)
    gl.attachShader(program, fragmentShader)
    gl.linkProgram(program)

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      gl.deleteShader(vertexShader)
      gl.deleteShader(fragmentShader)
      canvas.remove()
      return () => undefined
    }

    const buffer = gl.createBuffer()
    if (!buffer) {
      gl.deleteProgram(program)
      gl.deleteShader(vertexShader)
      gl.deleteShader(fragmentShader)
      canvas.remove()
      return () => undefined
    }

    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    )

    const positionLocation = gl.getAttribLocation(program, 'a_position')
    gl.enableVertexAttribArray(positionLocation)
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0)

    const resolutionLocation = gl.getUniformLocation(program, 'u_resolution')
    const timeLocation = gl.getUniformLocation(program, 'u_time')
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let animationFrame = 0
    let elapsed = 0
    let disposed = false

    const render = () => {
      if (disposed) return
      const bounds = container.getBoundingClientRect()
      const width = Math.max(1, Math.round(bounds.width))
      const height = Math.max(1, Math.round(bounds.height))
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
      const pixelWidth = Math.max(1, Math.round(width * pixelRatio))
      const pixelHeight = Math.max(1, Math.round(height * pixelRatio))

      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }

      gl.viewport(0, 0, pixelWidth, pixelHeight)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (resolutionLocation) gl.uniform2f(resolutionLocation, pixelWidth, pixelHeight)
      if (timeLocation) gl.uniform1f(timeLocation, elapsed)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
    }

    const animate = () => {
      if (disposed || document.hidden || reducedMotion.matches) return
      elapsed += 0.55
      render()
      animationFrame = window.requestAnimationFrame(animate)
    }

    const startAnimation = () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame)
      animationFrame = 0
      if (!disposed && !document.hidden && !reducedMotion.matches) {
        animationFrame = window.requestAnimationFrame(animate)
      }
    }

    const handleVisibility = () => {
      if (document.hidden) {
        if (animationFrame) window.cancelAnimationFrame(animationFrame)
        animationFrame = 0
      } else {
        render()
        startAnimation()
      }
    }

    const handleMotionPreference = () => {
      if (reducedMotion.matches) {
        if (animationFrame) window.cancelAnimationFrame(animationFrame)
        animationFrame = 0
        render()
      } else {
        startAnimation()
      }
    }

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(render)
      : null
    resizeObserver?.observe(container)
    window.addEventListener('resize', render, { passive: true })
    document.addEventListener('visibilitychange', handleVisibility)
    reducedMotion.addEventListener?.('change', handleMotionPreference)

    render()
    startAnimation()

    return () => {
      disposed = true
      if (animationFrame) window.cancelAnimationFrame(animationFrame)
      resizeObserver?.disconnect()
      window.removeEventListener('resize', render)
      document.removeEventListener('visibilitychange', handleVisibility)
      reducedMotion.removeEventListener?.('change', handleMotionPreference)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vertexShader)
      gl.deleteShader(fragmentShader)
      canvas.remove()
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className={`${styles.root} ${className}`.trim()}
      style={{ opacity }}
      aria-hidden="true"
    />
  )
}

export default ShaderAnimation
