import { MissionDef } from './types';

export const MISSIONS: MissionDef[] = [
  {
    id: 'm1_marina_call',
    title: '01. Tidewater Signal',
    kind: 'main',
    giver: 'Harper',
    reward: 1800,
    summary: 'Meet Harper at Solstice Motors, pick up the coastal transponder, and cross the Solaris Arch Bridge to Hole in the Wall.',
    steps: [
      {
        id: 'm1_s1',
        label: 'Visit Solstice Motors in the Marina',
        x: 64,
        z: 68,
        radius: 11,
        dialogueSender: 'Harper',
        dialogueText: 'Diego left the coastal telemetry case behind the showroom. Grab it and head south over the Arch Bridge.',
      },
      {
        id: 'm1_s2',
        label: 'Cross the Solaris Arch Bridge to Hole in the Wall',
        x: -10,
        z: 295,
        radius: 14,
        dialogueSender: 'Harper',
        dialogueText: 'Nice driving. The trail forks just past the camp pier—head out to the sea arch overlook.',
      },
      {
        id: 'm1_s3',
        label: 'Reach the Hole in the Wall Sea Arch overlook',
        x: -55,
        z: 400,
        radius: 15,
        dialogueSender: 'Sam',
        dialogueText: 'Signal locked! That view across the arch never gets old. Heading back to the mainland whenever you are ready.',
      },
    ],
  },
  {
    id: 'm2_ridge_relay',
    title: '02. Solstice Ridge Run',
    kind: 'main',
    giver: 'Sam',
    reward: 2400,
    summary: 'Climb the northern coastal switchbacks to check the weather relay towers before the storm rolls in.',
    steps: [
      {
        id: 'm2_s1',
        label: 'Stop by Downtown North Avenue Plaza',
        x: 0,
        z: -120,
        radius: 14,
        dialogueSender: 'Sam',
        dialogueText: 'Take the north road up to Solstice Ridge—dirt gets steep past the pine bend.',
      },
      {
        id: 'm2_s2',
        label: 'Inspect the Western Dirt Ridge trailhead',
        x: -110,
        z: -290,
        radius: 15,
        dialogueSender: 'Harper',
        dialogueText: 'One more stop east along the cliff line. Watch the loose gravel.',
      },
      {
        id: 'm2_s3',
        label: 'Reach Solstice Scenic Overlook',
        x: 65,
        z: -295,
        radius: 15,
        dialogueSender: 'Harper',
        dialogueText: 'Relay is online! You can see the whole skyline and Hole in the Wall from up here.',
      },
    ],
  },
  {
    id: 'm3_harbor_courier',
    title: '03. Amber Cove Express',
    kind: 'side',
    giver: 'Captain Reyes',
    reward: 1500,
    summary: 'Deliver spare marine parts from Harbor Docks to the Arch Ferry Landing.',
    steps: [
      {
        id: 'm3_s1',
        label: 'Collect marine crate at Harbor Docks',
        x: 185,
        z: 18,
        radius: 13,
        dialogueSender: 'Tomas',
        dialogueText: 'Loaded up. Swing down the east coast road to Captain Reyes at the pier.',
      },
      {
        id: 'm3_s2',
        label: 'Deliver to Arch Ferry Landing',
        x: -38,
        z: 122,
        radius: 14,
        dialogueSender: 'Captain Reyes',
        dialogueText: 'Right on time. Ferry crew owes you one—credits wired to your account.',
      },
    ],
  },
  {
    id: 'm4_island_loop',
    title: '04. Island Trail Circuit',
    kind: 'exploration',
    giver: 'Lucas',
    reward: 1350,
    summary: 'Run the full Hole in the Wall dirt trail circuit by buggy, SUV, or on foot.',
    steps: [
      { id: 'm4_s1', label: 'Hit the West Bluff bend', x: -82, z: 332, radius: 13 },
      { id: 'm4_s2', label: 'Pass the South Arch trail', x: 20, z: 410, radius: 14 },
      { id: 'm4_s3', label: 'Finish at the East Cove loop', x: 70, z: 348, radius: 14 },
    ],
  },
];

export class MissionManager {
  public activeMissionId: string | null = 'm1_marina_call';
  public activeStepIndex = 0;
  public completedIds: string[] = [];

  public getActiveMission(): MissionDef | null {
    if (!this.activeMissionId) return null;
    return MISSIONS.find((m) => m.id === this.activeMissionId) ?? null;
  }

  public getCurrentStep() {
    const m = this.getActiveMission();
    if (!m) return null;
    return m.steps[this.activeStepIndex] ?? null;
  }

  public startMission(id: string): boolean {
    const m = MISSIONS.find((x) => x.id === id);
    if (!m) return false;
    this.activeMissionId = id;
    this.activeStepIndex = 0;
    return true;
  }

  public checkProgress(px: number, pz: number): {
    stepCompleted: boolean;
    missionCompleted: MissionDef | null;
    dialogue?: { sender: string; text: string };
  } {
    const m = this.getActiveMission();
    if (!m) return { stepCompleted: false, missionCompleted: null };
    const step = m.steps[this.activeStepIndex];
    if (!step) return { stepCompleted: false, missionCompleted: null };

    const dist = Math.hypot(px - step.x, pz - step.z);
    if (dist <= step.radius) {
      const dialogue =
        step.dialogueSender && step.dialogueText
          ? { sender: step.dialogueSender, text: step.dialogueText }
          : undefined;
      this.activeStepIndex += 1;
      if (this.activeStepIndex >= m.steps.length) {
        if (!this.completedIds.includes(m.id)) this.completedIds.push(m.id);
        this.activeMissionId = null;
        this.activeStepIndex = 0;
        // Automatically queue next uncompleted mission
        const next = MISSIONS.find((x) => !this.completedIds.includes(x.id));
        if (next) {
          this.activeMissionId = next.id;
          this.activeStepIndex = 0;
        }
        return { stepCompleted: true, missionCompleted: m, dialogue };
      }
      return { stepCompleted: true, missionCompleted: null, dialogue };
    }
    return { stepCompleted: false, missionCompleted: null };
  }
}
