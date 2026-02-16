# دليل الهجرة من Firebase إلى Neon PostgreSQL 🔄

## 📌 نظرة عامة

سيتم تحويل البرنامج من استخدام **Firebase Firestore** إلى **Neon PostgreSQL** لتحسين الأداء والتحكم الأفضل بالبيانات.

---

## 🎯 الخطوات المطلوبة

### **المرحلة 1: إعداد Neon**

#### 1. إنشاء حساب Neon
- اذهب إلى [neon.tech](https://neon.tech)
- أنشئ حساباً جديداً
- أنشئ مشروعاً جديداً (`loop-car-rental`)

#### 2. الحصول على String الاتصال
```
postgresql://user:password@host/database
```

#### 3. حفظ في `.env`:
```bash
VITE_DATABASE_URL=postgresql://user:password@host/loop_db
VITE_NEON_API_KEY=your_neon_api_key
```

---

### **المرحلة 2: إعداد Backend (Node.js/Express)**

#### 1. إنشاء مشروع Backend جديد:
```bash
# في المجلد الرئيسي
mkdir backend
cd backend
npm init -y
npm install express cors dotenv pg
npm install -D nodemon typescript @types/node @types/express
```

#### 2. هيكل المشروع:
```
backend/
├── src/
│   ├── index.ts
│   ├── db.ts
│   ├── routes/
│   │   ├── cars.ts
│   │   ├── rentals.ts
│   │   ├── history.ts
│   │   └── admin.ts
│   └── middleware/
│       └── auth.ts
├── .env
└── package.json
```

---

### **المرحلة 3: إنشاء قاعدة البيانات**

#### Schema الجداول:

```sql
-- جدول السيارات
CREATE TABLE cars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  make VARCHAR(255) NOT NULL,
  model VARCHAR(255) NOT NULL,
  year INTEGER NOT NULL,
  plate VARCHAR(50) UNIQUE NOT NULL,
  color VARCHAR(100),
  daily_rate DECIMAL(10, 2) NOT NULL,
  current_mileage INTEGER DEFAULT 0,
  status VARCHAR(50) DEFAULT 'متاح',
  image_url TEXT,
  maintenance_interval_km INTEGER DEFAULT 8000,
  last_maintenance_mileage INTEGER DEFAULT 0,
  insurance_start_date DATE,
  insurance_end_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- جدول التأجيرات
CREATE TABLE rentals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id UUID NOT NULL REFERENCES cars(id) ON DELETE RESTRICT,
  customer_name VARCHAR(255) NOT NULL,
  customer_phone VARCHAR(20) NOT NULL,
  customer_national_id VARCHAR(20),
  start_date TIMESTAMP NOT NULL,
  expected_end_date TIMESTAMP NOT NULL,
  actual_end_date TIMESTAMP,
  start_mileage INTEGER NOT NULL,
  end_mileage INTEGER,
  base_cost DECIMAL(10, 2) NOT NULL,
  total_cost DECIMAL(10, 2) NOT NULL,
  status VARCHAR(50) DEFAULT 'جاري',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- جدول السجل
CREATE TABLE history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rental_id UUID REFERENCES rentals(id) ON DELETE SET NULL,
  car_id UUID REFERENCES cars(id) ON DELETE SET NULL,
  total_revenue DECIMAL(10, 2),
  completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- جدول الصيانة
CREATE TABLE maintenance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id UUID NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
  maintenance_date DATE NOT NULL,
  description VARCHAR(500),
  cost DECIMAL(10, 2),
  mileage INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- جدول المستخدمين
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_admin BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

### **المرحلة 4: تطوير API**

#### ملف `backend/src/index.ts`:

```typescript
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.VITE_DATABASE_URL
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'LOOP Backend is running' });
});

// Routes (يتم إضافتها لاحقاً)
import carsRouter from './routes/cars';
import rentalsRouter from './routes/rentals';

app.use('/api/cars', carsRouter);
app.use('/api/rentals', rentalsRouter);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`✅ LOOP Backend running on http://localhost:${PORT}`);
});
```

---

### **المرحلة 5: تحديث الـ Frontend**

#### 1. إضافة مكتبة للـ API:
```bash
npm install axios
```

#### 2. إنشاء ملف `src/api.ts`:
```typescript
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  }
});

// Interceptor لإضافة Token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const carsAPI = {
  list: () => api.get('/cars'),
  create: (car: any) => api.post('/cars', car),
  update: (id: string, car: any) => api.put(`/cars/${id}`, car),
  delete: (id: string) => api.delete(`/cars/${id}`),
};

export const rentalsAPI = {
  list: () => api.get('/rentals'),
  create: (rental: any) => api.post('/rentals', rental),
  return: (id: string, data: any) => api.post(`/rentals/${id}/return`, data),
};
```

---

### **المرحلة 6: متطلبات الأمان**

#### 1. مصادقة Middleware:
```typescript
// backend/src/middleware/auth.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'غير مصرح' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
    (req as any).user = decoded;
    next();
  } catch (error) {
    res.status(403).json({ error: 'Token غير صحيح' });
  }
};
```

#### 2. تشفير كلمات المرور:
```bash
npm install bcryptjs
```

---

### **المرحلة 7: Deployment**

#### خيارات الاستضافة:
- **Vercel** (Frontend)
- **Railway** أو **Render** (Backend)
- **Neon Serverless** (Database)

---

## 📊 جدول المقارنة

| الميزة | Firebase | Neon PostgreSQL |
|--------|---------|-----------------|
| التكلفة | مجاني ولكن مرتفع | منخفض جداً |
| الأداء | جيد | ممتاز |
| التحكم | محدود | كامل |
| SQL | لا | نعم |
| Backup | مدمج | مرن |

---

## 🔗 روابط مفيدة

- [Neon Documentation](https://neon.tech/docs)
- [PostgreSQL Docs](https://www.postgresql.org/docs/)
- [Express.js Guide](https://expressjs.com/)
- [pg Package](https://node-postgres.com/)

---

## ⏱️ الجدول الزمني المقترح

| المرحلة | المدة |
|--------|------|
| إعداد Neon | 1 ساعة |
| إعداد Backend | 3 ساعات |
| تطوير API | 6 ساعات |
| تحديث Frontend | 4 ساعات |
| الاختبار | 4 ساعات |
| **الإجمالي** | **~18 ساعة** |
