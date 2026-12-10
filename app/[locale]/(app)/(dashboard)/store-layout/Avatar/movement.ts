import {
  STORE_LAYOUT_AVATAR,
  STORE_LAYOUT_ELEVATOR_WALLS,
  STORE_LAYOUT_FLOORS,
  STORE_LAYOUT_FLOOR_BASE,
  STORE_LAYOUT_FLOOR_HEIGHT,
  STORE_LAYOUT_RESTROOM_WALLS,
  STORE_LAYOUT_ROOF_GUARDS,
  STORE_LAYOUT_ROOF_WALLS,
  STORE_LAYOUT_ROOM,
  STORE_LAYOUT_SLAB_PANELS,
  STORE_LAYOUT_SLAB_THICKNESS,
  STORE_LAYOUT_STAIR_FLIGHTS,
  STORE_LAYOUT_STAIR_GUARDS,
  STORE_LAYOUT_STAIR_GUARD_HEIGHT,
  STORE_LAYOUT_STAIR_RISER,
  STORE_LAYOUT_STAIR_STEPS,
  STORE_LAYOUT_STAIR_TREAD,
} from "@/constants/storeLayout";

import type { StoreLayoutItem, StoreLayoutSeat } from "@/types/storeLayout";

import type { ElevatorBox } from "../Elevator/motion";

const { gravity, jumpSpeed, radius } = STORE_LAYOUT_AVATAR;

const PERSON_HEIGHT = 1.7;

const STEP_UP = 0.45;

const STEP_DOWN = 0.3;

const FOOT_REACH = 0.35;

const MAX_STEP = 0.1;

interface Footprint {
  depth: number;
  width: number;
  x: number;
  z: number;
}

export interface Solid extends Footprint {
  bottom: number;
  top: number;
}

interface FloorBox extends Footprint {
  elevation: number;
  floor: keyof typeof STORE_LAYOUT_FLOOR_BASE;
  height: number;
}

const toFloorSolid = ({
  depth,
  elevation,
  floor,
  height,
  width,
  x,
  z,
}: FloorBox): Solid => ({
  bottom: STORE_LAYOUT_FLOOR_BASE[floor] + elevation,
  depth,
  top: STORE_LAYOUT_FLOOR_BASE[floor] + elevation + height,
  width,
  x,
  z,
});

const SHELL_SOLIDS: Solid[] = [
  ...[
    ...STORE_LAYOUT_ELEVATOR_WALLS,
    ...STORE_LAYOUT_RESTROOM_WALLS,
    ...STORE_LAYOUT_ROOF_WALLS,
    ...STORE_LAYOUT_ROOF_GUARDS,
  ].map(toFloorSolid),
  ...STORE_LAYOUT_STAIR_STEPS.map(({ bottom, depth, top, width, x, z }) => ({
    bottom,
    depth,
    top,
    width,
    x,
    z,
  })),
  ...STORE_LAYOUT_FLOORS.slice(1).flatMap((floor) =>
    STORE_LAYOUT_SLAB_PANELS.map(({ depth, width, x, z }) => ({
      bottom: STORE_LAYOUT_FLOOR_BASE[floor] - STORE_LAYOUT_SLAB_THICKNESS,
      depth,
      top: STORE_LAYOUT_FLOOR_BASE[floor],
      width,
      x,
      z,
    })),
  ),
  ...STORE_LAYOUT_STAIR_GUARDS.map(({ depth, floor, width, x, z }) => ({
    bottom: STORE_LAYOUT_FLOOR_BASE[floor],
    depth,
    top: STORE_LAYOUT_FLOOR_BASE[floor] + STORE_LAYOUT_STAIR_GUARD_HEIGHT,
    width,
    x,
    z,
  })),
];

export const layoutSolids = (
  items: StoreLayoutItem[],
  seats: StoreLayoutSeat[],
) => [...[...items, ...seats].map(toFloorSolid), ...SHELL_SOLIDS];

const clampToRoom = (value: number, size: number) =>
  Math.min(Math.max(value, radius), size - radius);

const covers = (area: Footprint, x: number, z: number) =>
  x >= area.x &&
  x <= area.x + area.width &&
  z >= area.z &&
  z <= area.z + area.depth;

export const floorIndexAt = (feet: number) =>
  Math.min(
    STORE_LAYOUT_FLOORS.length - 1,
    Math.floor((feet + STEP_UP) / STORE_LAYOUT_FLOOR_HEIGHT),
  );

const overlaps = (solid: Solid, x: number, z: number) =>
  x + radius > solid.x &&
  x - radius < solid.x + solid.width &&
  z + radius > solid.z &&
  z - radius < solid.z + solid.depth;

const toSolid = ({ depth, elevation, height, width, x, z }: ElevatorBox) => ({
  bottom: elevation,
  depth,
  top: elevation + height,
  width,
  x,
  z,
});

