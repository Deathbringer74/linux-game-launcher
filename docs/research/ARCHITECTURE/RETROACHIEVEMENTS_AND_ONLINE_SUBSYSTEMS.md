# RetroAchievements & Online Netplay Subsystems: Deep Architectural Specification

## 1. RetroAchievements (RA) Architecture & Protocols

**RetroAchievements** is a community-driven achievement platform integrated into retro emulators. Integrating native achievement tracking directly into our Linux Game Launch application provides modern gamification (trophies, leaderboards, rich presence) across our 16,716-game library.

```mermaid
sequenceDiagram
    participant Frontend as Linux Native Launcher
    participant Core as Libretro Core
    participant RA_Server as RetroAchievements API
    
    Frontend->>Frontend: Compute Headerless Console Hash (e.g. SNES MD5)
    Frontend->>RA_Server: POST dorequest.php?r=gameid (Hash)
    RA_Server-->>Frontend: Returns GameID (e.g. 242 Super Mario World)
    Frontend->>RA_Server: POST dorequest.php?r=patch (GameID, UserToken)
    RA_Server-->>Frontend: JSON Payload: List of Achievements & Bytecode Triggers
    
    loop Every Frame
        Frontend->>Core: Read System RAM via retro_get_memory_data(RETRO_MEMORY_SYSTEM_RAM)
        Frontend->>Frontend: Evaluate RCeevos State Machine against RAM bytes
        alt Achievement Trigger Condition Met
            Frontend->>Frontend: Trigger UI Pop-up & Audio Chime
            Frontend->>RA_Server: POST dorequest.php?r=awardachievement (AchievementID)
        end
    end
```

---

## 2. ROM Hashing Algorithms for Console Identification

Unlike standard whole-file MD5 hashes, RetroAchievements uses **custom console-specific hashing algorithms** to identify games regardless of headers or byte-order dumping variations:

| Console | Hashing Strategy | Rationale |
| :--- | :--- | :--- |
| **NES** | MD5 of PRG-ROM + CHR-ROM (Skips 16-byte INES header) | INES headers often contain varying mapper flags across different dumps. |
| **SNES** | MD5 of ROM data (Skips 512-byte `.smc` copier header if present) | Strips backup unit copier headers. |
| **Nintendo 64** | Detects Byte-Order (`.z64` Big-Endian, `.v64` Byte-swapped, `.n64` Little-Endian), normalizes to Big-Endian, computes MD5 | Unifies all three dumping formats into one canonical checksum. |
| **Game Boy / GBA**| MD5 of raw ROM data | Exact byte dump. |
| **PlayStation (PS1)**| Serial Lookup + MD5 of Track 1 executable sector | Disc dumps vary by subchannel data; matches against `SLUS_xxx.xx` executable. |
| **Mega Drive** | MD5 of ROM data (Normalizes interleaved `.smd` dumps) | Decodes 16KB interleaved Super Magic Drive dumps. |

---

## 3. Runtime Memory Inspection & Condition Logic (`rcheevos`)

Achievement logic is evaluated every frame against the emulated console's RAM using the lightweight C library **`rcheevos`**:

### 3.1 Trigger Syntax & Condition Engine
An achievement consists of one or more conditional logic groups (Core group + optional Alternative groups):
- **Syntax**: `[Flag] [Size] [Address] [Comparison] [Type] [Value] (Hits)`
- **Example (Defeat Bowser in World 8)**:
  `0xH0010 = 8 _ 0xH0011 = 5 _ 0xH0019 > d0xH0019`
  - `0xH0010 = 8`: Current World equals 8.
  - `0xH0011 = 5`: Current Level/Boss room equals 5.
  - `0xH0019 > d0xH0019`: Current Boss Defeated flag ($0x0019$) is greater than its value on the previous frame ($d0x0019$ = delta check).

### 3.2 Rich Presence Engine
`rcheevos` evaluates dynamic Rich Presence strings that format live gameplay status into the UI:
- *Example*: `Super Mario World: Playing as Mario in Donut Plains 1 (Lives: 5, Coins: 42, Power: Cape)`

---

## 4. Rollback Netplay Architecture (Deterministic Synchronization)

For peer-to-peer multiplayer across classic games (*Street Fighter II*, *Mario Kart*, *Tekken 3*), our application leverages **Rollback Netplay** (similar to GGPO):

```mermaid
graph TD
    subgraph "Rollback Netplay Loop"
        LocalInput["Local Controller Input (Frame N)"] --> SendNet["Send to Remote Peer via UDP"]
        LocalInput --> PredEngine["Predict Remote Peer Input = Remote Input (Frame N-1)"]
        PredEngine --> RunCore["Execute retro_run() (Speculative Frame N)"]
        RunCore --> RingBuf["Capture State to Rewind Buffer (retro_serialize)"]
        
        RecvNet["Receive Actual Remote Input (Frame N) via UDP"] --> CheckPred{Matches Prediction?}
        CheckPred -- Yes --> Continue[Continue Execution: Zero Lag Felt]
        CheckPred -- No --> Rollback["Rollback: retro_unserialize(Frame N) -> Re-simulate to Current Frame"]
    end
```

- **Lockstep vs Rollback**:
  - *Lockstep* halts emulation until the opponent's input packet arrives over the internet, causing severe input stutter.
  - *Rollback* executes immediately with zero local input lag. If a remote packet arrives late, the engine rolls back emulation by $1-4$ frames using `retro_unserialize()`, corrects the input, and re-simulates back to the present instant within a fraction of a millisecond.
