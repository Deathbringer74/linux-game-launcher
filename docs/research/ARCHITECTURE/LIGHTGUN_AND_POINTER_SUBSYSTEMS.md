# Lightgun, Pointer & Optical Sensor Emulation on Linux

## 1. Executive Summary & Linux Input Pipeline

Lightgun emulation on modern non-CRT displays requires bridging disparate hardware interfaces—including Linux kernel **`evdev`** absolute pointers, modern computer vision camera guns (**Sinden Lightgun**), and legacy optical sensor protocols (**Namco GunCon 1/2**, **Nintendo Super Scope**, **Sega Menacer**, **Konami Justifier**).

```mermaid
graph TD
    subgraph "Hardware Capture Devices"
        Sinden["Sinden USB Lightgun (Camera + High-Speed DSP)"]
        WiiMote["Wii Remote / Mayflash DolphinBar (IR Array)"]
        GunConUSB["GunCon 2 USB / Custom Arduino Evdev Gun"]
        Mouse["Standard Mouse / Absolute Touchscreen"]
    end

    subgraph "Linux Kernel & Driver Layer"
        Evdev["Linux Kernel Input Subsystem (/dev/input/event*)"]
        SindenDaemon["Sinden Linux Background Daemon (sindenlightgun)"]
    end

    subgraph "Native Launcher Engine (Lightgun Subsystem)"
        Norm["Coordinate Normalization (Raw -> [-32768, 32767])"]
        Aspect["Viewport Aspect Ratio & Pillarbox Correction"]
        BorderGen["Sinden Optical Border Generator (OpenGL/Vulkan/SDL2)"]
        Calib["2-Point / 3-Point Affine Calibration Matrix"]
    end

    subgraph "Libretro Core Interface"
        RetGun["RETRO_DEVICE_LIGHTGUN / RETRO_DEVICE_POINTER"]
        GunRegs["Emulated Beam Latches (PS1 GPU / SNES PPU / Genesis VDP)"]
    end

    Sinden --> SindenDaemon --> Evdev
    WiiMote & GunConUSB & Mouse --> Evdev
    Evdev --> Norm --> Aspect --> Calib --> RetGun
    BorderGen --> Aspect
    RetGun --> GunRegs
```

---

## 2. Coordinate Normalization & Aspect Ratio Translation

Libretro's `RETRO_DEVICE_LIGHTGUN` and `RETRO_DEVICE_POINTER` interfaces expect normalized signed 16-bit integer coordinates spanning $[-32768, 32767]$:
$$\text{norm\_x} = \text{clamp}\left(\left[\frac{\text{raw\_x} - \text{abs\_min}_x}{\text{abs\_max}_x - \text{abs\_min}_x} \times 65535.0 - 32768.0\right], -32768, 32767\right)$$
$$\text{norm\_y} = \text{clamp}\left(\left[\frac{\text{raw\_y} - \text{abs\_min}_y}{\text{abs\_max}_y - \text{abs\_min}_y} \times 65535.0 - 32768.0\right], -32768, 32767\right)$$

When rendering inside a pillarboxed 4:3 area on 16:9 displays:
$$\text{rel\_x} = \frac{P_x - V_{\text{offset\_x}}}{V_{\text{width}}}, \quad \text{rel\_y} = \frac{P_y - V_{\text{offset\_y}}}{V_{\text{height}}}$$
$$\text{If } \text{rel\_x} \notin [0.0, 1.0] \text{ or } \text{rel\_y} \notin [0.0, 1.0] \implies \text{RETRO\_DEVICE\_ID\_LIGHTGUN\_IS\_OFFSCREEN} = 1$$

---

## 3. Sinden Lightgun Computer Vision Border Generation

The **Sinden Lightgun** contains an integrated high-speed CMOS camera pointing at the television. It calculates aiming direction by capturing a high-contrast rectangular border drawn around the active game screen.

### Sinden OpenGL / GLSL Border Injection Shader:
```glsl
#version 330 core
in vec2 FragCoord;
out vec4 FragColor;

uniform sampler2D u_GameTexture;
uniform vec4 u_ViewportRect;
uniform vec2 u_BorderThickness;

void main() {
    vec2 uv = FragCoord;
    if (uv.x >= u_ViewportRect.x && uv.x <= (u_ViewportRect.x + u_ViewportRect.z) &&
        uv.y >= u_ViewportRect.y && uv.y <= (u_ViewportRect.y + u_ViewportRect.w)) {
        
        vec2 inner_uv = (uv - u_ViewportRect.xy) / u_ViewportRect.zw;
        if (inner_uv.x < u_BorderThickness.x || inner_uv.x > (1.0 - u_BorderThickness.x) ||
            inner_uv.y < u_BorderThickness.y || inner_uv.y > (1.0 - u_BorderThickness.y)) {
            FragColor = vec4(1.0, 1.0, 1.0, 1.0); // Pure white Sinden optical tracking border
        } else {
            vec2 content_uv = (inner_uv - u_BorderThickness) / (vec2(1.0) - 2.0 * u_BorderThickness);
            FragColor = texture(u_GameTexture, content_uv);
        }
    } else {
        FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    }
}
```
