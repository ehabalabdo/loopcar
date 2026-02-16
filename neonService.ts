import { sql, isNeonEnabled } from './neon';
import { Car, Rental, MaintenanceRecord, Tenant, AppUser, UserRole } from './types';

// ============ HELPERS ============
const safeVal = (v: any) => (v === undefined ? null : v);

// ============ AUTH ============
export const loginUser = async (email: string, password: string): Promise<AppUser | null> => {
  if (!sql) return null;
  try {
    const result = await sql`
      SELECT id, email, display_name, role, tenant_id, is_active FROM users 
      WHERE email = ${email} AND password_hash = ${password} AND is_active = true
      LIMIT 1
    `;
    if (result.length === 0) return null;
    const u = result[0];
    // Check tenant is active (if user has a tenant)
    if (u.tenant_id) {
      const tenant = await sql`SELECT is_active, subscription_end FROM tenants WHERE id = ${u.tenant_id} LIMIT 1`;
      if (tenant.length === 0 || !tenant[0].is_active) return null;
      if (tenant[0].subscription_end) {
        const endDate = new Date(tenant[0].subscription_end);
        if (endDate < new Date()) return null; // subscription expired
      }
    }
    return {
      id: u.id,
      email: u.email,
      displayName: u.display_name || '',
      role: u.role as UserRole,
      tenantId: u.tenant_id || null,
      isActive: u.is_active,
    };
  } catch (error) {
    console.error('[neon] login error:', error);
    return null;
  }
};

export const ensureDefaultUser = async (): Promise<void> => {
  if (!sql) return;
  try {
    const existing = await sql`SELECT id FROM users WHERE email = 'admin@loop.com' LIMIT 1`;
    if (existing.length === 0) {
      await sql`
        INSERT INTO users (email, password_hash, display_name, role, is_active)
        VALUES ('admin@loop.com', 'admin123', 'مدير النظام', 'super_admin', true)
      `;
    }
  } catch (error) {
    console.error('[neon] ensure default user error:', error);
  }
};

// ============ TENANT MANAGEMENT (Super Admin) ============
export const loadAllTenants = async (): Promise<Tenant[]> => {
  if (!sql) return [];
  try {
    const rows = await sql`
      SELECT t.*,
        (SELECT COUNT(*) FROM cars WHERE tenant_id = t.id) as cars_count,
        (SELECT COUNT(*) FROM users WHERE tenant_id = t.id) as users_count,
        (SELECT COUNT(*) FROM rentals WHERE tenant_id = t.id AND status = 'جاري') as rentals_count
      FROM tenants t ORDER BY t.created_at DESC
    `;
    return rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      ownerName: r.owner_name,
      email: r.email,
      phone: r.phone || '',
      subscriptionPlan: r.subscription_plan || 'basic',
      subscriptionStart: r.subscription_start || '',
      subscriptionEnd: r.subscription_end || null,
      maxCars: Number(r.max_cars) || 10,
      maxUsers: Number(r.max_users) || 3,
      isActive: r.is_active,
      notes: r.notes || '',
      createdAt: r.created_at,
      carsCount: Number(r.cars_count) || 0,
      usersCount: Number(r.users_count) || 0,
      rentalsCount: Number(r.rentals_count) || 0,
    }));
  } catch (error) {
    console.error('[neon] load tenants error:', error);
    return [];
  }
};

export const addTenant = async (tenant: {
  name: string; ownerName: string; email: string; phone: string;
  subscriptionPlan: string; subscriptionEnd: string | null;
  maxCars: number; maxUsers: number; notes: string;
  adminPassword: string;
}): Promise<boolean> => {
  if (!sql) return false;
  try {
    // Create tenant
    const result = await sql`
      INSERT INTO tenants (name, owner_name, email, phone, subscription_plan, subscription_end, max_cars, max_users, notes)
      VALUES (${tenant.name}, ${tenant.ownerName}, ${tenant.email}, ${safeVal(tenant.phone)},
              ${tenant.subscriptionPlan}, ${safeVal(tenant.subscriptionEnd)},
              ${tenant.maxCars}, ${tenant.maxUsers}, ${safeVal(tenant.notes)})
      RETURNING id
    `;
    const tenantId = result[0].id;
    // Create admin user for this tenant
    await sql`
      INSERT INTO users (email, password_hash, display_name, role, tenant_id, is_active)
      VALUES (${tenant.email}, ${tenant.adminPassword}, ${tenant.ownerName}, 'admin', ${tenantId}, true)
    `;
    console.log('[neon] tenant created:', tenantId);
    return true;
  } catch (error) {
    console.error('[neon] add tenant error:', error);
    return false;
  }
};

