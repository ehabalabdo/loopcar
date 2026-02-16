export enum CarStatus {
  AVAILABLE = 'متاح',
  RENTED = 'مؤجر',
  MAINTENANCE = 'صيانة'
}

// ============ Tenant / Subscription Types ============
export type SubscriptionPlan = 'basic' | 'pro' | 'enterprise';
export type UserRole = 'super_admin' | 'admin' | 'user';

export interface Tenant {
  id: string;
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  subscriptionPlan: SubscriptionPlan;
  subscriptionStart: string;
  subscriptionEnd: string | null;
  maxCars: number;
  maxUsers: number;
  isActive: boolean;
  notes: string;
  createdAt: string;
  carsCount?: number;
  usersCount?: number;
  rentalsCount?: number;
}

export interface AppUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  tenantId: string | null;
  isActive: boolean;
}

export const PLAN_LIMITS: Record<SubscriptionPlan, { maxCars: number; maxUsers: number; label: string; price: string }> = {
  basic: { maxCars: 10, maxUsers: 3, label: 'أساسي', price: '50 د.أ/شهر' },
  pro: { maxCars: 30, maxUsers: 10, label: 'احترافي', price: '100 د.أ/شهر' },
  enterprise: { maxCars: 999, maxUsers: 50, label: 'مؤسسي', price: '200 د.أ/شهر' },
};

export interface MaintenanceRecord {
  id: string;
  date: string; // ISO String
  description: string;
  cost: number;
  mileage?: number;
}

export interface Car {
  id: string;
  make: string;
  model: string;
  year: number;
  plate: string;
  color: string;
  dailyRate: number;
  currentMileage: number;
  nextMaintenanceMileage: number; // legacy
  maintenanceIntervalKm?: number; // e.g., 8000
  lastMaintenanceMileage?: number; // mileage at last service
  image: string;
  status: CarStatus;
  maintenanceHistory?: MaintenanceRecord[];
  insuranceStartDate?: string; // ISO String
  insuranceEndDate?: string; // ISO String
}

export interface Customer {
  name: string;
  phone: string;
  nationalId: string;
}

export enum RentalStatus {
  ACTIVE = 'جاري',
  COMPLETED = 'منتهي',
  CANCELLED = 'ملغي'
}

export interface Rental {
  id: string;
  carId: string;
  customer: Customer;
  startDate: string; // ISO String
  startTime?: string; // Time in HH:mm format
  expectedEndDate: string; // ISO String
  expectedEndTime?: string; // Time in HH:mm format
  actualEndDate?: string; // ISO String
  actualEndTime?: string; // Time in HH:mm format
  startMileage: number;
  endMileage?: number;
  baseCost: number;
  fines?: Array<{ id: string; amount: number; date: string; note?: string }>;
  payments?: Array<{ id: string; amount: number; date: string; note?: string }>;
  totalCost: number;
  status: RentalStatus;
}

export interface DashboardStats {
  totalCars: number;
  availableCars: number;
  rentedCars: number;
  totalRevenue: number;
}