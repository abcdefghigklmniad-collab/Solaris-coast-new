import * as THREE from 'three';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { buildArticulatedHuman, ArticulatedHuman } from './CharacterManager';
import { OutfitConfig } from './types';
import { groundHeightAt, ROAD_NODES, getRoadNode } from './WorldData';
import { AssetLoader } from './AssetLoader';

interface RiggedNPC {
  group: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<'idle' | 'walk' | 'run', THREE.AnimationAction>>;
  activeState: 'idle' | 'walk' | 'run' | null;
}

export interface NPCEntity {
  id: string;
  name: string;
  role: string;
  human: ArticulatedHuman;
  rigged?: RiggedNPC;
  topColor: number;
  bottomColor: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  targetX: number;
  targetZ: number;
  waitTimer: number;
  animPhase: number;
  health: number;
  fleeing: boolean;
  homeLine: string;
}

const NPC_PALETTES = [
  { name: 'Elena', role: 'Marina Jogger', skin: 0xd9ad8e, hair: 0x3b2618, top: 0xd9735a, bottom: 0x26313d, line: 'Waves look incredible off the arch bridge today.' },
  { name: 'Marcus', role: 'Dock Engineer', skin: 0x8f6246, hair: 0x1a1614, top: 0x3a526e, bottom: 0x383d42, line: 'Ferry leaves on the hour if you do not feel like driving.' },
  { name: 'Sora', role: 'Photographer', skin: 0xe2bea0, hair: 0x1d1817, top: 0xebe3d5, bottom: 0x423a32, line: 'Golden hour hits Hole in the Wall like a film set.' },
  { name: 'Devon', role: 'Surfer', skin: 0xc28f6c, hair: 0x6b4f32, top: 0x2d787a, bottom: 0xd4c29a, line: 'Watch the rain on coastal boulevard—gets slick fast.' },
  { name: 'Priya', role: 'Architect', skin: 0xa67353, hair: 0x181312, top: 0x8a5b4a, bottom: 0x20262e, line: 'Downtown glass towers really light up after dusk.' },
  { name: 'Lucas', role: 'Trail Guide', skin: 0xd4a482, hair: 0x4a3322, top: 0x5c6b48, bottom: 0x383028, line: 'Take the Wrangler up the north ridge or across the arch.' },
];

export class NPCManager {
  public readonly group = new THREE.Group();
  public npcs: NPCEntity[] = [];
  private contactShadowTex: THREE.CanvasTexture;

  constructor(contactShadowTex: THREE.CanvasTexture) {
    this.contactShadowTex = contactShadowTex;
    this.spawnPopulation();
  }

  private spawnPopulation(): void {
    const spawnNodes = [
      'marina_w', 'bridge_n', 'marina_e', 'dt_sw', 'dt_s', 'dt_se',
      'comm_w', 'hitw_camp', 'hitw_entry', 'e_beach', 'marina_c',
    ];
    for (let i = 0; i < 22; i++) {
      const p = NPC_PALETTES[i % NPC_PALETTES.length];
      const node = getRoadNode(spawnNodes[i % spawnNodes.length]) ?? ROAD_NODES[0];
      const offsetX = ((i * 7) % 21) - 10;
      const offsetZ = ((i * 11) % 19) - 9;
      const x = node.x + offsetX;
      const z = node.z + offsetZ;

      const outfit: OutfitConfig = {
        id: `npc_${i}`,
        name: p.name,
        price: 0,
        protagonist: 'both',
        topColor: p.top,
        bottomColor: p.bottom,
        shoeColor: i % 2 === 0 ? 0xd9d3c7 : 0x2b241f,
        accentColor: 0xe6e0d6,
        hairStyle: i % 2 === 0 ? 'textured' : 'short',
        accessory: i % 5 === 0 ? 'sunglasses' : 'none',
        description: '',
      };

      const human = buildArticulatedHuman(i % 2 === 0 ? 'sam' : 'harper', outfit, this.contactShadowTex, p.skin, p.hair);
      human.root.position.set(x, groundHeightAt(x, z), z);
      this.group.add(human.root);

      const nextNode = ROAD_NODES[(i + 3) % ROAD_NODES.length];
      this.npcs.push({
        id: `npc_${i}`,
        name: p.name,
        role: p.role,
        human,
        topColor: p.top,
        bottomColor: p.bottom,
        x,
        z,
        yaw: 0,
        speed: 1.55 + (i % 3) * 0.35,
        targetX: node.x + (i % 2 === 0 ? 18 : -18),
        targetZ: node.z + (nextNode.z > node.z ? 8 : -8),
        waitTimer: (i % 4) * 0.9,
        animPhase: i * 0.7,
        health: 100,
        fleeing: false,
        homeLine: p.line,
      });
    }
  }

