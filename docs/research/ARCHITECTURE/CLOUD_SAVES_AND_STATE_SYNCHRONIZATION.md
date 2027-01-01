# Cloud Save & State Synchronization Architecture

## 1. The Multi-Device Emulation Save Problem

Cross-platform retro gaming spans multiple heterogeneous form factors:
- **Steam Deck / Handhelds**: Intermittent offline connectivity, frequent sleep/wake cycles.
- **Living Room TV Consoles**: Controller-only UX, background sync requirements.
- **Desktop Workstations**: High-bandwidth, multi-monitor setup.

```mermaid
flowchart LR
    Deck["Steam Deck (Offline at Airport)"] -- "Creates Save (Playtime: 14 hrs)" --> ForkA["Save State Divergence"]
    Desktop["Desktop PC (Online at Home)"] -- "Creates Save (Playtime: 12 hrs)" --> ForkB["Save State Divergence"]
    
    ForkA --> CloudSync["Cloud Sync Engine"]
    ForkB --> CloudSync
    
    CloudSync --> ConflictEngine["Deterministic Conflict Resolution Engine"]
    ConflictEngine --> Resolution["Vector Clock + Playtime Arbiter + Branch Preservation"]
```

---

## 2. Cryptographic Delta Hashing & The Rsync Algorithm

Syncing uncompressed 50MB savestates over cellular/Wi-Fi on every save is wasteful. The sync engine utilizes **Content-Defined Block Hashing & The Rsync Algorithm** to achieve $>95\%$ bandwidth reduction.

```mermaid
sequenceDiagram
    participant Client as Local Device (Sync Client)
    participant Server as Remote Cloud Store (CAS Server)

    Client->>Server: Request Chunk Signatures(GameID, SlotID)
    Server->>Client: Returns Signature Table: [Chunk_Index, Adler32, BLAKE3]
    Client->>Client: Fast Rolling Hash (Adler-32) over Window W = 4096 bytes
    Client->>Server: Send Delta Script (Zstd Compressed Tokens & Literal Bytes)
    Server->>Server: Reconstruct New File from Remote Base + Delta Script
    Server->>Client: Ack Sync Success (New Commit Hash)
```

---

## 3. Vector Clocks & Conflict Resolution Rules

Each device maintains a logical vector clock:
$$V = \langle c_{\text{deck}}, c_{\text{desktop}}, c_{\text{living\_room}} \rangle$$
- Causality Dominance: $V_A \le V_B \iff \forall k, V_A[k] \le V_B[k]$.
- Concurrent Divergence: $V_A \parallel V_B \iff \neg(V_A \le V_B) \land \neg(V_B \le V_A)$.

When hard concurrent divergence occurs:
1. **Never Overwrite**: Remote and local data are preserved.
2. **Branch Forking**: Active save remains intact; conflict branch created (`Castlevania_SOTN.conflict.SteamDeck.srm`).
3. **Visual Conflict UI**: Displays side-by-side save slots with screenshot previews, playtime counters, and manual merge buttons.
