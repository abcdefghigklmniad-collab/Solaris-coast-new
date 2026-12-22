import * as THREE from 'three';
import { OutfitConfig, ProtagonistId } from './types';
import { OUTFIT_CATALOG } from './EconomyManager';
import { AssetLoader } from './AssetLoader';

export interface ArticulatedHuman {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  jacketMesh: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  hairMesh: THREE.Mesh;
  sunglassesMesh: THREE.Group;
  hatMesh: THREE.Mesh;
  phoneProp: THREE.Mesh;
  mats: {
    skin: THREE.MeshStandardMaterial;
    top: THREE.MeshStandardMaterial;
    bottom: THREE.MeshStandardMaterial;
    shoe: THREE.MeshStandardMaterial;
    accent: THREE.MeshStandardMaterial;
    hair: THREE.MeshStandardMaterial;
  };
}

export function buildArticulatedHuman(
  protagonist: ProtagonistId | 'npc',
  outfit: OutfitConfig,
  contactShadowTex?: THREE.CanvasTexture,
  skinHex = 0xcf9c79,
  hairHex = 0x2b2019
): ArticulatedHuman {
  const isFemale = protagonist === 'harper';
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skin = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62, metalness: 0.02 });
  const top = new THREE.MeshStandardMaterial({ color: outfit.topColor, roughness: 0.84, metalness: 0.03 });
  const bottom = new THREE.MeshStandardMaterial({ color: outfit.bottomColor, roughness: 0.88, metalness: 0.02 });
  const shoe = new THREE.MeshStandardMaterial({ color: outfit.shoeColor, roughness: 0.64, metalness: 0.08 });
  const accent = new THREE.MeshStandardMaterial({ color: outfit.accentColor, roughness: 0.78, metalness: 0.04 });
  const hair = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.72, metalness: 0.05 });

  // Soft grounded contact shadow
  if (contactShadowTex) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.45, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.04;
    root.add(sh);
  }

  const hipY = isFemale ? 0.88 : 0.92;
  const shoulderW = isFemale ? 0.36 : 0.44;
  const torsoH = isFemale ? 0.50 : 0.54;

  // Pelvis / hips
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(isFemale ? 0.30 : 0.32, 0.16, 0.2), bottom);
  pelvis.position.y = hipY;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Inner shirt / torso core
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(shoulderW * 0.82, torsoH, 0.21), accent);
  torsoMesh.position.y = hipY + torsoH * 0.5 + 0.05;
  torsoMesh.castShadow = true;
  bodyPivot.add(torsoMesh);

  // Outer open jacket / overshirt flaps
  const jacketMesh = new THREE.Mesh(new THREE.BoxGeometry(shoulderW, torsoH * 0.96, 0.24), top);
  jacketMesh.position.set(0, hipY + torsoH * 0.5 + 0.04, -0.015);
  jacketMesh.castShadow = true;
  bodyPivot.add(jacketMesh);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.07, 0.12, 8), skin);
  neck.position.y = hipY + torsoH + 0.1;
  bodyPivot.add(neck);

  // Head assembly with eyes, nose, brows, jaw
  const headGroup = new THREE.Group();
  headGroup.position.y = hipY + torsoH + 0.26;
  bodyPivot.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skin);
  cranium.scale.set(0.88, 1.06, 0.94);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f2 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x26201c });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeWhiteMat);
    eye.position.set(side * 0.046, 0.018, 0.122);
    headGroup.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), pupilMat);
    pupil.position.set(side * 0.046, 0.018, 0.136);
    headGroup.add(pupil);
  }
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.048, 0.036), skin);
  nose.position.set(0, -0.012, 0.136);
  headGroup.add(nose);

  // Hair geometry (layered volume)
  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 12, 10),
    hair
  );
  hairMesh.position.set(0, isFemale ? 0.02 : 0.042, isFemale ? -0.028 : -0.015);
  hairMesh.scale.set(0.92, isFemale ? 1.18 : 0.85, 0.98);
  hairMesh.castShadow = true;
  headGroup.add(hairMesh);

  if (isFemale) {
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.14), hair);
    backHair.position.set(0, -0.06, -0.085);
    headGroup.add(backHair);
  }

  // Accessories: sunglasses & field hat
  const sunglassesMesh = new THREE.Group();
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x10151b, roughness: 0.12, metalness: 0.88 });
  for (const side of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.016), lensMat);
    lens.position.set(side * 0.044, 0.018, 0.138);
    sunglassesMesh.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.008, 0.014), lensMat);
  bridge.position.set(0, 0.024, 0.138);
  sunglassesMesh.add(bridge);
  sunglassesMesh.visible = outfit.accessory === 'sunglasses';
  headGroup.add(sunglassesMesh);

  const hatMesh = new THREE.Group();
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.018, 12), accent);
  brim.position.y = 0.095;
  hatMesh.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.135, 0.09, 10), top);
  crown.position.y = 0.14;
  hatMesh.add(crown);
  hatMesh.visible = outfit.accessory === 'hat';
  headGroup.add(hatMesh);

  // Articulated Arms + Hands
  const makeArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (shoulderW * 0.5 + 0.06), hipY + torsoH + 0.02, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.29, 0.105), top);
    sleeve.position.y = -0.145;
    sleeve.castShadow = true;
    pivot.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.26, 0.088), skin);
    forearm.position.y = -0.4;
    forearm.castShadow = true;
    pivot.add(forearm);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.055), skin);
    hand.position.y = -0.55;
    pivot.add(hand);
    return pivot;
  };
  const leftArmPivot = makeArm(-1);
  const rightArmPivot = makeArm(1);
  bodyPivot.add(leftArmPivot);
  bodyPivot.add(rightArmPivot);

  // In-hand phone prop
  const phoneProp = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.14, 0.015),
    new THREE.MeshStandardMaterial({ color: 0x11161e, emissive: 0x2c6082, emissiveIntensity: 0.6, roughness: 0.2 })
  );
  phoneProp.position.set(0, -0.56, 0.06);
  phoneProp.visible = false;
  rightArmPivot.add(phoneProp);

  // Articulated Legs + Realistic Shoes
  const makeLeg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.095, hipY - 0.04, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.42, 0.14), bottom);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    pivot.add(thigh);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.4, 0.12), bottom);
    shin.position.y = -0.6;
    shin.castShadow = true;
    pivot.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.095, 0.24), shoe);
    foot.position.set(0, -0.81, 0.045);
    foot.castShadow = true;
    pivot.add(foot);
    return pivot;
  };
  const leftLegPivot = makeLeg(-1);
  const rightLegPivot = makeLeg(1);
  bodyPivot.add(leftLegPivot);
  bodyPivot.add(rightLegPivot);

  return {
    root,
    bodyPivot,
    headGroup,
    torsoMesh,
    jacketMesh,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    hairMesh,
    sunglassesMesh,
    hatMesh: hatMesh as unknown as THREE.Mesh,
    phoneProp,
    mats: { skin, top, bottom, shoe, accent, hair },
  };
}

