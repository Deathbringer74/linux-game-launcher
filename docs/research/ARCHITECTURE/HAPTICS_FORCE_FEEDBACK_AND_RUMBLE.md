# Force Feedback, Controller Haptics & Vibration Actuator Subsystems

## 1. Executive Summary & Hardware Vibration Architecture

Haptic feedback and vibration actuation in video game emulation bridge physical eccentric rotating mass (**ERM**) motors, linear resonant actuators (**LRA**), voice-coil haptics, and console-specific memory-mapped peripheral buses.

```mermaid
graph TD
    subgraph "Emulated Hardware Sources"
        PSX["Sony DualShock SPI Serial Bus (LF/HF Motor PWM)"]
        N64["N64 PIF Joybus (Memory Mapped $C000 Latch)"]
        DC["Dreamcast PuruPuru / Jump Pack (Maple Bus DMA)"]
        GC["GameCube / Wii Rumble Command Byte"]
    end

    subgraph "Libretro Standardization Interface"
        RumbleIF["retro_rumble_interface (RETRO_ENVIRONMENT_GET_RUMBLE_INTERFACE)"]
        Strong["RETRO_RUMBLE_STRONG (0 - 65535)"]
        Weak["RETRO_RUMBLE_WEAK (0 - 65535)"]
    end

    subgraph "Native Linux Launcher Haptic Engine"
        RingBuf["Lockless SPSC Haptic Ring Buffer"]
        Worker["Async Real-Time Haptics Thread (100 Hz / 10ms Tick)"]
        Thermal["Thermal Duty-Cycle Limiter & Auto-Decay Watchdog"]
    end

    subgraph "Host OS Device Interfaces"
        SDLGame["SDL_GameControllerRumble() / SDL_GameControllerRumbleTriggers()"]
        SDLHaptic["SDL_Haptic Interface (Linux ff-memless / input_ff)"]
        EvdevFF["Kernel ioctl(EVIOCSFF) Force Feedback Driver"]
    end

    PSX & N64 & DC & GC --> RumbleIF
    RumbleIF --> Strong & Weak
    Strong & Weak --> RingBuf --> Worker --> Thermal
    Thermal --> SDLGame & SDLHaptic & EvdevFF
```

---

## 2. DualShock LF/HF Vibration Modulation & N64 Memory-Mapped Latches

### 2.1 DualShock Motor Architecture
- **Left Grip (LF Motor)**: Large heavy weight for massive low-frequency vibrations ($10 - 30\text{ Hz}$) corresponding to explosions and impacts.
- **Right Grip (HF Motor)**: Small brass cylinder for high-frequency vibration ($100 - 250\text{ Hz}$) with 8-bit variable intensity ($0 - 255$) representing engine hum and surface textures.

### 2.2 Nintendo 64 Rumble Pak Address `$C000` Latch
- **Accessory Detection**: Game sends Joybus Command `0x02` (Read) at address `$8000`. The Rumble Pak responds with signature `0x80`.
- **Motor Control**: Game sends Joybus Command `0x03` (Write) to memory-mapped address **`$C000`** (`0x01` = Motor ON, `0x00` = Motor OFF).
- **Auto-Decay Watchdog**: Prevents stuck rumble during crashes or unpause states by zeroing strength after $500\text{ms}$ of inactivity.

---

## 3. Asynchronous Lockless Haptic Pipeline in C++

```cpp
#pragma once
#include <cstdint>
#include <SDL2/SDL.h>
#include "libretro.h"

class HapticManager {
public:
    static bool SetRumbleCallback(unsigned port, enum retro_rumble_effect effect, uint16_t strength) {
        SDL_GameController* controller = SDL_GameControllerFromPlayerIndex(port);
        if (!controller) return false;

        static uint16_t strong_val = 0;
        static uint16_t weak_val = 0;

        if (effect == RETRO_RUMBLE_STRONG) strong_val = strength;
        if (effect == RETRO_RUMBLE_WEAK)   weak_val   = strength;

        return (SDL_GameControllerRumble(controller, strong_val, weak_val, 500) == 0);
    }
};
```
