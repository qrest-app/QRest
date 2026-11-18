/**
 * Data of the in-browser mock (VITE_USE_MOCKS=true). Accounts and passwords are
 * those of tests/support/helpers.js and apps/api/prisma/seed.ts, so the same
 * logins work against the real API later. Everything else is invented.
 */
import { RequestPriority, RequestStatus, UserRole } from '@qrest/shared';
import type { Category, Department, Room, StaffAccount } from '../types';

export interface MockAccount extends StaffAccount {
  id: string;
  password: string;
}

/** A stored request of the mock; mock/server.ts turns it into the API answer. */
export interface MockRequest {
  id: string;
  roomNumber: string;
  description: string;
  status: RequestStatus;
  priority: RequestPriority;
  categoryId: string;
  departmentId: string;
  assignee: string | null;
  assignedStaffId: string | null;
  /** Time of the last assignment (the API computes it from RequestHistory). */
  assignedAt: string | null;
  targetMinutes: number;
  createdAt: string;
  firstAssignedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  slaAlertedAt: string | null;
  hasPhoto: boolean;
  suggestion: { categoryId: string; priority: RequestPriority; assignee: string | null };
}

/** A past request for the dashboard numbers. Times in minutes after createdAt. */
export interface PastRequest {
  id: string;
  createdAt: number;
  categoryId: string;
  status: RequestStatus;
  targetMinutes: number;
  firstResponse: number | null;
  resolution: number | null;
  claimToDone: number | null;
  completedBy: string | null;
  rating: number | null;
}

export const departments: Department[] = [
  { id: 'housekeeping', name: 'housekeeping' },
  { id: 'technical', name: 'technical' },
  { id: 'roomService', name: 'roomService' },
];

export function initialCategories(): Category[] {
  return [
    { id: 'cat-housekeeping', nameTr: 'Kat hizmetleri', nameEn: 'Housekeeping', departmentId: 'housekeeping', targetMinutes: 30, isActive: true },
    { id: 'cat-technical', nameTr: 'Teknik', nameEn: 'Technical', departmentId: 'technical', targetMinutes: 45, isActive: true },
    { id: 'cat-roomService', nameTr: 'Oda servisi', nameEn: 'Room service', departmentId: 'roomService', targetMinutes: 20, isActive: true },
    { id: 'cat-reception', nameTr: 'Resepsiyon', nameEn: 'Reception', departmentId: 'roomService', targetMinutes: 15, isActive: true },
    { id: 'cat-minibar', nameTr: 'Minibar dolumu', nameEn: 'Minibar refill', departmentId: 'roomService', targetMinutes: 60, isActive: false },
  ];
}

export function initialAccounts(): MockAccount[] {
  const account = (
    username: string,
    role: UserRole,
    departmentId: string | null,
    isActive = true,
  ): MockAccount => ({
    id: `user-${username}`,
    username,
    role,
    departmentId,
    isActive,
    password: `pw-${username}`,
    deactivatedAt: isActive ? null : '2026-10-03T09:12:00+03:00',
  });
  return [
    { ...account('admin1', UserRole.ADMIN, null), password: 'pw-admin' },
    { ...account('mgr1', UserRole.MANAGER, null), password: 'pw-mgr' },
    account('hkA', UserRole.STAFF, 'housekeeping'),
    account('hkB', UserRole.STAFF, 'housekeeping'),
    account('techA', UserRole.STAFF, 'technical'),
    account('techB', UserRole.STAFF, 'technical'),
    account('rsA', UserRole.STAFF, 'roomService'),
    account('hkOld', UserRole.STAFF, 'housekeeping', false),
  ];
}

