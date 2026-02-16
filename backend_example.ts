import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const app = express();

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Database Pool
const pool = new Pool({
  connectionString: process.env.VITE_DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

// Health Check
app.get('/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({
      status: 'ok',
      message: 'LOOP API is running',
      database: 'connected',
      timestamp: result.rows[0].now
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Database connection failed'
    });
  }
});

// ============ CARS API ============

interface Car {
  make: string;
  model: string;
  year: number;
  plate: string;
  color: string;
  daily_rate: number;
  current_mileage: number;
  status: string;
  image_url: string;
  maintenance_interval_km: number;
  last_maintenance_mileage: number;
}

// GET all cars
app.get('/api/cars', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM cars ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching cars:', error);
    res.status(500).json({ error: 'Failed to fetch cars' });
  }
});

// GET car by ID
app.get('/api/cars/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM cars WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Car not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch car' });
  }
});

// POST create car
app.post('/api/cars', async (req, res) => {
  const { make, model, year, plate, color, daily_rate, image_url, maintenance_interval_km }: Car = req.body;
  
  try {
    const result = await pool.query(
      `INSERT INTO cars 
       (make, model, year, plate, color, daily_rate, image_url, maintenance_interval_km)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [make, model, year, plate, color, daily_rate, image_url, maintenance_interval_km]
    );
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') {
      return res.status(400).json({ error: 'رقم اللوحة موجود بالفعل' });
    }
    console.error('Error creating car:', error);
    res.status(500).json({ error: 'Failed to create car' });
  }
});

// PUT update car
app.put('/api/cars/:id', async (req, res) => {
  const { status, current_mileage, ...updateData } = req.body;
  
  try {
    const fields = Object.keys(updateData).map((key, i) => `${key} = $${i + 2}`).join(', ');
    const values = [req.params.id, ...Object.values(updateData)];
    
    const result = await pool.query(
      `UPDATE cars SET ${fields}, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $1 
       RETURNING *`,
      values
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Car not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating car:', error);
    res.status(500).json({ error: 'Failed to update car' });
  }
});

// DELETE car
app.delete('/api/cars/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM cars WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Car not found' });
    }
    res.json({ message: 'تم حذف السيارة بنجاح' });
  } catch (error: any) {
    if (error.code === '23503') {
      return res.status(400).json({ error: 'لا يمكن حذف السيارة - لها تأجيرات نشطة' });
    }
    res.status(500).json({ error: 'Failed to delete car' });
  }
});

// ============ RENTALS API ============

interface Rental {
  car_id: string;
  customer_name: string;
  customer_phone: string;
  customer_national_id?: string;
  start_date: string;
  expected_end_date: string;
  start_mileage: number;
  base_cost: number;
  total_cost: number;
}

// GET all rentals
app.get('/api/rentals', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, c.make, c.model, c.plate 
       FROM rentals r
       JOIN cars c ON r.car_id = c.id
       WHERE r.status = 'جاري'
       ORDER BY r.created_at DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching rentals:', error);
    res.status(500).json({ error: 'Failed to fetch rentals' });
  }
});

// POST create rental
app.post('/api/rentals', async (req, res) => {
  const {
    car_id,
    customer_name,
    customer_phone,
    customer_national_id,
    start_date,
    expected_end_date,
    start_mileage,
    base_cost,
    total_cost
  }: Rental = req.body;

  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Check for overlapping rentals
    const overlapCheck = await client.query(
      `SELECT id FROM rentals 
       WHERE car_id = $1 AND status = 'جاري'
       AND start_date <= $3 AND expected_end_date >= $2`,
      [car_id, start_date, expected_end_date]
    );
    
    if (overlapCheck.rows.length > 0) {
      throw new Error('السيارة محجوزة خلال هذه الفترة');
    }
    
    // Create rental
    const result = await client.query(
      `INSERT INTO rentals 
       (car_id, customer_name, customer_phone, customer_national_id, start_date, expected_end_date, start_mileage, base_cost, total_cost)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [car_id, customer_name, customer_phone, customer_national_id, start_date, expected_end_date, start_mileage, base_cost, total_cost]
    );
    
    // Update car status
    await client.query(
      'UPDATE cars SET status = $1 WHERE id = $2',
      ['مؤجر', car_id]
    );
    
    await client.query('COMMIT');
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Error creating rental:', error);
    res.status(400).json({ error: error.message || 'Failed to create rental' });
  } finally {
    client.release();
  }
});

// POST return rental
app.post('/api/rentals/:id/return', async (req, res) => {
  const { end_mileage, actual_end_date } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    
    const rentalResult = await client.query(
      'SELECT * FROM rentals WHERE id = $1',
      [req.params.id]
    );
    
    if (rentalResult.rows.length === 0) {
      throw new Error('التأجير غير موجود');
    }
    
    const rental = rentalResult.rows[0];
    
    // Update rental
    await client.query(
      `UPDATE rentals SET status = $1, actual_end_date = $2, end_mileage = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      ['منتهي', actual_end_date || new Date().toISOString(), end_mileage, req.params.id]
    );
    
    // Add to history
    await client.query(
      `INSERT INTO history (rental_id, car_id, total_revenue, completed_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP)`,
      [req.params.id, rental.car_id, rental.total_cost]
    );
    
    // Update car status
    const mileageDiff = end_mileage - rental.start_mileage;
    const needsMaintenance = mileageDiff >= 8000;
    
    await client.query(
      `UPDATE cars SET status = $1, current_mileage = $2, last_maintenance_mileage = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      [needsMaintenance ? 'صيانة' : 'متاح', end_mileage, needsMaintenance ? end_mileage : null, rental.car_id]
    );
    
    await client.query('COMMIT');
    res.json({ message: 'تم إرجاع السيارة بنجاح', needs_maintenance: needsMaintenance });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Error returning rental:', error);
    res.status(400).json({ error: error.message || 'Failed to return rental' });
  } finally {
    client.release();
  }
});

// ============ HISTORY API ============

app.get('/api/history', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT h.*, c.make, c.model, c.plate, r.customer_name
       FROM history h
       LEFT JOIN cars c ON h.car_id = c.id
       LEFT JOIN rentals r ON h.rental_id = r.id
       ORDER BY h.completed_at DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// ============ STATISTICS API ============

app.get('/api/stats', async (req, res) => {
  try {
    const stats = await pool.query(
      `SELECT 
        (SELECT COUNT(*) FROM cars) as total_cars,
        (SELECT COUNT(*) FROM cars WHERE status = 'متاح') as available_cars,
        (SELECT COUNT(*) FROM rentals WHERE status = 'جاري') as active_rentals,
        (SELECT COALESCE(SUM(total_revenue), 0) FROM history) as total_revenue`
    );
    res.json(stats.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`✅ LOOP Backend Server running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
});

export default app;
