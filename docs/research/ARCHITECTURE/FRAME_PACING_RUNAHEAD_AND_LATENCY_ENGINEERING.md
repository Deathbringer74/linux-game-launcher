# Frame Pacing, Run-Ahead & Zero-Latency Input Engineering

## 1. Anatomy of Video Game Input Latency

In modern computing, the total delay between pressing a button and witnessing the on-screen reaction is the sum of four distinct stages:

$$\text{Total Latency} = \text{Latency}_{\text{Input}} + \text{Latency}_{\text{Internal Engine}} + \text{Latency}_{\text{Compositor}} + \text{Latency}_{\text{Display Panel}}$$

```mermaid
flowchart LR
    Press["1. Button Press (Controller)"] --> Poll["USB Polling Interval (1-8 ms)"]
    Poll --> Engine["2. Game Internal Logic Delay (1-3 Frames: 16.6 - 50 ms)"]
    Engine --> Render["3. Frontend Render Queue & VSync Wait (0-16.6 ms)"]
    Render --> Display["4. Monitor Refresh & Pixel Response (1-5 ms)"]
    Display --> Eye["Photons Hit Player Retina"]
```

### 1.1 Inherent Console Engine Latency
Even on original 1990s CRT hardware, console video games had inherent programmed frame latency:
- **Frame 0 (Input Polled)**: Controller state is read during VBlank.
- **Frame 1 (Physics Update)**: Game updates Mario's vertical velocity ($V_y = -4.0$).
- **Frame 2 (Sprite Render)**: PPU/VDP renders Mario in the air on the next scanline.
- **Result**: Even on original silicon, actions like jumping in *Super Mario World* or *Mega Man 2* take **2 complete frames (33.3 ms)** to appear on screen.

---

## 2. The Run-Ahead Paradigm (Beating Original Hardware Latency)

**Run-Ahead** is an emulation technique that completely eliminates inherent game engine delay, allowing games to react **faster than original hardware**:

```mermaid
sequenceDiagram
    participant User as Gamepad Input
    participant FE as Frontend Engine
    participant Core as Libretro Core
    participant GPU as Screen Output
    
    Note over FE,Core: Single Frame Loop with 2-Frame Run-Ahead
    User->>FE: Button 'A' Pressed (Jump)
    FE->>Core: retro_input_state() returns 'A'
    FE->>Core: retro_run() [Frame N: Game Processes Physics]
    FE->>Core: retro_run() [Frame N+1: Game Prepares Sprite]
    Core->>GPU: cb_video_refresh() renders Frame N+1 immediately!
    FE->>Core: retro_unserialize(SavedState_FrameN) [Restore State for Next Real Frame]
```

### 2.1 How Run-Ahead Works Step-by-Step
1. At the start of a frame, capture state: `retro_serialize(temp_state)`.
2. Input new controller state for the current frame.
3. Call `retro_run()` $N$ times (where $N$ is the game's internal frame delay, e.g. 1 or 2).
4. Send only the final frame's video buffer to the GPU texture.
5. Immediately restore the previous state: `retro_unserialize(temp_state)`.
6. Advance real emulation by 1 frame and output audio smoothly.

### 2.2 Secondary Instance Run-Ahead (Clean Audio)
To prevent audio crackles caused by running multiple speculative frames:
- The engine runs **two core instances concurrently**:
  - **Instance A (Audio Master)**: Runs normally at 1x frame speed, generating clean, continuous audio samples.
  - **Instance B (Visual Slave)**: Clones state from Instance A, executes speculative run-ahead frames, and feeds the video compositor.

---

## 3. Automatic Frame Delay & Just-In-Time Input Polling

Traditional emulators poll input at the *start* of the 16.6ms frame interval and spend the remaining time waiting for VSync.

```text
Traditional Polling (High Latency):
| Poll Input | Emulate (3ms) | Idle Waiting for VSync (13.6ms) | VBlank Render |
^ Input captured ~14ms too early!

Frame Delay Just-In-Time Polling (Sub-1ms Latency):
| Idle Sleep (13.6ms) | Poll Input | Emulate (3ms) | VBlank Render |
                      ^ Input captured at the exact last millisecond!
```

- **Dynamic Sleep Calibration**:
  - Measures the exact CPU execution time of `retro_run()` (e.g. 2.4 ms on SNES).
  - Sleeps for $16.66\text{ms} - 2.4\text{ms} - 1.0\text{ms} \approx 13.26\text{ms}$.
  - Polls the gamepad at the latest possible microsecond before VBlank, slashing total system input latency down to **under $1.0\text{ms}$**.
