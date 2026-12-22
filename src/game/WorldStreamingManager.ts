import * as THREE from 'three';
import {
  BRIDGE_HALF_WIDTH,
  BRIDGE_X,
  BRIDGE_Z_END,
  BRIDGE_Z_START,
  BuildingCollider,
  CHUNK_SIZE,
  ISLAND_CENTER,
  ROAD_EDGES,
  SHOPS,
  WORLD_SIZE,
  getBridgeHeightAt,
  getDistrictAt,
  getRoadInfoAt,
  getRoadNode,
  getTerrainHeightAt,
} from './WorldData';
import { ProceduralTextureSet } from './ProceduralTextures';
import { AssetLoader, BuildingKey, LoadedTreeGeometry, PropKey } from './AssetLoader';

interface ChunkData {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  detailGroup: THREE.Group;
  impostorGroup: THREE.Group;
  loaded: boolean;
  palmVariant: 'fan_palm' | 'canary_palm';
  palmTrunkInst?: THREE.InstancedMesh;
  palmCrownInst?: THREE.InstancedMesh;
  cypressTrunkInst?: THREE.InstancedMesh;
  cypressCrownInst?: THREE.InstancedMesh;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class WorldStreamingManager {
  public readonly worldGroup = new THREE.Group();
  public readonly colliders: BuildingCollider[] = [];
  private chunks = new Map<string, ChunkData>();
  private textures: ProceduralTextureSet;
  private asphaltMat: THREE.MeshStandardMaterial;
  private dirtMat: THREE.MeshStandardMaterial;
  private glassFacadeMat: THREE.MeshStandardMaterial;
  private stuccoMat: THREE.MeshStandardMaterial;
  private brickMat: THREE.MeshStandardMaterial;
  private concreteMat: THREE.MeshStandardMaterial;
  private rockMat: THREE.MeshStandardMaterial;
  private streetLampBulbMat: THREE.MeshStandardMaterial;
  private terrainMat: THREE.MeshStandardMaterial;
  private impostorMat: THREE.MeshStandardMaterial;
  private woodMat: THREE.MeshStandardMaterial;
  private palmTrunkMat: THREE.MeshStandardMaterial;
  private palmLeafMat: THREE.MeshStandardMaterial;
  private cypressTrunkMat: THREE.MeshStandardMaterial;
  private cypressLeafMat: THREE.MeshStandardMaterial;
  private treeTemplates: Map<'fan_palm' | 'canary_palm' | 'cypress', LoadedTreeGeometry> | null = null;
  private realPropsGroup = new THREE.Group();
  private realBuildingsGroup = new THREE.Group();
  private loadedRealTextures: THREE.Texture[] = [];
  private shopMarkers: Array<{ id: string; ring: THREE.Mesh }> = [];
  public loadedChunkCount = 0;
  public totalChunkCount = 0;
  private disposed = false;

  constructor(textures: ProceduralTextureSet) {
    this.textures = textures;

    this.asphaltMat = new THREE.MeshStandardMaterial({
      map: textures.asphaltMap,
      normalMap: textures.asphaltNormal,
      roughnessMap: textures.asphaltRough,
      roughness: 0.88,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.dirtMat = new THREE.MeshStandardMaterial({
      map: textures.dirtMap,
      normalMap: textures.dirtNormal,
      roughness: 0.96,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.glassFacadeMat = new THREE.MeshStandardMaterial({
      map: textures.facadeGlassMap,
      roughnessMap: textures.facadeGlassRough,
      roughness: 0.25,
      metalness: 0.72,
      emissive: new THREE.Color(0xffe0a3),
      emissiveMap: textures.facadeGlassMap,
      emissiveIntensity: 0.08,
    });

    this.stuccoMat = new THREE.MeshStandardMaterial({
      map: textures.facadeStuccoMap,
      roughness: 0.86,
      metalness: 0.04,
      emissive: new THREE.Color(0xffdfa8),
      emissiveIntensity: 0.0,
    });

    this.brickMat = new THREE.MeshStandardMaterial({
      map: textures.facadeBrickMap,
      roughness: 0.9,
      metalness: 0.02,
    });

    this.concreteMat = new THREE.MeshStandardMaterial({
      map: textures.concreteMap,
      roughness: 0.88,
      metalness: 0.05,
    });

    this.rockMat = new THREE.MeshStandardMaterial({
      map: textures.rockMap,
      roughness: 0.94,
      metalness: 0.04,
    });

    this.woodMat = new THREE.MeshStandardMaterial({
      map: textures.woodDeckMap,
      roughness: 0.84,
      metalness: 0.02,
    });

    this.streetLampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      emissive: 0xffd185,
      emissiveIntensity: 0.1,
      roughness: 0.3,
    });

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      map: textures.grassMap,
    });

    this.impostorMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4ae,
      roughness: 0.78,
      metalness: 0.25,
    });

    this.palmTrunkMat = new THREE.MeshStandardMaterial({
      color: 0x6a523e,
      roughness: 0.94,
      metalness: 0.02,
    });

