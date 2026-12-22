import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { VehicleKind } from './types';

export interface LoadedTreeGeometry {
  trunkGeo: THREE.BufferGeometry;
  leafGeo: THREE.BufferGeometry;
}

export interface LoadedCharacterBundle {
  samModel: THREE.Group | null;
  harperModel: THREE.Group | null;
  soldierModel: THREE.Group | null;
  mixamoClips: THREE.AnimationClip[];
  rpmClips: THREE.AnimationClip[];
}

export interface RealPBRSet {
  diff: THREE.Texture;
  nor: THREE.Texture;
  rough: THREE.Texture;
}

export type PropKey =
  | 'street_lamp_01'
  | 'fire_hydrant'
  | 'concrete_road_barrier'
  | 'metal_trash_can'
  | 'painted_wooden_bench'
  | 'boulder_01'
  | 'wooden_crate_01'
  | 'Barrel_01';

export type BuildingKey =
  | 'urban_building'
  | 'industrial_building'
  | 'gas_station'
  | 'parking_garage';

export class AssetLoader {
  private loader: GLTFLoader;
  private texLoader: THREE.TextureLoader;
  public vehicleTemplates = new Map<VehicleKind, THREE.Group>();
  public propTemplates = new Map<PropKey, THREE.Group>();
  public buildingTemplates = new Map<BuildingKey, THREE.Group>();
  public treeTemplates = new Map<'fan_palm' | 'canary_palm' | 'cypress', LoadedTreeGeometry>();
  public gullTemplate: { scene: THREE.Group; clips: THREE.AnimationClip[] } | null = null;
  public characters: LoadedCharacterBundle = {
    samModel: null,
    harperModel: null,
    soldierModel: null,
    mixamoClips: [],
    rpmClips: [],
  };
  private charactersPromise: Promise<LoadedCharacterBundle> | null = null;

  constructor() {
    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.texLoader = new THREE.TextureLoader();
    THREE.Cache.enabled = true;
  }