export const updateTenant = async (id: string, updates: Partial<Tenant>): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`
      UPDATE tenants SET
        name = COALESCE(${safeVal(updates.name)}, name),
        owner_name = COALESCE(${safeVal(updates.ownerName)}, owner_name),
        phone = COALESCE(${safeVal(updates.phone)}, phone),
        subscription_plan = COALESCE(${safeVal(updates.subscriptionPlan)}, subscription_plan),
        subscription_end = COALESCE(${safeVal(updates.subscriptionEnd)}, subscription_end),
        max_cars = COALESCE(${safeVal(updates.maxCars)}, max_cars),
        max_users = COALESCE(${safeVal(updates.maxUsers)}, max_users),
        is_active = COALESCE(${safeVal(updates.isActive)}, is_active),
        notes = COALESCE(${safeVal(updates.notes)}, notes),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id}
    `;
    return true;
  } catch (error) {
    console.error('[neon] update tenant error:', error);
    return false;
  }
};

export const toggleTenantActive = async (id: string, isActive: boolean): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`UPDATE tenants SET is_active = ${isActive}, updated_at = CURRENT_TIMESTAMP WHERE id = ${id}`;
    // Also activate/deactivate all tenant users
    await sql`UPDATE users SET is_active = ${isActive} WHERE tenant_id = ${id}`;
    return true;
  } catch (error) {
    console.error('[neon] toggle tenant error:', error);
    return false;
  }
};

export const deleteTenant = async (id: string): Promise<boolean> => {
  if (!sql) return false;
  try {
    // Delete all tenant data (cascading)
    await sql`DELETE FROM users WHERE tenant_id = ${id}`;
    await sql`DELETE FROM maintenance_records WHERE tenant_id = ${id}`;
    await sql`DELETE FROM rental_fines WHERE rental_id IN (SELECT id FROM rentals WHERE tenant_id = ${id})`;
    await sql`DELETE FROM rental_payments WHERE rental_id IN (SELECT id FROM rentals WHERE tenant_id = ${id})`;
    await sql`DELETE FROM rentals WHERE tenant_id = ${id}`;
    await sql`DELETE FROM cars WHERE tenant_id = ${id}`;
    await sql`DELETE FROM tenants WHERE id = ${id}`;
    return true;
  } catch (error) {
    console.error('[neon] delete tenant error:', error);
    return false;
  }
};

export const getSuperAdminStats = async () => {
  if (!sql) return null;
  try {
    const stats = await sql`
      SELECT 
        (SELECT COUNT(*) FROM tenants) as total_tenants,
        (SELECT COUNT(*) FROM tenants WHERE is_active = true) as active_tenants,
        (SELECT COUNT(*) FROM users) as total_users,
        (SELECT COUNT(*) FROM cars) as total_cars,
        (SELECT COUNT(*) FROM rentals WHERE status = 'جاري') as active_rentals,
        (SELECT COALESCE(SUM(total_cost), 0) FROM rentals WHERE status = 'منتهي') as total_revenue
    `;
    return stats[0];
  } catch (error) {
    console.error('[neon] stats error:', error);
    return null;
  }
};

// ============ TENANT USER MANAGEMENT ============
export const loadTenantUsers = async (tenantId: string): Promise<AppUser[]> => {
  if (!sql) return [];
  try {
    const rows = await sql`SELECT * FROM users WHERE tenant_id = ${tenantId} ORDER BY created_at DESC`;
    return rows.map((u: any) => ({
      id: u.id, email: u.email, displayName: u.display_name || '',
      role: u.role, tenantId: u.tenant_id, isActive: u.is_active,
    }));
  } catch (error) { return []; }
};

export const addTenantUser = async (tenantId: string, email: string, password: string, name: string, role: string = 'user'): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`
      INSERT INTO users (email, password_hash, display_name, role, tenant_id, is_active)
      VALUES (${email}, ${password}, ${name}, ${role}, ${tenantId}, true)
    `;
    return true;
  } catch (error) {
    console.error('[neon] add tenant user error:', error);
    return false;
  }
};

