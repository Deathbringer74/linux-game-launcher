# RetroArch Shader & Post-Processing Pipeline: Deep Architectural Specification

## 1. The Slang Shader Architecture & SPIR-V Pipeline

Modern emulation uses the **Slang Shader System**, a universal shading language based on Vulkan-style GLSL that compiles down to cross-platform **SPIR-V intermediate bytecode**.

```mermaid
graph TD
    Preset[".slangp Shader Preset File (Pass definitions, textures, parameters)"] --> Loader["Shader Parser & Graph Compiler"]
    
    subgraph "Compilation Pipeline"
        SlangSource[".slang Shaders (Vulkan GLSL Style)"] --> Glslang["glslangValidator (Compiles to SPIR-V Bytecode)"]
        Glslang --> SPIRV["SPIR-V Intermediate Representation"]
        SPIRV --> SPIRV_Cross["SPIRV-Cross Translator"]
        SPIRV_Cross --> GLSL_Out["Target GLSL (OpenGL 3.3 / 4.5) / Vulkan Pipelines"]
    end
    
    Loader --> SlangSource
    GLSL_Out --> MultiPassEngine["Multi-Pass FBO Framebuffer Pipeline"]
```

---

## 2. Multi-Pass Framebuffer Architecture & History Buffers

Complex visual effects (such as electron bloom, scanline dispersion, and dynamic reflections) cannot be calculated in a single shader draw call. They require a **multi-pass Framebuffer Object (FBO) chain**:

```mermaid
flowchart LR
    EmuFrame["Raw 240p Core Frame"] --> Pass0["Pass 0: Linear Colorspace Conversion (sRGB -> Linear RGB)"]
    Pass0 --> Pass1["Pass 1: Horizontal Beam Gaussian Blur (FBO 1)"]
    Pass1 --> Pass2["Pass 2: Vertical Scanline Modulation & Phosphor Mask (FBO 2)"]
    Pass2 --> Pass3["Pass 3: Halation & Electron Diffusion (Downscaled FBO 3)"]
    Pass3 --> Pass4["Pass 4: Bloom Thresholding & Additive Blend (FBO 4)"]
    Pass4 --> Pass5["Pass 5: 3D Barrel Curvature Distortion & Corner Vignette"]
    Pass5 --> FinalDisplay["Final 4K/1080p Screen Compositor"]
```

### 2.1 Uniforms & Semantic Bindings
In Slang shaders, the frontend automatically binds standardized uniform parameters:
- `MVP`: Model-View-Projection $4 \times 4$ matrix.
- `SourceSize`: Vector containing `(width, height, 1.0/width, 1.0/height)` of the input texture.
- `OutputSize`: Vector containing dimensions of the destination framebuffer.
- `FrameCount`: Monotonically increasing frame index used to animate phosphor flicker and RF noise.
- `OriginalHistory[0..4]`: Textures containing the previous 4 rendered frames (used for Game Boy ghosting and CRT phosphor decay latency).

---

## 3. Deep Dive into Landmark Shader Architectures

### 3.1 CRT-Royale (The Reference Simulation)
*CRT-Royale* simulates the complete physical optics and electron physics of a high-end Sony Trinitron / PVM broadcast monitor:

```mermaid
flowchart TD
    In[Pixel Data] --> BeamSpot["1. Electron Beam Profile: Integrates Gaussian beam spot over vertical sub-scanline intervals"]
    BeamSpot --> PhosphorMask["2. Phosphor Mask Simulation: Multiplies signal against Aperture Grille / Shadow Mask / Slot Mask sub-pixel micro-textures"]
    PhosphorMask --> Halation["3. Halation & Reflection: Internal reflections within the glass tube faceplate"]
    PhosphorMask --> Bloom["4. Electron Blooming: High-brightness areas expand beam spot width"]
    Halation & Bloom --> Curvature["5. 3D Spherical/Cylindrical Surface Curvature & Anti-Aliased Bezel Border"]
    Curvature --> Output[Photorealistic CRT Frame]
```

- **Phosphor Triad Generation**: Accurately simulates RGB phosphor triads matching genuine aperture grille pitches ($300-800$ TV lines).
- **Sub-Scanline Beam Integration**: Uses continuous integration formulas to calculate scanlines rather than simple sine-wave darkening, ensuring bright pixels remain punchy without darkening the image.

### 3.2 Mega Bezel Reflection Shader (3D Arcade Experience)
- **Real-Time Bezel Reflection**: Dynamically samples the active game screen edge pixels, blurs them with a roughness kernel, and maps the reflection onto a simulated plastic/metallic television bezel or arcade cabinet overlay.
- **Ambient Lighting Simulation**: Simulates the light emitted from the CRT illuminating the dark room or arcade control panel.

### 3.3 xBRZ & ScaleFX (Vector Pixel Art Enhancement)
- **Algorithmic Edge Detection**: Analyzes $2 \times 2$ and $3 \times 3$ pixel neighborhoods to detect geometric line patterns (straight lines, corners, $45^\circ$ diagonals).
- **Smooth Vector Interpolation**: Reconstructs sharp, anti-aliased vector edges without the petroleum-jelly blurring produced by standard bilinear filtering.

---

## 4. Integrating Shaders into Our Native C++ Engine

For our native Linux Game Launch engine, we implement a lightweight, high-performance GLSL post-processing pipeline directly in OpenGL:

```cpp
struct ShaderPass {
    GLuint fbo = 0;
    GLuint texture = 0;
    GLuint program = 0;
    float scale_x = 1.0f;
    float scale_y = 1.0f;
    bool is_linear = true;
};

class PostProcessPipeline {
public:
    void Init();
    void RenderChain(GLuint core_texture, int width, int height);
private:
    std::vector<ShaderPass> passes;
};
```
This allows instant toggling between **Pure Raw Pixels**, **Crisp Scanlines**, **CRT-Lottes**, and **Advanced CRT-Royale** directly from our in-game pause overlay.