interface RiggedAvatar {
  group: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<'idle' | 'walk' | 'run', THREE.AnimationAction>>;
  activeAction: 'idle' | 'walk' | 'run' | null;
}

export class CharacterManager {
  public activeProtagonist: ProtagonistId = 'sam';
  public readonly group = new THREE.Group();
  private models: Record<ProtagonistId, ArticulatedHuman>;
  private glbAvatars: Partial<Record<ProtagonistId, RiggedAvatar>> = {};
  private glbRoot = new THREE.Group();
  private animPhase = 0;
  private attackTimer = 0;
  public usingPhone = false;
  private pendingOutfit: Partial<Record<ProtagonistId, OutfitConfig>> = {};

  constructor(contactShadowTex: THREE.CanvasTexture) {
    const samOutfit = OUTFIT_CATALOG.find((o) => o.id === 'sam_coastal')!;
    const harperOutfit = OUTFIT_CATALOG.find((o) => o.id === 'harper_marina')!;
    this.models = {
      sam: buildArticulatedHuman('sam', samOutfit, contactShadowTex, 0xcf9b76, 0x2d2119),
      harper: buildArticulatedHuman('harper', harperOutfit, contactShadowTex, 0xd4a482, 0x452c1e),
    };
    this.group.add(this.models.sam.root);
    this.group.add(this.models.harper.root);
    this.group.add(this.glbRoot);
    this.setProtagonist('sam');
  }