    this.palmLeafMat = new THREE.MeshStandardMaterial({
      color: 0x4b7438,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    this.cypressTrunkMat = new THREE.MeshStandardMaterial({
      color: 0x564132,
      roughness: 0.95,
      metalness: 0.02,
    });

    this.cypressLeafMat = new THREE.MeshStandardMaterial({
      color: 0x3b5831,
      roughness: 0.82,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    this.buildTerrain();
    this.buildRoadNetwork();
    this.buildSolarisArchBridge();
    this.buildHoleInTheWallArch();
    this.buildMarinaPier();
    this.buildShops();
    this.buildChunksIndex();
    this.worldGroup.add(this.realBuildingsGroup);
    this.worldGroup.add(this.realPropsGroup);
  }

  private buildTerrain(): void {
    const segs = 136;
    const size = WORLD_SIZE;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = getTerrainHeightAt(x, z);
      pos.setY(i, h);

      const road = getRoadInfoAt(x, z);
      if (h < -0.8) {
        tmpColor.setHex(0x4c5a57); // seabed
      } else if (h < 1.85) {
        tmpColor.setHex(0xdcc7a0); // wet/dry sand
      } else if (road.surface === 'dirt' && road.dist < road.width * 1.15) {
        tmpColor.setHex(0xb8855c); // dirt bluff edge
      } else if (z > 225) {
        // Hole in the Wall has warmer sage/terracotta coastal flora
        tmpColor.setHex(h > 10 ? 0x8f8266 : 0x6f7f50);
      } else if (h > 22) {
        tmpColor.setHex(0x887f70); // rocky coastal peaks
      } else if (h > 11) {
        tmpColor.setHex(0x5c6e46); // hillside chaparral
      } else if (Math.abs(x) < 175 && z > -135 && z < 88) {
        tmpColor.setHex(0x8d8f8a); // urban concrete/paved pad tint
      } else {
        tmpColor.setHex(0x708052); // coastal lawn/park
      }

      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, this.terrainMat);
    mesh.receiveShadow = true;
    this.worldGroup.add(mesh);
  }

  private buildRoadNetwork(): void {
    const roadGroup = new THREE.Group();
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.88, metalness: 0.04 });

    for (const edge of ROAD_EDGES) {
      if (edge.surface === 'bridge') continue;
      const a = getRoadNode(edge.from);
      const b = getRoadNode(edge.to);
      if (!a || !b) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      const segs = Math.max(4, Math.ceil(length / 8));
      const halfW = edge.width * 0.5;
      const perpX = -dz / length;
      const perpZ = dx / length;

      const verts: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const cx = a.x + dx * t;
        const cz = a.z + dz * t;
        const cy = getTerrainHeightAt(cx, cz) + (edge.surface === 'dirt' ? 0.14 : 0.18);

        verts.push(cx - perpX * halfW, cy, cz - perpZ * halfW);
        verts.push(cx + perpX * halfW, cy, cz + perpZ * halfW);

        const vCoord = (t * length) / 18;
        uvs.push(0, vCoord, 1, vCoord);

        if (i < segs) {
          const base = i * 2;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, edge.surface === 'dirt' ? this.dirtMat : this.asphaltMat);
      mesh.receiveShadow = true;
      roadGroup.add(mesh);

      // Subtle concrete sidewalks along city asphalt roads
      if (edge.surface === 'asphalt' && length > 40) {
        const swGeo = new THREE.BoxGeometry(1.6, 0.24, length);
        for (const side of [-1, 1]) {
          const sx = (a.x + b.x) * 0.5 + perpX * (halfW + 0.9) * side;
          const sz = (a.z + b.z) * 0.5 + perpZ * (halfW + 0.9) * side;
          const sy = getTerrainHeightAt(sx, sz) + 0.14;
          const sw = new THREE.Mesh(swGeo, curbMat);
          sw.position.set(sx, sy, sz);
          sw.rotation.y = Math.atan2(dx, dz);
          sw.receiveShadow = true;
          roadGroup.add(sw);
        }
      }
    }

    this.worldGroup.add(roadGroup);
  }

