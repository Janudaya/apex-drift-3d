# APEX DRIFT 3D: UNDERGROUND

A **3D Need for Speed–inspired midnight street racing & police pursuit game** built completely from scratch with **Vanilla JavaScript, Custom WebGL 1.0, HTML5, CSS3, and Web Audio API** — **zero external 3D libraries, zero image files, and zero audio assets**.

## Features

- **Custom WebGL 1.0 3D Engine**: Procedural wet-asphalt & skyscraper window textures, twilight-to-midnight sky dome with stars, Blinn-Phong + Fresnel clearcoat reflections, dynamic headlight & police siren illumination, 3D rain streaks, and lightning flashes.
- **3 Midnight Circuits**: *Olympic City*, *Bayview Expressway*, and *Carbon Canyon* featuring 3D elevation hills, lit highway tunnels, overhead direction gantries, neon billboards, and boost pads.
- **6 Iconic Street Legends**:
  - **Nissan Skyline GT-R R34** *(Starter)*
  - **Mazda RX-7 FD3S** *(Starter)*
  - **Toyota Supra MK4**
  - **Ford Mustang GT**
  - **BMW M3 GTR**
  - **Lamborghini Gallardo**
- **3 Game Modes**:
  - **Street Race**: 3-lap night race with AI rivals, civilian traffic, and police escalation
  - **Police Pursuit (Most Wanted)**: Heat Levels 1–5, police roadblocks, spike strips, Busted/Evade mechanics, and cop takedowns
  - **Time Trial**: 3-lap solo time attack with `localStorage` best-lap tracking
- **Suspense & Arcade Mechanics**: 3D Mystery Contraband Crates (Cash, Overdrive NOS, EMP Shockwave, Ambush Trap), **THE PHANTOM** Blacklist Boss Rival, live Police Dispatch Radio Scanner, Traffic Near-Miss bonuses, and **Speedbreaker Slo-Mo**.
- **6-Speed Sequential Gearbox & Procedural Audio**: RPM-driven dual-oscillator engine sound (with distinct V8, I6, Rotary, and V10 pitches), turbo blow-off valve hiss on upshifts, downshift rev-matching, tire screech, and proximity police sirens.
- **3D Rotating Garage Showroom**: Persistent cash economy (`localStorage`) to unlock cars, body paint, neon underglow, spoilers, and Engine/Turbo/Tires upgrades.

## Controls

| Action | Key |
| --- | --- |
| Drive / Steer | `W` `A` `S` `D` or `↑` `←` `↓` `→` |
| Handbrake Drift | `Space` |
| NOS Boost | `Shift` or `X` |
| Speedbreaker (Slo-Mo) | `C` or `E` |
| Switch Camera (`Chase` / `Far` / `Hood`) | `V` |
| Reset to Track | `R` |
| Mute / Pause | `M` / `Esc` or `P` |

## Run Locally

Open `index.html` directly in any modern WebGL-enabled browser, or serve the folder over HTTP:

```bash
# Example with any static file server
npx serve .
```