  public async hydrateGLBModels(loader: AssetLoader): Promise<void> {
    const bundle = await loader.loadCharacters();

    const setupAvatar = (
      id: ProtagonistId,
      model: THREE.Group | null,
      clips: THREE.AnimationClip[],
      targetHeight: number
    ) => {
      if (!model) return;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const sc = targetHeight / Math.max(size.y, 0.1);
      model.scale.setScalar(sc);
      model.updateMatrixWorld(true);
      const box2 = new THREE.Box3().setFromObject(model);
      model.position.y -= box2.min.y;

      const wrapper = new THREE.Group();
      wrapper.add(model);
      wrapper.visible = this.activeProtagonist === id;
      this.glbRoot.add(wrapper);

      const mixer = new THREE.AnimationMixer(model);
      const findClip = (name: string) =>
        clips.find((c) => c.name.toLowerCase().includes(name));
      const idleClip = findClip('idle');
      const walkClip = findClip('walk');
      const runClip = findClip('run');
      const actions: RiggedAvatar['actions'] = {};
      if (idleClip) actions.idle = mixer.clipAction(idleClip);
      if (walkClip) actions.walk = mixer.clipAction(walkClip);
      if (runClip) actions.run = mixer.clipAction(runClip);
      if (actions.idle) {
        actions.idle.play();
      }
      this.glbAvatars[id] = { group: wrapper, mixer, actions, activeAction: actions.idle ? 'idle' : null };
      this.models[id].root.visible = false;
      if (this.pendingOutfit[id]) this.applyOutfitToGLB(id, this.pendingOutfit[id]!);
    };

    setupAvatar('sam', bundle.samModel, bundle.rpmClips, 1.82);
    setupAvatar('harper', bundle.harperModel, bundle.mixamoClips, 1.72);
    this.setProtagonist(this.activeProtagonist);
  }

  public setProtagonist(id: ProtagonistId): void {
    this.activeProtagonist = id;
    const hasGLB = Boolean(this.glbAvatars[id]);
    this.models.sam.root.visible = id === 'sam' && !this.glbAvatars.sam;
    this.models.harper.root.visible = id === 'harper' && !this.glbAvatars.harper;
    if (this.glbAvatars.sam) this.glbAvatars.sam.group.visible = id === 'sam';
    if (this.glbAvatars.harper) this.glbAvatars.harper.group.visible = id === 'harper';
    if (hasGLB) {
      this.models[id].root.visible = false;
    }
  }

