import * as THREE from 'three';
import { buildArticulatedHuman, ArticulatedHuman } from './CharacterManager';
import { OutfitConfig } from './types';
import { groundHeightAt, ROAD_NODES, getRoadNode } from './WorldData';

export interface NPCEntity {
  id: string;
  name: string;
  role: string;
  human: ArticulatedHuman;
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
  { name: 'Lucas', role: 'Trail Guide', skin: 0xd4a482, hair: 0x4a3322, top: 0x5c6b48, bottom: 0x383028, line: 'Take the buggy up the north ridge or across the arch.' },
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
    const spawnNodes = ['marina_w', 'bridge_n', 'marina_e', 'dt_sw', 'dt_s', 'dt_se', 'comm_w', 'hitw_camp', 'hitw_entry', 'e_beach'];
    for (let i = 0; i < 16; i++) {
      const p = NPC_PALETTES[i % NPC_PALETTES.length];
      const node = getRoadNode(spawnNodes[i % spawnNodes.length]) ?? ROAD_NODES[0];
      const offsetX = ((i * 7) % 19) - 9;
      const offsetZ = ((i * 11) % 17) - 8;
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

  public update(dt: number, playerX: number, playerZ: number, nearDistance: number): void {
    for (const n of this.npcs) {
      const distPlayer = Math.hypot(n.x - playerX, n.z - playerZ);
      // Distance-based LOD visibility & AI frequency
      n.human.root.visible = distPlayer < 190;
      if (!n.human.root.visible) continue;

      if (distPlayer > nearDistance) {
        // Cheap idle/slow update when far
        continue;
      }

      if (n.fleeing) {
        const dx = n.x - playerX;
        const dz = n.z - playerZ;
        const d = Math.max(0.01, Math.hypot(dx, dz));
        n.x += (dx / d) * 4.8 * dt;
        n.z += (dz / d) * 4.8 * dt;
        n.yaw = Math.atan2(dx, dz);
        if (d > 38) n.fleeing = false;
      } else if (n.waitTimer > 0) {
        n.waitTimer -= dt;
        n.human.leftLegPivot.rotation.x = THREE.MathUtils.damp(n.human.leftLegPivot.rotation.x, 0, 8, dt);
        n.human.rightLegPivot.rotation.x = THREE.MathUtils.damp(n.human.rightLegPivot.rotation.x, 0, 8, dt);
        n.human.leftArmPivot.rotation.x = THREE.MathUtils.damp(n.human.leftArmPivot.rotation.x, 0, 8, dt);
        n.human.rightArmPivot.rotation.x = THREE.MathUtils.damp(n.human.rightArmPivot.rotation.x, 0, 8, dt);
        n.human.root.position.set(n.x, groundHeightAt(n.x, n.z), n.z);
        continue;
      } else {
        const dx = n.targetX - n.x;
        const dz = n.targetZ - n.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.8) {
          // Pick a nearby local patrol point so NPCs stay on dry land near their block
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

      n.animPhase += dt * (n.fleeing ? 11.5 : 5.2);
      const stride = Math.sin(n.animPhase) * (n.fleeing ? 0.65 : 0.36);
      n.human.leftLegPivot.rotation.x = stride;
      n.human.rightLegPivot.rotation.x = -stride;
      n.human.leftArmPivot.rotation.x = -stride * 0.7;
      n.human.rightArmPivot.rotation.x = stride * 0.7;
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
