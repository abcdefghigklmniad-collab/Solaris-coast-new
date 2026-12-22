# Solaris Coast — Asset & Licensing Record

No external 3D models, textures, or audio files were downloaded from third-party repositories (avoiding unverified URLs, broken links, or copyrighted material). All runtime assets are original and generated in-code or stored locally inside the project bundle.

## Runtime Procedural 3D & Texture Assets (Original · Zero External Dependencies)

| Asset Category | Source File | Method | Notes |
| --- | --- | --- | --- |
| Terrain, Coastline, Hole in the Wall Island | `src/game/WorldData.ts`, `src/game/WorldStreamingManager.ts` | Procedural heightfield + vertex colors | Seamless mainland + sea arch island connected by Solaris Arch Bridge |
| Ocean Water Shader | `src/game/WaterManager.ts` | Custom GLSL (`ShaderMaterial`) | Multi-frequency wave sum, Fresnel sky reflection, sun glint, shoreline foam, depth coloring |
| Sky Dome & Atmosphere | `src/game/LightingManager.ts` | Custom GLSL (`ShaderMaterial`) | Dynamic sunrise/midday/golden hour/sunset/night cycle with drifting clouds & stars |
| PBR Surface Maps | `src/game/ProceduralTextures.ts` | HTML5 Canvas2D (`SRGBColorSpace` + anisotropy) | Worn asphalt, dirt trails, sand, grass, glass skyscraper facade, stucco, brick, wood, rock, contact shadows |
| Characters (Sam, Harper & NPCs) | `src/game/CharacterManager.ts`, `src/game/NPCManager.ts` | Multi-part articulated `THREE.Group` | Swappable outfits, hair, eyes, accessories, blended animations |
| Vehicles (Coupe, SUV, Buggy, Pickup, Sedan, Police) | `src/game/VehicleManager.ts` | Multi-part PBR `THREE.Group` | Clearcoat paint, glass cabin, seats, dashboard, hinged doors/hood, headlights, brake lights, lightbars |
| Audio | `src/game/AudioManager.ts` | Web Audio API synthesis | Spatial ocean surf, rain hiss, engine RPM, tire skid, footsteps, collisions, phone chime |

## Generated Key Art & Portraits (Bundled Locally in `/src/assets/images/`)

- `solaris_loading_keyart_1797954791495.jpg` — Main menu & loading key art
- `ray_games_emblem_1797954792621.jpg` — Ray Games studio emblem
- `sam_portrait_1797954793909.jpg` — Sam Mercer protagonist portrait
- `harper_portrait_1797954795202.jpg` — Harper Vale protagonist portrait
- `hole_in_wall_art_1797954795688.jpg` — Hole in the Wall loading screen artwork

## Optional Future External Model Replacement

When replacing procedural meshes with GLB/glTF models later (e.g., from **CC0** libraries such as Kenney, Poly Haven, or ambientCG), keep the same `THREE.Group` attachment pivots and verify each model's licence before bundling inside `public/models/`.
