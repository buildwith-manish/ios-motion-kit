import {resolveEase} from '../camera';

export interface FlightOrientationTarget {
  pitch?: number;
  bearing?: number;
}

export interface FlightOrientationLeg extends FlightOrientationTarget {
  departs: number;
  lands: number;
}

export interface FlightOrientationSegment {
  departs: number;
  lands: number;
  fromPitch: number;
  toPitch: number;
  fromBearing: number;
  toBearing: number;
}

export interface FlightOrientation {
  pitch: number;
  bearing: number;
}

const finite = (value: number): boolean => Number.isFinite(value);
const mix = (from: number, to: number, progress: number): number => from + (to - from) * progress;

const validateTarget = (leg: FlightOrientationLeg, index: number): void => {
  if (leg.pitch !== undefined && (!finite(leg.pitch) || leg.pitch < 0 || leg.pitch > 60)) {
    throw new RangeError(`flight orientation: legs[${index}].pitch must be between 0 and 60 degrees`);
  }
  if (leg.bearing !== undefined && (!finite(leg.bearing) || leg.bearing < -180 || leg.bearing > 180)) {
    throw new RangeError(`flight orientation: legs[${index}].bearing must be between -180 and 180 degrees`);
  }
};

/** Builds orientation segments only when a leg opts in; absent angles keep the current orientation. */
export const flightOrientationPlan = (legs: readonly FlightOrientationLeg[]): readonly FlightOrientationSegment[] | undefined => {
  if (!legs.some((leg) => leg.pitch !== undefined || leg.bearing !== undefined)) return undefined;

  const segments: FlightOrientationSegment[] = [];
  let pitch = 0;
  let bearing = 0;
  legs.forEach((leg, index) => {
    validateTarget(leg, index);
    if (!finite(leg.departs) || !finite(leg.lands) || leg.lands <= leg.departs) {
      throw new RangeError(`flight orientation: legs[${index}] needs finite times with lands after departs`);
    }
    if (leg.pitch === undefined && leg.bearing === undefined) return;
    const toPitch = leg.pitch ?? pitch;
    const toBearing = leg.bearing ?? bearing;
    segments.push({
      departs: leg.departs,
      lands: leg.lands,
      fromPitch: pitch,
      toPitch,
      fromBearing: bearing,
      toBearing,
    });
    pitch = toPitch;
    bearing = toBearing;
  });
  return segments;
};

/** Samples the spring-eased pitch and bearing; both land exactly at each leg's target. */
export const flightOrientationAt = (
  segments: readonly FlightOrientationSegment[] | undefined,
  time: number,
): FlightOrientation | undefined => {
  if (!segments?.length) return undefined;
  if (!finite(time)) throw new RangeError('flightOrientationAt: time must be finite seconds');

  let orientation: FlightOrientation = {pitch: segments[0].fromPitch, bearing: segments[0].fromBearing};
  for (const segment of segments) {
    if (time < segment.departs) return orientation;
    if (time >= segment.lands) {
      orientation = {pitch: segment.toPitch, bearing: segment.toBearing};
      continue;
    }
    const duration = segment.lands - segment.departs;
    const progress = resolveEase('spring', duration)((time - segment.departs) / duration);
    return {
      pitch: mix(segment.fromPitch, segment.toPitch, progress),
      bearing: mix(segment.fromBearing, segment.toBearing, progress),
    };
  }
  return orientation;
};
