# Couch Mode XAML Theme Architecture & Native UI Animation Translation

## 1. Couch Mode WPF/XAML Architecture Deep Dive

Couch Mode on Windows relies on Microsoft WPF (.NET XAML), utilizing hardware-accelerated composition, dependency properties, and data-bound visual trees.

```mermaid
graph TD
    ThemeRoot["Theme Directory (Themes/ThemeName/)"] --> Manifest["Theme.xml (Metadata & Author Info)"]
    ThemeRoot --> Views["Views/ (XAML Visual Layouts)"]
    ThemeRoot --> Styles["Styles/ (Brushes, Triggers, Fonts)"]
    ThemeRoot --> Media["Media/ (Sound Effects, Overlays, Shaders)"]
    
    Views --> WheelGames["WheelGamesView.xaml (Wheel / Wall / Carousel)"]
    Views --> PlatformWheel["PlatformWheelView.xaml (Platform Selection)"]
    Views --> TextGames["TextGamesView.xaml (Minimal Text View)"]
    Views --> GameDetails["GameDetailsView.xaml (Rich Metadata Modal)"]
```

---

## 2. Exhaustive Community Theme Mechanics Inventory

1. **Unified (by CriticalCid)**: Minimalist editorial magazine split view. Left 45% video snap banner with subtle blur falloff; right 55% clean clear logos and metadata slide-in panels.
2. **Colorful (by Viking)**: Dynamic color extraction sampling accent tones from game clear logos to tint UI glow rings and borders in real time.
3. **Steamy (by sephiroth444 / Grila)**: 1:1 replica of Steam Big Picture / Steam Deck horizontal tile decks with achievement badges and button prompts.
4. **Pulse (by fawein)**: 1980s Synthwave aesthetic with GLSL scanlines, emissive neon wireframes, and audio-reactive logos.

---

## 3. Coverflow 3D Perspective Transforms & Geometry Engine

$$\theta(k) = \begin{cases} 
0^\circ & |k| < 0.05 \\
-\text{sign}(k) \cdot \theta_{\max} & |k| \ge 1.0 \\
-k \cdot \theta_{\max} & 0.05 \le |k| < 1.0 \quad (\text{Smooth Transition Zone})
\end{cases}$$

$$X(k) = \begin{cases}
k \cdot X_{\text{selected\_gap}} & |k| < 1.0 \\
\text{sign}(k) \cdot \left(X_{\text{center\_margin}} + (|k| - 1.0) \cdot \Delta X\right) & |k| \ge 1.0
\end{cases}$$

$$Z(k) = -|k| \cdot \Delta Z$$

$$\text{ModelMatrix}(k) = T(X(k), Y_{\text{base}}, Z(k)) \times R_Y(\theta(k)) \times S(\text{Scale}(k))$$

---

## 4. Newton-Raphson Cubic Bézier Solver (C++ Implementation)

```cpp
#pragma once
#include <cmath>
#include <algorithm>

class CubicBezierEasing {
private:
    float x1, y1, x2, y2;

    float SampleCurveX(float t) const {
        return ((1.0f - 3.0f * x2 + 3.0f * x1) * t + (3.0f * x2 - 6.0f * x1)) * t * t + (3.0f * x1) * t;
    }
    float SampleCurveY(float t) const {
        return ((1.0f - 3.0f * y2 + 3.0f * y1) * t + (3.0f * y2 - 6.0f * y1)) * t * t + (3.0f * y1) * t;
    }
    float SampleCurveDerivativeX(float t) const {
        return (3.0f * (1.0f - 3.0f * x2 + 3.0f * x1) * t + 2.0f * (3.0f * x2 - 6.0f * x1)) * t + (3.0f * x1);
    }

public:
    CubicBezierEasing(float px1, float py1, float px2, float py2)
        : x1(px1), y1(py1), x2(px2), y2(py2) {}

    float Solve(float x) const {
        if (x <= 0.0f) return 0.0f;
        if (x >= 1.0f) return 1.0f;
        float t = x;
        for (int i = 0; i < 8; ++i) {
            float current_x = SampleCurveX(t) - x;
            if (std::abs(current_x) < 1e-5f) return SampleCurveY(t);
            float dxdt = SampleCurveDerivativeX(t);
            if (std::abs(dxdt) < 1e-6f) break;
            t -= current_x / dxdt;
        }
        return SampleCurveY(t);
    }
};

namespace Easings {
    inline const CubicBezierEasing EaseOutCubic(0.215f, 0.61f, 0.355f, 1.0f);
    inline const CubicBezierEasing EaseInOutCubic(0.645f, 0.045f, 0.355f, 1.0f);
    inline const CubicBezierEasing EaseOutBack(0.175f, 0.885f, 0.32f, 1.275f);
}
```