  private buildSolarisArchBridge(): void {
    const group = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.36, metalness: 0.65 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x3b4652, roughness: 0.4, metalness: 0.8 });
    const segs = 28;
    const len = BRIDGE_Z_END - BRIDGE_Z_START;

    // Deck segments following arch height
    for (let i = 0; i < segs; i++) {
      const z0 = BRIDGE_Z_START + (i / segs) * len;
      const z1 = BRIDGE_Z_START + ((i + 1) / segs) * len;
      const zm = (z0 + z1) * 0.5;
      const y0 = getBridgeHeightAt(z0);
      const y1 = getBridgeHeightAt(z1);
      const ym = (y0 + y1) * 0.5;
      const dz = z1 - z0;
      const slope = Math.atan2(y1 - y0, dz);

      const deckGeo = new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2, 0.85, dz + 0.45);
      const deck = new THREE.Mesh(deckGeo, this.asphaltMat);
      deck.position.set(BRIDGE_X, ym - 0.35, zm);
      deck.rotation.x = -slope;
      deck.receiveShadow = true;
      deck.castShadow = true;
      group.add(deck);

      // Guardrails
      const railGeo = new THREE.BoxGeometry(0.45, 1.05, dz + 0.2);
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(railGeo, steelMat);
        rail.position.set(BRIDGE_X + side * (BRIDGE_HALF_WIDTH - 0.2), ym + 0.52, zm);
        rail.rotation.x = -slope;
        rail.castShadow = true;
        group.add(rail);
      }
    }

    // Twin iconic white coastal arch pylons
    const pylonZList = [BRIDGE_Z_START + len * 0.28, BRIDGE_Z_START + len * 0.72];
    for (const pz of pylonZList) {
      const py = getBridgeHeightAt(pz);
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.5, 30, 1.9), steelMat);
        col.position.set(BRIDGE_X + side * (BRIDGE_HALF_WIDTH + 0.5), py + 6, pz);
        col.castShadow = true;
        group.add(col);
        // Submerged concrete pier footing
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.3, 18, 10), this.concreteMat);
        pier.position.set(BRIDGE_X + side * (BRIDGE_HALF_WIDTH + 0.5), py - 9, pz);
        group.add(pier);
      }
      // Overhead cross-beam
      const beam = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2 + 2.4, 1.4, 1.6), steelMat);
      beam.position.set(BRIDGE_X, py + 18.5, pz);
      beam.castShadow = true;
      group.add(beam);

      // Diagonal stay cables
      for (const side of [-1, 1]) {
        for (const offset of [-32, -20, -10, 10, 20, 32]) {
          const cz = pz + offset;
          const deckY = getBridgeHeightAt(cz) + 0.4;
          const topX = BRIDGE_X + side * (BRIDGE_HALF_WIDTH + 0.4);
          const topY = py + 17.5;
          const cableLen = Math.hypot(topY - deckY, offset);
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, cableLen, 5), cableMat);
          cable.position.set(topX, (topY + deckY) * 0.5, (pz + cz) * 0.5);
          cable.rotation.x = Math.atan2(offset, topY - deckY);
          group.add(cable);
        }
      }
    }

    this.worldGroup.add(group);
  }

  // Iconic Hole in the Wall natural sea arch formation offshore
  private buildHoleInTheWallArch(): void {
    const archGroup = new THREE.Group();
    archGroup.position.set(ISLAND_CENTER.x - 102, 0, ISLAND_CENTER.z + 62);
    archGroup.rotation.y = 0.42;

    // Two massive sculpted cliff buttresses framing the arch opening
    const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 16, 26, 9), this.rockMat);
    leftLeg.position.set(-18, 9, 0);
    leftLeg.scale.set(1.15, 1, 1.35);
    leftLeg.castShadow = true;
    leftLeg.receiveShadow = true;
    archGroup.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 14.5, 24, 9), this.rockMat);
    rightLeg.position.set(18, 8, 1);
    rightLeg.scale.set(1.05, 1, 1.25);
    rightLeg.castShadow = true;
    rightLeg.receiveShadow = true;
    archGroup.add(rightLeg);

    // Sculpted overhanging rock arch bridge (Torus half-arc)
    const spanGeo = new THREE.TorusGeometry(17.5, 6.2, 9, 18, Math.PI);
    const span = new THREE.Mesh(spanGeo, this.rockMat);
    span.position.set(0, 14, 0.5);
    span.scale.set(1.05, 0.85, 1.45);
    span.castShadow = true;
    span.receiveShadow = true;
    archGroup.add(span);

    // Coastal moss/grass cap crowning the arch
    const capMat = new THREE.MeshStandardMaterial({ color: 0x5c6f42, roughness: 0.96 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(16, 19, 3.2, 10), capMat);
    cap.position.set(0, 29, 0.5);
    cap.scale.set(1.3, 1, 0.65);
    archGroup.add(cap);

    // Surrounding sea stacks
    const stack1 = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5, 1), this.rockMat);
    stack1.position.set(36, 2.5, -12);
    stack1.scale.set(1.1, 1.8, 0.9);
    archGroup.add(stack1);

    const stack2 = new THREE.Mesh(new THREE.DodecahedronGeometry(4.8, 1), this.rockMat);
    stack2.position.set(-34, 1.8, 14);
    stack2.scale.set(1.3, 1.4, 1.0);
    archGroup.add(stack2);

    this.worldGroup.add(archGroup);
  }

  private buildMarinaPier(): void {
    const pier = new THREE.Group();
    const deckY = 1.65;
    // Main ferry & marina boardwalk
    const deck = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 42), this.woodMat);
    deck.position.set(-38, deckY, 134);
    deck.receiveShadow = true;
    deck.castShadow = true;
    pier.add(deck);

    // Pilings
    const pilingMat = new THREE.MeshStandardMaterial({ color: 0x42352b, roughness: 0.94 });
    for (const xOff of [-4.6, 4.6]) {
      for (let zOff = -18; zOff <= 18; zOff += 9) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 7, 7), pilingMat);
        post.position.set(-38 + xOff, deckY - 2.6, 134 + zOff);
        pier.add(post);
      }
    }

    // Small moored coastal sailboat hull + mast
    const hullMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f1eb, roughness: 0.25, clearcoat: 0.8 });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.72, side: THREE.DoubleSide });
    for (const [bx, bz, rot] of [
      [-52, 142, 0.2],
      [-24, 148, -0.15],
      [96, 146, 0.4],
    ]) {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 9.2), hullMat);
      hull.position.y = 0.55;
      boat.add(hull);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 3.6), hullMat);
      cabin.position.set(0, 1.35, -0.4);
      boat.add(cabin);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 10.5, 6), this.concreteMat);
      mast.position.set(0, 6.2, 0.4);
      boat.add(mast);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 6.5), sailMat);
      sail.position.set(0, 6.2, -1.2);
      sail.rotation.y = Math.PI / 2;
      boat.add(sail);
      boat.position.set(bx, 0.1, bz);
      boat.rotation.y = rot;
      pier.add(boat);
    }

    // Hole in the Wall wooden camp & lookout dock
    const campDock = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 22), this.woodMat);
    campDock.position.set(-16, getTerrainHeightAt(-16, 345) + 0.15, 345);
    campDock.receiveShadow = true;
    pier.add(campDock);

    this.worldGroup.add(pier);
  }

  private buildShops(): void {
    const awningColors: Record<string, number> = {
      clothing: 0xd49a52,
      vehicles: 0x2d8a9e,
      store: 0x5d8f58,
      gas: 0xc2543e,
      ferry: 0x4b7cb5,
    };

    for (const shop of SHOPS) {
      const y = getTerrainHeightAt(shop.x, shop.z);
      const g = new THREE.Group();
      g.position.set(shop.x, y, shop.z);

      if (shop.type !== 'ferry') {
        const w = shop.type === 'vehicles' ? 18 : 11;
        const d = shop.type === 'vehicles' ? 14 : 9;
        const h = shop.type === 'vehicles' ? 6.2 : 5.2;
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, d),
          shop.type === 'vehicles' ? this.glassFacadeMat : this.stuccoMat
        );
        body.position.y = h * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        g.add(body);

        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.8, 0.55, 2.4),
          new THREE.MeshStandardMaterial({ color: awningColors[shop.type], roughness: 0.55 })
        );
        awning.position.set(0, 3.2, d * 0.5 + 0.9);
        awning.castShadow = true;
        g.add(awning);

        this.colliders.push({ x: shop.x, z: shop.z, halfW: w * 0.5 + 0.4, halfD: d * 0.5 + 0.4, height: h });
      }

      // Ground interaction ring marker
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.4, 3.0, 28),
        new THREE.MeshBasicMaterial({
          color: awningColors[shop.type],
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.28, shop.type === 'ferry' ? 2 : 7.8);
      g.add(ring);
      this.shopMarkers.push({ id: shop.id, ring });

      this.worldGroup.add(g);
    }
  }

  private buildChunksIndex(): void {
    const half = WORLD_SIZE * 0.5;
    const minC = Math.floor(-half / CHUNK_SIZE);
    const maxC = Math.floor(half / CHUNK_SIZE);
    for (let cx = minC; cx <= maxC; cx++) {
      for (let cz = minC; cz <= maxC; cz++) {
        const key = `${cx},${cz}`;
        const group = new THREE.Group();
        const detailGroup = new THREE.Group();
        const impostorGroup = new THREE.Group();
        group.add(detailGroup);
        group.add(impostorGroup);
        this.worldGroup.add(group);
        const palmVariant: 'fan_palm' | 'canary_palm' =
          Math.abs(cx * 3 + cz * 7) % 2 === 0 ? 'fan_palm' : 'canary_palm';
        this.chunks.set(key, {
          key,
          cx,
          cz,
          group,
          detailGroup,
          impostorGroup,
          loaded: false,
          palmVariant,
        });
      }
    }
    this.totalChunkCount = this.chunks.size;
  }

  private populateChunk(chunk: ChunkData): void {
    if (chunk.loaded) return;
    chunk.loaded = true;

    const minX = chunk.cx * CHUNK_SIZE;
    const minZ = chunk.cz * CHUNK_SIZE;
    const seed = (chunk.cx * 73856093) ^ (chunk.cz * 19349663) ^ 4219;
    const rnd = seededRand(seed);

    const palms: THREE.Matrix4[] = [];
    const foliage: THREE.Matrix4[] = [];
    const rocks: THREE.Matrix4[] = [];
    const lamps: Array<{ x: number; y: number; z: number; rot: number }> = [];
    const dummy = new THREE.Object3D();

    // City building blocks placed safely outside roads & shop plots
    const step = 30;
    for (let lx = 12; lx < CHUNK_SIZE - 8; lx += step) {
      for (let lz = 12; lz < CHUNK_SIZE - 8; lz += step) {
        const wx = minX + lx + (rnd() - 0.5) * 8;
        const wz = minZ + lz + (rnd() - 0.5) * 8;
        const h = getTerrainHeightAt(wx, wz);
        if (h < 1.95) continue;

        const road = getRoadInfoAt(wx, wz);
        if (road.dist < road.width * 0.5 + 11.5) continue;

        // Avoid shop plots
        let nearShop = false;
        for (const s of SHOPS) {
          if (Math.hypot(wx - s.x, wz - s.z) < 22) {
            nearShop = true;
            break;
          }
        }
        if (nearShop) continue;

        const district = getDistrictAt(wx, wz);
        if (district === 'downtown' || district === 'commercial' || district === 'industrial' || district === 'residential') {
          if (rnd() > 0.72) continue;

          const bw = 11 + rnd() * 9;
          const bd = 11 + rnd() * 9;
          let bh = 10 + rnd() * 14;
          let mat = this.stuccoMat;

          if (district === 'downtown') {
            bh = 24 + rnd() * 52;
            mat = rnd() > 0.25 ? this.glassFacadeMat : this.concreteMat;
          } else if (district === 'commercial') {
            bh = 8 + rnd() * 16;
            mat = rnd() > 0.45 ? this.brickMat : this.stuccoMat;
          } else if (district === 'industrial') {
            bh = 6 + rnd() * 9;
            mat = this.concreteMat;
          } else if (district === 'residential') {
            bh = 5.5 + rnd() * 7;
            mat = this.stuccoMat;
          }

          // Detailed composite building
          const bGroup = new THREE.Group();
          bGroup.position.set(wx, h, wz);

          const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
          body.position.y = bh * 0.5;
          body.castShadow = true;
          body.receiveShadow = true;
          bGroup.add(body);

          // Architectural setback penthouse / rooftop parapet for realistic skyline variation
          const roofLip = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.7, 0.85, bd + 0.7), this.concreteMat);
          roofLip.position.y = bh + 0.25;
          bGroup.add(roofLip);

          if (bh > 22 && rnd() > 0.3) {
            const topTier = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.62, bh * 0.2, bd * 0.62), mat);
            topTier.position.y = bh + bh * 0.1;
            topTier.castShadow = true;
            bGroup.add(topTier);
            // Rooftop mechanical unit
            const hvac = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.28, 2.2, bd * 0.22), this.concreteMat);
            hvac.position.set(bw * 0.12, bh + bh * 0.2 + 1.0, -bd * 0.08);
            bGroup.add(hvac);
          } else if (district === 'residential') {
            // Terracotta-inspired pitched cap
            const roof = new THREE.Mesh(
              new THREE.ConeGeometry(Math.max(bw, bd) * 0.74, 3.2, 4),
              new THREE.MeshStandardMaterial({ color: 0x9b5a3c, roughness: 0.88 })
            );
            roof.position.y = bh + 1.7;
            roof.rotation.y = Math.PI / 4;
            bGroup.add(roof);
          }

          chunk.detailGroup.add(bGroup);

          // Cheap distant impostor block
          const imp = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), this.impostorMat);
          imp.position.set(wx, h + bh * 0.5, wz);
          chunk.impostorGroup.add(imp);

          this.colliders.push({
            x: wx,
            z: wz,
            halfW: bw * 0.5,
            halfD: bd * 0.5,
            height: bh,
          });
        }
      }
    }

    // Coastal palms, cypress trees, rocks & streetlights
    for (let i = 0; i < 24; i++) {
      const wx = minX + rnd() * CHUNK_SIZE;
      const wz = minZ + rnd() * CHUNK_SIZE;
      const h = getTerrainHeightAt(wx, wz);
      if (h < 1.35) continue;

      const road = getRoadInfoAt(wx, wz);
      if (road.dist < road.width * 0.5 + 3.2) continue;

      const district = getDistrictAt(wx, wz);
      if (road.surface === 'asphalt' && road.dist < road.width * 0.5 + 4.8 && lamps.length < 4 && rnd() > 0.5) {
        lamps.push({ x: wx, y: h, z: wz, rot: rnd() * Math.PI * 2 });
        continue;
      }

      if (district === 'hole_in_wall' || district === 'hills') {
        if (rnd() > 0.35) {
          dummy.position.set(wx, h, wz);
          dummy.rotation.set(0, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.14);
          const sc = 0.82 + rnd() * 0.55;
          dummy.scale.set(sc, sc * (0.9 + rnd() * 0.3), sc);
          dummy.updateMatrix();
          foliage.push(dummy.matrix.clone());
        } else {
          dummy.position.set(wx, h + 0.5, wz);
          dummy.rotation.set(rnd() * 0.6, rnd() * Math.PI * 2, rnd() * 0.5);
          const sc = 0.8 + rnd() * 1.4;
          dummy.scale.set(sc * 1.2, sc * 0.72, sc);
          dummy.updateMatrix();
          rocks.push(dummy.matrix.clone());
        }
      } else if (district === 'marina' || district === 'beach' || district === 'residential' || district === 'commercial') {
        if (rnd() > 0.45) {
          dummy.position.set(wx, h, wz);
          dummy.rotation.set((rnd() - 0.5) * 0.08, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.1);
          const sc = 0.85 + rnd() * 0.42;
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          palms.push(dummy.matrix.clone());
        }
      }
    }

    // Instanced Coastal Palms (uses real GLB fan_palm / canary_palm once hydrated)
    if (palms.length > 0) {
      const palmTpl = this.treeTemplates?.get(chunk.palmVariant) ?? this.treeTemplates?.get('canary_palm');
      const trunkGeo = palmTpl
        ? palmTpl.trunkGeo
        : (() => {
            const g = new THREE.CylinderGeometry(0.18, 0.34, 8.8, 7);
            g.translate(0, 4.4, 0);
            return g;
          })();
      const crownGeo = palmTpl
        ? palmTpl.leafGeo
        : (() => {
            const g = new THREE.ConeGeometry(3.1, 2.3, 7);
            g.translate(0, 9.1, 0);
            return g;
          })();
      const trunkInst = new THREE.InstancedMesh(trunkGeo, this.palmTrunkMat, palms.length);
      trunkInst.castShadow = true;
      trunkInst.receiveShadow = true;

      const crownInst = new THREE.InstancedMesh(crownGeo, this.palmLeafMat, palms.length);
      crownInst.castShadow = true;
      crownInst.receiveShadow = true;

      const tint = new THREE.Color();
      for (let i = 0; i < palms.length; i++) {
        trunkInst.setMatrixAt(i, palms[i]);
        crownInst.setMatrixAt(i, palms[i]);
        tint.setHSL(0.26 + (rnd() - 0.5) * 0.05, 0.32, 0.86 + rnd() * 0.24);
        crownInst.setColorAt(i, tint);
      }
      trunkInst.computeBoundingSphere();
      crownInst.computeBoundingSphere();
      chunk.palmTrunkInst = trunkInst;
      chunk.palmCrownInst = crownInst;
      chunk.detailGroup.add(trunkInst);
      chunk.detailGroup.add(crownInst);
    }

    // Instanced Coastal Cypress / Ridge Trees (uses real GLB cypress once hydrated)
    if (foliage.length > 0) {
      const cypTpl = this.treeTemplates?.get('cypress');
      const trunkGeo = cypTpl
        ? cypTpl.trunkGeo
        : (() => {
            const g = new THREE.CylinderGeometry(0.22, 0.38, 4.4, 6);
            g.translate(0, 2.2, 0);
            return g;
          })();
      const canopyGeo = cypTpl
        ? cypTpl.leafGeo
        : (() => {
            const g = new THREE.DodecahedronGeometry(2.6, 1);
            g.scale(1.18, 0.65, 1.18);
            g.translate(0, 5.1, 0);
            return g;
          })();
      const trunkInst = new THREE.InstancedMesh(trunkGeo, this.cypressTrunkMat, foliage.length);
      trunkInst.castShadow = true;
      trunkInst.receiveShadow = true;

      const canopyInst = new THREE.InstancedMesh(canopyGeo, this.cypressLeafMat, foliage.length);
      canopyInst.castShadow = true;
      canopyInst.receiveShadow = true;

      const tint = new THREE.Color();
      for (let i = 0; i < foliage.length; i++) {
        trunkInst.setMatrixAt(i, foliage[i]);
        canopyInst.setMatrixAt(i, foliage[i]);
        tint.setHSL(0.24 + (rnd() - 0.5) * 0.05, 0.28, 0.82 + rnd() * 0.26);
        canopyInst.setColorAt(i, tint);
      }
      trunkInst.computeBoundingSphere();
      canopyInst.computeBoundingSphere();
      chunk.cypressTrunkInst = trunkInst;
      chunk.cypressCrownInst = canopyInst;
      chunk.detailGroup.add(trunkInst);
      chunk.detailGroup.add(canopyInst);
    }

    // Instanced Coastal Boulders
    if (rocks.length > 0) {
      const rGeo = new THREE.DodecahedronGeometry(1.4, 0);
      const rInst = new THREE.InstancedMesh(rGeo, this.rockMat, rocks.length);
      rInst.castShadow = true;
      rInst.receiveShadow = true;
      for (let i = 0; i < rocks.length; i++) rInst.setMatrixAt(i, rocks[i]);
      rInst.computeBoundingSphere();
      chunk.detailGroup.add(rInst);
    }

    // Streetlights
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x383e45, roughness: 0.5, metalness: 0.7 });
    for (const lp of lamps) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 6.2, 6), poleMat);
      pole.position.set(lp.x, lp.y + 3.1, lp.z);
      chunk.detailGroup.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.14), poleMat);
      arm.position.set(lp.x + Math.cos(lp.rot) * 0.6, lp.y + 6.1, lp.z + Math.sin(lp.rot) * 0.6);
      arm.rotation.y = -lp.rot;
      chunk.detailGroup.add(arm);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.28), this.streetLampBulbMat);
      bulb.position.set(lp.x + Math.cos(lp.rot) * 1.15, lp.y + 5.98, lp.z + Math.sin(lp.rot) * 1.15);
      chunk.detailGroup.add(bulb);
    }
  }

  public updateStreaming(focusX: number, focusZ: number, streamRadiusChunks: number, roadWetness: number, streetLightFactor: number, time: number): void {
    if (this.disposed) return;

    const pCx = Math.floor(focusX / CHUNK_SIZE);
    const pCz = Math.floor(focusZ / CHUNK_SIZE);
    const impostorRadius = streamRadiusChunks + 3;
    let loaded = 0;
    let builtThisTick = 0;

    for (const chunk of this.chunks.values()) {
      const dist = Math.max(Math.abs(chunk.cx - pCx), Math.abs(chunk.cz - pCz));
      if (dist <= streamRadiusChunks) {
        if (!chunk.loaded && builtThisTick < 2) {
          this.populateChunk(chunk);
          builtThisTick += 1;
        }
        chunk.group.visible = chunk.loaded;
        chunk.detailGroup.visible = true;
        chunk.impostorGroup.visible = false;
        if (chunk.loaded) loaded += 1;
      } else if (dist <= impostorRadius && chunk.loaded) {
        chunk.group.visible = true;
        chunk.detailGroup.visible = false;
        chunk.impostorGroup.visible = true;
        loaded += 1;
      } else {
        chunk.group.visible = false;
      }
    }
    this.loadedChunkCount = loaded;

    // Wet road sheen during rain
    this.asphaltMat.roughness = THREE.MathUtils.lerp(0.88, 0.16, roadWetness);
    this.asphaltMat.metalness = THREE.MathUtils.lerp(0.08, 0.36, roadWetness);
    this.dirtMat.roughness = THREE.MathUtils.lerp(0.96, 0.52, roadWetness);

    // Nighttime streetlights & warm window glow
    this.streetLampBulbMat.emissiveIntensity = 0.08 + streetLightFactor * 2.4;
    this.glassFacadeMat.emissiveIntensity = 0.06 + streetLightFactor * 0.52;
    this.stuccoMat.emissiveIntensity = streetLightFactor * 0.16;

    // Subtle rotation on shop rings
    for (const m of this.shopMarkers) {
      const s = 1 + Math.sin(time * 2.2) * 0.04;
      m.ring.scale.set(s, s, 1);
    }
  }

  public prewarmAround(x: number, z: number, radius = 3): void {
    const pCx = Math.floor(x / CHUNK_SIZE);
    const pCz = Math.floor(z / CHUNK_SIZE);
    for (const chunk of this.chunks.values()) {
      const dist = Math.max(Math.abs(chunk.cx - pCx), Math.abs(chunk.cz - pCz));
      if (dist <= radius) {
        this.populateChunk(chunk);
        chunk.group.visible = true;
        chunk.detailGroup.visible = true;
        chunk.impostorGroup.visible = false;
      }
    }
  }

  public async hydrateGLBTrees(loader: AssetLoader): Promise<void> {
    const map = await loader.loadTrees();
    if (this.disposed || map.size === 0) return;
    this.treeTemplates = map;

    const cypTpl = map.get('cypress');
    for (const chunk of this.chunks.values()) {
      if (!chunk.loaded) continue;
      const palmTpl = map.get(chunk.palmVariant) ?? map.get('canary_palm');
      if (palmTpl && chunk.palmTrunkInst && chunk.palmCrownInst) {
        chunk.palmTrunkInst.geometry.dispose();
        chunk.palmCrownInst.geometry.dispose();
        chunk.palmTrunkInst.geometry = palmTpl.trunkGeo;
        chunk.palmCrownInst.geometry = palmTpl.leafGeo;
        chunk.palmTrunkInst.computeBoundingSphere();
        chunk.palmCrownInst.computeBoundingSphere();
      }
      if (cypTpl && chunk.cypressTrunkInst && chunk.cypressCrownInst) {
        chunk.cypressTrunkInst.geometry.dispose();
        chunk.cypressCrownInst.geometry.dispose();
        chunk.cypressTrunkInst.geometry = cypTpl.trunkGeo;
        chunk.cypressCrownInst.geometry = cypTpl.leafGeo;
        chunk.cypressTrunkInst.computeBoundingSphere();
        chunk.cypressCrownInst.computeBoundingSphere();
      }
    }
  }

  public async hydrateRealPBRAndAssets(loader: AssetLoader, renderer: THREE.WebGLRenderer): Promise<void> {
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // 1) Upgrade materials with real Poly Haven CC0 1K photographic PBR maps
    const pbrTasks: Array<Promise<void>> = [
      loader.loadPBRSet('asphalt', aniso, 1, 4).then((set) => {
        if (!set || this.disposed) return;
        this.loadedRealTextures.push(set.diff, set.nor, set.rough);
        // Keep double-yellow/white painted lanes from asphaltMap while upgrading micro-detail & wet sheen
        this.asphaltMat.normalMap = set.nor;
        this.asphaltMat.normalScale.set(1.35, 1.35);
        this.asphaltMat.roughnessMap = set.rough;
        this.asphaltMat.needsUpdate = true;
      }),
      loader.loadPBRSet('concrete', aniso, 2, 2).then((set) => {
        if (!set || this.disposed) return;
        this.loadedRealTextures.push(set.diff, set.nor, set.rough);
        this.concreteMat.map = set.diff;
        this.concreteMat.normalMap = set.nor;
        this.concreteMat.roughnessMap = set.rough;
        this.concreteMat.roughness = 0.92;
        this.concreteMat.needsUpdate = true;
      }),
      loader.loadPBRSet('rock', aniso, 3, 2).then((set) => {
        if (!set || this.disposed) return;
        this.loadedRealTextures.push(set.diff, set.nor, set.rough);
        this.rockMat.map = set.diff;
        this.rockMat.normalMap = set.nor;
        this.rockMat.normalScale.set(1.4, 1.4);
        this.rockMat.roughnessMap = set.rough;
        this.rockMat.needsUpdate = true;
      }),
      loader.loadPBRSet('wood', aniso, 2, 4).then((set) => {
        if (!set || this.disposed) return;
        this.loadedRealTextures.push(set.diff, set.nor, set.rough);
        this.woodMat.map = set.diff;
        this.woodMat.normalMap = set.nor;
        this.woodMat.roughnessMap = set.rough;
        this.woodMat.needsUpdate = true;
      }),
      loader.loadPBRSet('grass', aniso, 20, 20).then((set) => {
        if (!set || this.disposed) return;
        this.loadedRealTextures.push(set.diff, set.nor, set.rough);
        this.terrainMat.map = set.diff;
        this.terrainMat.normalMap = set.nor;
        this.terrainMat.normalScale.set(0.95, 0.95);
        this.terrainMat.roughnessMap = set.rough;
        this.terrainMat.needsUpdate = true;
      }),
      loader.loadPBRSet('brick', aniso, 2, 2).then((set) => {
        if (!set || this.disposed) return;
        this.loadedRealTextures.push(set.diff, set.nor, set.rough);
        this.brickMat.normalMap = set.nor;
        this.brickMat.normalScale.set(0.9, 0.9);
        this.brickMat.roughnessMap = set.rough;
        this.brickMat.needsUpdate = true;
      }),
      loader.loadPBRSet('stucco', aniso, 2, 2).then((set) => {
        if (!set || this.disposed) return;
        this.loadedRealTextures.push(set.diff, set.nor, set.rough);
        this.stuccoMat.normalMap = set.nor;
        this.stuccoMat.normalScale.set(0.65, 0.65);
        this.stuccoMat.roughnessMap = set.rough;
        this.stuccoMat.needsUpdate = true;
      }),
    ];

    // 2) Load & place 4 real CC BY 4.0 landmark buildings (weathered GTA IV city/harbor silhouettes)
    const buildingKeys: BuildingKey[] = ['urban_building', 'industrial_building', 'gas_station', 'parking_garage'];
    const buildingPlacements: Array<{ key: BuildingKey; x: number; z: number; rot: number; scale: number; colR: number }> = [
      { key: 'gas_station', x: 185, z: 32, rot: Math.PI, scale: 1.0, colR: 4.5 },
      { key: 'parking_garage', x: -58, z: -58, rot: 0, scale: 1.0, colR: 12 },
      { key: 'industrial_building', x: 196, z: -56, rot: Math.PI / 2, scale: 1.0, colR: 11 },
      { key: 'industrial_building', x: 168, z: -108, rot: 0, scale: 0.92, colR: 10 },
      { key: 'urban_building', x: 56, z: -58, rot: Math.PI, scale: 1.05, colR: 8.5 },
      { key: 'urban_building', x: -158, z: -76, rot: Math.PI / 2, scale: 1.0, colR: 8.5 },
      { key: 'urban_building', x: -94, z: 42, rot: 0, scale: 0.95, colR: 8.2 },
    ];

    const buildingTask = Promise.all(buildingKeys.map((k) => loader.loadBuilding(k))).then(() => {
      if (this.disposed) return;
      for (const b of buildingPlacements) {
        const tpl = loader.buildingTemplates.get(b.key);
        if (!tpl) continue;
        const clone = tpl.clone(true);
        const y = getTerrainHeightAt(b.x, b.z);
        clone.position.set(b.x, y, b.z);
        clone.rotation.y = b.rot;
        clone.scale.setScalar(b.scale);
        this.realBuildingsGroup.add(clone);
        this.colliders.push({ x: b.x, z: b.z, halfW: b.colR, halfD: b.colR, height: 14 });
      }
    });

    // 3) Load & scatter 8 real Poly Haven CC0 1K street/marina/cliff props
    const propKeys: PropKey[] = [
      'street_lamp_01',
      'fire_hydrant',
      'concrete_road_barrier',
      'metal_trash_can',
      'painted_wooden_bench',
      'boulder_01',
      'wooden_crate_01',
      'Barrel_01',
    ];

    const propTask = Promise.all(propKeys.map((k) => loader.loadProp(k))).then(() => {
      if (this.disposed) return;
      const place = (key: PropKey, x: number, z: number, rot = 0, sc = 1, yOverride?: number) => {
        const tpl = loader.propTemplates.get(key);
        if (!tpl) return;
        const obj = tpl.clone(true);
        const y = yOverride !== undefined ? yOverride : getTerrainHeightAt(x, z);
        obj.position.set(x, y, z);
        obj.rotation.y = rot;
        obj.scale.setScalar(sc);
        // Add warm glowing lantern bulb inside street_lamp_01 for nighttime GTA bloom!
        if (key === 'street_lamp_01') {
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), this.streetLampBulbMat);
          bulb.position.set(0, 5.9, 0);
          obj.add(bulb);
        }
        this.realPropsGroup.add(obj);
      };

      // Cast-iron coastal street lamps lining Marina promenade, Downtown boulevard & pier
      for (let x = -110; x <= 110; x += 28) {
        if (Math.abs(x) < 10) continue;
        place('street_lamp_01', x, 108, 0, 1.0);
        place('street_lamp_01', x, 86, Math.PI, 1.0);
      }
      for (const [lx, lz] of [
        [-43, 124], [-33, 124], [-43, 144], [-33, 144],
        [-112, -2], [-60, -2], [18, -2], [72, -2], [112, -2],
        [-112, -112], [-18, -112], [68, -112],
      ]) {
        place('street_lamp_01', lx, lz, 0, 1.0);
      }

      // Coastal benches along Marina boardwalk, Ferry Pier & Hole in the Wall lookout
      for (const [bx, bz, rot] of [
        [-28, 109, Math.PI], [-6, 109, Math.PI], [24, 109, Math.PI], [52, 109, Math.PI],
        [-42, 134, Math.PI / 2], [-34, 134, -Math.PI / 2],
        [-18, 342, 0.3], [-48, 396, 1.1],
      ]) {
        place('painted_wooden_bench', bx, bz, rot, 1.0);
      }

      // Classic weathered fire hydrants along intersections & shops
      for (const [hx, hz] of [
        [-50, 76], [58, 74], [-168, -22], [174, 16], [-112, 86], [112, 86],
        [-12, -18], [12, -18], [-112, -18], [112, -18],
      ]) {
        place('fire_hydrant', hx, hz, 0, 1.0);
      }

      // Metal street trash cans beside shops, Marina & Downtown corners
      for (const [tx, tz] of [
        [-53, 76], [62, 75], [-171, -24], [178, 22], [-32, 118],
        [-22, 108], [18, 108], [-114, -4], [14, -4], [116, -4],
      ]) {
        place('metal_trash_can', tx, tz, Math.random() * 6, 1.0);
      }

      // Concrete Jersey barriers near Solaris Arch Bridge approaches & Harbor work zone
      for (const [cx, cz, rot] of [
        [-10.2, 115, Math.PI / 2], [10.2, 115, Math.PI / 2],
        [-10.2, 250, Math.PI / 2], [10.2, 250, Math.PI / 2],
        [170, 6, 0.1], [173.2, 6, 0.1], [176.4, 6, 0.1],
        [162, -26, Math.PI / 2], [162, -29.2, Math.PI / 2],
      ]) {
        place('concrete_road_barrier', cx, cz, rot, 1.0);
      }

      // Marina pier & Harbor Docks cargo crates + industrial barrels
      for (const [wx, wz, rot, sc] of [
        [-42, 128, 0.2, 1.0], [-42, 129.3, 0.45, 0.85], [-34, 140, -0.3, 1.0],
        [182, -12, 0.15, 1.1], [184, -12, 0.5, 0.95], [183, -10.8, 0.2, 0.88],
        [-14, 340, 0.4, 0.95],
      ]) {
        const onPier = Math.abs(wx + 38) < 6 && wz > 116 && wz < 156;
        place('wooden_crate_01', wx, wz, rot, sc, onPier ? 1.9 : undefined);
      }
      for (const [px, pz] of [
        [-41.5, 130.6], [-34.5, 142], [179, -12], [180.1, -11.4], [179.4, -10.6],
        [192, 16], [193.2, 16.4], [-12.5, 341.2],
      ]) {
        const onPier = Math.abs(px + 38) < 6 && pz > 116 && pz < 156;
        place('Barrel_01', px, pz, 0, 1.0, onPier ? 1.9 : undefined);
      }

      // Photorealistic scanned boulders framing Hole in the Wall beach, arch & Amber Cove
      for (const [rx, rz, rot, sc] of [
        [-98, 378, 0.4, 1.8], [-118, 396, 1.2, 2.3], [-128, 412, 2.5, 2.0],
        [-72, 414, 0.9, 1.6], [42, 404, 1.8, 1.5], [76, 362, 0.2, 1.7],
        [168, 112, 2.1, 1.4], [218, 92, 0.7, 1.9], [-186, 108, 1.5, 1.5],
      ]) {
        place('boulder_01', rx, rz, rot, sc);
      }
    });

    await Promise.allSettled([...pbrTasks, buildingTask, propTask]);
  }

  public dispose(): void {
    this.disposed = true;
    const disposedGeos = new Set<THREE.BufferGeometry>();
    this.worldGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        if (!disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
      }
    });
    if (this.treeTemplates) {
      for (const tpl of this.treeTemplates.values()) {
        if (!disposedGeos.has(tpl.trunkGeo)) tpl.trunkGeo.dispose();
        if (!disposedGeos.has(tpl.leafGeo)) tpl.leafGeo.dispose();
      }
    }
    for (const t of this.loadedRealTextures) t.dispose();
    this.loadedRealTextures.length = 0;
    this.asphaltMat.dispose();
    this.dirtMat.dispose();
    this.glassFacadeMat.dispose();
    this.stuccoMat.dispose();
    this.brickMat.dispose();
    this.concreteMat.dispose();
    this.rockMat.dispose();
    this.streetLampBulbMat.dispose();
    this.terrainMat.dispose();
    this.impostorMat.dispose();
    this.woodMat.dispose();
    this.palmTrunkMat.dispose();
    this.palmLeafMat.dispose();
    this.cypressTrunkMat.dispose();
    this.cypressLeafMat.dispose();
  }
}