export function initialRooms(): Room[] {
  const numbers = ['101', '102', '103', '104', '105', '108', '117', '120', '214', '219', '221', '233', '305', '312', '405'];
  return numbers.map((number, index) => ({
    number,
    isActive: number !== '120',
    requestCount: 4 + ((index * 7) % 13),
    deactivatedAt: number === '120' ? '2026-09-12T10:00:00+03:00' : null,
  }));
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export function initialOpenRequests(): MockRequest[] {
  const base = (
    id: string,
    roomNumber: string,
    categoryId: string,
    departmentId: string,
    targetMinutes: number,
    description: string,
    createdMinutesAgo: number,
  ): MockRequest => ({
    id,
    roomNumber,
    description,
    status: RequestStatus.CREATED,
    priority: RequestPriority.NORMAL,
    categoryId,
    departmentId,
    assignee: null,
    assignedStaffId: null,
    assignedAt: null,
    targetMinutes,
    createdAt: minutesAgo(createdMinutesAgo),
    firstAssignedAt: null,
    startedAt: null,
    completedAt: null,
    hasPhoto: false,
    suggestion: { categoryId, priority: RequestPriority.NORMAL, assignee: 'hkB' },
    slaAlertedAt: null,
    cancelledAt: null,
  });
  const hk = (id: string, room: string, text: string, ago: number) =>
    base(id, room, 'cat-housekeeping', 'housekeeping', 30, text, ago);
  const tech = (id: string, room: string, text: string, ago: number) =>
    base(id, room, 'cat-technical', 'technical', 45, text, ago);

  return [
    {
      ...hk('req-312', '312', 'There is broken glass on the bathroom floor, please come quickly.', 6),
      priority: RequestPriority.HIGH,
      hasPhoto: true,
      suggestion: { categoryId: 'cat-housekeeping', priority: RequestPriority.HIGH, assignee: 'hkB' },
    },
    hk('req-108', '108', 'Room cleaning please, we will be out until 3 pm.', 34),
    hk('req-214', '214', 'Banyoya iki ekstra havlu lazım, teşekkürler.', 1),
    {
      ...hk('req-405', '405', 'Could we get two more pillows?', 12),
      status: RequestStatus.ASSIGNED,
      assignee: 'hkB',
      assignedStaffId: 'user-hkB',
      firstAssignedAt: minutesAgo(9),
      assignedAt: minutesAgo(9),
    },
    {
      ...hk('req-221', '221', 'No full cleaning today, just fresh towels when convenient.', 9),
      priority: RequestPriority.LOW,
      suggestion: { categoryId: 'cat-housekeeping', priority: RequestPriority.LOW, assignee: 'hkB' },
    },
    {
      ...hk('req-117', '117', 'Baby cot for the room', 22),
      status: RequestStatus.IN_PROGRESS,
      assignee: 'hkA',
      assignedStaffId: 'user-hkA',
      firstAssignedAt: minutesAgo(20),
      assignedAt: minutesAgo(20),
      startedAt: minutesAgo(17),
    },
    {
      ...hk('req-233', '233', 'Iron and ironing board', 5),
      priority: RequestPriority.LOW,
      status: RequestStatus.ASSIGNED,
      assignee: 'hkA',
      assignedStaffId: 'user-hkA',
      firstAssignedAt: minutesAgo(3),
      assignedAt: minutesAgo(3),
    },
    {
      ...hk('req-219', '219', 'The tap is leaking', 4),
      suggestion: { categoryId: 'cat-technical', priority: RequestPriority.NORMAL, assignee: 'techA' },
    },
    {
      ...tech('req-305', '305', 'Klima çalışmıyor, oda çok sıcak.', 47),
      status: RequestStatus.IN_PROGRESS,
      assignee: 'techA',
      assignedStaffId: 'user-techA',
      firstAssignedAt: minutesAgo(40),
      assignedAt: minutesAgo(40),
      startedAt: minutesAgo(35),
    },
    {
      ...tech('req-103', '103', 'The TV remote does not work.', 15),
      priority: RequestPriority.LOW,
    },
    {
      ...base('req-104', '104', 'cat-roomService', 'roomService', 20, 'Two coffees and a bottle of water, please.', 8),
    },
  ];
}

/** Hotel time is UTC+3 all year (Turkey has no daylight saving time since 2016). */
export const HOTEL_OFFSET_MS = 3 * 3_600_000;

/** Start of the hotel day that contains `time`, as epoch milliseconds. */
export function hotelMidnight(time: number): number {
  return Math.floor((time + HOTEL_OFFSET_MS) / 86_400_000) * 86_400_000 - HOTEL_OFFSET_MS;
}

/** Small deterministic random numbers, so the mock dashboard shows the same data every time. */
function generator(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

/** About 30 days of past requests, weighted to the busy hours of a hotel. */
export function pastRequests(categories: Category[], accounts: MockAccount[]): PastRequest[] {
  const random = generator(331);
  const hourWeights = [1, 0, 0, 0, 0, 0, 1, 2, 4, 8, 11, 8, 7, 6, 5, 4, 5, 6, 7, 9, 12, 13, 9, 5];
  const weightSum = hourWeights.reduce((a, b) => a + b, 0);
  const pickHour = () => {
    let r = random() * weightSum;
    for (let hour = 0; hour < 24; hour++) {
      r -= hourWeights[hour];
      if (r <= 0) return hour;
    }
    return 12;
  };
  const categoryPool = ['cat-housekeeping', 'cat-housekeeping', 'cat-housekeeping', 'cat-technical', 'cat-technical', 'cat-roomService', 'cat-roomService', 'cat-reception', 'cat-minibar'];
  const staffOf = (departmentId: string) =>
    accounts.filter((a) => a.role === UserRole.STAFF && a.departmentId === departmentId);

  const result: PastRequest[] = [];
  const todayStart = hotelMidnight(Date.now());
  for (let day = 30; day >= 1; day--) {
    const count = 14 + Math.floor(random() * 8);
    for (let i = 0; i < count; i++) {
      const categoryId = categoryPool[Math.floor(random() * categoryPool.length)];
      const category = categories.find((c) => c.id === categoryId)!;
      const createdAt =
        todayStart - day * 86_400_000 + pickHour() * 3_600_000 + Math.floor(random() * 60) * 60_000;
      const roll = random();
      const status =
        roll < 0.05 ? RequestStatus.CANCELLED : roll < 0.55 ? RequestStatus.RATED : RequestStatus.DONE;
      const staff = staffOf(category.departmentId);
      const completedBy = status === RequestStatus.CANCELLED ? null : staff[Math.floor(random() * staff.length)]?.username ?? null;
      const firstResponse = status === RequestStatus.CANCELLED ? null : Math.round(1 + random() * 9);
      const work = Math.round(5 + random() * category.targetMinutes * 0.9);
      const resolution = firstResponse === null ? null : firstResponse + work;
      result.push({
        id: `past-${day}-${i}`,
        createdAt,
        categoryId,
        status,
        targetMinutes: category.targetMinutes,
        firstResponse,
        resolution,
        claimToDone: resolution === null || firstResponse === null ? null : resolution - firstResponse,
        completedBy,
        rating: status === RequestStatus.RATED ? (random() < 0.15 ? 3 : random() < 0.5 ? 4 : 5) : null,
      });
    }
  }
  return result;
}

/** New guest requests that the mock sends while the screens are open. */
export const incomingRequests: Array<{ roomNumber: string; categoryId: string; description: string; priority: RequestPriority }> = [
  { roomNumber: '102', categoryId: 'cat-housekeeping', description: 'Can someone bring a hair dryer?', priority: RequestPriority.NORMAL },
  { roomNumber: '305', categoryId: 'cat-technical', description: 'Lavabo tıkandı, su gitmiyor.', priority: RequestPriority.HIGH },
  { roomNumber: '221', categoryId: 'cat-roomService', description: 'Club sandwich and a cola to the room please.', priority: RequestPriority.NORMAL },
  { roomNumber: '105', categoryId: 'cat-housekeeping', description: 'Odaya ek battaniye rica ediyoruz.', priority: RequestPriority.LOW },
  { roomNumber: '214', categoryId: 'cat-technical', description: 'The card reader on the door blinks red.', priority: RequestPriority.NORMAL },
];
