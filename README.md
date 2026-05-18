# Local Market Place Sederhana

Aplikasi marketplace lokal sederhana dengan **frontend React/Vite** dan **backend Node.js/Express**. Fitur sudah termasuk register, login JWT, list produk dengan foto, search/filter, cart, checkout, dan order history.

## Struktur Folder

```text
local-marketplace/
├── backend/
│   ├── data/db.json
│   ├── server.js
│   ├── auth.js
│   ├── storage.js
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── public/images/
    ├── src/
    │   ├── main.jsx
    │   ├── api.js
    │   └── style.css
    ├── package.json
    └── .env.example
```

## Cara Menjalankan di Local

### 1. Jalankan Backend

Buka terminal pertama:

```bash
cd backend
npm install
copy .env.example .env
npm run dev
```

Backend akan berjalan di:

```text
http://localhost:5000
```

Catatan untuk Mac/Linux, ganti perintah copy menjadi:

```bash
cp .env.example .env
```

### 2. Jalankan Frontend

Buka terminal kedua:

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

Frontend akan berjalan di:

```text
http://localhost:5173
```

Catatan untuk Mac/Linux:

```bash
cp .env.example .env
```

## Fitur Aplikasi

- Register akun customer
- Login dengan JWT token
- Data produk dari backend
- Foto produk lokal dari folder `public/images`
- Search produk
- Filter kategori
- Add to cart
- Update quantity cart
- Remove item cart
- Checkout order
- Order history
- Database sederhana memakai file JSON lokal `backend/data/db.json`

## Akun Login

Belum ada akun default. Silakan klik **Register** dari aplikasi, lalu login memakai akun yang dibuat.

## Endpoint Backend Utama

```text
POST   /api/auth/register
POST   /api/auth/login
GET    /api/products
GET    /api/products/:id
GET    /api/cart
POST   /api/cart
PATCH  /api/cart/:productId
DELETE /api/cart/:productId
POST   /api/orders
GET    /api/orders
```

## Catatan Penting

Aplikasi ini cocok untuk demo, tugas kuliah, dan prototype. Untuk production, disarankan mengganti database JSON menjadi MongoDB, PostgreSQL, MySQL, atau SQLite, serta mengganti `JWT_SECRET` dengan secret yang kuat.
