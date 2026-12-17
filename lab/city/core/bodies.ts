/**
 * Core: what kinds of body the city has (collision layers) and their shapes. One world (engine/world.ts)
 * holds them all; each system asks it about the layers it cares for.
 */
import { T } from '../gen';
import { box, circle } from '../engine/shapes';

export const Layer = {
  /** The detective. */
  PLAYER: 1,
  /** Residents and passers-by out on the street. */
  PERSON: 2,
  ANIMAL: 4,
  /** Cars on the move (the traffic, a cab). */
  CAR: 8,
  /** Cars parked at the kerb and in the lots. */
  PARKED: 16,
} as const;

export const CAR_L = 44;
export const CAR_W = 20;
export const CAR = box(CAR_L / 2, CAR_W / 2);
/** Between a car's axles. A car is set on its path by both (front half ahead, rear half behind), so in a turn its body keeps inside the curve the way a real one does. */
export const WHEELBASE = 26;
/** The room a car keeps from what it brakes for (px). */
export const KEEP = 2;
/** Half a shoulder's width: what a walker takes up on the street. */
export const WALKER = circle(0.28 * T);
export const BEAST = circle(0.22 * T);

/** What a car brakes for. */
export const BRAKES_FOR = Layer.PLAYER | Layer.PERSON | Layer.ANIMAL | Layer.CAR;
/** What a walker can't walk through. */
export const SOLID_FOR_WALKER = Layer.CAR | Layer.PARKED;
