export type UserRole = 'user' | 'admin';

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export interface EventRecord {
  id: number;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface UpdateEventData {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: string;
  ticketPrice?: number;
  seatsAvailable?: number;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRecord {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
}

export interface BookingWithEvent extends BookingRecord {
  event: {
    id: number;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
    ticketPrice: number;
    seatsAvailable: number;
  };
}

export interface IUserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: number): Promise<UserRecord | null>;
  create(input: CreateUserInput): Promise<UserRecord>;
}

export interface IEventRepository {
  findById(id: number, options?: { forUpdate?: boolean }): Promise<EventRecord | null>;
  findByEventCode(eventCode: string): Promise<EventRecord | null>;
  create(data: CreateEventData): Promise<EventRecord>;
  update(id: number, data: UpdateEventData): Promise<EventRecord | null>;
  delete(id: number): Promise<boolean>;
  listUpcoming(nowIso: string, includePast?: boolean): Promise<EventRecord[]>;
  search(filters: EventSearchFilters, nowIso: string): Promise<EventRecord[]>;
  adjustSeats(id: number, delta: number): Promise<EventRecord>;
}

export interface IBookingRepository {
  create(input: {
    userId: number;
    eventId: number;
    tickets: number;
    totalPrice: number;
  }): Promise<BookingRecord>;
  findById(id: number, options?: { forUpdate?: boolean }): Promise<BookingRecord | null>;
  findByUserIdWithEvent(userId: number): Promise<BookingWithEvent[]>;
  markCancelled(id: number): Promise<BookingRecord>;
}

export interface RepositoryBundle {
  users: IUserRepository;
  events: IEventRepository;
  bookings: IBookingRepository;
}

export interface DatabaseStore extends RepositoryBundle {
  readonly kind: 'sqlite' | 'postgres';
  inTransaction<T>(fn: (repos: RepositoryBundle) => Promise<T>): Promise<T>;
  close(): void | Promise<void>;
}
