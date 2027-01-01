# Theme Engine, Scene Graph & Declarative UI Specification

## 1. Declarative Scene Graph Architecture

To replicate and surpass Couch Mode's XAML-based community themes without requiring Microsoft .NET or WPF on Linux, our native application implements a **High-Performance C++20 Scene Graph with Lua/JSON Declarative Layouts**.

```mermaid
graph TD
    ThemeFile["Theme Definition (theme.json / theme.lua)"] --> Parser["Layout & Script Parser"]
    
    subgraph "Visual Scene Graph (Tree Hierarchy)"
        RootNode["Root Canvas Node"]
        RootNode --> BgVideo["Background Video Layer (libavcodec)"]
        RootNode --> WheelNode["3D Wheel Container Node"]
        RootNode --> DetailsPanel["Game Details Info Panel"]
        RootNode --> ParticleLayer["GLSL Particle System Layer"]
        
        WheelNode --> Item0["Wheel Item (Selected: Boxart + Logo + Flare)"]
        WheelNode --> Item1["Wheel Item (Adjacent: Scaled & Transparent)"]
    end
    
    Parser --> RootNode
    RootNode --> Compositor["Batched GPU OpenGL/Vulkan Renderer"]
```

---

## 2. Declarative Theme JSON Schema

Themes are defined cleanly using human-readable JSON files with dynamic property bindings:

```json
{
  "theme_name": "Neon Arcade Dark",
  "version": "1.0",
  "author": "Linux-Game-Launch",
  "views": {
    "wheel_games_view": {
      "background": {
        "type": "video_stream",
        "source": "{SelectedPlatform.BackgroundVideo}",
        "fallback_image": "{SelectedPlatform.Fanart}",
        "blur_radius": 12.0,
        "dim_opacity": 0.4
      },
      "wheel": {
        "type": "cylindrical_wheel",
        "anchor": "left",
        "radius": 600,
        "angular_spacing": 14.0,
        "max_visible": 9,
        "item_template": {
          "type": "image",
          "source": "{Game.ClearLogo}",
          "fallback": "{Game.BoxFront}",
          "selected_scale": 1.35,
          "unselected_scale": 0.85,
          "glow_color": "#00E5FF",
          "glow_intensity": 1.5
        }
      },
      "details_panel": {
        "anchor": "right",
        "width": "45%",
        "elements": [
          { "type": "text", "text": "{Game.Title}", "font_size": 36, "font_weight": "bold" },
          { "type": "text", "text": "{Game.Developer} • {Game.ReleaseYear} • {Game.Genre}", "font_size": 20, "color": "#AAAAAA" },
          { "type": "rating_stars", "value": "{Game.Rating}", "star_color": "#FFD700" },
          { "type": "scrollable_text", "text": "{Game.Overview}", "font_size": 18, "line_height": 1.4 },
          {
            "type": "3d_box_preview",
            "front_texture": "{Game.BoxFront}",
            "back_texture": "{Game.BoxBack}",
            "spine_texture": "{Game.BoxSpine}",
            "auto_rotate": true
          }
        ]
      }
    }
  }
}
```

---

## 3. Couch Mode XAML Theme Converter Pipeline

To give users access to hundreds of existing community themes created for Couch Mode:
1. **XAML Parser**: Reads `.xaml` files from `LaunchBox/Themes/<ThemeName>/`.
2. **Visual Tree Mapper**: Maps WPF tags (`<Grid>`, `<StackPanel>`, `<Image>`, `<TextBlock>`, `<Storyboard>`) directly to our C++ Scene Graph nodes.
3. **Data Binding Translator**: Converts WPF bindings like `{Binding Path=SelectedGame.BannerImage}` to internal native property lookups.

---

## 4. GLSL Hardware Particle System Engine

Themes can attach GPU-accelerated background particle effects computed entirely on the GPU via compute/fragment shaders:
- **Arcade Neon Embers**: Rising glowing embers with turbulence noise.
- **Retro CRT Scanline Rain**: Matrix-style digital data rain.
- **Starfield Warp**: Classic 3D depth starfield responding to controller speed.
