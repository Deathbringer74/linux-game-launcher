# Advanced Media, Interactive 3D Boxart & Document Processing: Deep Specification

## 1. Interactive 3D Boxart Rendering Engine

One of the premier visual features in modern frontend presentation is **Real-Time Interactive 3D Boxart**. Instead of rendering static 2D images, the engine dynamically constructs a textured 3D geometric cuboid that the user can spin, flip, and inspect in real-time using gamepad thumbsticks or the mouse.

```mermaid
graph TD
    subgraph "3D Box Generation Pipeline"
        Metadata["Game Metadata (Platform, Region, Media Format)"] --> BoxCalc["Aspect & Depth Matrix Calculator (DVD Case vs Cartridge Box vs CD Jewel Case)"]
        BoxCalc --> MeshGen["Generate Vertex Mesh: 6 Faces, 12 Triangles, Normals, Tangents"]
        
        ImgFront["Images/.../Box - Front.png"] --> TexFront["Front Texture"]
        ImgBack["Images/.../Box - Back.png"] --> TexBack["Back Texture"]
        ImgSpine["Images/.../Box - Spine.png"] --> TexSpine["Spine Texture"]
        
        TexFront & TexBack & TexSpine --> TexAtlas["Bind Textures to Shader Samplers"]
        MeshGen & TexAtlas --> GL3DShader["OpenGL 3D Vertex/Fragment Shader (PBR Shading, Specular Sheen, Plastic Foil Reflections)"]
        
        InputPad["Right Thumbstick (X/Y Rotation)"] --> Quaternion["Update 3D Model Rotation Quaternion"]
        Quaternion --> GL3DShader
    end
```

### 1.1 Box Dimensions by Platform
Different gaming formats require physically distinct aspect ratios and depths:
- **SNES / N64 / GBA (Cardboard Boxes)**: Wide horizontal or square aspect, matte cardboard paper finish ($\text{Depth} = 0.25$).
- **PS1 / Dreamcast / Saturn (CD Jewel Cases / Double Cases)**: Square aspect, high specular gloss, transparent clear plastic spine with inner paper tray liner ($\text{Depth} = 0.10 / 0.20$).
- **PS2 / GameCube / Xbox / Wii (DVD Keep Cases)**: Tall vertical aspect, plastic foil wrap with soft specular highlights ($\text{Depth} = 0.15$).

### 1.2 Shading & Plastic Sheen (PBR Material Shader)
The fragment shader computes a Physically Based Rendering (PBR) metallic-roughness model:
$$\text{Color} = \text{Diffuse} \cdot (\vec{N} \cdot \vec{L}) + \text{Specular}_{\text{Foil}} \cdot (\vec{N} \cdot \vec{H})^\alpha + \text{EnvironmentReflection}$$
Simulates the reflective plastic sleeve over the boxart paper insert.

---

## 2. Hardware-Accelerated PDF Manual Viewer

Couch Mode displays digitized manuals using an integrated viewer. Our native Linux application achieves higher rendering quality and zero-latency page turns by utilizing hardware-accelerated PDF rendering:

```mermaid
flowchart LR
    PDFFile["Manuals/<Platform>/<Game>.pdf"] --> PDFEngine["PDFium / Poppler Rendering Engine"]
    PDFEngine --> Rasterize["Render Page to High-DPI BGRA Buffer (2048x1536)"]
    Rasterize --> TextureGen["Upload to GPU Texture (GL_TEXTURE_2D)"]
    TextureGen --> PageFlipAnim["Vertex Shader Page-Curl / Sliding Transition"]
    PageFlipAnim --> DisplayScreen["4K Screen Output with Gamepad Zoom / Pan"]
```

### 2.1 Gamepad Navigation in Manuals
- **Left / Right Bumpers (`LB` / `RB`)**: Flip to previous / next page with smooth page-curl animation.
- **Left Analog Stick**: Smooth sub-pixel 2D panning across zoomed-in pages.
- **Right Analog Stick (Y-Axis)**: Smooth continuous zoom from $50\%$ to $400\%$.

---

## 3. High-Performance Hardware Video Snap Streaming

Using `libavcodec` / `libavformat`, our video player runs asynchronously on a dedicated worker thread to prevent any UI frame drops:

```cpp
class VideoSnapPlayer {
public:
    bool Open(const std::string& filepath);
    void UpdateTexture(GLuint target_texture);
    void Stop();

private:
    AVFormatContext* fmt_ctx = nullptr;
    AVCodecContext* codec_ctx = nullptr;
    SwsContext* sws_ctx = nullptr;
    AVFrame* raw_frame = nullptr;
    AVFrame* rgb_frame = nullptr;
    int video_stream_idx = -1;
    std::atomic<bool> is_running{false};
    std::thread decode_thread;
};
```
- **Zero UI Stalls**: Decoding happens completely off the main thread; frames are queued into a 3-frame ring buffer and transferred to GPU textures via fast `glTexSubImage2D`.

---

## 4. 1G1R Regional Rules Engine (Native Exception Policy)

Our verified 1G1R (1 Game 1 ROM) exception system from `CONFIG/exceptions.json` is embedded directly into the native C++ library scanner:

```cpp
struct ExceptionRule {
    std::string pattern;        // e.g. "*Final Fantasy X*"
    bool preserve_all_regions;  // true
    std::string reason;
};

class ExceptionsManager {
public:
    bool LoadPolicy(const std::string& json_path);
    bool IsProtected(const std::string& filename) const;
private:
    std::vector<ExceptionRule> rules;
};
```
- When scanning the 16,716-game library, any ROM matching an exception pattern (such as Japanese exclusive releases, undubs, or distinct regional revisions) is unconditionally preserved, guaranteeing zero accidental data loss.
