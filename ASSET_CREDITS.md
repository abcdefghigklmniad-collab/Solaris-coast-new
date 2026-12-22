# Solaris Coast — Asset & Licensing Record

All external 3D models and photographic PBR textures below are bundled locally inside `/public/` so Solaris Coast runs offline in both web and Capacitor mobile builds (APK/IPA) with zero runtime CDN requests. `MeshoptDecoder` from Three.js addons decodes `EXT_meshopt_compression` locally (zero Draco WASM required).

## Bundled Vehicles (`/public/models/vehicles/`) — CC BY 4.0

Sourced via `pedrosoandre/carros` from Sketchfab CC BY 4.0 originals (attribution required by license):

| File | Size | Model | Author | Source URLs |
| --- | --- | --- | --- | --- |
| `coupe.glb` | 1.1 MB | *Aston Martin db11* | **Black Snow** | [Author](https://sketchfab.com/BlackSnow02) · [Model](https://sketchfab.com/3d-models/0ce56f01b1ff40b3a4e36bc56873dbc7) |
| `suv.glb` | 800 KB | *2022 BMW X7 M60i LCI* | **Nazh Design** | [Author](https://sketchfab.com/NazhDesign) · [Model](https://sketchfab.com/3d-models/05fe5fcdec714aa7b23b226c0aec51ad) |
| `buggy.glb` | 296 KB | *VEHICLE - JEEP WRANGLER* | **Thcyrax** | [Author](https://sketchfab.com/thcyrax) · [Model](https://sketchfab.com/3d-models/5c090410ea544b72a6d265d1ede55795) |
| `pickup.glb` | 2.0 MB | *Toyota Hilux 2007* | **David_Holiday** | [Author](https://sketchfab.com/David_Holiday) · [Model](https://sketchfab.com/3d-models/0234ebed01ee4b87affed0e58673247e) |
| `sedan.glb` | 890 KB | *Audi A3 3.2 DSG Quattro (Type 8P)* | **Mona x Supercars** | [Author](https://sketchfab.com/Car2022) · [Model](https://sketchfab.com/3d-models/070e6a27527a433baae83f55a40df536) |
| `police.glb` | 493 KB | *Dodge Charger Police NYPD* | **David_Holiday** | [Author](https://sketchfab.com/David_Holiday) · [Model](https://sketchfab.com/3d-models/none-578e2bfb9c8f415d932527a938e2fc64) |
| `civic.glb` | 323 KB | *1991 Honda Civic EG6* | **rifdanzz** | [Author](https://sketchfab.com/rifdanzz) · [Model](https://sketchfab.com/3d-models/1991-honda-civic-eg6-f81da34570b145deb463fa091604d251) |
| `van.glb` | 1.5 MB | *Citroën H Van* | **alban** | [Author](https://sketchfab.com/alban) · [Model](https://sketchfab.com/3d-models/citroen-h-van-ec90bbb67585481a81c2de7d67b0af7d) |
| `muscle.glb` | 1.9 MB | *Ford Mustang Shelby GT500* | **Jiaxing** | [Author](https://sketchfab.com/saitoyang) · [Model](https://sketchfab.com/3d-models/ford-mustang-shelby-gt500-0eaa7a16796540f29461ddae05ecdeb3) |

## Bundled Buildings & Structures (`/public/models/buildings/`) — CC BY 4.0

Sourced via `pedrosoandre/carros` (`assets/scenery/`) from Sketchfab CC BY 4.0 originals:

| File | Size | Model | Author | Source URLs |
| --- | --- | --- | --- | --- |
| `urban_building.glb` | 4.4 MB | *Urban Building* | **Sousinho** | [Author](https://sketchfab.com/sousinho) · [Model](https://sketchfab.com/3d-models/urban-building-1704ecbc09a24f358332fd358c818d18) |
| `industrial_building.glb` | 3.8 MB | *Old Industrial Building* | **Hrvoje Wächter** | [Author](https://sketchfab.com/gazdahrco) · [Model](https://sketchfab.com/3d-models/old-industrial-building-0dafa7aaadfd4666bb4a32776c84b14e) |
| `gas_station.glb` | 3.9 MB | *Gas station Props* | **Elbolillo** | [Author](https://sketchfab.com/Elbolilloduro) · [Model](https://sketchfab.com/3d-models/gas-station-props-8fcd52f1b12e4b4296589b4c6328b777) |
| `parking_garage.glb` | 3.7 MB | *Parking garage [FREE DOWNLOAD]* | **Idmenthal** | [Author](https://sketchfab.com/idmental.id) · [Model](https://sketchfab.com/3d-models/parking-garage-free-download-5310b7d77b70427d936ec4253fff679c) |

*License: Creative Commons Attribution 4.0 International (CC BY 4.0).*

## Bundled Street, Pier & Coastal Props (`/public/models/props/`) — CC0 Public Domain

Photorealistic scanned 1K glTF props from **Poly Haven** (`https://polyhaven.com/models`), License: **CC0 1.0 Universal (Public Domain)**:

- `street_lamp_01` (~2.1 MB) — Cast-iron street lamps along Marina, pier & Downtown (paired with glowing bulbs)
- `fire_hydrant` (~5.4 MB) — Weathered red fire hydrants along city corners & shops
- `concrete_road_barrier` (~3.7 MB) — Concrete Jersey road barriers at bridge approaches & Harbor Docks
- `metal_trash_can` (~4.9 MB) — Metal street trash cans beside shops & sidewalks
- `painted_wooden_bench` (~1.9 MB) — Coastal benches along Marina boardwalk, pier & Hole in the Wall
- `boulder_01` (~5.6 MB) — Scanned coastal boulders around Hole in the Wall & Amber Cove
- `wooden_crate_01` (~2.2 MB) — Marina pier & Harbor cargo crates
- `Barrel_01` (~674 KB) — Industrial & dockside barrels

## Bundled 1K Photographic PBR Textures (`/public/textures/`) — CC0 Public Domain

Sourced from **Poly Haven** (`https://polyhaven.com/textures`), License: **CC0 1.0 Universal (Public Domain)**:

- `asphalt_{diff,nor,rough}.jpg` — `asphalt_02` (worn city road normal + roughness paired with painted lane markings)
- `concrete_{diff,nor,rough}.jpg` — `brushed_concrete`
- `rock_{diff,nor,rough}.jpg` — `aerial_rocks_02` (Hole in the Wall sea arch & cliffs)
- `sand_{diff,nor,rough}.jpg` — `coast_sand_05`
- `brick_{diff,nor,rough}.jpg` — `brick_wall_001` (commercial facade normal + roughness)
- `stucco_{diff,nor,rough}.jpg` — `beige_wall_001` (coastal stucco normal + roughness)
- `wood_{diff,nor,rough}.jpg` — `brown_planks_03` (Marina & Hole in the Wall wooden piers)
- `grass_{diff,nor,rough}.jpg` — `aerial_grass_rock` (coastal terrain & hillside chaparral)

## Bundled Coastal Trees (`/public/models/trees/`) — MIT License

Sourced from `riverfjs/stylized-tree` (MIT License): `fan_palm`, `canary_palm`, and `cypress` trunk + foliage geometries paired with double-sided PBR bark & coastal foliage materials.

## Bundled Characters & Wildlife (`/public/models/characters/`, `/public/models/birds/`) — MIT License

Sourced from the official `mrdoob/three.js` examples repository (MIT License):

- `characters/sam_rpm.glb` (1.8 MB, `readyplayer.me.glb`) — Sam Mercer protagonist & pedestrian variant
- `characters/harper.glb` (3.2 MB, `Michelle.glb`) — Harper Vale protagonist & pedestrian variant
- `characters/sam.glb` (2.1 MB, `Soldier.glb`) — Mixamo `Idle`/`Walk`/`Run` animation donor & pedestrian variant
- `birds/gull.glb` (76 KB, `Stork.glb`) — Animated soaring coastal gulls

## Original Procedural Systems (In-Code)

- Terrain, Solaris Arch Bridge, Hole in the Wall sea arch, GLSL ocean shader, dynamic sky dome & clouds, rain/wet-road physics, selective bloom post-processing, missions, police AI, smartphone UI, and spatial Web Audio.

## Generated Key Art & Portraits (Bundled Locally in `/src/assets/images/`)

- `solaris_loading_keyart_1797954791495.jpg` — Main menu & loading key art
- `ray_games_emblem_1797954792621.jpg` — Ray Games studio emblem
- `sam_portrait_1797954793909.jpg` — Sam Mercer protagonist portrait
- `harper_portrait_1797954795202.jpg` — Harper Vale protagonist portrait
- `hole_in_wall_art_1797954795688.jpg` — Hole in the Wall loading screen artwork