export const deleteTenantUser = async (userId: string): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`DELETE FROM users WHERE id = ${userId}`;
    return true;
  } catch (error) { return false; }
};

// ============ CARS (tenant-aware) ============
export const loadCarsFromNeon = async (tenantId?: string | null): Promise<Car[]> => {
  if (!sql) return [];
  try {
    const rows = tenantId 
      ? await sql`SELECT * FROM cars WHERE tenant_id = ${tenantId} ORDER BY created_at DESC`
      : await sql`SELECT * FROM cars ORDER BY created_at DESC`;
    
    const cars: Car[] = await Promise.all(rows.map(async (row: any) => {
      let maintenanceHistory: MaintenanceRecord[] = [];
      try {
        const mRecords = await sql`
          SELECT * FROM maintenance_records WHERE car_id = ${row.id} ORDER BY maintenance_date DESC
        `;
        maintenanceHistory = mRecords.map((m: any) => ({
          id: m.id, date: m.maintenance_date, description: m.description || '',
          cost: Number(m.cost) || 0, mileage: m.mileage ? Number(m.mileage) : undefined,
        }));
      } catch (e) { /* ignore */ }

      return {
        id: row.id, make: row.make, model: row.model, year: Number(row.year),
        plate: row.plate, color: row.color || '', dailyRate: Number(row.daily_rate) || 0,
        currentMileage: Number(row.current_mileage) || 0,
        nextMaintenanceMileage: Number(row.next_maintenance_mileage) || 0,
        maintenanceIntervalKm: Number(row.maintenance_interval_km) || 8000,
        lastMaintenanceMileage: Number(row.last_maintenance_mileage) || 0,
        image: row.image_url || '', status: row.status || 'متاح',
        maintenanceHistory,
        insuranceStartDate: row.insurance_start_date || undefined,
        insuranceEndDate: row.insurance_end_date || undefined,
      };
    }));
    return cars;
  } catch (error) {
    console.error('[neon] load cars error:', error);
    return [];
  }
};

export const addCarToNeon = async (car: Car, tenantId?: string | null): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`
      INSERT INTO cars (id, make, model, year, plate, color, daily_rate, current_mileage, status, image_url, 
                         maintenance_interval_km, last_maintenance_mileage, next_maintenance_mileage,
                         insurance_start_date, insurance_end_date, tenant_id)
      VALUES (${car.id}, ${car.make}, ${car.model}, ${car.year}, ${car.plate}, ${safeVal(car.color)}, 
              ${car.dailyRate}, ${car.currentMileage || 0}, ${car.status}, ${safeVal(car.image)},
              ${car.maintenanceIntervalKm || 8000}, ${car.lastMaintenanceMileage || 0}, 
              ${car.nextMaintenanceMileage || 0},
              ${safeVal(car.insuranceStartDate)}, ${safeVal(car.insuranceEndDate)}, ${safeVal(tenantId)})
    `;
    return true;
  } catch (error) {
    console.error('[neon] add car error:', error);
    return false;
  }
};

export const updateCarInNeon = async (car: Car): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`
      UPDATE cars SET
        make = ${car.make}, model = ${car.model}, year = ${car.year},
        plate = ${car.plate}, color = ${safeVal(car.color)},
        daily_rate = ${car.dailyRate}, current_mileage = ${car.currentMileage || 0},
        status = ${car.status}, image_url = ${safeVal(car.image)},
        maintenance_interval_km = ${car.maintenanceIntervalKm || 8000},
        last_maintenance_mileage = ${car.lastMaintenanceMileage || 0},
        next_maintenance_mileage = ${car.nextMaintenanceMileage || 0},
        insurance_start_date = ${safeVal(car.insuranceStartDate)},
        insurance_end_date = ${safeVal(car.insuranceEndDate)},
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${car.id}
    `;
    return true;
  } catch (error) {
    console.error('[neon] update car error:', error);
    return false;
  }
};

export const deleteCarFromNeon = async (carId: string): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`DELETE FROM cars WHERE id = ${carId}`;
    return true;
  } catch (error) {
    console.error('[neon] delete car error:', error);
    return false;
  }
};