  private applyOutfitToGLB(protagonist: ProtagonistId, outfit: OutfitConfig): void {
    const av = this.glbAvatars[protagonist];
    if (!av) return;
    const applyTint = (mat: THREE.MeshStandardMaterial, hex: number) => {
      if (mat.map) {
        // Softly blend over embedded albedo maps so fabric detail stays readable
        mat.color.setHex(0xffffff).lerp(new THREE.Color(hex), 0.42);
      } else {
        mat.color.setHex(hex);
      }
    };
    av.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return;
      const n = o.name.toLowerCase();
      if (n.includes('outfit_top')) applyTint(o.material, outfit.topColor);
      else if (n.includes('outfit_bottom')) applyTint(o.material, outfit.bottomColor);
      else if (n.includes('outfit_footwear')) applyTint(o.material, outfit.shoeColor);
    });
  }

  public applyOutfit(protagonist: ProtagonistId, outfit: OutfitConfig): void {
    const m = this.models[protagonist];
    m.mats.top.color.setHex(outfit.topColor);
    m.mats.bottom.color.setHex(outfit.bottomColor);
    m.mats.shoe.color.setHex(outfit.shoeColor);
    m.mats.accent.color.setHex(outfit.accentColor);
    m.sunglassesMesh.visible = outfit.accessory === 'sunglasses';
    m.hatMesh.visible = outfit.accessory === 'hat';
    this.pendingOutfit[protagonist] = outfit;
    this.applyOutfitToGLB(protagonist, outfit);
  }

  public triggerAttack(): void {
    this.attackTimer = 0.32;
  }

  public update(
    dt: number,
    horizontalSpeed: number,
    grounded: boolean,
    inVehicle: boolean,
    time: number
  ): void {
    this.group.visible = !inVehicle;
    if (inVehicle) return;

    this.attackTimer = Math.max(0, this.attackTimer - dt);

    const av = this.glbAvatars[this.activeProtagonist];
    if (av) {
      const targetState: 'idle' | 'walk' | 'run' =
        horizontalSpeed > 6.5 ? 'run' : horizontalSpeed > 0.35 ? 'walk' : 'idle';
      if (av.activeAction !== targetState) {
        const next = av.actions[targetState] ?? av.actions.idle;
        const prev = av.activeAction ? av.actions[av.activeAction] : null;
        if (next) {
          next.reset().fadeIn(0.2).play();
          if (prev && prev !== next) prev.fadeOut(0.2);
          av.activeAction = targetState;
        }
      }
      av.mixer.update(dt);
      return;
    }

    const m = this.models[this.activeProtagonist];
    m.phoneProp.visible = this.usingPhone;

    const moving = horizontalSpeed > 0.35;
    const speedFactor = THREE.MathUtils.clamp(horizontalSpeed / 7.5, 0, 1.35);

    if (moving && grounded) {
      this.animPhase += dt * (5.8 + speedFactor * 6.4);
      const stride = Math.sin(this.animPhase) * (0.45 + speedFactor * 0.32);
      m.leftLegPivot.rotation.x = stride;
      m.rightLegPivot.rotation.x = -stride;
      m.leftArmPivot.rotation.x = -stride * 0.78;
      m.rightArmPivot.rotation.x = this.usingPhone ? -0.95 : stride * 0.78;
      m.bodyPivot.position.y = Math.abs(Math.cos(this.animPhase)) * 0.055 * speedFactor;
      m.bodyPivot.rotation.x = 0.06 * speedFactor;
    } else if (!grounded) {
      m.leftLegPivot.rotation.x = THREE.MathUtils.damp(m.leftLegPivot.rotation.x, 0.35, 10, dt);
      m.rightLegPivot.rotation.x = THREE.MathUtils.damp(m.rightLegPivot.rotation.x, -0.25, 10, dt);
      m.leftArmPivot.rotation.x = THREE.MathUtils.damp(m.leftArmPivot.rotation.x, -0.5, 10, dt);
      m.rightArmPivot.rotation.x = THREE.MathUtils.damp(m.rightArmPivot.rotation.x, -0.5, 10, dt);
      m.bodyPivot.rotation.x = THREE.MathUtils.damp(m.bodyPivot.rotation.x, 0.04, 10, dt);
    } else {
      const breathe = Math.sin(time * 2.1) * 0.015;
      m.leftLegPivot.rotation.x = THREE.MathUtils.damp(m.leftLegPivot.rotation.x, 0, 10, dt);
      m.rightLegPivot.rotation.x = THREE.MathUtils.damp(m.rightLegPivot.rotation.x, 0, 10, dt);
      m.leftArmPivot.rotation.x = THREE.MathUtils.damp(m.leftArmPivot.rotation.x, breathe, 8, dt);
      m.rightArmPivot.rotation.x = THREE.MathUtils.damp(
        m.rightArmPivot.rotation.x,
        this.usingPhone ? -1.1 : -breathe,
        10,
        dt
      );
      m.bodyPivot.position.y = breathe * 0.5;
      m.bodyPivot.rotation.x = THREE.MathUtils.damp(m.bodyPivot.rotation.x, 0, 10, dt);
    }

    if (this.attackTimer > 0) {
      const swing = Math.sin((1 - this.attackTimer / 0.32) * Math.PI);
      m.rightArmPivot.rotation.x = -1.45 * swing;
      m.bodyPivot.rotation.y = 0.45 * swing;
    } else {
      m.bodyPivot.rotation.y = THREE.MathUtils.damp(m.bodyPivot.rotation.y, 0, 10, dt);
    }
  }
}
