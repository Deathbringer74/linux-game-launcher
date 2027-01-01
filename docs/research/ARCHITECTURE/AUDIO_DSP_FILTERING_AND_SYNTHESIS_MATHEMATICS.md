# Audio DSP Filtering, Synthesis Mathematics & Low-Latency DRC

## 1. Digital Audio Resampling & Anti-Aliasing Challenges in Emulation

Retro game consoles generate discrete audio waveforms at idiosyncratic sample rates:
- **SNES (SPC700)**: $32,000\text{ Hz}$
- **Sony PlayStation (SPU)**: $44,100\text{ Hz}$
- **Nintendo Game Boy**: $2,097,152 / 64 = 32,768\text{ Hz}$
- **Sega Genesis (YM2612 FM)**: $53,267\text{ Hz}$
- **Host Output (Linux PipeWire/ALSA)**: Fixed $48,000\text{ Hz}$

Naive nearest-neighbor or low-order linear resampling introduces **intermodulation distortion, aliasing harmonics, and metallic chirping**.

```mermaid
graph TD
    subgraph "Audio DSP Processing Chain"
        CoreRaw["Core Native Audio Stream (Variable Rate: 32 kHz - 53.3 kHz)"] --> BLEP["Bandlimited Step (BLEP) Anti-Aliasing Synthesis"]
        BLEP --> Resampler["Windowed Sinc / Kaiser Fractional Resampler"]
        Resampler --> Biquad["IIR Biquad DC-Blocking & Low-Pass Filter"]
        Biquad --> DRC["Dynamic Rate Control (DRC) Pitch Calibration"]
        DRC --> PipeWire["SDL2 Audio Queue -> PipeWire 48,000 Hz Stereo Output"]
    end
```

---

## 2. Bandlimited Step (BLEP) Waveform Synthesis

When emulating programmable sound generators (PSG) producing pure square, rectangle, or sawtooth waves (e.g. NES 2A03, Game Boy DMG, Commodore 64 SID, Sega Master System SN76489), transitions occur instantaneously in discrete steps. Naive step transitions create high-frequency spectral components above the Nyquist limit ($f_s / 2$).

### Bandlimited Step (BLEP) Formula:
Instead of inserting an instantaneous step edge $u(t)$, the emulator inserts a **pre-integrated, windowed sinc impulse response**:

$$\text{BLEP}(t) = \int_{-\infty}^{t} \frac{\sin(\pi \tau)}{\pi \tau} \cdot w(\tau) \, d\tau$$

Where $w(\tau)$ is a Blackman-Harris or Kaiser smoothing window. This eliminates aliasing distortion at the source.

---

## 3. Windowed Sinc Interpolation Filter Kernel

For high-fidelity rate conversion from source frequency $f_{\text{in}}$ to destination frequency $f_{\text{out}} = 48,000\text{ Hz}$, the resampler convolves the incoming samples with a **Kaiser-windowed sinc kernel**:

$$y(t) = \sum_{k=-N}^{N} x[k] \cdot \text{sinc}(t - k) \cdot \frac{I_0\left(\beta \sqrt{1 - \left(\frac{t - k}{N}\right)^2}\right)}{I_0(\beta)}$$

Where:
- $I_0(z)$ is the zero-order modified Bessel function of the first kind.
- $\beta$ is the shape parameter controlling stopband attenuation ($\beta = 8.5$ provides $>80\text{ dB}$ harmonic rejection).
- $N$ is the filter half-width ($N = 16$ or $N = 32$ taps evaluated via SIMD AVX2/NEON instructions).

---

## 4. Proportional-Integral-Derivative (PID) Dynamic Rate Control (DRC)

Audio underruns (crackling) and overruns (lag/latency) occur when host display refresh rates ($59.94\text{ Hz}$ or $60.00\text{ Hz}$) deviate from emulator video timings.

The native engine continuously monitors the SDL2 audio queue occupancy $S_{\text{current}}$ against target buffer size $S_{\text{target}} = 512\text{ samples}$ using a **PID control loop**:

$$\gamma[n] = 1.0 + K_p \cdot e[n] + K_i \sum_{j=0}^{n} e[j] + K_d \left(e[n] - e[n-1]\right)$$

Where $e[n] = S_{\text{current}} - S_{\text{target}}$.

By dynamically adjusting the fractional resampling pitch $\gamma \in [0.995, 1.005]$, the audio buffer remains locked at $\sim 10.6\text{ms}$ latency without a single audible pop, click, or frame drop!
