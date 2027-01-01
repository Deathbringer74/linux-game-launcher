# GGPO Rollback Netplay Architecture & Deterministic Synchronization Engine

## 1. The Rollback Netplay Paradigm vs Lockstep Delay

In multiplayer network gaming, traditional **Lockstep (Delay-Based)** netplay forces every client to pause and wait for all participating players' inputs for frame $F$ before simulating and rendering frame $F$.

```mermaid
flowchart TD
    subgraph Lockstep ["Traditional Lockstep (Delay-Based)"]
        L1["Frame F Local Input"] --> L2["Send Input to Peer via UDP"]
        L2 --> L3["PAUSE Simulation until Peer Input Arrives"]
        L3 --> L4["Execute Frame F (Lag = 1/2 RTT + Jitter)"]
    end

    subgraph Rollback ["GGPO Rollback Architecture"]
        R1["Frame F Local Input"] --> R2["Apply Local Input IMMEDIATELY (0 ms Lag)"]
        R2 --> R3["Predict Remote Input (Vector / Repeat Heuristic)"]
        R3 --> R4["Simulate & Render Frame F"]
        R4 --> R5["Actual Remote Input Arrives (Frame F-k)"]
        R5 --> R6{"Did Prediction Match?"}
        R6 -- Yes --> R7["Keep Simulation (Zero Overhead)"]
        R6 -- No --> R8["Restore State to Frame F-k-1"]
        R8 --> R9["Re-simulate Frames (F-k .. F) Fast-Forward"]
        R9 --> R10["Render Current Frame with True State"]
    end
```

### 1.1 Architectural Comparison Matrix

| Dimension | Lockstep (Delay-Based) | Rollback (GGPO / RetroArch) |
| :--- | :--- | :--- |
| **Input Responsiveness** | Variable delay ($30\text{ms} - 150\text{ms}+$); sluggish controls | Local inputs execute instantly ($0-1$ frame buffer) |
| **Packet Loss & Jitter** | Causes screen freezing, audio stuttering, hitching | Absorbed via speculative simulation; no visual pausing |
| **State Requirements** | Stateless core execution | Requires deterministic serialization & state restoration |
| **CPU Workload** | 1 frame simulation per tick ($1.0\times$ speed) | Variable ($1\times - 8\times$ speed during multi-frame rollback) |
| **Audio Pipeline** | Audio stalls during network lag spikes | Requires dynamic audio suppression during resimulation |

---

## 2. Ring Buffers of Serialized Emulator States

The foundation of GGPO rollback is continuous, ultra-low-latency state capture. The frontend maintains a circular ring buffer storing exact memory snapshots of the core for the preceding $N$ frames (typically $N \in [32, 128]$).

### 2.1 Circular State Buffer Topology

```text
Ring Buffer Topology (Capacity = 64 Frames, Max Rollback = 16 Frames):
[Slot 0] -> Frame 1024 (Snapshot: RAM, VRAM, Regs, PPU, APU)
[Slot 1] -> Frame 1025 (Snapshot)
...
[Slot 14] -> Frame 1038 (Snapshot) <- Current Frame F (Local Head)
[Slot 15] -> Frame 975  (Overwritten historic slot)
```

### 2.2 C++ Ring Buffer Implementation Structure

```cpp
#pragma once
#include <cstdint>
#include <vector>
#include <cstring>
#include <stdexcept>

constexpr size_t MAX_ROLLBACK_FRAMES = 32;
constexpr size_t RING_BUFFER_CAPACITY = 64;

struct EmulatorStateSnapshot {
    uint32_t frame_index = 0;
    size_t data_size = 0;
    uint32_t state_checksum = 0;
    std::vector<uint8_t> buffer;
};

class StateRingBuffer {
private:
    EmulatorStateSnapshot slots[RING_BUFFER_CAPACITY];
    size_t state_size = 0;

public:
    void Initialize(size_t serialized_core_size) {
        state_size = serialized_core_size;
        for (size_t i = 0; i < RING_BUFFER_CAPACITY; ++i) {
            slots[i].buffer.resize(state_size);
            slots[i].data_size = state_size;
            slots[i].frame_index = 0;
            slots[i].state_checksum = 0;
        }
    }

    EmulatorStateSnapshot* GetSlot(uint32_t frame) {
        return &slots[frame % RING_BUFFER_CAPACITY];
    }

    const EmulatorStateSnapshot* GetSlot(uint32_t frame) const {
        return &slots[frame % RING_BUFFER_CAPACITY];
    }

    bool HasValidFrame(uint32_t frame) const {
        const auto* slot = GetSlot(frame);
        return (slot->frame_index == frame && slot->data_size == state_size);
    }
};
```

---

## 3. Input Prediction Vectors & Rollback Execution Loop

```mermaid
sequenceDiagram
    participant FE as Local Frontend Loop
    participant RB as State Ring Buffer
    participant Core as Libretro Core
    participant Net as UDP Netplay Socket

    Note over FE,Net: Normal Running at Frame 500
    FE->>RB: Save State(Frame 500)
    FE->>Net: Send Local Input(Frame 500)
    
    Note over FE,Net: Remote input for Frame 497 delayed by jitter
    FE->>FE: Predict Remote Input(Frame 497..500) = Input(Frame 496)
    FE->>Core: retro_run() [Simulate Speculative Frame 500]
    
    Note over FE,Net: UDP Packet Arrives: Actual Remote Input for Frame 497
    Net->>FE: Packet Arrives: Actual Input(Frame 497)
    
    alt Prediction was WRONG
        FE->>RB: Load State(Frame 496)
        FE->>Core: retro_unserialize(Frame 496)
        
        loop Resimulation: Frames 497 to 500 (Audio/Video Suppressed)
            FE->>Core: Set Inputs(Local_Actual, Remote_Actual/Predicted)
            FE->>Core: retro_run() [Fast-Forward]
            FE->>RB: Save State(Frame K)
        end
        
        FE->>Core: Render Final Corrected Frame 501
    else Prediction was CORRECT
        FE->>FE: Discard rollback, advance confirmed frame horizon
    end
```

---

## 4. Delta Compression & UDP Packet Protocol

The network transport uses non-blocking POSIX UDP (`SOCK_DGRAM`) with sliding-window redundant input payloads to guarantee recovery from up to 5 consecutive dropped packets without requesting retransmissions.

```text
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|          Magic 'GGPO'         | Protocol Ver  |  Packet Type  |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                      Local Frame Number                       |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                    Remote Ack Frame Number                    |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
| Local Frame Advantage (int8)  | Input Count K |  Reserved     |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|          Desync State Checksum (CRC32 of Acked Frame)         |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
| Input Data Array (K Entries, Delta Compressed / Bitmask Packed)|
| ...                                                           |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
```

---

## 5. Dynamic Frame Delay & Clock Drift Synchronization

Dynamic Audio Resampling adjusts the Libretro audio batch resampler to keep both sides locked:
$$F_{\text{resample}} = F_{\text{base}} \times \left(1.0 + \text{clamp}(0.005 \times \text{Adv}, -0.01, +0.01)\right)$$
This eliminates audio buffer underruns/overflows without any audible pitch shift or clicking.