const supportAt = (
  solids: Solid[],
  x: number,
  z: number,
  feet: number,
  reach: number,
  lowest = 0,
) =>
  solids.reduce(
    (highest, solid) =>
      covers(solid, x, z) && solid.top <= feet + reach && solid.top > highest
        ? solid.top
        : highest,
    lowest,
  );

const isBlocked = (
  solids: Solid[],
  x: number,
  z: number,
  feet: number,
  reach: number,
) =>
  solids.some(
    (solid) =>
      solid.top > feet + reach &&
      solid.bottom < feet + PERSON_HEIGHT &&
      overlaps(solid, x, z),
  );

// 樓梯逐層疊在同一個位置，要取腳構得到的梯段裡最高的那一段，否則在上層梯段會被拉回下層
const rampAt = (x: number, z: number, reachable: number) => {
  let highest: number | null = null;

  for (const {
    base,
    direction,
    risers,
    start,
    width,
    ...flight
  } of STORE_LAYOUT_STAIR_FLIGHTS) {
    if (x < flight.x || x > flight.x + width) continue;

    const run = (z - start) * direction;

    if (
      run < -STORE_LAYOUT_STAIR_TREAD / 2 ||
      run > (risers - 0.5) * STORE_LAYOUT_STAIR_TREAD
    )
      continue;

    const height =
      base + STORE_LAYOUT_STAIR_RISER * (run / STORE_LAYOUT_STAIR_TREAD + 0.5);

    if (height <= reachable && (highest === null || height > highest))
      highest = height;
  }

  return highest;
};

// 腳伸進空的電梯井道時，兜底的 0 m 會把骨盆拉到樓下，腳下構不到的地方要當作同高
export const footholdAt = (
  x: number,
  z: number,
  from: number,
  layout: Solid[],
  movingBoxes: ElevatorBox[],
) => {
  const lowest = from - FOOT_REACH;
  const support = supportAt(
    [...layout, ...movingBoxes.map(toSolid)],
    x,
    z,
    from,
    FOOT_REACH,
    lowest,
  );

  return support > lowest ? support : from;
};

export const surfaceAt = (
  x: number,
  z: number,
  from: number,
  layout: Solid[],
  movingBoxes: ElevatorBox[],
) => {
  const ramp = rampAt(x, z, from + FOOT_REACH);

  return ramp ?? footholdAt(x, z, from, layout, movingBoxes);
};

export interface AvatarState {
  verticalSpeed: number;
  x: number;
  y: number;
  z: number;
}

export const createAvatarState = (): AvatarState => ({
  verticalSpeed: 0,
  x: STORE_LAYOUT_AVATAR.start.x,
  y: 0,
  z: STORE_LAYOUT_AVATAR.start.z,
});

interface AvatarInput {
  forwardX: number;
  forwardZ: number;
  jump: boolean;
  sideways: number;
  speed: number;
  towards: number;
}

export const advanceAvatar = (
  state: AvatarState,
  { forwardX, forwardZ, jump, sideways, speed, towards }: AvatarInput,
  delta: number,
  layout: Solid[],
  movingBoxes: ElevatorBox[],
) => {
  const step = Math.min(delta, MAX_STEP);
  const solids = [...layout, ...movingBoxes.map(toSolid)];
  const feet = state.y;
  const airborne = Boolean(state.verticalSpeed);
  const reach = airborne ? 0 : STEP_UP;

  if (sideways || towards) {
    const stepX = forwardX * towards - forwardZ * sideways;
    const stepZ = forwardZ * towards + forwardX * sideways;
    const length = Math.hypot(stepX, stepZ) || 1;
    const scale = (speed * step * Math.min(1, length)) / length;

    const nextX = clampToRoom(state.x + stepX * scale, STORE_LAYOUT_ROOM.width);
    const nextZ = clampToRoom(state.z + stepZ * scale, STORE_LAYOUT_ROOM.depth);

    const trapped =
      !airborne && isBlocked(solids, state.x, state.z, feet, reach);

    if (trapped || !isBlocked(solids, nextX, state.z, feet, reach))
      state.x = nextX;
    if (trapped || !isBlocked(solids, state.x, nextZ, feet, reach))
      state.z = nextZ;
  }

  const ramp = rampAt(state.x, state.z, feet + reach);
  const onRamp = ramp !== null;
  const support = ramp ?? supportAt(solids, state.x, state.z, feet, reach);
  const grounded =
    state.verticalSpeed <= 0 && feet - support <= (airborne ? 1e-4 : STEP_DOWN);

  const snap = grounded && !onRamp ? support - feet : 0;

  if (grounded) {
    state.y = support;
    state.verticalSpeed = jump ? jumpSpeed : 0;
  }

  if (state.verticalSpeed || !grounded) {
    state.verticalSpeed -= gravity * step;

    const nextY = state.y + state.verticalSpeed * step;

    if (nextY > support) state.y = nextY;
    else {
      state.y = support;
      state.verticalSpeed = 0;
    }
  }

  return snap;
};