// ============ MAINTENANCE RECORDS ============
export const addMaintenanceRecordToNeon = async (carId: string, record: MaintenanceRecord, tenantId?: string | null): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`
      INSERT INTO maintenance_records (id, car_id, maintenance_date, description, cost, mileage, tenant_id)
      VALUES (${record.id}, ${carId}, ${record.date}, ${record.description}, ${record.cost}, ${safeVal(record.mileage)}, ${safeVal(tenantId)})
    `;
    return true;
  } catch (error) {
    console.error('[neon] add maintenance record error:', error);
    return false;
  }
};

export const deleteMaintenanceRecordFromNeon = async (recordId: string): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`DELETE FROM maintenance_records WHERE id = ${recordId}`;
    return true;
  } catch (error) { return false; }
};

// ============ RENTALS (tenant-aware) ============
export const loadRentalsFromNeon = async (tenantId?: string | null): Promise<Rental[]> => {
  if (!sql) return [];
  try {
    const rows = tenantId
      ? await sql`SELECT * FROM rentals WHERE status = 'جاري' AND tenant_id = ${tenantId} ORDER BY created_at DESC`
      : await sql`SELECT * FROM rentals WHERE status = 'جاري' ORDER BY created_at DESC`;

    const rentals: Rental[] = await Promise.all(rows.map(async (row: any) => {
      let fines: any[] = [], payments: any[] = [];
      try {
        const fineRows = await sql`SELECT * FROM rental_fines WHERE rental_id = ${row.id}`;
        fines = fineRows.map((f: any) => ({ id: f.id, amount: Number(f.amount), date: f.fine_date, note: f.note }));
        const payRows = await sql`SELECT * FROM rental_payments WHERE rental_id = ${row.id}`;
        payments = payRows.map((p: any) => ({ id: p.id, amount: Number(p.amount), date: p.payment_date, note: p.note }));
      } catch (e) { /* ignore */ }

      return {
        id: row.id, carId: row.car_id,
        customer: { name: row.customer_name, phone: row.customer_phone, nationalId: row.customer_national_id || '' },
        startDate: row.start_date, startTime: row.start_time || undefined,
        expectedEndDate: row.expected_end_date, expectedEndTime: row.expected_end_time || undefined,
        actualEndDate: row.actual_end_date || undefined, actualEndTime: row.actual_end_time || undefined,
        startMileage: Number(row.start_mileage) || 0, endMileage: row.end_mileage ? Number(row.end_mileage) : undefined,
        baseCost: Number(row.base_cost) || 0, totalCost: Number(row.total_cost) || 0,
        status: row.status, fines, payments,
      };
    }));
    return rentals;
  } catch (error) {
    console.error('[neon] load rentals error:', error);
    return [];
  }
};

export const addRentalToNeon = async (rental: Rental, tenantId?: string | null): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`
      INSERT INTO rentals (id, car_id, customer_name, customer_phone, customer_national_id,
                            start_date, start_time, expected_end_date, expected_end_time,
                            actual_end_date, actual_end_time, start_mileage, end_mileage,
                            base_cost, total_cost, status, tenant_id)
      VALUES (${rental.id}, ${rental.carId}, ${rental.customer.name}, ${rental.customer.phone},
              ${safeVal(rental.customer.nationalId)},
              ${rental.startDate}, ${safeVal(rental.startTime)}, 
              ${rental.expectedEndDate}, ${safeVal(rental.expectedEndTime)},
              ${safeVal(rental.actualEndDate)}, ${safeVal(rental.actualEndTime)},
              ${rental.startMileage}, ${safeVal(rental.endMileage)},
              ${rental.baseCost}, ${rental.totalCost}, ${rental.status}, ${safeVal(tenantId)})
      ON CONFLICT (id) DO UPDATE SET
        base_cost = EXCLUDED.base_cost, total_cost = EXCLUDED.total_cost,
        expected_end_date = EXCLUDED.expected_end_date, expected_end_time = EXCLUDED.expected_end_time,
        actual_end_date = EXCLUDED.actual_end_date, actual_end_time = EXCLUDED.actual_end_time,
        end_mileage = EXCLUDED.end_mileage, status = EXCLUDED.status,
        updated_at = CURRENT_TIMESTAMP
    `;
    if (rental.fines?.length) {
      for (const f of rental.fines) {
        await sql`INSERT INTO rental_fines (id, rental_id, amount, fine_date, note) VALUES (${f.id}, ${rental.id}, ${f.amount}, ${f.date}, ${safeVal(f.note)}) ON CONFLICT (id) DO NOTHING`;
      }
    }
    if (rental.payments?.length) {
      for (const p of rental.payments) {
        await sql`INSERT INTO rental_payments (id, rental_id, amount, payment_date, note) VALUES (${p.id}, ${rental.id}, ${p.amount}, ${p.date}, ${safeVal(p.note)}) ON CONFLICT (id) DO NOTHING`;
      }
    }
    return true;
  } catch (error) {
    console.error('[neon] add rental error:', error);
    return false;
  }
};

