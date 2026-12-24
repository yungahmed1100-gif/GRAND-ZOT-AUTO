import type { CollisionWorld } from '../collision';
import type { HeightField } from '../heightField';
import { hostelRoom } from './hostel';
import { karakRoom } from './karak';
import { lectureRoom } from './lecture';
import type { Room, RoomId, Stand } from './room';

export type { Room, RoomId, Stand } from './room';
export { HIS_SEAT } from './lecture';
/** Every room that can be entered, given the spot in front of each door in town. */
export function createRooms(field: HeightField, world: CollisionWorld, doors: Record<RoomId, Stand>): Record<RoomId, Room> {
  return { hostel: hostelRoom(0, field, world, doors.hostel), karak: karakRoom(1, field, world, doors.karak), lecture: lectureRoom(2, field, world, doors.lecture) };
}