  public async hydrateGLBPedestrians(loader: AssetLoader): Promise<void> {
    const bundle = await loader.loadCharacters();
    const variants: Array<{
      model: THREE.Group;
      clips: THREE.AnimationClip[];
      height: number;
      tintAll: boolean;
    }> = [];
    if (bundle.samModel) variants.push({ model: bundle.samModel, clips: bundle.rpmClips, height: 1.8, tintAll: false });
    if (bundle.harperModel) variants.push({ model: bundle.harperModel, clips: bundle.mixamoClips, height: 1.72, tintAll: true });
    if (bundle.soldierModel) variants.push({ model: bundle.soldierModel, clips: bundle.mixamoClips, height: 1.82, tintAll: true });
    if (variants.length === 0) return;

    // Pre-measure scale factor per variant safely once
    const tmpBox = new THREE.Box3();
    const tmpSize = new THREE.Vector3();
    const scaledHeights = variants.map((v) => {
      v.model.updateMatrixWorld(true);
      tmpBox.setFromObject(v.model);
      tmpBox.getSize(tmpSize);
      return v.height / Math.max(tmpSize.y, 0.1);
    });

    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      const vIdx = i % variants.length;
      const v = variants[vIdx];
      const cloned = skeletonClone(v.model) as THREE.Group;
      cloned.scale.setScalar(scaledHeights[vIdx]);
      cloned.updateMatrixWorld(true);
      tmpBox.setFromObject(cloned);
      cloned.position.y -= tmpBox.min.y;

      const topTint = new THREE.Color(n.topColor);
      const bottomTint = new THREE.Color(n.bottomColor);
      cloned.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.castShadow = false; // keep street crowd shadows lightweight on mobile
        o.receiveShadow = true;
        if (o.material instanceof THREE.MeshStandardMaterial) {
          const mat = o.material.clone();
          const nm = o.name.toLowerCase();
          if (nm.includes('outfit_top')) {
            mat.color.setHex(0xffffff).lerp(topTint, mat.map ? 0.52 : 1);
          } else if (nm.includes('outfit_bottom')) {
            mat.color.setHex(0xffffff).lerp(bottomTint, mat.map ? 0.52 : 1);
          } else if (v.tintAll) {
            mat.color.setHex(0xffffff).lerp(topTint, 0.28);
          }
          o.material = mat;
        }
      });

      const wrapper = new THREE.Group();
      wrapper.add(cloned);
      const mixer = new THREE.AnimationMixer(cloned);
      const findClip = (name: string) => v.clips.find((c) => c.name.toLowerCase().includes(name));
      const idleClip = findClip('idle');
      const walkClip = findClip('walk');
      const runClip = findClip('run');
      const actions: RiggedNPC['actions'] = {};
      if (idleClip) actions.idle = mixer.clipAction(idleClip);
      if (walkClip) actions.walk = mixer.clipAction(walkClip);
      if (runClip) actions.run = mixer.clipAction(runClip);
      if (actions.idle) {
        actions.idle.time = (i * 0.37) % Math.max(0.5, idleClip!.duration);
        actions.idle.play();
      }
      if (actions.walk && walkClip) {
        actions.walk.time = (i * 0.29) % Math.max(0.5, walkClip.duration);
      }

      // Hide blocky procedural body & attach real rigged model beside grounded contact shadow
      n.human.bodyPivot.visible = false;
      n.human.root.add(wrapper);
      n.rigged = {
        group: wrapper,
        mixer,
        actions,
        activeState: actions.idle ? 'idle' : null,
      };
    }
  }

  private setRiggedState(r: RiggedNPC, state: 'idle' | 'walk' | 'run'): void {
    if (r.activeState === state) return;
    const next = r.actions[state] ?? r.actions.idle;
    const prev = r.activeState ? r.actions[r.activeState] : null;
    if (next) {
      next.reset().fadeIn(0.18).play();
      if (prev && prev !== next) prev.fadeOut(0.18);
      r.activeState = state;
    }
  }

  public update(dt: number, playerX: number, playerZ: number, nearDistance: number): void {
    for (const n of this.npcs) {
      const distPlayer = Math.hypot(n.x - playerX, n.z - playerZ);
      n.human.root.visible = distPlayer < 175;
      if (!n.human.root.visible) continue;

      if (distPlayer > nearDistance) {
        if (n.rigged) {
          this.setRiggedState(n.rigged, 'idle');
          // Slow animation update for distant pedestrians
        }
        continue;
      }

      let targetAnim: 'idle' | 'walk' | 'run' = 'walk';
      if (n.fleeing) {
        const dx = n.x - playerX;
        const dz = n.z - playerZ;
        const d = Math.max(0.01, Math.hypot(dx, dz));
        n.x += (dx / d) * 4.8 * dt;
        n.z += (dz / d) * 4.8 * dt;
        n.yaw = Math.atan2(dx, dz);
        targetAnim = 'run';
        if (d > 38) n.fleeing = false;
      } else if (n.waitTimer > 0) {
        n.waitTimer -= dt;
        targetAnim = 'idle';
        if (!n.rigged) {
          n.human.leftLegPivot.rotation.x = THREE.MathUtils.damp(n.human.leftLegPivot.rotation.x, 0, 8, dt);
          n.human.rightLegPivot.rotation.x = THREE.MathUtils.damp(n.human.rightLegPivot.rotation.x, 0, 8, dt);
          n.human.leftArmPivot.rotation.x = THREE.MathUtils.damp(n.human.leftArmPivot.rotation.x, 0, 8, dt);
          n.human.rightArmPivot.rotation.x = THREE.MathUtils.damp(n.human.rightArmPivot.rotation.x, 0, 8, dt);
        }
        n.human.root.position.set(n.x, groundHeightAt(n.x, n.z), n.z);
        if (n.rigged) {
          this.setRiggedState(n.rigged, 'idle');
          n.rigged.mixer.update(dt);
        }
        continue;
      } else {
        const dx = n.targetX - n.x;
        const dz = n.targetZ - n.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.8) {
          n.waitTimer = 1.6 + Math.random() * 2.8;
          const angle = Math.random() * Math.PI * 2;
          const rad = 12 + Math.random() * 18;
          n.targetX = n.x + Math.cos(angle) * rad;
          n.targetZ = n.z + Math.sin(angle) * rad;
          if (groundHeightAt(n.targetX, n.targetZ) < 1.5) {
            n.targetX = n.x - Math.cos(angle) * rad * 0.5;
            n.targetZ = n.z - Math.sin(angle) * rad * 0.5;
          }
        } else {
          n.x += (dx / d) * n.speed * dt;
          n.z += (dz / d) * n.speed * dt;
          n.yaw = Math.atan2(dx, dz);
        }
      }

      if (n.rigged) {
        this.setRiggedState(n.rigged, targetAnim);
        n.rigged.mixer.update(dt);
      } else {
        n.animPhase += dt * (n.fleeing ? 11.5 : 5.2);
        const stride = Math.sin(n.animPhase) * (n.fleeing ? 0.65 : 0.36);
        n.human.leftLegPivot.rotation.x = stride;
        n.human.rightLegPivot.rotation.x = -stride;
        n.human.leftArmPivot.rotation.x = -stride * 0.7;
        n.human.rightArmPivot.rotation.x = stride * 0.7;
      }
      n.human.root.position.set(n.x, groundHeightAt(n.x, n.z), n.z);
      n.human.root.rotation.y = n.yaw;
    }
  }

  public findClosestInteractable(x: number, z: number, maxDist = 4.2): NPCEntity | null {
    let best: NPCEntity | null = null;
    let bestD = maxDist;
    for (const n of this.npcs) {
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  public scatterNear(x: number, z: number, radius = 14): number {
    let hit = 0;
    for (const n of this.npcs) {
      if (Math.hypot(n.x - x, n.z - z) < radius) {
        n.fleeing = true;
        hit += 1;
      }
    }
    return hit;
  }
}