export const deleteRentalFromNeon = async (rentalId: string): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`DELETE FROM rentals WHERE id = ${rentalId}`;
    return true;
  } catch (error) { return false; }
};

// ============ HISTORY (tenant-aware) ============
export const loadHistoryFromNeon = async (tenantId?: string | null): Promise<Rental[]> => {
  if (!sql) return [];
  try {
    const rows = tenantId
      ? await sql`SELECT * FROM rentals WHERE status IN ('منتهي', 'ملغي') AND tenant_id = ${tenantId} ORDER BY actual_end_date DESC NULLS LAST`
      : await sql`SELECT * FROM rentals WHERE status IN ('منتهي', 'ملغي') ORDER BY actual_end_date DESC NULLS LAST`;
    return rows.map((row: any) => ({
      id: row.id, carId: row.car_id,
      customer: { name: row.customer_name, phone: row.customer_phone, nationalId: row.customer_national_id || '' },
      startDate: row.start_date, startTime: row.start_time || undefined,
      expectedEndDate: row.expected_end_date, expectedEndTime: row.expected_end_time || undefined,
      actualEndDate: row.actual_end_date || undefined, actualEndTime: row.actual_end_time || undefined,
      startMileage: Number(row.start_mileage) || 0, endMileage: row.end_mileage ? Number(row.end_mileage) : undefined,
      baseCost: Number(row.base_cost) || 0, totalCost: Number(row.total_cost) || 0,
      status: row.status,
    }));
  } catch (error) {
    console.error('[neon] load history error:', error);
    return [];
  }
};

export const addHistoryToNeon = async (rental: Rental): Promise<boolean> => {
  if (!sql) return false;
  try {
    await sql`
      UPDATE rentals SET 
        status = ${rental.status}, actual_end_date = ${safeVal(rental.actualEndDate)},
        actual_end_time = ${safeVal(rental.actualEndTime)}, end_mileage = ${safeVal(rental.endMileage)},
        total_cost = ${rental.totalCost}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ${rental.id}
    `;
    return true;
  } catch (error) { return false; }
};

// ============ LOAD ALL (tenant-aware) ============
export const loadAllDataFromNeon = async (tenantId?: string | null): Promise<{
  cars: Car[]; rentals: Rental[]; history: Rental[];
}> => {
  try {
    const [cars, rentals, history] = await Promise.all([
      loadCarsFromNeon(tenantId),
      loadRentalsFromNeon(tenantId),
      loadHistoryFromNeon(tenantId)
    ]);
    return { cars, rentals, history };
  } catch (error) {
    return { cars: [], rentals: [], history: [] };
  }
};

// ============ RESET (tenant-aware) ============
export const resetNeonData = async (tenantId?: string | null): Promise<void> => {
  if (!sql) return;
  try {
    if (tenantId) {
      await sql`DELETE FROM rental_fines WHERE rental_id IN (SELECT id FROM rentals WHERE tenant_id = ${tenantId})`;
      await sql`DELETE FROM rental_payments WHERE rental_id IN (SELECT id FROM rentals WHERE tenant_id = ${tenantId})`;
      await sql`DELETE FROM maintenance_records WHERE tenant_id = ${tenantId}`;
      await sql`DELETE FROM rentals WHERE tenant_id = ${tenantId}`;
      await sql`DELETE FROM cars WHERE tenant_id = ${tenantId}`;
    } else {
      await sql`DELETE FROM rental_fines`;
      await sql`DELETE FROM rental_payments`;
      await sql`DELETE FROM maintenance_records`;
      await sql`DELETE FROM rentals`;
      await sql`DELETE FROM cars`;
    }
  } catch (error) {
    console.error('[neon] reset error:', error);
    throw error;
  }
};