  private loadGLTF(url: string): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }> {
    return new Promise((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => resolve({ scene: gltf.scene, animations: gltf.animations }),
        undefined,
        reject
      );
    });
  }

  private loadTexture(url: string, isColor: boolean, anisotropy: number, rx = 1, ry = 1): Promise<THREE.Texture> {
    return new Promise((resolve, reject) => {
      this.texLoader.load(
        url,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(rx, ry);
          tex.anisotropy = Math.max(1, anisotropy);
          tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        reject
      );
    });
  }

  private normalizeObject(
    raw: THREE.Group,
    targetSize: number,
    mode: 'maxHorizontal' | 'height' | 'maxDim',
    alignHorizontalToZ = false
  ): THREE.Group {
    const wrapper = new THREE.Group();
    const model = raw;

    model.updateMatrixWorld(true);
    if (alignHorizontalToZ) {
      const box0 = new THREE.Box3().setFromObject(model);
      const sz0 = new THREE.Vector3();
      box0.getSize(sz0);
      if (sz0.x > sz0.z * 1.15) {
        model.rotation.y = Math.PI / 2;
        model.updateMatrixWorld(true);
      }
    }

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const ref =
      mode === 'height'
        ? Math.max(size.y, 0.001)
        : mode === 'maxHorizontal'
          ? Math.max(size.x, size.z, 0.001)
          : Math.max(size.x, size.y, size.z, 0.001);
    model.scale.multiplyScalar(targetSize / ref);
    model.updateMatrixWorld(true);

    const boxS = new THREE.Box3().setFromObject(model);
    const centerS = new THREE.Vector3();
    boxS.getCenter(centerS);
    model.position.x -= centerS.x;
    model.position.z -= centerS.z;
    model.position.y -= boxS.min.y;

    model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m && 'envMapIntensity' in m) {
            (m as THREE.MeshStandardMaterial).envMapIntensity = 0.85;
          }
          if (m && m instanceof THREE.MeshStandardMaterial && m.transparent && m.opacity < 0.9) {
            m.depthWrite = false;
          }
        }
      }
    });

    wrapper.add(model);
    return wrapper;
  }

  public async loadVehicle(kind: VehicleKind): Promise<THREE.Group | null> {
    if (this.vehicleTemplates.has(kind)) return this.vehicleTemplates.get(kind)!.clone(true);
    const urls: Record<VehicleKind, { url: string; len: number }> = {
      coupe: { url: '/models/vehicles/coupe.glb', len: 4.72 },
      suv: { url: '/models/vehicles/suv.glb', len: 5.05 },
      pickup: { url: '/models/vehicles/pickup.glb', len: 5.15 },
      sedan: { url: '/models/vehicles/sedan.glb', len: 4.45 },
      buggy: { url: '/models/vehicles/buggy.glb', len: 4.25 },
      police: { url: '/models/vehicles/police.glb', len: 4.95 },
      civic: { url: '/models/vehicles/civic.glb', len: 4.18 },
      van: { url: '/models/vehicles/van.glb', len: 4.65 },
      muscle: { url: '/models/vehicles/muscle.glb', len: 4.78 },
    };
    try {
      const { scene } = await this.loadGLTF(urls[kind].url);
      const norm = this.normalizeObject(scene, urls[kind].len, 'maxHorizontal', true);
      this.vehicleTemplates.set(kind, norm);
      return norm.clone(true);
    } catch (err) {
      console.warn(`[AssetLoader] Failed to load vehicle ${kind}:`, err);
      return null;
    }
  }

  public async loadProp(key: PropKey): Promise<THREE.Group | null> {
    if (this.propTemplates.has(key)) return this.propTemplates.get(key)!;
    const specs: Record<PropKey, { target: number; mode: 'height' | 'maxHorizontal' }> = {
      street_lamp_01: { target: 6.8, mode: 'height' },
      fire_hydrant: { target: 0.88, mode: 'height' },
      concrete_road_barrier: { target: 2.8, mode: 'maxHorizontal' },
      metal_trash_can: { target: 0.94, mode: 'height' },
      painted_wooden_bench: { target: 2.1, mode: 'maxHorizontal' },
      boulder_01: { target: 3.4, mode: 'maxHorizontal' },
      wooden_crate_01: { target: 1.05, mode: 'height' },
      Barrel_01: { target: 0.98, mode: 'height' },
    };
    try {
      const { scene } = await this.loadGLTF(`/models/props/${key}/${key}.gltf`);
      const spec = specs[key];
      const norm = this.normalizeObject(scene, spec.target, spec.mode, false);
      // Disable shadow casting on small street clutter so mobile frame rate stays crisp
      if (key === 'fire_hydrant' || key === 'metal_trash_can' || key === 'wooden_crate_01' || key === 'Barrel_01') {
        norm.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = false;
        });
      }
      this.propTemplates.set(key, norm);
      return norm;
    } catch (err) {
      console.warn(`[AssetLoader] Failed to load prop ${key}:`, err);
      return null;
    }
  }

  public async loadBuilding(key: BuildingKey): Promise<THREE.Group | null> {
    if (this.buildingTemplates.has(key)) return this.buildingTemplates.get(key)!;
    const targetWidths: Record<BuildingKey, number> = {
      urban_building: 22,
      industrial_building: 28,
      gas_station: 15,
      parking_garage: 30,
    };
    try {
      const { scene } = await this.loadGLTF(`/models/buildings/${key}.glb`);
      const norm = this.normalizeObject(scene, targetWidths[key], 'maxHorizontal', false);
      this.buildingTemplates.set(key, norm);
      return norm;
    } catch (err) {
      console.warn(`[AssetLoader] Failed to load building ${key}:`, err);
      return null;
    }
  }

  public async loadPBRSet(
    name: 'asphalt' | 'concrete' | 'rock' | 'sand' | 'brick' | 'stucco' | 'wood' | 'grass',
    anisotropy: number,
    rx = 1,
    ry = 1
  ): Promise<RealPBRSet | null> {
    try {
      const [diff, nor, rough] = await Promise.all([
        this.loadTexture(`/textures/${name}_diff.jpg`, true, anisotropy, rx, ry),
        this.loadTexture(`/textures/${name}_nor.jpg`, false, anisotropy, rx, ry),
        this.loadTexture(`/textures/${name}_rough.jpg`, false, anisotropy, rx, ry),
      ]);
      return { diff, nor, rough };
    } catch (err) {
      console.warn(`[AssetLoader] Failed to load PBR set ${name}:`, err);
      return null;
    }
  }

  private extractFirstGeo(root: THREE.Group): THREE.BufferGeometry | null {
    let found: THREE.BufferGeometry | null = null;
    root.traverse((o) => {
      if (!found && o instanceof THREE.Mesh && o.geometry) {
        found = o.geometry.clone();
      }
    });
    return found;
  }

  public async loadTrees(): Promise<Map<'fan_palm' | 'canary_palm' | 'cypress', LoadedTreeGeometry>> {
    const keys: Array<'fan_palm' | 'canary_palm' | 'cypress'> = ['fan_palm', 'canary_palm', 'cypress'];
    await Promise.all(
      keys.map(async (k) => {
        try {
          const [leafRes, trunkRes] = await Promise.all([
            this.loadGLTF(`/models/trees/${k}.glb`),
            this.loadGLTF(`/models/trees/${k}_trunk.glb`),
          ]);
          const leafGeo = this.extractFirstGeo(leafRes.scene);
          const trunkGeo = this.extractFirstGeo(trunkRes.scene);
          if (leafGeo && trunkGeo) {
            const box = new THREE.Box3();
            trunkGeo.computeBoundingBox();
            leafGeo.computeBoundingBox();
            if (trunkGeo.boundingBox) box.union(trunkGeo.boundingBox);
            if (leafGeo.boundingBox) box.union(leafGeo.boundingBox);
            const size = new THREE.Vector3();
            box.getSize(size);
            const targetH = k === 'cypress' ? 9.5 : k === 'canary_palm' ? 10.5 : 12.2;
            const sc = targetH / Math.max(size.y, 0.1);
            const offY = -box.min.y * sc;
            trunkGeo.scale(sc, sc, sc);
            trunkGeo.translate(0, offY, 0);
            leafGeo.scale(sc, sc, sc);
            leafGeo.translate(0, offY, 0);
            trunkGeo.computeVertexNormals();
            leafGeo.computeVertexNormals();
            this.treeTemplates.set(k, { trunkGeo, leafGeo });
          }
        } catch (err) {
          console.warn(`[AssetLoader] Failed to load tree ${k}:`, err);
        }
      })
    );
    return this.treeTemplates;
  }

  // Strip 'mixamorig:' prefix from Soldier.glb clips so Ready Player Me Sam plays them natively
  private makeRpmClips(mixamoClips: THREE.AnimationClip[]): THREE.AnimationClip[] {
    return mixamoClips.map((clip) => {
      const cloned = clip.clone();
      cloned.tracks = cloned.tracks.map((tr) => {
        const t = tr.clone();
        t.name = t.name.replace(/mixamorig:/g, '');
        return t;
      });
      return cloned;
    });
  }

  public loadCharacters(): Promise<LoadedCharacterBundle> {
    if (this.charactersPromise) return this.charactersPromise;
    this.charactersPromise = (async () => {
      const [samRpmRes, harperRes, soldierRes] = await Promise.allSettled([
        this.loadGLTF('/models/characters/sam_rpm.glb'),
        this.loadGLTF('/models/characters/harper.glb'),
        this.loadGLTF('/models/characters/sam.glb'),
      ]);

      if (soldierRes.status === 'fulfilled') {
        const s = soldierRes.value.scene;
        s.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        this.characters.soldierModel = s;
        this.characters.mixamoClips = soldierRes.value.animations;
        this.characters.rpmClips = this.makeRpmClips(soldierRes.value.animations);
      }

      if (samRpmRes.status === 'fulfilled') {
        const m = samRpmRes.value.scene;
        m.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        this.characters.samModel = m;
      }

      if (harperRes.status === 'fulfilled') {
        const m = harperRes.value.scene;
        m.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        this.characters.harperModel = m;
      }

      return this.characters;
    })();
    return this.charactersPromise;
  }

  public async loadGull(): Promise<{ scene: THREE.Group; clips: THREE.AnimationClip[] } | null> {
    try {
      const res = await this.loadGLTF('/models/birds/gull.glb');
      const mapped = { scene: res.scene, clips: res.animations };
      this.gullTemplate = mapped;
      return mapped;
    } catch (err) {
      console.warn('[AssetLoader] Failed to load gull.glb:', err);
      return null;
    }
  }
}
